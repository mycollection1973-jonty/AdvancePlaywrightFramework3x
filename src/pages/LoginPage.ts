// 15-10-2026  first it was copied fromm PWFundamentals but change it to BasePage on 22-10
// 22-10-2026

//Login

import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * TTACart login screen.
 *
 *   const login = new LoginPage(page);
 *   await login.open();
 *   await login.loginAs('standard_user', 'tta_secret');
 */

export class LoginPage extends BasePage {

    static readonly PATH = '/playwright/ttacart/index.html';

    private readonly usernameInput : Locator;
    private readonly passwordInput : Locator;
    private readonly loginButton : Locator;
    private readonly errorBox : Locator;
    private readonly credentialsHint : Locator;

    constructor( page : Page )
    {
        super( page, 'LoginPage');
        this.usernameInput = page.locator('[data-test="username"]');
        this.passwordInput = page.locator('[data-test="password"]');
        this.loginButton = page.locator('[data-test="login-button"]');
        this.errorBox = page.locator('[data-test="error"]');
        // The whole hint panel. `[data-test="login-credentials"]` is only the
        // username <p>; the password sits in the surrounding .login-hint box.
        this.credentialsHint = page.locator('.login-hint');
    }

    async open() : Promise<void> 
    {
        this.log.info("Open Login Page");
        await this.goto(LoginPage.PATH);
    }

    async assertLoaded() : Promise<void> {
        await expect(this.loginButton).toBeVisible();
    }

    /** Clicks Login without filling anything in. */
    async submit() : Promise<void> {
        await this.el.click(this.loginButton);
    }

    /**
     * Fills and clicks without waiting for an outcome. Required fields block the
     * submit in the browser, so neither inventory nor an error box appears.
     */
    async attemptLogin(username : string, password : string) : Promise<void> {
        await this.el.fill(this.usernameInput, username);
        await this.el.fill(this.passwordInput, password);
        await this.el.click(this.loginButton);
    }

    async loginAs(username : string, password : string) : Promise<void> {
        this.log.info(`loginAs ${username}`);
        await this.el.fill(this.usernameInput, username);
        await this.el.fill(this.passwordInput, password);
        await this.el.click(this.loginButton);
        await expect.poll(async() => (
            this.page.url().includes('/inventory') || await this.errorBox.isVisible()
        )).toBe(true);
    }
    
    async waitForLoginButtonHidden() : Promise<void> {
        await this.el.waitForHidden(this.loginButton);
    }

    /** The panel that prints the accepted usernames and the shared password. */
    credentialsPanel() : Locator {
        return this.credentialsHint;
    }

    async expectedErrorContains(text : string) : Promise<void> {
        await expect(this.errorBox).toBeVisible();
        await expect(this.errorBox).toContainText(text);
    }

    async assertNoError() : Promise<void> {
        await expect(this.errorBox).toBeHidden();
    }


}