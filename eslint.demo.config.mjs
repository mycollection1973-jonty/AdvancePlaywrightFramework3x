import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';
import { baseIgnores, playwrightRules } from './eslint.config.mjs';

/**
 * Lints the deliberately broken demo in src/tests/e2e/e2e-checkout-eslint-error.spec.ts.
 *
 * Same preset and overrides as eslint.config.mjs; the only difference is that
 * the demo is not ignored, so its violations show up instead of being skipped.
 *
 *   npm run lint:demo
 */
export default tseslint.config(
    { ignores: baseIgnores },

    js.configs.recommended,
    ...tseslint.configs.recommended,

    {
        files: ['src/tests/**/*.ts'],
        extends: [playwright.configs['flat/recommended']],
        rules: playwrightRules,
    },
);