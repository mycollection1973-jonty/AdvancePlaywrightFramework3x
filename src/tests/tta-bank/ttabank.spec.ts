// 12-11-2026

import { test, expect } from '@playwright/test';
import { DataGenerator } from '@utils/DataGenerator';

const BANK_EMAIL = process.env.TTA_BANK_EMAIL ?? 'priya.tester@ttabank.in';

const URL = "https://app.thetestingacademy.com/playwright/tta-bank/";

test.describe('Check the TTA Bank wbesite' , () => {

    test.beforeEach('Check the URL ', async({ page}) => {
        await page.goto(URL);
    });

    test('Check the TTA Bank passbook transactions', async({ page}) => {
        await page.locator('#loginEmail').fill('priya.tester@ttabank.in');
        await page.getByTestId('login-password').fill('Test@1234');
        await page.locator('#loginSubmit').click();

        let balance = await page.getByTestId('balance-amount');
        let amtText = await balance.innerText();
        console.log('Available Balance:', amtText);
        await expect(amtText).toBe('₹50,000');

        let amount = await page.locator('.tx-amt.credit');
        await expect(amount).toHaveText('+₹50,000');

        const sendmoney = await page.getByRole('link', {name : 'Send money'}).nth(1);
        await sendmoney.click();

        const person = await page.getByRole('option', {name : 'Pay Meera Iyer'});
        await person.click();

        await page.getByLabel('Amount in rupees').fill('5000');

        await page.getByLabel('Expense category').selectOption('Travel');

        const note = await DataGenerator.notes();
        await page.getByPlaceholder('e.g. Dinner split').fill(note);

        await page.getByRole('button', { name : 'Review transfer' }).click();

        const confirmUpmessage = await page.getByRole('dialog', { name : 'Confirm transfer'});
        await expect(confirmUpmessage).toContainText('Meera Iyer');
        await expect(confirmUpmessage).toContainText('meera.iyer@ttabank');
        await expect(confirmUpmessage).toContainText('₹5,000');
        await expect(confirmUpmessage).toContainText('Travel');

        await page.getByTestId('confirm-send').click();

        await page.getByRole('link', {name : 'Dashboard'}).click();

        amtText = await balance.innerText();
        console.log('Available Balance:', amtText);
        await expect(amtText).toBe('₹45,000');

        let datatable = await page.getByTestId('txn-row').nth(0).innerText();
        console.log(datatable);
        await expect(datatable).toContain('-₹5,000');
        
        await page.pause();

        
    })

})