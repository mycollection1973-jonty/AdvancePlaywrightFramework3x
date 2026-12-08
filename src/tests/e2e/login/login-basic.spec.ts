// 08-12-2026

/**
 * TTACart login, one assertion per case.
 *
 * Each test opens the login page in `beforeEach`, submits once and checks one
 * outcome, so any of them can run alone or in any order.
 *
 * Two behaviours on this page are easy to assume wrong:
 *   - The username and password inputs are `required` and the form is not
 *     novalidate, so empty fields are blocked by the browser and never reach the
 *     server. No error box appears, so those cases assert "no error and still on
 *     login" rather than an error message.
 *   - `performance_glitch_user` takes about four seconds to land, which is too
 *     close to the default expect timeout for an atomic suite.
 */

import { test, expect } from '@fixtures/test-base';
import { credentials } from '@config/credentials';

const INVENTORY = /\/inventory/;

const NO_MATCH = 'Epic sadface: Username and password do not match any user in this service';
const LOCKED_OUT = 'Epic sadface: Sorry, this user has been locked out.';

test.describe('@P1 @Regression TTACart login', () => {

    test.beforeEach(async ({ loginPage }) => {
        await loginPage.open();
        await loginPage.assertLoaded();
    });

    test.describe('valid', () => {

        test('standard_user reaches the inventory', async ({ page, loginPage }) => {
            await loginPage.loginAs('standard_user', credentials.password);

            await expect(page).toHaveURL(INVENTORY);
        });

        test('problem_user reaches the inventory', async ({ page, loginPage }) => {
            await loginPage.loginAs('problem_user', credentials.password);

            await expect(page).toHaveURL(INVENTORY);
        });

        test('error_user reaches the inventory', async ({ page, loginPage }) => {
            await loginPage.loginAs('error_user', credentials.password);

            await expect(page).toHaveURL(INVENTORY);
        });

        test('visual_user reaches the inventory', async ({ page, loginPage }) => {
            await loginPage.loginAs('visual_user', credentials.password);

            await expect(page).toHaveURL(INVENTORY);
        });

        test('the login form is gone once signed in', async ({ loginPage }) => {
            await loginPage.loginAs('standard_user', credentials.password);

            await loginPage.waitForLoginButtonHidden();
        });
    });

    test.describe('invalid', () => {

        test('a wrong password is rejected', async ({ page, loginPage }) => {
            await loginPage.loginAs('standard_user', 'wrong_password');

            await loginPage.expectedErrorContains(NO_MATCH);
            await expect(page).not.toHaveURL(INVENTORY);
        });

        test('an unknown username is rejected', async ({ loginPage }) => {
            await loginPage.loginAs('no_such_user', credentials.password);

            await loginPage.expectedErrorContains(NO_MATCH);
        });

        test('the password is case sensitive', async ({ loginPage }) => {
            await loginPage.loginAs('standard_user', credentials.password.toUpperCase());

            await loginPage.expectedErrorContains(NO_MATCH);
        });

        test('locked_out_user is refused', async ({ loginPage }) => {
            await loginPage.loginAs('locked_out_user', credentials.password);

            await loginPage.expectedErrorContains(LOCKED_OUT);
        });

        // `loginAs` waits for inventory or an error box. An empty required field
        // produces neither, so these three use `attemptLogin` and then assert the
        // page did not move on.
        test('an empty username does not submit', async ({ page, loginPage }) => {
            await loginPage.attemptLogin('', credentials.password);

            await loginPage.assertNoError();
            await expect(page).not.toHaveURL(INVENTORY);
        });

        test('an empty password does not submit', async ({ page, loginPage }) => {
            await loginPage.attemptLogin('standard_user', '');

            await loginPage.assertNoError();
            await expect(page).not.toHaveURL(INVENTORY);
        });

        test('an empty form does not submit', async ({ page, loginPage }) => {
            await loginPage.submit();

            await loginPage.assertNoError();
            await expect(page).not.toHaveURL(INVENTORY);
        });
    });
});
