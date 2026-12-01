import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import { barrelBan } from './eslint-rules/barrel-ban.mjs';

export default defineConfig(
  tseslint.configs.recommended,
  {
    ignores: ['**/*.{mjs,cjs,js,d.ts,d.mts}', 'coverage', 'dist'],
  },
  barrelBan,
);
