/**
 * Test Case: Separate E2E Purchase & Order Details Flow per Product Category
 *
 * Tags: @web @stackshop @datadriven @e2e @regression
 *
 * Steps:
 * 1) Load product scenarios from testdata/stackshop_products.json (Mugs, Stickers, T-Shirts, Notebooks, Desk)
 * 2) Log in, filter by category, add product with configured quantity
 * 3) Checkout, enter UK delivery details, place order, and verify order details
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { DataProvider } from '../../utils/DataReader';
import { Helper } from '../../utils/helper';

interface ProductScenario {
    category: string;
    productName: string;
    quantity: number;
    unitPrice: string;
    deliveryMethod: 'standard' | 'express';
    expectedTotal: string;
}

const productScenarios: ProductScenario[] = DataProvider.readJson('testdata/stackshop_products.json');

for (const item of productScenarios) {
    test(`E2E Order Flow [${item.category}]: ${item.productName} (qty ${item.quantity}) @web @stackshop @datadriven @e2e @regression`, async ({
        page,
        productsPage,
        productDetailPage,
        basketPage,
        checkoutPage,
        paymentPage,
        confirmationPage,
        ordersPage,
    }) => {
        const delivery = Helper.getStackShopDeliveryDetails();
        const cards = Helper.getStackShopPaymentCards();
        let orderId = '';

        await test.step(`1) Filter category "${item.category}" and add "${item.productName}" (authenticated via storageState)`, async () => {
            await productsPage.filterByCategory(item.category);
            await productsPage.openProduct(item.productName);
            await productDetailPage.waitForLoaded();
            await productDetailPage.addQuantityToBasket(String(item.quantity));
            await expect(page.locator('nav a[href*="basket"]')).toHaveText(`Basket (${item.quantity})`);
        });

        await test.step('3) Proceed to checkout and enter delivery details', async () => {
            await basketPage.goto();
            await basketPage.proceedToCheckout();
            await page.waitForURL(/\/checkout\.html$/);
            await checkoutPage.waitForReady();
            await checkoutPage.fillDeliveryDetails(delivery, item.deliveryMethod);
            await checkoutPage.continueToPayment();
            await page.waitForURL(/\/payment\.html$/);
            await paymentPage.waitForReady();
        });

        await test.step('4) Place order and verify confirmation details', async () => {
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
            expect(confirmText).toContain(`${item.quantity} x ${item.productName}`);
            expect(confirmText).toContain(item.expectedTotal);
        });

        await test.step('5) Verify order in My orders and View order details', async () => {
            await confirmationPage.goToOrders();
            await page.waitForURL(/\/orders\.html$/);
            await ordersPage.waitForLoaded();

            expect(await ordersPage.getOrderCardText(orderId)).toContain(`${item.quantity} x ${item.productName}`);
            await page.getByRole('link', { name: `View order ${orderId}` }).click();
            await confirmationPage.waitForLoaded();

            const detailsText = await confirmationPage.getMainText();
            expect(detailsText).toContain(orderId);
            expect(detailsText).toContain(`${item.quantity} x ${item.productName}`);
            expect(detailsText).toContain(item.expectedTotal);
            expect(detailsText).toContain('Card ending 4242');
        });

        console.log(`✅ E2E order verified for [${item.category}] ${item.productName}: ${orderId}`);
    });
}
