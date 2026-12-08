// 28-11-2026

/**
 * Sign in as `error_user`, one of the accounts TTACart accepts.
 *
 * Login is the thing under test, so the test starts before authentication and
 * performs it as a visible step rather than asking for the `validLogin` fixture.
 * The login page also prints every accepted username and the shared password,
 * so each screenshot masks that panel.
 */

import { test } from '@fixtures/test-base';
import { credentials } from '@config/credentials';
import { visualStep } from '@utils/visualSteps';

const ERROR_USER = 'error_user';

test.describe('@P1 @Regression Login Feature', () => {

    test('should sign in as error_user and reach the inventory', async ({ page, loginPage, inventoryPage }) => {

        // The login page prints every accepted username and the shared password,
        // so screenshots of it have to mask that panel.
        const mask = [loginPage.credentialsPanel()];

        await visualStep(page, 'Login: open the TTACart login page', async () => {
            await loginPage.open();
        }, mask);

        await visualStep(page, `Login: sign in as ${ERROR_USER}`, async () => {
            await loginPage.loginAs(ERROR_USER, credentials.password);
        }, mask);

        await visualStep(page, 'Inventory: confirm the session is signed in', async () => {
            // `loginAs` only waits for the URL or the error box, so the inventory
            // actually loading is what proves the sign-in landed.
            await inventoryPage.assertLoaded();
        });
    });
});
