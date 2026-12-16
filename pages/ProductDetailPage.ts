import { Page, Locator } from '@playwright/test';

export class ProductDetailPage {
    private readonly page: Page;

    // Locators
    private readonly quantityInput: Locator;
    private readonly addToBasketButton: Locator;
    private readonly mainRegion: Locator;
    private readonly backToProductsLink: Locator;
    private readonly basketLink: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.quantityInput = page.locator('#qty');
        this.addToBasketButton = page.getByRole('button', { name: 'Add to basket' });
        this.mainRegion = page.locator('main');
        this.backToProductsLink = page.getByRole('link', { name: 'Back to products' });
        this.basketLink = page.locator('nav a[href*="basket"]');
    }

    /**
     * Navigates directly to a product detail page
     * @param id - Product ID (or empty string for missing ID)
     */
    async goto(id: string): Promise<void> {
        const url = id
            ? `https://www.webdriveruniversity.com/apps/stackshop/product.html?id=${id}`
            : 'https://www.webdriveruniversity.com/apps/stackshop/product.html';
        await this.page.goto(url);
        await this.waitForLoaded();
    }

    /**
     * Waits until the product details finish loading
     */
    async waitForLoaded(): Promise<void> {
        await this.page.waitForFunction(() => {
            const t = document.querySelector('main')?.innerText || '';
            return t.length > 0 && !t.startsWith('Loading...');
        }, { timeout: 10000 });
    }

    /**
     * Sets quantity and clicks Add to basket
     * @param quantity - Quantity string
     */
    async addQuantityToBasket(quantity: string): Promise<void> {
        await this.quantityInput.fill(quantity);
        await this.addToBasketButton.click();
    }

    /**
     * Returns whether quantity input is visible (false for out-of-stock/invalid)
     * @returns Promise<boolean>
     */
    async isQuantityInputVisible(): Promise<boolean> {
        return await this.quantityInput.isVisible();
    }

    /**
     * Returns whether Add to basket button is visible
     * @returns Promise<boolean>
     */
    async isAddToBasketVisible(): Promise<boolean> {
        return await this.addToBasketButton.isVisible();
    }

    /**
     * Returns the main region text
     * @returns Promise<string>
     */
    async getMainText(): Promise<string> {
        return await this.mainRegion.innerText();
    }

    /**
     * Returns the basket link text in the navigation bar
     * @returns Promise<string>
     */
    async getBasketNavText(): Promise<string> {
        return await this.basketLink.innerText();
    }

    /**
     * Clicks Back to products
     */
    async goBackToProducts(): Promise<void> {
        await this.backToProductsLink.click();
    }
}
