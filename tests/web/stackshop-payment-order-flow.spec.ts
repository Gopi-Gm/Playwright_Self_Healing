/**
 * Test Case: Checkout -> Pay (Declined + Valid) -> Order Proceed -> View Order -> Print Order ID
 *
 * Tags: @web @stackshop @master @e2e @regression
 *
 * Steps:
 * 1) Log in, add Flaky Test Sticker, apply SAVE10, and proceed through checkout
 * 2) Test declined card (4000 0000 0000 0002), then pay with valid card (4242 4242 4242 4242)
 * 3) Proceed to confirmation, open My orders -> View order, verify details, and print Order ID
 * 4) Separate standalone declined-card test verifying basket remains intact
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { Helper } from '../../utils/helper';

test('Checkout -> declined card -> valid pay -> order proceed -> view order -> print order ID @web @stackshop @master @e2e @regression', async ({
    page,
    productsPage,
    basketPage,
    checkoutPage,
    paymentPage,
    confirmationPage,
    ordersPage,
}) => {
    const delivery = Helper.getStackShopDeliveryDetails();
    const cards = Helper.getStackShopPaymentCards();
    let orderId = '';

    await test.step('1) Add Flaky Test Sticker, apply SAVE10, and checkout (authenticated via storageState)', async () => {
        await productsPage.addProductToBasket('Flaky Test Sticker');
        await productsPage.goToBasket();
        await basketPage.waitForTotalsUpdated();
        await basketPage.applyPromoCode('SAVE10');
        expect(await basketPage.getMainText()).toContain('£6.69');

        await basketPage.proceedToCheckout();
        await page.waitForURL(/\/checkout\.html$/);
        await checkoutPage.waitForReady();
        await checkoutPage.fillDeliveryDetails(delivery, 'standard');
        await checkoutPage.continueToPayment();
        await page.waitForURL(/\/payment\.html$/);
        await paymentPage.waitForReady();
    });

    await test.step('2) Attempt payment with declined card and verify error', async () => {
        await paymentPage.fillCardDetails({
            name: delivery.fullName,
            number: cards.declinedCard,
            expiry: cards.expiry,
            cvv: cards.cvv,
        });
        await paymentPage.placeOrder();
        expect(page.url()).toContain('payment.html');
        expect(await paymentPage.getMainText()).toContain('Your card was declined. Try another card.');
    });

    await test.step('3) Pay with valid card and proceed to order confirmation', async () => {
        await paymentPage.fillCardDetails({
            name: delivery.fullName,
            number: cards.validCard,
            expiry: cards.expiry,
            cvv: cards.cvv,
        });
        await paymentPage.placeOrder();
        await page.waitForURL(/confirmation\.html/);
        await confirmationPage.waitForLoaded();

        const confirmText = await confirmationPage.getMainText();
        const match = confirmText.match(/SS-\d+/);
        expect(match).not.toBeNull();
        orderId = match![0];
    });

    await test.step('4) Open My orders -> View order and print Order ID', async () => {
        await confirmationPage.goToOrders();
        await page.waitForURL(/\/orders\.html$/);
        await ordersPage.waitForLoaded();

        await page.getByRole('link', { name: `View order ${orderId}` }).click();
        await page.waitForURL(new RegExp(`confirmation\\.html\\?order=${orderId}`));
        await confirmationPage.waitForLoaded();

        const detailsText = await confirmationPage.getMainText();
        expect(detailsText).toContain(`Order ${orderId}`);
        expect(detailsText).toContain('1 x Flaky Test Sticker');
        expect(detailsText).toContain('£6.69');
        expect(detailsText).toContain('Card ending 4242');

        console.log(`📦 Printed Order ID: ${orderId}`);
    });

    console.log(`✅ Order flow with declined-card recovery verified! Order ID: ${orderId}`);
});

test('Declined card payment fails and preserves basket @web @stackshop @regression', async ({
    page,
    productsPage,
    basketPage,
    checkoutPage,
    paymentPage,
}) => {
    const delivery = Helper.getStackShopDeliveryDetails();
    const cards = Helper.getStackShopPaymentCards();

    await test.step('1) Add product and navigate to payment (authenticated via storageState)', async () => {
        await productsPage.addProductToBasket('Rubber Duck');
        await basketPage.goto();
        await basketPage.proceedToCheckout();
        await page.waitForURL(/\/checkout\.html$/);
        await checkoutPage.waitForReady();
        await checkoutPage.fillDeliveryDetails(delivery, 'standard');
        await checkoutPage.continueToPayment();
        await page.waitForURL(/\/payment\.html$/);
        await paymentPage.waitForReady();
    });

    await test.step('2) Submit declined card 4000 0000 0000 0002 and verify rejection & basket preserved', async () => {
        await paymentPage.fillCardDetails({
            name: delivery.fullName,
            number: cards.declinedCard,
            expiry: cards.expiry,
            cvv: cards.cvv,
        });
        await paymentPage.placeOrder();

        expect(page.url()).toContain('payment.html');
        expect(await paymentPage.getMainText()).toContain('Your card was declined. Try another card.');
        await expect(page.locator('nav a[href*="basket"]')).toHaveText('Basket (1)');
    });

    console.log('✅ Declined card test passed and basket preserved!');
});
