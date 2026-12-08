// 28-11-2026

/**
 * DELIBERATELY BROKEN — a showcase for ESLint, not a real test.
 *
 * Every step below trips a different `eslint-plugin-playwright` rule, so the
 * lint output doubles as documentation of what the plugin catches. Do NOT
 * "fix" the findings; fixing them deletes the demo.
 *
 * Lint just this file (it is excluded from `eslint .` on purpose):
 *   npm run lint:demo
 *
 * Keep it out of a test run:
 *   npx playwright test --grep-invert "eslint demo"
 */

import { test, expect } from '@fixtures/test-base';
import { DataGenerator } from '@utils/DataGenerator';

// First product card on the TTACart inventory page.
const FIRST_ITEM_ID = 'test-allthethings-tshirt-red';

test.describe('@P0 @Regression E2E @Checkout eslint demo', () => {

    test('shows the rules a checkout spec can break', async ({
        page,
        validLogin,
        inventoryPage,
        cartPage,
    }) => {
        void validLogin;

        // playwright/no-wait-for-timeout — a hard sleep is the flakiest thing a
        // spec can do; wait on the locator instead.
       // /* eslint-disable */
        await page.waitForTimeout(3000);
       // /* eslint-enable */
        await inventoryPage.open();
        await inventoryPage.addToCart(FIRST_ITEM_ID);
        await cartPage.open();

        // playwright/prefer-web-first-assertions — innerText() + toBe() has a
        // built-in replacement that retries.
        const rowText = await page.locator('[data-test="cart-row"]').innerText();
        await expect(rowText).toBe('1');

        // playwright/no-useless-await + playwright/no-unused-locators — a Locator
        // is not a promise, and this one is never used.
        const removeButton = await page.locator(`[data-test="remove-${FIRST_ITEM_ID}"]`);

        // playwright/no-force-option — force: true hides the real failure.
        await page.locator(`[data-test="remove-${FIRST_ITEM_ID}"]`).click({ force: true });

        // playwright/no-element-handle — the old ElementHandle API instead of
        // page.locator() (prefer-locator, which says the same, is not enabled by
        // the recommended preset).
        const handle = await page.$('.cart_item');
        await handle?.click();

        // playwright/prefer-to-have-length — assert on the count, not on length.
        const rows = await page.$$('[data-test="cart-row"]');
        await expect(rows.length).toBe(1);

        // playwright/no-page-pause — would hang a CI run forever.
        await page.pause();

        // @typescript-eslint/no-explicit-any and @typescript-eslint/no-unused-vars
        // — a plain TypeScript lint catches these.
        let customer: any = DataGenerator.checkoutCustomer();
        const unusedCustomer = DataGenerator.checkoutCustomer();
        void unusedCustomer;
        customer = { ...customer, postalCode: '10001' };
        void customer;
    });

    test('demonstrates playwright/expect-expect', async ({ inventoryPage }) => {
        // No assertion anywhere in this test, so it can never fail.
        await inventoryPage.open();
        await inventoryPage.addToCart(FIRST_ITEM_ID);
    });
});
