// Barrel ban. This file is identical in every TypeScript repository: copy it as it is and do not edit a copy.
// A change is made in one repository, with its tests in barrel-ban.test.mjs, and then copied to the others.
//
// A barrel is a module that re-exports another module, or an index file that turns a directory into an import
// target. Every importer names the module that declares what it imports.
//
// Use: spread `barrelBan` into the flat config, after the entry that sets the TypeScript parser.
//
//   import { barrelBan } from './eslint-rules/barrel-ban.mjs';
//   export default [...otherConfig, ...barrelBan];
//
// The file depends on no package and its rules take no options, so no other config entry can change what they
// report. An exception is one exact path in the repository's own config, with the reason next to it:
//
//   { files: ['server/index.mjs'], rules: { 'barrel-ban/no-index-file': 'off' } }
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Third-party packages that publish one entry per module beside their root: [root, where to import from,
// names the package publishes from its root alone]. Those names may use the root.
const THIRD_PARTY_ROOTS = [
  ['@tabler/icons-react', '@tabler/icons-react/icons/<IconName> (default export)', []],
  ['react-aria-components', 'react-aria-components/<Module>', ['RouterProvider']],
  ['react-aria', 'react-aria/<Module>', ['RouterProvider']],
  ['react-stately', 'react-stately/<Module>', []],
];

// The family directories of @echovisionlab/design-system, each of which was a barrel entry (core/<Family>).
// They are listed by name, not matched by a pattern: a module entry sits at the same depth (core/bindings), so
// the shape of a path does not tell a family from a module.
const DESIGN_SYSTEM = '@echovisionlab/design-system';
// prettier-ignore
const DESIGN_SYSTEM_FAMILIES = [
  'Alert', 'ApplicationFrame', 'Badge', 'Button', 'Carousel', 'Chart', 'Collection', 'CommandPalette',
  'CopyButton', 'DataTable', 'DateTime', 'Disclosure', 'Display', 'DocumentColorPreview', 'Drawer',
  'DropdownMenu', 'EditorHeader', 'EmojiPicker', 'EmptyState', 'ErrorPage', 'Field', 'FloatingPanel',
  'Hierarchy', 'IconButton', 'Identity', 'ImageComponent', 'ImageCropper', 'ImageUpload', 'InlineReference',
  'Input', 'Layout', 'Length', 'LoadingSurface', 'MapNavigation', 'MediaControls', 'MediaGallery', 'MediaImage',
  'MediaPreviewGrid', 'MenuToggle', 'Messages', 'Modal', 'Navigation', 'Notification', 'PageHeader',
  'ParameterPanel', 'Popover', 'Portal', 'Print', 'Progress', 'PublicMetadata', 'ResizeHandle', 'Section',
  'SelectionSurface', 'SideNavigation', 'Social', 'Sortable', 'TableOfContents', 'Tabs', 'TextButton',
  'Tooltip', 'Typography', 'hooks',
];

// Barrel entries that our own packages removed: [removed entry, where to import from]. A static import of a
// removed entry fails to resolve, but a `vi.mock` of one does not fail: it mocks nothing.
// The work package that removes entries from a package adds them here, with a test case, in the pull request
// that removes them. An entry that a published package still has is not listed, because listing it would fail
// lint in every repository that still imports it.
const REMOVED_ENTRIES = [
  // geul-telemetry#77
  ['@echovisionlab/geul-telemetry', '@echovisionlab/geul-telemetry/<module>'],
  [
    '@echovisionlab/geul-telemetry/diagnostic-redaction',
    '@echovisionlab/geul-telemetry/diagnostic-redaction/<module>',
  ],
  // ionian#29
  ['@echovisionlab/ionian', '@echovisionlab/ionian/<module>'],
  // design-system#61
  [`${DESIGN_SYSTEM}/core`, `${DESIGN_SYSTEM}/core/<Family>/<Module>`],
  [`${DESIGN_SYSTEM}/theme`, `${DESIGN_SYSTEM}/theme/<module>`],
  ...DESIGN_SYSTEM_FAMILIES.map((family) => [
    `${DESIGN_SYSTEM}/core/${family}`,
    `${DESIGN_SYSTEM}/core/${family}/<Module>`,
  ]),
];

const BARREL_ENTRIES = new Map([
  ...THIRD_PARTY_ROOTS.map(([name, entry, rootOnly]) => [name, { entry, rootOnly }]),
  ...REMOVED_ENTRIES.map(([name, entry]) => [name, { entry, rootOnly: [] }]),
]);

// The plugin version is the hash of this file, so `eslint --cache` drops its results when the rules change.
const VERSION = createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex').slice(0, 12);

const INDEX_FILE = /(?:^|[\\/])index\.(?:[cm]?[jt]s|[jt]sx)$/;

const TYPE_WRAPPERS = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TSTypeAssertion']);

/** Removes `as T`, `satisfies T`, `!` and `<T>` from around an expression. */
const unwrap = (node) => {
  let current = node;
  while (current && TYPE_WRAPPERS.has(current.type)) current = current.expression;
  return current;
};

const isRequireCall = (node) =>
  node?.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'require';

/** The text of a string literal or of a template literal without placeholders; otherwise undefined. */
const staticString = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  return undefined;
};

/**
 * Reports export *, export … from, and an imported binding that is exported again: as it is, as the default
 * export, or through a constant or type alias that publishes it under the name its own module gives it.
 * An alias under a new name (`export type AlertTone = ControlTone`) declares that name here and is allowed.
 */
const noReExport = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow re-exporting another module.' },
    schema: [],
    messages: {
      exportAll: "Do not re-export '{{source}}'. Importers name the module that declares what they import.",
      exportFrom: "Do not re-export from '{{source}}'. Importers name the module that declares what they import.",
      importedBinding: "Do not re-export the imported binding '{{name}}'. Importers name the module that declares it.",
      alias: "Do not re-export an imported binding as '{{name}}'. Importers name the module that declares it.",
    },
  },
  create(context) {
    return {
      Program(program) {
        // Local name -> the name its own module exports it under; MODULE for a binding that holds a whole module.
        const MODULE = Symbol('module');
        const origin = new Map();
        // Names bound by an import statement. The others in `origin` are constants that only name one of them.
        const direct = new Set();

        /** The original export name behind an expression, or undefined when it is not an imported binding. */
        const originOf = (node) => {
          const target = unwrap(node);
          if (!target) return undefined;
          if (isRequireCall(target)) return MODULE;
          if (target.type === 'Identifier') return origin.get(target.name);
          const [object, property] =
            target.type === 'MemberExpression' && !target.computed
              ? [target.object, target.property]
              : target.type === 'TSQualifiedName'
                ? [target.left, target.right]
                : [];
          const module = isRequireCall(object) || (object?.type === 'Identifier' && origin.get(object.name) === MODULE);
          return module ? property.name : undefined;
        };

        /** [bound name, original export name] for each name a declarator takes from an imported binding. */
        const aliases = (declarator) => {
          const source = originOf(declarator.init);
          if (source === undefined) return [];
          if (declarator.id.type === 'Identifier') return [[declarator.id.name, source]];
          if (declarator.id.type !== 'ObjectPattern' || source !== MODULE) return [];
          return declarator.id.properties
            .filter((property) => property.type === 'Property' && !property.computed)
            .filter((property) => property.value.type === 'Identifier')
            .map((property) => [property.value.name, property.key.name ?? property.key.value]);
        };

        // Imports are hoisted, so they are read before the constants that may name them.
        for (const statement of program.body) {
          if (statement.type !== 'ImportDeclaration') continue;
          for (const specifier of statement.specifiers) {
            const name =
              specifier.type === 'ImportNamespaceSpecifier'
                ? MODULE
                : specifier.type === 'ImportDefaultSpecifier'
                  ? 'default'
                  : (specifier.imported.name ?? specifier.imported.value);
            origin.set(specifier.local.name, name);
            direct.add(specifier.local.name);
          }
        }
        for (const statement of program.body) {
          if (statement.type === 'TSImportEqualsDeclaration') {
            // import x = require('./module');  import a = x.a;
            const external = statement.moduleReference.type === 'TSExternalModuleReference';
            const name = external ? MODULE : originOf(statement.moduleReference);
            if (name === undefined) continue;
            origin.set(statement.id.name, name);
            direct.add(statement.id.name);
          } else if (statement.type === 'VariableDeclaration' && statement.kind === 'const') {
            for (const declarator of statement.declarations) {
              for (const [name, source] of aliases(declarator)) origin.set(name, source);
            }
          }
        }

        /** Reports `expression` exported as `exported` when that publishes an imported binding. */
        const reportBinding = (node, expression, exported) => {
          const target = unwrap(expression);
          if (target?.type !== 'Identifier' && !isRequireCall(target)) return;
          const source = originOf(target);
          if (source === undefined) return;
          const name = target.type === 'Identifier' ? target.name : 'require()';
          if (direct.has(name) || source === MODULE) {
            context.report({ node, messageId: 'importedBinding', data: { name } });
          } else if (source === exported) {
            context.report({ node, messageId: 'alias', data: { name: exported } });
          }
        };
        const reportAlias = (node, name, source) => {
          if (source === name || source === MODULE) context.report({ node, messageId: 'alias', data: { name } });
        };

        const exportedDeclaration = (declaration) => {
          if (declaration.type === 'TSImportEqualsDeclaration') {
            // export import x = require('./module');  export import a = x.a;
            const external = declaration.moduleReference.type === 'TSExternalModuleReference';
            if (external || originOf(declaration.moduleReference) !== undefined)
              context.report({ node: declaration, messageId: 'importedBinding', data: { name: declaration.id.name } });
          } else if (declaration.type === 'VariableDeclaration' && declaration.kind === 'const') {
            for (const declarator of declaration.declarations) {
              for (const [name, source] of aliases(declarator)) reportAlias(declarator, name, source);
            }
          } else if (
            declaration.type === 'TSTypeAliasDeclaration' &&
            !declaration.typeParameters &&
            declaration.typeAnnotation.type === 'TSTypeReference' &&
            !declaration.typeAnnotation.typeArguments
          ) {
            const source = originOf(declaration.typeAnnotation.typeName);
            if (source !== undefined && source !== MODULE) reportAlias(declaration, declaration.id.name, source);
          }
        };

        const reportSource = (node, expression) => {
          if (!isRequireCall(expression)) return reportBinding(node, expression, 'default');
          const source = staticString(expression.arguments[0]) ?? 'require()';
          context.report({ node, messageId: 'exportFrom', data: { source } });
        };

        for (const statement of program.body) {
          if (statement.type === 'ExportAllDeclaration') {
            context.report({ node: statement, messageId: 'exportAll', data: { source: statement.source.value } });
          } else if (statement.type === 'ExportNamedDeclaration' && statement.source) {
            context.report({ node: statement, messageId: 'exportFrom', data: { source: statement.source.value } });
          } else if (statement.type === 'ExportNamedDeclaration' && statement.declaration) {
            exportedDeclaration(statement.declaration);
          } else if (statement.type === 'ExportNamedDeclaration') {
            for (const specifier of statement.specifiers)
              reportBinding(specifier, specifier.local, specifier.exported.name ?? specifier.exported.value);
          } else if (statement.type === 'ExportDefaultDeclaration') {
            reportBinding(statement, statement.declaration, 'default');
          } else if (statement.type === 'TSExportAssignment') {
            // export = imported;  export = require('./module');
            reportSource(statement, unwrap(statement.expression));
          } else if (
            // module.exports = require('./module');  module.exports = imported;
            statement.type === 'ExpressionStatement' &&
            statement.expression.type === 'AssignmentExpression' &&
            statement.expression.left.type === 'MemberExpression' &&
            statement.expression.left.object.type === 'Identifier' &&
            statement.expression.left.object.name === 'module' &&
            statement.expression.left.property.name === 'exports'
          ) {
            reportSource(statement, unwrap(statement.expression.right));
          }
        }
      },
    };
  },
};

/** Reports a file named index: a directory is not a module. */
const noIndexFile = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow index files.' },
    schema: [],
    messages: {
      indexFile: 'Name the file after what it holds; an index file turns its directory into an import target.',
    },
  },
  create(context) {
    if (!INDEX_FILE.test(context.filename)) return {};
    return {
      Program(program) {
        context.report({ node: program, loc: { line: 1, column: 0 }, messageId: 'indexFile' });
      },
    };
  },
};

// vi.mock, vi.importActual and the like, and their Jest counterparts.
const MOCK_OBJECTS = new Set(['vi', 'jest']);
const MODULE_LOADERS = new Set([
  'mock',
  'doMock',
  'unmock',
  'doUnmock',
  'importActual',
  'importMock',
  'requireActual',
  'requireMock',
]);

/**
 * Reports a load of a barrel entry of a package: import, import(), require() and the Vitest and Jest module
 * functions. An `import type` declaration is erased and may use the entry. An inline `type` name is not enough:
 * under `verbatimModuleSyntax` the declaration around it stays and loads the entry.
 */
const noPackageRootImport = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow loading a barrel entry of a package that publishes per-module entries.' },
    schema: [],
    messages: {
      root: "'{{source}}' is a barrel entry. Use {{entry}} for {{names}}.{{allowed}}",
      inlineType:
        "'{{source}}' is a barrel entry. Write `import type { … } from '{{source}}'`: " +
        'a declaration with inline `type` names still loads the entry.',
    },
  },
  create(context) {
    const report = (node, source, names) => {
      const { entry, rootOnly } = BARREL_ENTRIES.get(source);
      const allowed =
        rootOnly.length > 0 ? ` Only ${rootOnly.join(', ')} and \`import type\` declarations use it.` : '';
      context.report({ node, messageId: 'root', data: { names, entry, source, allowed } });
    };
    const loaded = (node, argument) => {
      const source = staticString(argument);
      if (BARREL_ENTRIES.has(source)) report(node, source, 'this call');
    };
    return {
      ImportDeclaration(node) {
        const source = node.source.value;
        if (!BARREL_ENTRIES.has(source) || node.importKind === 'type') return;
        const { rootOnly } = BARREL_ENTRIES.get(source);
        const isInlineType = (specifier) => specifier.type === 'ImportSpecifier' && specifier.importKind === 'type';
        const isRootOnly = (specifier) =>
          specifier.type === 'ImportSpecifier' &&
          rootOnly.includes(specifier.imported.name ?? specifier.imported.value);
        const values = node.specifiers.filter((specifier) => !isInlineType(specifier));
        const banned = values.filter((specifier) => !isRootOnly(specifier));
        if (banned.length > 0) {
          report(node, source, banned.map((specifier) => `'${specifier.local.name}'`).join(', '));
        } else if (node.specifiers.length === 0) {
          report(node, source, 'this import');
        } else if (values.length === 0) {
          // Only inline type names. Beside a root-only value name they are fine: that name loads the entry anyway.
          context.report({ node, messageId: 'inlineType', data: { source } });
        }
      },
      TSImportEqualsDeclaration(node) {
        if (node.importKind !== 'type' && node.moduleReference.type === 'TSExternalModuleReference')
          loaded(node, node.moduleReference.expression);
      },
      ImportExpression(node) {
        loaded(node, node.source);
      },
      CallExpression(node) {
        const callee = node.callee;
        const isLoader =
          (callee.type === 'Identifier' && callee.name === 'require') ||
          (callee.type === 'MemberExpression' &&
            callee.object.type === 'Identifier' &&
            MOCK_OBJECTS.has(callee.object.name) &&
            MODULE_LOADERS.has(callee.property.name));
        if (isLoader) loaded(node, node.arguments[0]);
      },
    };
  },
};

export const barrelBan = [
  {
    files: ['**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    plugins: {
      'barrel-ban': {
        meta: { name: 'barrel-ban', version: VERSION },
        rules: {
          'no-re-export': noReExport,
          'no-index-file': noIndexFile,
          'no-package-root-import': noPackageRootImport,
        },
      },
    },
    rules: {
      'barrel-ban/no-re-export': 'error',
      'barrel-ban/no-index-file': 'error',
      'barrel-ban/no-package-root-import': 'error',
    },
  },
];
