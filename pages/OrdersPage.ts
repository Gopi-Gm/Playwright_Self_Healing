import { Page, Locator } from '@playwright/test';

export class OrdersPage {
    private readonly page: Page;

    // Locators
    private readonly mainRegion: Locator;
    private readonly orderArticles: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.mainRegion = page.locator('main');
        this.orderArticles = page.locator('article');
    }

    /**
     * Navigates directly to orders.html and waits for orders to load
     */
    async goto(): Promise<void> {
        await this.page.goto('https://www.webdriveruniversity.com/apps/stackshop/orders.html');
        await this.waitForLoaded();
    }

    /**
     * Waits until orders finish loading
     */
    async waitForLoaded(): Promise<void> {
        await this.page.waitForFunction(
            () => !(document.querySelector('main')?.innerText || '').includes('Loading your orders...'),
            { timeout: 10000 }
        );
    }

    /**
     * Clicks Cancel order for a specific order ID and accepts or dismisses the confirm dialog
     * @param orderId - Order ID (e.g. 'SS-1003')
     * @param accept - true to accept, false to dismiss
     */
    async cancelOrder(orderId: string, accept = true): Promise<void> {
        const orderCard = this.orderArticles.filter({ hasText: orderId });
        this.page.once('dialog', async (dialog) => {
            if (accept) {
                await dialog.accept();
            } else {
                await dialog.dismiss();
            }
        });
        await orderCard.getByRole('button', { name: 'Cancel order' }).click();
        await this.waitForLoaded();
    }

    /**
     * Returns the text of a specific order card
     * @param orderId - Order ID
     * @returns Promise<string>
     */
    async getOrderCardText(orderId: string): Promise<string> {
        return await this.orderArticles.filter({ hasText: orderId }).innerText();
    }

    /**
     * Returns main region text
     * @returns Promise<string>
     */
    async getMainText(): Promise<string> {
        return await this.mainRegion.innerText();
    }
}
