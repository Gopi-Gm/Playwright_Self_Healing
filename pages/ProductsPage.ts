import { Page, Locator } from '@playwright/test';

export class ProductsPage {
    private readonly page: Page;

    // Locators
    private readonly searchInput: Locator;
    private readonly categorySelect: Locator;
    private readonly searchButton: Locator;
    private readonly productArticles: Locator;
    private readonly productsRegion: Locator;
    private readonly loginLink: Locator;
    private readonly ordersLink: Locator;
    private readonly basketLink: Locator;
    private readonly logoutButton: Locator;
    private readonly resetPracticeDataButton: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators with accessible roles and labels
        this.searchInput = page.getByLabel('Search products');
        this.categorySelect = page.getByLabel('Category');
        this.searchButton = page.getByRole('button', { name: 'Search' });
        this.productArticles = page.locator('article');
        this.productsRegion = page.getByRole('region', { name: 'Products' });
        this.loginLink = page.getByRole('link', { name: 'Log in' });
        this.ordersLink = page.getByRole('link', { name: 'My orders' });
        this.basketLink = page.locator('nav a[href*="basket"]');
        this.logoutButton = page.getByRole('button', { name: /Log out/i });
        this.resetPracticeDataButton = page.getByRole('button', { name: 'Reset practice data' });
    }

    /**
     * Waits until the products list finishes loading
     */
    async waitForProductsLoaded(): Promise<void> {
        await this.page.waitForFunction(
            () => !document.body.innerText.includes('Loading products...'),
            { timeout: 10000 }
        );
    }

    /**
     * Searches products by keyword and optional category
     * @param query - Search query text
     * @param category - Category option label (default 'All')
     */
    async searchProducts(query: string, category = 'All'): Promise<void> {
        await this.categorySelect.selectOption(category);
        await this.searchInput.fill(query);
        await this.searchButton.click();
        await this.waitForProductsLoaded();
    }

    /**
     * Filters products by category
     * @param category - Category option label
     */
    async filterByCategory(category: string): Promise<void> {
        await this.categorySelect.selectOption(category);
        await this.searchButton.click();
        await this.waitForProductsLoaded();
    }

    /**
     * Returns all displayed product titles
     * @returns Promise<string[]> - Array of product headings
     */
    async getDisplayedProductTitles(): Promise<string[]> {
        return await this.productArticles.locator('h2').allTextContents();
    }

    /**
     * Returns the inner text of the products region
     * @returns Promise<string> - Products region text
     */
    async getProductsRegionText(): Promise<string> {
        return await this.productsRegion.innerText();
    }

    /**
     * Adds a product to the basket from its catalog card
     * @param productName - Exact product name
     */
    async addProductToBasket(productName: string): Promise<void> {
        const card = this.productArticles.filter({ hasText: productName });
        await card.getByRole('button', { name: 'Add to basket' }).click();
    }

    /**
     * Opens a product detail page by clicking its heading link
     * @param productName - Exact product name
     */
    async openProduct(productName: string): Promise<void> {
        await this.productArticles.getByRole('link', { name: productName }).click();
    }

    /**
     * Navigates to the Log in page
     */
    async goToLogin(): Promise<void> {
        await this.loginLink.click();
    }

    /**
     * Navigates to My orders
     */
    async goToOrders(): Promise<void> {
        await this.ordersLink.click();
    }

    /**
     * Navigates to the Basket page
     */
    async goToBasket(): Promise<void> {
        await this.basketLink.click();
    }

    /**
     * Returns the basket link text (e.g. "Basket (2)")
     * @returns Promise<string>
     */
    async getBasketNavText(): Promise<string> {
        return await this.basketLink.innerText();
    }

    /**
     * Returns the logout button text if visible
     * @returns Promise<string>
     */
    async getLogoutButtonText(): Promise<string> {
        return await this.logoutButton.innerText();
    }

    /**
     * Clicks the Log out button
     */
    async logout(): Promise<void> {
        await this.logoutButton.click();
    }

    /**
     * Checks whether the Log in link is visible (logged-out state)
     * @returns Promise<boolean>
     */
    async isLoggedOut(): Promise<boolean> {
        try {
            return await this.loginLink.isVisible();
        } catch (error) {
            console.log(`Error checking logged-out state: ${error}`);
            return false;
        }
    }

    /**
     * Clicks Reset practice data and accepts the confirmation dialog
     */
    async resetPracticeData(): Promise<void> {
        this.page.once('dialog', async (dialog) => {
            await dialog.accept();
        });
        await this.resetPracticeDataButton.click();
        await this.page.waitForURL(/index\.html/);
    }
}
