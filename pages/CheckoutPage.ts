import { Page, Locator } from '@playwright/test';

export class CheckoutPage {
    private readonly page: Page;

    // Locators
    private readonly fullNameInput: Locator;
    private readonly addressInput: Locator;
    private readonly cityInput: Locator;
    private readonly postcodeInput: Locator;
    private readonly standardDeliveryRadio: Locator;
    private readonly expressDeliveryRadio: Locator;
    private readonly continueToPaymentButton: Locator;
    private readonly mainRegion: Locator;

    constructor(page: Page) {
        this.page = page;

        // Initialize locators
        this.fullNameInput = page.locator('#name');
        this.addressInput = page.locator('#line1');
        this.cityInput = page.locator('#city');
        this.postcodeInput = page.locator('#postcode');
        this.standardDeliveryRadio = page.locator('input[name="delivery"][value="standard"]');
        this.expressDeliveryRadio = page.locator('input[name="delivery"][value="express"]');
        this.continueToPaymentButton = page.getByRole('button', { name: 'Continue to payment' });
        this.mainRegion = page.locator('main');
    }

    /**
     * Navigates directly to checkout and waits for load
     */
    async goto(): Promise<void> {
        await this.page.goto('https://www.webdriveruniversity.com/apps/stackshop/checkout.html');
        await this.waitForReady();
    }

    /**
     * Waits until checkout page finishes loading or checking
     */
    async waitForReady(): Promise<void> {
        await this.page.waitForFunction(() => {
            const t = document.querySelector('main')?.innerText || '';
            return !t.includes('Loading...') && !t.includes('Checking...') && !t.includes('Updating totals...');
        }, { timeout: 10000 });
    }

    /**
     * Fills delivery address fields and selects delivery method
     * @param details - Delivery address details
     * @param deliveryMethod - 'standard' or 'express'
     */
    async fillDeliveryDetails(
        details: { fullName: string; address: string; city: string; postcode: string },
        deliveryMethod: 'standard' | 'express' = 'standard'
    ): Promise<void> {
        await this.fullNameInput.fill(details.fullName);
        await this.addressInput.fill(details.address);
        await this.cityInput.fill(details.city);
        await this.postcodeInput.fill(details.postcode);
        if (deliveryMethod === 'express') {
            await this.expressDeliveryRadio.check();
        } else {
            await this.standardDeliveryRadio.check();
        }
    }

    /**
     * Clicks Continue to payment and waits for checking to finish
     */
    async continueToPayment(): Promise<void> {
        await this.continueToPaymentButton.click();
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
