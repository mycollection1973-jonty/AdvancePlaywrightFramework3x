// 12-11-2026

import { test, expect } from '@playwright/test';
import { DataGenerator } from '@utils/DataGenerator';

const URL = "https://app.thetestingacademy.com/playwright/tta-bank/";

test.describe('Check the TTA Bank wbesite' , () => {

    test.beforeEach('Check the URL ', async({ page}) => {
        await page.goto(URL);
    });

    test('Check the TTA Bank passbook transactions', async({ page}) => {
        await page.locator('#loginEmail').fill('priya.tester@ttabank.in');
        await page.getByTestId('login-password').fill('Test@1234');
        await page.locator('#loginSubmit').click();

        const balance = page.getByTestId('balance-amount');
        await expect(balance).toHaveText('₹50,000');

        const amount = page.locator('.tx-amt.credit');
        await expect(amount).toHaveText('+₹50,000');

        const sendmoney = page.getByRole('link', {name : 'Send money'}).nth(1);
        await sendmoney.click();

        const person = page.getByRole('option', {name : 'Pay Meera Iyer'});
        await person.click();

        await page.getByLabel('Amount in rupees').fill('5000');

        await page.getByLabel('Expense category').selectOption('Travel');

        const note = await DataGenerator.notes();
        await page.getByPlaceholder('e.g. Dinner split').fill(note);

        await page.getByRole('button', { name : 'Review transfer' }).click();

        const confirmUpmessage = page.getByRole('dialog', { name : 'Confirm transfer'});
        await expect(confirmUpmessage).toContainText('Meera Iyer');
        await expect(confirmUpmessage).toContainText('meera.iyer@ttabank');
        await expect(confirmUpmessage).toContainText('₹5,000');
        await expect(confirmUpmessage).toContainText('Travel');

        await page.getByTestId('confirm-send').click();

        await page.getByRole('link', {name : 'Dashboard'}).click();

        await expect(balance).toHaveText('₹45,000');

        const datatable = page.getByTestId('txn-row').nth(0);
        await expect(datatable).toContainText('-₹5,000');

        await page.pause();
    })

})