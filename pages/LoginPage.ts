import { Page, Locator } from '@playwright/test';

export class LoginPage {
    private readonly page: Page;

    // Locators
    private readonly emailInput: Locator;
    private readonly passwordInput: Locator;
    private readonly loginButton: Locator;
    private readonly alertMessage: Locator;
    private readonly mainRegion: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.emailInput = page.getByLabel('Email');
        this.passwordInput = page.getByLabel('Password');
        this.loginButton = page.getByRole('button', { name: 'Log in' });
        this.alertMessage = page.getByRole('alert');
        this.mainRegion = page.locator('main');
    }

    /**
     * Navigates directly to the login page with optional query string
     * @param query - Optional query string (e.g. '?next=orders.html')
     */
    async goto(query = ''): Promise<void> {
        await this.page.goto(`https://www.webdriveruniversity.com/apps/stackshop/login.html${query}`);
    }

    /**
     * Logs in with email and password
     * @param email - User email
     * @param password - User password
     */
    async login(email: string, password: string): Promise<void> {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.loginButton.click();
    }

    /**
     * Returns the alert banner text
     * @returns Promise<string>
     */
    async getAlertText(): Promise<string> {
        return await this.alertMessage.innerText();
    }

    /**
     * Returns the main region text including inline field validation errors
     * @returns Promise<string>
     */
    async getMainText(): Promise<string> {
        return await this.mainRegion.innerText();
    }

    /**
     * Checks whether the login heading is visible
     * @returns Promise<boolean>
     */
    async isLoginPageExists(): Promise<boolean> {
        try {
            return await this.page.getByRole('heading', { name: 'Log in' }).isVisible();
        } catch (error) {
            console.log(`Error checking login page: ${error}`);
            return false;
        }
    }
}
