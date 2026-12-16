import { Page, Locator } from '@playwright/test';

export class PaymentPage {
    private readonly page: Page;

    // Locators
    private readonly cardNameInput: Locator;
    private readonly cardNumberInput: Locator;
    private readonly cardExpiryInput: Locator;
    private readonly cardCvvInput: Locator;
    private readonly placeOrderButton: Locator;
    private readonly mainRegion: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.cardNameInput = page.locator('#card-name');
        this.cardNumberInput = page.locator('#card-number');
        this.cardExpiryInput = page.locator('#card-expiry');
        this.cardCvvInput = page.locator('#card-cvv');
        this.placeOrderButton = page.getByRole('button', { name: 'Place order' });
        this.mainRegion = page.locator('main');
    }

    /**
     * Waits until payment submission or loading completes
     */
    async waitForReady(): Promise<void> {
        await this.page.waitForFunction(() => {
            const t = document.querySelector('main')?.innerText || '';
            return !t.includes('Loading...') && !t.includes('Placing order...');
        }, { timeout: 10000 });
    }

    /**
     * Fills card payment fields
     * @param card - Card details object
     */
    async fillCardDetails(card: {
        name: string;
        number: string;
        expiry: string;
        cvv: string;
    }): Promise<void> {
        await this.cardNameInput.fill(card.name);
        await this.cardNumberInput.fill(card.number);
        await this.cardExpiryInput.fill(card.expiry);
        await this.cardCvvInput.fill(card.cvv);
    }

    /**
     * Clicks Place order and waits for completion
     */
    async placeOrder(): Promise<void> {
        await this.placeOrderButton.click();
        await this.waitForReady();
    }

    /**
     * Returns main region text
     * @returns Promise<string>
     */
    async getMainText(): Promise<string> {
        return await this.mainRegion.innerText();
    }
}
