import { Page, Locator } from '@playwright/test';

export class ConfirmationPage {
    private readonly page: Page;

    // Locators
    private readonly mainRegion: Locator;
    private readonly viewOrdersLink: Locator;
    private readonly keepShoppingLink: Locator;
    private readonly basketLink: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.mainRegion = page.locator('main');
        this.viewOrdersLink = page.getByRole('link', { name: 'View my orders' });
        this.keepShoppingLink = page.getByRole('link', { name: 'Keep shopping' });
        this.basketLink = page.locator('nav a[href*="basket"]');
    }

    /**
     * Waits until the order confirmation details are rendered
     */
    async waitForLoaded(): Promise<void> {
        await this.page.waitForFunction(
            () => {
                const t = document.querySelector('main')?.innerText || '';
                return t.includes('SS-') && t.includes('Card ending');
            },
            { timeout: 10000 }
        );
    }

    /**
     * Returns main region text
     * @returns Promise<string>
     */
    async getMainText(): Promise<string> {
        return await this.mainRegion.innerText();
    }

    /**
     * Returns basket nav link text
     * @returns Promise<string>
     */
    async getBasketNavText(): Promise<string> {
        return await this.basketLink.innerText();
    }

    /**
     * Clicks View my orders
     */
    async goToOrders(): Promise<void> {
        await this.viewOrdersLink.click();
    }

    /**
     * Clicks Keep shopping
     */
    async keepShopping(): Promise<void> {
        await this.keepShoppingLink.click();
    }
}
