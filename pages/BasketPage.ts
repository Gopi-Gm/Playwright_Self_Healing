import { Page, Locator } from '@playwright/test';

export class BasketPage {
    private readonly page: Page;

    // Locators
    private readonly promoCodeInput: Locator;
    private readonly applyPromoButton: Locator;
    private readonly checkoutLink: Locator;
    private readonly mainRegion: Locator;
    private readonly tableRows: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.promoCodeInput = page.locator('#code');
        this.applyPromoButton = page.getByRole('button', { name: 'Apply' });
        this.checkoutLink = page.getByRole('link', { name: 'Checkout' });
        this.mainRegion = page.locator('main');
        this.tableRows = page.locator('table tbody tr');
    }

    /**
     * Navigates directly to the basket page and waits for totals
     */
    async goto(): Promise<void> {
        await this.page.goto('https://www.webdriveruniversity.com/apps/stackshop/basket.html');
        await this.waitForTotalsUpdated();
    }

    /**
     * Waits until basket totals finish updating
     */
    async waitForTotalsUpdated(): Promise<void> {
        await this.page.waitForFunction(() => {
            const t = document.querySelector('main')?.innerText || '';
            return !t.includes('Updating totals...') && !t.includes('Loading...');
        }, { timeout: 10000 });
    }

    /**
     * Updates quantity for a specific product row
     * @param productName - Product name in the row
     * @param quantity - New quantity value
     */
    async updateItemQuantity(productName: string, quantity: string): Promise<void> {
        const row = this.tableRows.filter({ hasText: productName });
        const input = row.locator('input[type="number"]');
        await input.fill(quantity);
        await input.dispatchEvent('change');
        await this.waitForTotalsUpdated();
    }

    /**
     * Removes a product from the basket
     * @param productName - Product name in the row
     */
    async removeItem(productName: string): Promise<void> {
        const row = this.tableRows.filter({ hasText: productName });
        await row.getByRole('button', { name: 'Remove' }).click();
        await this.waitForTotalsUpdated();
    }

    /**
     * Applies a promo code
     * @param code - Discount code string
     */
    async applyPromoCode(code: string): Promise<void> {
        await this.promoCodeInput.fill(code);
        await this.applyPromoButton.click();
        await this.waitForTotalsUpdated();
    }

    /**
     * Removes an applied promo code badge
     */
    async removePromoCode(): Promise<void> {
        await this.mainRegion.locator('button', { hasText: 'Remove' }).last().click();
        await this.waitForTotalsUpdated();
    }

    /**
     * Clicks Checkout link
     */
    async proceedToCheckout(): Promise<void> {
        await this.checkoutLink.click();
    }

    /**
     * Returns the full text of the basket main region
     * @returns Promise<string>
     */
    async getMainText(): Promise<string> {
        return await this.mainRegion.innerText();
    }

    /**
     * Returns the number of item rows in the basket table
     * @returns Promise<number>
     */
    async getItemCount(): Promise<number> {
        return await this.tableRows.count();
    }
}
