import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ionian-pack-smoke-'));
const consumerDir = path.join(tmpDir, 'consumer');
const sourcePackage = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
const exportedSubpaths = Object.keys(sourcePackage.exports);
const specifiers = exportedSubpaths.map((subpath) => `${sourcePackage.name}/${subpath.slice('./'.length)}`);

try {
  execFileSync('pnpm', ['pack', '--pack-destination', tmpDir], {
    cwd: repoRoot,
    stdio: 'pipe',
  });

  const tarball = fs.readdirSync(tmpDir).find((entry) => entry.endsWith('.tgz'));
  if (!tarball) {
    throw new Error('pnpm pack did not create a tarball');
  }

  const tarballPath = path.join(tmpDir, tarball);
  const archiveEntries = execFileSync('tar', ['-tzf', tarballPath], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
  const requiredEntries = [
    'package/CHANGELOG.md',
    'package/LICENSE.md',
    'package/README.md',
    'package/THIRD_PARTY_LICENSES/',
    'package/THIRD_PARTY_NOTICES.md',
  ];
  for (const requiredEntry of requiredEntries) {
    if (!archiveEntries.some((entry) => entry === requiredEntry || entry.startsWith(requiredEntry))) {
      throw new Error(`package tarball is missing ${requiredEntry}`);
    }
  }
  for (const subpath of exportedSubpaths) {
    for (const target of Object.values(sourcePackage.exports[subpath])) {
      if (!archiveEntries.includes(path.posix.join('package', target))) {
        throw new Error(`package tarball is missing ${target}, the target of exports["${subpath}"]`);
      }
    }
  }
  const indexFile = archiveEntries.find((entry) => /(?:^|\/)index\.(?:d\.)?[cm]?[jt]s$/.test(entry));
  if (indexFile) {
    throw new Error(`package tarball contains an index file: ${indexFile}`);
  }

  const packedPackage = JSON.parse(
    execFileSync('tar', ['-xOf', tarballPath, 'package/package.json'], {
      encoding: 'utf8',
    }),
  );
  if (packedPackage.name !== sourcePackage.name || packedPackage.version !== sourcePackage.version) {
    throw new Error(`unexpected package identity: ${packedPackage.name}@${packedPackage.version}`);
  }
  if (packedPackage.license !== sourcePackage.license) {
    throw new Error(`unexpected package license: ${packedPackage.license}`);
  }

  if (Object.hasOwn(packedPackage.peerDependencies ?? {}, 'mitt')) {
    throw new Error('The bundled event emitter must not require a consumer peer');
  }

  fs.mkdirSync(consumerDir);
  fs.writeFileSync(
    path.join(consumerDir, 'package.json'),
    JSON.stringify(
      {
        name: 'ionian-package-smoke',
        private: true,
        type: 'module',
      },
      null,
      2,
    ),
  );

  execFileSync(
    'npm',
    [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--silent',
      tarballPath,
      'three@0.186.1',
      '@types/three@0.186.0',
      'three-stdlib@2.36.1',
      'typescript@7.0.2',
    ],
    {
      cwd: consumerDir,
      stdio: 'inherit',
    },
  );

  fs.writeFileSync(
    path.join(consumerDir, 'smoke.mjs'),
    `
import { ParticlesEngine } from '@echovisionlab/ionian/particlesEngine';
import { resolveSequenceInterpolation } from '@echovisionlab/ionian/textureSequence';

for (const specifier of ${JSON.stringify(specifiers)}) {
  await import(specifier);
}
const rootImport = await import('@echovisionlab/ionian').then(
  () => 'resolved',
  (error) => error.code,
);
if (rootImport !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') {
  throw new Error('The package root must not be an entry, but importing it gave: ' + rootImport);
}

if (typeof ParticlesEngine !== 'function') {
  throw new Error('ParticlesEngine export is not a constructor');
}
for (const method of ['setPointerFacing', 'setPointerFacingPosition', 'getPointerFacingOptions']) {
  if (typeof ParticlesEngine.prototype[method] !== 'function') {
    throw new Error('ParticlesEngine is missing ' + method);
  }
}

const interpolation = resolveSequenceInterpolation(0.5, 3);
if (interpolation.indexA !== 1 || interpolation.indexB !== 2 || interpolation.localProgress !== 0) {
  throw new Error('resolveSequenceInterpolation returned an unexpected value');
}
`,
  );
  execFileSync('node', ['smoke.mjs'], { cwd: consumerDir, stdio: 'inherit' });

  fs.writeFileSync(
    path.join(consumerDir, 'smoke.ts'),
    `
import type { Events } from '@echovisionlab/ionian/events/events';
import { ParticlesEngine, type ParticlesEngineParameters } from '@echovisionlab/ionian/particlesEngine';
import type { PointerFacingOptions, PointerFacingPosition } from '@echovisionlab/ionian/pointerFacing';
import { resolveSequenceInterpolation } from '@echovisionlab/ionian/textureSequence';
import type { TextureSequence } from '@echovisionlab/ionian/types/engine';

const facing = {
  enabled: true,
  strength: { x: 0.5, y: 1, z: 0.2 },
  response: { x: 5, y: 8, z: 3 },
  maxAngle: { x: 0.4, y: 0.5, z: 0.1 },
} satisfies PointerFacingOptions;
const pointer = { x: 0.6, y: 0.2, z: -0.4 } satisfies PointerFacingPosition;
function configure(engine: ParticlesEngine) {
  engine.setPointerFacing(facing);
  engine.setPointerFacing({ strength: 0.5, response: 8 });
  engine.setPointerFacingPosition(pointer);
  engine.setPointerFacingPosition(null);
  engine.getPointerFacingOptions()?.enabled.valueOf();
  engine.eventEmitter.on('invalidRequest', onInvalidRequest);
}
const onInvalidRequest = (payload: Events['invalidRequest']) => payload.message.length;

const sequence: TextureSequence = [
  { type: 'color', value: '#ffffff' },
  { type: 'matcap', id: 'warm' },
];

const params = {
  textureSize: 128,
  scene: undefined as never,
  renderer: undefined as never,
  dracoDecoderPath: '/draco/',
  pointerFacing: facing,
} satisfies ParticlesEngineParameters;

resolveSequenceInterpolation(0.5, sequence.length);
params.textureSize.toFixed();
`,
  );
  // The declarations must resolve for a bundler and for Node's own resolution, which needs file extensions.
  for (const [module, moduleResolution] of [
    ['ESNext', 'Bundler'],
    ['NodeNext', 'NodeNext'],
  ]) {
    fs.writeFileSync(
      path.join(consumerDir, 'tsconfig.json'),
      JSON.stringify(
        {
          compilerOptions: {
            target: 'ESNext',
            module,
            moduleResolution,
            strict: true,
            skipLibCheck: false,
            noEmit: true,
          },
          include: ['smoke.ts'],
        },
        null,
        2,
      ),
    );
    execFileSync(path.join(consumerDir, 'node_modules/.bin/tsc'), ['--noEmit'], {
      cwd: consumerDir,
      stdio: 'inherit',
    });
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
