// Tests for barrel-ban.mjs. This file is copied with it and is identical in every repository.
// Run: node --test eslint-rules/barrel-ban.test.mjs
import { describe, it } from 'node:test';

import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

import { barrelBan } from './barrel-ban.mjs';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const rules = barrelBan[0].plugins['barrel-ban'].rules;
const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const one = (messageId) => [{ messageId }];

tester.run('no-re-export', rules['no-re-export'], {
  valid: [
    `const a = 1; export { a };`,
    `const local = 1; export { local as other };`,
    `type T = string; export type { T };`,
    `export default function f() {}`,
    `export {};`,
    `import './x'; export const a = 1;`,
    `import { make } from './x'; export default make();`,
    `import { make } from './x'; export const a = make();`,
    `import { a } from './x'; export const b = () => a;`,
    `import { a } from './x'; export function f(a: number) { return a; }`,
    `import { Base } from './x'; export class A extends Base {}`,
    `import type { T } from './x'; export interface U extends T {}`,
    // An alias under a new name declares that name in this module.
    `import { generateXMetadata } from './x'; export const generateMetadata = generateXMetadata;`,
    `import type { ControlTone } from './x'; export type AlertTone = ControlTone;`,
    `import * as ns from './x'; export const b = ns.a;`,
    `import { a } from './x'; const b = a; export { b };`,
    `import x from './x'; export const y = x;`,
    // Not an alias: the type or value is built here.
    `import type { T as Other } from './x'; export type T = Other<string>;`,
    `import type { T as Other } from './x'; export type T<A> = Other;`,
    `import type { T as Other } from './x'; export type T = Other | null;`,
    `import { theme } from './x'; export const { colors } = theme;`,
    `import { a as other } from './x'; export let a = other;`,
    `module.exports = { a: 1 };`,
    `export declare const a: number;`,
    `import { a } from './x'; export const b = a as unknown;`,
  ],
  invalid: [
    { code: `export * from './x';`, errors: one('exportAll') },
    { code: `export * as ns from './x';`, errors: one('exportAll') },
    { code: `export { a } from './x';`, errors: one('exportFrom') },
    { code: `export { default } from './x';`, errors: one('exportFrom') },
    { code: `export type { T } from './x';`, errors: one('exportFrom') },
    { code: `export { type T } from './x';`, errors: one('exportFrom') },
    { code: `import { a } from './x'; export { a };`, errors: one('importedBinding') },
    { code: `import { a as b } from './x'; export { b as c };`, errors: one('importedBinding') },
    { code: `import * as ns from './x'; export { ns };`, errors: one('importedBinding') },
    { code: `import type { T } from './x'; export type { T };`, errors: one('importedBinding') },
    { code: `import x from './x'; export default x;`, errors: one('importedBinding') },
    { code: `import x from './x'; export { x as default };`, errors: one('importedBinding') },
    { code: `import x from './x'; export default x as unknown;`, errors: one('importedBinding') },
    { code: `import x from './x'; export default x satisfies unknown;`, errors: one('importedBinding') },
    { code: `import x from './x'; export default x!;`, errors: one('importedBinding') },
    { code: `import x = require('./x'); export = x;`, errors: one('importedBinding') },
    { code: `import x = require('./x'); export { x };`, errors: one('importedBinding') },
    { code: `export import x = require('./x');`, errors: one('importedBinding') },
    { code: `import * as ns from './x'; export import a = ns.a;`, errors: one('importedBinding') },
    { code: `export = require('./x');`, errors: one('exportFrom') },
    { code: `module.exports = require('./x');`, errors: one('exportFrom') },
    { code: `const x = require('./x'); module.exports = x;`, errors: one('importedBinding') },
    // An alias that publishes the binding under the name its own module gives it.
    { code: `import { a as other } from './x'; export const a = other;`, errors: one('alias') },
    { code: `import type { T as Other } from './x'; export type T = Other;`, errors: one('alias') },
    { code: `import * as ns from './x'; export const a = ns.a;`, errors: one('alias') },
    { code: `import type * as X from './x'; export type T = X.T;`, errors: one('alias') },
    { code: `import * as ns from './x'; export const api = ns;`, errors: one('alias') },
    {
      code: `import * as ns from './x'; export const { a, b } = ns;`,
      errors: [{ messageId: 'alias' }, { messageId: 'alias' }],
    },
    { code: `import * as ns from './x'; export const { a: b, c } = ns;`, errors: one('alias') },
    { code: `export const a = require('./x').a;`, errors: one('alias') },
    { code: `import { a } from './x'; const b = a; export { b as a };`, errors: one('alias') },
    { code: `import x from './x'; const y = x; export default y;`, errors: one('alias') },
    { code: `import { a as other } from './x'; export const a = other as unknown;`, errors: one('alias') },
    // Imports are hoisted: a constant may name one that is written after it.
    { code: `const b = a; export { b as a }; import { a } from './x';`, errors: one('alias') },
  ],
});

tester.run('no-index-file', rules['no-index-file'], {
  valid: [
    'src/a.ts',
    'src/index/a.ts',
    'src/myindex.ts',
    'src/index.test.ts',
    'src/index.stories.tsx',
    'src/index.d.ts',
    'src/Index.ts',
  ].map((filename) => ({ code: `export const a = 1;`, filename })),
  invalid: [
    'index.ts',
    'src/index.ts',
    'src/index.tsx',
    'src/index.mts',
    'src/index.cts',
    'src/index.js',
    'src/index.mjs',
    'src/index.cjs',
    'src/index.jsx',
    'C:\\repo\\src\\index.ts',
  ].map((filename) => ({ code: `export const a = 1;`, filename, errors: one('indexFile') })),
});

tester.run('no-package-root-import', rules['no-package-root-import'], {
  valid: [
    `import IconX from '@tabler/icons-react/icons/IconX';`,
    `import { Button } from 'react-aria-components/Button';`,
    `import { useToastState } from 'react-stately/useToastState';`,
    // An `import type` declaration is erased.
    `import type { TablerIcon } from '@tabler/icons-react';`,
    `import type * as Icons from '@tabler/icons-react';`,
    `import type RAC from 'react-aria-components';`,
    `import type { Key } from 'react-stately';`,
    `import type icons = require('@tabler/icons-react');`,
    `type Icon = import('@tabler/icons-react').TablerIcon;`,
    `const actual = await importOriginal<typeof import('react-aria')>();`,
    // Names a package publishes from its root alone.
    `import { RouterProvider } from 'react-aria-components';`,
    `import { RouterProvider } from 'react-aria';`,
    // An inline type name beside a root-only value: that value loads the root anyway.
    `import { RouterProvider, type Key } from 'react-aria-components';`,
    `import { RouterProvider as Router } from 'react-aria';`,
    `foo('react-aria'); vi.fn('react-aria');`,
    `import { a } from 'react';`,
    `import { buildServiceReadyRecord } from '@echovisionlab/geul-telemetry/system';`,
    `vi.mock('@echovisionlab/geul-telemetry/otel', () => ({}));`,
    `vi.mock('@echovisionlab/geul-telemetry/diagnostic-redaction/text', () => ({}));`,
    `import { ParticlesEngine } from '@echovisionlab/ionian/particlesEngine';`,
    `import { LayoutStack } from '@echovisionlab/design-system/core/Layout/Layout';`,
    `import { defineTheme } from '@echovisionlab/design-system/theme/validate';`,
    `vi.mock('@echovisionlab/design-system/core/Notification/notifications', () => ({}));`,
    // A module entry at the depth of a family entry is not a removed family.
    `import { fieldBindings } from '@echovisionlab/design-system/core/bindings';`,
    `vi.mock('@echovisionlab/design-system/core/control-context', () => ({}));`,
    `import { OverlayTriggerTarget } from '@echovisionlab/design-system/core/OverlayTriggerTarget';`,
    `import { tokens } from '@echovisionlab/design-system/tokens';`,
    `vi.mock(name, () => ({})); vi.mock(\`react-\${name}\`); require(name);`,
  ],
  invalid: [
    { code: `import { IconX } from '@tabler/icons-react';`, errors: one('root') },
    { code: `import { type TablerIcon, IconX } from '@tabler/icons-react';`, errors: one('root') },
    // An inline type name keeps the declaration, and under verbatimModuleSyntax the declaration loads the root.
    { code: `import { type TablerIcon } from '@tabler/icons-react';`, errors: one('inlineType') },
    { code: `import { type Key, type Selection } from 'react-stately';`, errors: one('inlineType') },
    { code: `import { type Key } from 'react-aria-components';`, errors: one('inlineType') },
    { code: `import {} from 'react-aria';`, errors: one('root') },
    { code: `import * as Icons from '@tabler/icons-react';`, errors: one('root') },
    { code: `import '@tabler/icons-react';`, errors: one('root') },
    {
      code: `import { RouterProvider, Button, type Key } from 'react-aria-components';`,
      errors: [
        {
          message:
            "'react-aria-components' is a barrel entry. Use react-aria-components/<Module> for 'Button'. " +
            'Only RouterProvider and `import type` declarations use it.',
        },
      ],
    },
    {
      code: `import { IconX as Close, IconPlus } from '@tabler/icons-react';`,
      errors: [
        {
          message:
            "'@tabler/icons-react' is a barrel entry. " +
            "Use @tabler/icons-react/icons/<IconName> (default export) for 'Close', 'IconPlus'.",
        },
      ],
    },
    { code: `import RAC from 'react-aria-components';`, errors: one('root') },
    { code: `import { useListState } from 'react-stately';`, errors: one('root') },
    { code: `import { RouterProvider } from 'react-stately';`, errors: one('root') },
    { code: `import icons = require('@tabler/icons-react');`, errors: one('root') },
    { code: `const icons = require('@tabler/icons-react');`, errors: one('root') },
    { code: `const icons = await import('@tabler/icons-react');`, errors: one('root') },
    { code: `vi.mock('@tabler/icons-react', () => ({}));`, errors: one('root') },
    { code: `vi.doMock('react-aria');`, errors: one('root') },
    { code: `const actual = await vi.importActual('react-aria-components');`, errors: one('root') },
    { code: `vi.unmock('react-stately'); vi.doUnmock('react-stately');`, errors: [...one('root'), ...one('root')] },
    { code: `const mocked = await vi.importMock('react-aria');`, errors: one('root') },
    { code: `vi.mock(import('@tabler/icons-react'), () => ({}));`, errors: one('root') },
    { code: 'vi.mock(`@tabler/icons-react`, () => ({}));', errors: one('root') },
    { code: `jest.mock('@tabler/icons-react');`, errors: one('root') },
    { code: `jest.doMock('react-aria');`, errors: one('root') },
    { code: `const actual = jest.requireActual('react-aria');`, errors: one('root') },
    { code: `const mocked = jest.requireMock('react-stately');`, errors: one('root') },
    // A mock of a removed entry of our own packages resolves to nothing and mocks nothing.
    { code: `vi.mock('@echovisionlab/geul-telemetry', () => ({}));`, errors: one('root') },
    { code: `vi.mock('@echovisionlab/geul-telemetry/diagnostic-redaction', () => ({}));`, errors: one('root') },
    { code: `const actual = await vi.importActual('@echovisionlab/geul-telemetry');`, errors: one('root') },
    { code: `import { failureCause } from '@echovisionlab/geul-telemetry/diagnostic-redaction';`, errors: one('root') },
    { code: `import { injectCorrelation } from '@echovisionlab/geul-telemetry';`, errors: one('root') },
    { code: `import { type SystemRecord } from '@echovisionlab/geul-telemetry';`, errors: one('inlineType') },
    { code: `import { ParticlesEngine } from '@echovisionlab/ionian';`, errors: one('root') },
    { code: `const ionian = await import('@echovisionlab/ionian');`, errors: one('root') },
    { code: `vi.mock('@echovisionlab/design-system/core', () => ({}));`, errors: one('root') },
    { code: `vi.mock('@echovisionlab/design-system/core/Notification', () => ({}));`, errors: one('root') },
    { code: `vi.mock('@echovisionlab/design-system/core/hooks', () => ({}));`, errors: one('root') },
    { code: `const actual = await vi.importActual('@echovisionlab/design-system/core/Carousel');`, errors: one('root') },
    { code: `import { defineTheme } from '@echovisionlab/design-system/theme';`, errors: one('root') },
    {
      code: `import { Button } from '@echovisionlab/design-system/core/Button';`,
      errors: [
        {
          message:
            "'@echovisionlab/design-system/core/Button' is a barrel entry. " +
            "Use @echovisionlab/design-system/core/Button/<Module> for 'Button'.",
        },
      ],
    },
  ],
});
