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
 */
export default tseslint.config(
    {
        ignores: [
            'node_modules/**',
            'test-results/**',
            'playwright-report/**',
            'tta-report/**',
            'reports/**',
            'allure-results/**',
            'logs/**',
        ],
    },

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
        rules: {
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
                        'assertOrderComplete',
                        'expectedErrorContains',
                        'waitForLoginButtonHidden',
                    ],
                },
            ],

            // Duplicate titles make the report ambiguous and the flaky diff useless.
            'playwright/no-identical-title': 'error',
        },
    },

    {
        // A demo that fails on purpose has nothing to assert - failing is the point.
        files: ['src/tests/aiTests/e2e-checkout-failure.spec.ts'],
        rules: {
            'playwright/expect-expect': 'off',
        },
    },
);
