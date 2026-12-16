/**
 * Test Case: StackShop End-to-End Order Placement, Cancellation & Data Reset
 *
 * Tags: @web @stackshop @master @e2e @sanity
 *
 * Steps:
 * 1) Log in as Alex Tester and add a product
 * 2) Complete delivery & valid card payment to reach confirmation.html
 * 3) Verify order in orders.html, test Cancel order (dismiss then accept), and Reset practice data
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { Helper } from '../../utils/helper';

test('End-to-end order placement, cancellation, and practice data reset @web @stackshop @master @e2e @sanity', async ({
    page,
    productsPage,
    checkoutPage,
    paymentPage,
    confirmationPage,
    ordersPage,
}) => {
    const delivery = Helper.getStackShopDeliveryDetails();
    const cards = Helper.getStackShopPaymentCards();
    let placedOrderId = '';

    await test.step('1) Add Green Build Mug to basket (authenticated via storageState)', async () => {
        await productsPage.addProductToBasket('Green Build Mug');
        await expect(page.locator('nav a[href*="basket"]')).toHaveText('Basket (1)');
    });

    await test.step('2) Complete checkout and valid payment', async () => {
        await checkoutPage.goto();
        await checkoutPage.fillDeliveryDetails(delivery, 'standard');
        await checkoutPage.continueToPayment();
        await page.waitForURL(/payment\.html/);
        await paymentPage.waitForReady();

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
        placedOrderId = match![0];
        expect(await confirmationPage.getBasketNavText()).toBe('Basket (0)');
    });

    await test.step('3) Verify order in My orders, view full order details, and test Cancel order', async () => {
        await confirmationPage.goToOrders();
        await page.waitForURL(/orders\.html/);
        await ordersPage.waitForLoaded();

        expect(await ordersPage.getOrderCardText(placedOrderId)).toContain('Processing');

        // Open View order details and return to orders
        await page.getByRole('link', { name: `View order ${placedOrderId}` }).click();
        await page.waitForURL(new RegExp(`confirmation\\.html\\?order=${placedOrderId}`));
        await confirmationPage.waitForLoaded();
        const orderDetailsText = await confirmationPage.getMainText();
        expect(orderDetailsText).toContain(placedOrderId);
        expect(orderDetailsText).toContain('1 x Green Build Mug');
        expect(orderDetailsText).toContain('£15.99');
        expect(orderDetailsText).toContain('Card ending 4242');

        await confirmationPage.goToOrders();
        await page.waitForURL(/orders\.html/);
        await ordersPage.waitForLoaded();

        await ordersPage.cancelOrder(placedOrderId, false);
        expect(await ordersPage.getOrderCardText(placedOrderId)).toContain('Processing');

        await ordersPage.cancelOrder(placedOrderId, true);
        await expect(page.locator('article').filter({ hasText: placedOrderId })).toContainText('Cancelled');
    });

    await test.step('4) Reset practice data and verify clean logged-out state', async () => {
        await productsPage.resetPracticeData();
        expect(await productsPage.isLoggedOut()).toBeTruthy();
        expect(await productsPage.getBasketNavText()).toBe('Basket (0)');
    });

    console.log('✅ StackShop E2E order lifecycle verified!');
});
