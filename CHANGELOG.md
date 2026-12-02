# Changelog

## [0.3.0](https://github.com/echovisionlab/ionian/compare/v0.2.2...v0.3.0) (2026-12-02)


### ⚠ BREAKING CHANGES

* the root entry `@echovisionlab/ionian`, dist/ionian.js, dist/ionian.iife.js and dist/index.d.ts are removed. Import each name from its module entry, for example `@echovisionlab/ionian/particlesEngine`.

### Features

* publish per-module entries and remove the barrels ([#29](https://github.com/echovisionlab/ionian/issues/29)) ([4b3ee7c](https://github.com/echovisionlab/ionian/commit/4b3ee7ca602b19b566e2805e65a0dce578ab80f1))

## [0.2.2](https://github.com/echovisionlab/ionian/compare/v0.2.1...v0.2.2) (2026-11-22)


### Bug Fixes

* **deps:** resolve source-map-js to 1.2.4 ([#26](https://github.com/echovisionlab/ionian/issues/26)) ([64a531f](https://github.com/echovisionlab/ionian/commit/64a531f19113e6786997d9fc0877d7da19f9892a))

## [0.2.1](https://github.com/echovisionlab/ionian/compare/v0.2.0...v0.2.1) (2026-11-21)


### Bug Fixes

* remove the bundled emitter peer and patch Vite ([#23](https://github.com/echovisionlab/ionian/issues/23)) ([2a926f2](https://github.com/echovisionlab/ionian/commit/2a926f2c3bf1b85e2c54afe339845e47f40c1275))

## [0.2.0](https://github.com/echovisionlab/ionian/compare/v0.1.6...v0.2.0) (2026-10-08)


### Features

* add independent per-axis pointer facing ([#19](https://github.com/echovisionlab/ionian/issues/19)) ([19607db](https://github.com/echovisionlab/ionian/commit/19607dbd006252dba71c9bd71875abd33108c46c))

## [0.1.6](https://github.com/echovisionlab/ionian/compare/v0.1.5...v0.1.6) (2026-10-05)


### Bug Fixes

* **deps:** refresh supported package toolchain ([#16](https://github.com/echovisionlab/ionian/issues/16)) ([1fe3635](https://github.com/echovisionlab/ionian/commit/1fe3635afccb07081f53a102aeaeab534b671aa3))

## [0.1.5](https://github.com/echovisionlab/ionian/compare/v0.1.4...v0.1.5) (2026-10-05)


### Bug Fixes

* make engine diagnostics opt in ([e6a5b84](https://github.com/echovisionlab/ionian/commit/e6a5b84905d92768ab7f446146dc1b90727c05cd))
* make engine diagnostics opt in ([092ce0b](https://github.com/echovisionlab/ionian/commit/092ce0b5b0530b4c7e8ca55c5f47a7abaeeae2d2))

## [0.1.4](https://github.com/echovisionlab/ionian/compare/v0.1.3...v0.1.4) (2026-10-05)


### Bug Fixes

* **deps:** support Three r186 and refresh tooling ([bab705d](https://github.com/echovisionlab/ionian/commit/bab705d8f873174c3afe57277da8ebad69b2ac5c))
* **deps:** support Three r186 and refresh tooling ([454eb26](https://github.com/echovisionlab/ionian/commit/454eb263d26b034ede9e3336324a5fc6fe86d079))

## [0.1.3](https://github.com/echovisionlab/ionian/compare/v0.1.2...v0.1.3) (2026-09-30)


### Bug Fixes

* **lifecycle:** prevent late asset and atlas resurrection ([#8](https://github.com/echovisionlab/ionian/issues/8)) ([abd369e](https://github.com/echovisionlab/ionian/commit/abd369e8f6b898535a1f83a91945464f390853ac))

## [0.1.2](https://github.com/echovisionlab/ionian/compare/v0.1.1...v0.1.2) (2026-09-08)


### Bug Fixes

* **ci:** preserve generated release manifest formatting ([#6](https://github.com/echovisionlab/ionian/issues/6)) ([cbab88b](https://github.com/echovisionlab/ionian/commit/cbab88b5077d4b3d5941e4f7ce29dbd03b60a1ea))

## [0.1.1](https://github.com/echovisionlab/ionian/compare/v0.1.0...v0.1.1) (2026-09-02)


### Bug Fixes

* include type declarations in package ([#1](https://github.com/echovisionlab/ionian/issues/1)) ([b5eeb97](https://github.com/echovisionlab/ionian/commit/b5eeb976c277aead599cc5d519263f484e65e95d))

## 0.1.0 (initial public release)

History-free publication of the Ionian Three.js particle morphing engine under
the `@echovisionlab/ionian` package name.
