/**
 * Test Case: StackShop Multi-Category Basket, Promo Codes & Checkout Validation
 *
 * Tags: @web @stackshop @master @regression
 *
 * Steps:
 * 1) Add products from all 5 categories to the basket and remove an item
 * 2) Validate invalid promo code, SAVE10 discount, and delivery fee < £50 vs > £50
 * 3) Validate checkout delivery and payment form error edge cases (empty, invalid postcode, expired/declined card)
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { Helper } from '../../utils/helper';

test.use({ storageState: { cookies: [], origins: [] } });

test('Multi-category basket, promo codes, and checkout/payment validation @web @stackshop @master @regression', async ({
    page,
    productsPage,
    basketPage,
    loginPage,
    checkoutPage,
    paymentPage,
}) => {
    const { alexEmail, password } = Helper.getStackShopCredentials();
    const delivery = Helper.getStackShopDeliveryDetails();
    const cards = Helper.getStackShopPaymentCards();

    await test.step('1) Add one product from each of the 5 categories and verify basket', async () => {
        const items = [
            'Green Build Mug',
            'Flaky Test Sticker',
            'Bug Hunter T-Shirt',
            'Test Plan Notebook',
            'Rubber Duck',
        ];
        for (const item of items) {
            await productsPage.addProductToBasket(item);
        }
        await productsPage.goToBasket();
        await basketPage.waitForTotalsUpdated();
        expect(await basketPage.getItemCount()).toBe(5);
    });

    await test.step('2) Remove an item and validate promo codes & free delivery > £50', async () => {
        await basketPage.removeItem('Flaky Test Sticker');
        expect(await basketPage.getItemCount()).toBe(4);

        await basketPage.applyPromoCode('');
        await basketPage.applyPromoCode('INVALID');
        expect(await basketPage.getMainText()).toContain('Code not recognised: INVALID');

        await basketPage.applyPromoCode('save10');
        expect(await basketPage.getMainText()).toContain('SAVE10 applied');

        // Adjust Bug Hunter T-Shirt qty to 2 => Subtotal £71.50, even after 10% discount > £50 => Free delivery
        await basketPage.updateItemQuantity('Bug Hunter T-Shirt', '2');
        expect(await basketPage.getMainText()).toContain('Free');
    });

    await test.step('3) Proceed to checkout, log in, and verify delivery validation', async () => {
        await basketPage.proceedToCheckout();
        await page.waitForURL(/login\.html\?next=checkout\.html/);
        await loginPage.login(alexEmail, password);
        await page.waitForURL(/checkout\.html/);
        await checkoutPage.waitForReady();

        await checkoutPage.fillDeliveryDetails({
            fullName: '',
            address: '',
            city: '',
            postcode: '',
        });
        await checkoutPage.continueToPayment();
        let text = await checkoutPage.getMainText();
        expect(text).toContain('Enter your full name');
        expect(text).toContain('Enter your address');
        expect(text).toContain('Enter your town or city');
        expect(text).toContain('Enter your postcode');

        await checkoutPage.fillDeliveryDetails({
            ...delivery,
            address: '5 Cherry Tree Avenue Balerno EH14 5AN GBR',
            postcode: '84058',
        });
        await checkoutPage.continueToPayment();
        text = await checkoutPage.getMainText();
        expect(text).toContain('Address must be 35 characters or less');
        expect(text).toContain('Enter a full UK postcode');

        await checkoutPage.fillDeliveryDetails(delivery, 'express');
        await checkoutPage.continueToPayment();
        await page.waitForURL(/payment\.html/);
        await paymentPage.waitForReady();
    });

    await test.step('4) Verify payment validation: empty, invalid/expired card, and declined card', async () => {
        await paymentPage.placeOrder();
        let text = await paymentPage.getMainText();
        expect(text).toContain('Enter the name on the card');
        expect(text).toContain('Enter the 16-digit card number');
        expect(text).toContain('Enter the expiry date as MM/YY');
        expect(text).toContain('Enter the 3-digit security code (CVV)');

        await paymentPage.fillCardDetails({
            name: delivery.fullName,
            number: '1234',
            expiry: cards.expiredExpiry,
            cvv: '12',
        });
        await paymentPage.placeOrder();
        text = await paymentPage.getMainText();
        expect(text).toContain('This card has expired');

        await paymentPage.fillCardDetails({
            name: delivery.fullName,
            number: cards.declinedCard,
            expiry: cards.expiry,
            cvv: cards.cvv,
        });
        await paymentPage.placeOrder();
        expect(await paymentPage.getMainText()).toContain('Your card was declined. Try another card.');
    });

    console.log('✅ StackShop basket, promo & checkout validations verified!');
});

test('Deliberate bug check: exact £50 free delivery boundary and SAVE10 stacking @web @stackshop @regression', async ({
    productsPage,
    basketPage,
}) => {
    test.fail(true, 'Known deliberate StackShop bugs: £50.00 charged £3.99 delivery and SAVE10 stacks multiple times');

    await test.step('1) Exact £50.00 subtotal should receive Free standard delivery', async () => {
        await productsPage.addProductToBasket('Bug Hunter T-Shirt');
        await productsPage.addProductToBasket('Bug Hunter T-Shirt');
        await productsPage.addProductToBasket('Rubber Duck');
        await productsPage.goToBasket();
        await basketPage.waitForTotalsUpdated();
        const text = await basketPage.getMainText();
        expect(text).toContain('£50.00');
        expect(text).toContain('Delivery (standard)\nFree');
    });

    await test.step('2) Applying SAVE10 twice should not stack to 20%', async () => {
        await basketPage.applyPromoCode('SAVE10');
        await basketPage.applyPromoCode('SAVE10');
        const text = await basketPage.getMainText();
        expect(text).not.toContain('-£10.00');
    });

    await test.step('3) Basket quantity 0 and -2 should be rejected (not produce negative total)', async () => {
        await basketPage.updateItemQuantity('Rubber Duck', '0');
        await basketPage.updateItemQuantity('Rubber Duck', '-2');
        const text = await basketPage.getMainText();
        expect(text).not.toContain('-£');
    });
});
