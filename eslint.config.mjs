import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

/**
 * ESLint for the Playwright suite.
 *
 * `eslint-plugin-playwright` catches the things a plain TypeScript lint cannot:
 * a missing `await`, a raw `waitForTimeout` instead of waiting on the locator,
 * a test with no assertion, a focus leaking into a run. Its recommended preset
 * is the baseline; the overrides below are the rules this framework needs
 * stricter than the preset ships them.
 *
 * The rule set and ignore list are exported so `eslint.demo.config.mjs` can
 * reuse them without a second copy.
 */

export const baseIgnores = [
    'node_modules/**',
    'test-results/**',
    'playwright-report/**',
    'tta-report/**',
    'reports/**',
    'allure-results/**',
    'logs/**',
];

/** Rules the framework relies on, stricter than the plugin's own preset. */
export const playwrightRules = {
    // A hard sleep is the flakiest thing a spec can do, and this suite
    // asserts on the page objects instead.
    'playwright/no-wait-for-timeout': 'error',

    // A test that can never fail is worse than no test. The page objects
    // already assert, so their helpers count as assertions too.
    'playwright/expect-expect': [
        'error',
        {
            assertFunctionNames: [
                'assertLoaded',
                'assertNoError',
                'assertOrderComplete',
                'expectedErrorContains',
                'waitForLoginButtonHidden',
            ],
        },
    ],

    // Duplicate titles make the report ambiguous and the flaky diff useless.
    'playwright/no-identical-title': 'error',
};

/** The deliberately broken lint demo, excluded from the repo-wide run. */
export const demoSpec = 'src/tests/e2e/e2e-checkout-eslint-error.spec.ts';

export default tseslint.config(
    // The demo spec is left out of the repo-wide run on purpose: it is broken by
    // design. `npm run lint:demo` lints it through eslint.demo.config.mjs.
    { ignores: [...baseIgnores, demoSpec] },

    js.configs.recommended,
    ...tseslint.configs.recommended,

    {
        rules: {
            // `_result`, `_useAi`: an ignored parameter is intentional, not dead code.
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        },
    },

    {
        files: ['src/tests/**/*.ts'],
        extends: [playwright.configs['flat/recommended']],
        rules: playwrightRules,
    },

    {
        // The AI Verdict demo fails on purpose, so it has nothing to assert.
        files: ['src/tests/aiTests/e2e-checkout-failure.spec.ts'],
        rules: {
            'playwright/expect-expect': 'off',
        },
    },
);
