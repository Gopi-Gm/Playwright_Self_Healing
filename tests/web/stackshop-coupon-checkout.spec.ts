/**
 * Test Case: StackShop Coupon Code & Checkout Flows (Separate Tests)
 *
 * Tags: @web @stackshop @master @regression
 *
 * Steps:
 * 1) Apply valid coupon SAVE10 on Flaky Test Sticker (£3.00 -> £6.69) and complete checkout
 * 2) Apply lowercase save10, remove coupon, re-apply SAVE10, and complete checkout
 * 3) Verify invalid coupon code is rejected and does not discount checkout total
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { Helper } from '../../utils/helper';

test('Apply valid coupon SAVE10 and complete checkout @web @stackshop @master @regression', async ({
    page,
    productsPage,
    basketPage,
    checkoutPage,
    paymentPage,
    confirmationPage,
}) => {
    const delivery = Helper.getStackShopDeliveryDetails();
    const cards = Helper.getStackShopPaymentCards();

    await test.step('1) Add Flaky Test Sticker (£3.00) (authenticated via storageState)', async () => {
        await productsPage.addProductToBasket('Flaky Test Sticker');
    });

    await test.step('2) Apply SAVE10 coupon in basket and verify £6.69 total', async () => {
        await productsPage.goToBasket();
        await basketPage.waitForTotalsUpdated();
        await basketPage.applyPromoCode('SAVE10');

        const basketText = await basketPage.getMainText();
        expect(basketText).toContain('SAVE10 applied');
        expect(basketText).toContain('-£0.30');
        expect(basketText).toContain('£6.69');
    });

    await test.step('3) Checkout, place order, and verify discounted total on confirmation', async () => {
        await basketPage.proceedToCheckout();
        await page.waitForURL(/\/checkout\.html$/);
        await checkoutPage.waitForReady();
        expect(await checkoutPage.getMainText()).toContain('£6.69');

        await checkoutPage.fillDeliveryDetails(delivery, 'standard');
        await checkoutPage.continueToPayment();
        await page.waitForURL(/\/payment\.html$/);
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
        expect(confirmText).toContain('1 x Flaky Test Sticker');
        expect(confirmText).toContain('£6.69');
    });

    console.log('✅ Coupon SAVE10 + checkout verified!');
});

test('Apply lowercase save10, remove coupon, re-apply, and checkout @web @stackshop @regression', async ({
    page,
    productsPage,
    basketPage,
    checkoutPage,
    paymentPage,
    confirmationPage,
}) => {
    const delivery = Helper.getStackShopDeliveryDetails();
    const cards = Helper.getStackShopPaymentCards();

    await test.step('1) Add Green Build Mug (£12.00) (authenticated via storageState)', async () => {
        await productsPage.addProductToBasket('Green Build Mug');
    });

    await test.step('2) Apply lowercase save10, remove it, and re-apply SAVE10', async () => {
        await productsPage.goToBasket();
        await basketPage.waitForTotalsUpdated();

        await basketPage.applyPromoCode('save10');
        let text = await basketPage.getMainText();
        expect(text).toContain('-£1.20');
        expect(text).toContain('£14.79');

        await basketPage.removePromoCode();
        text = await basketPage.getMainText();
        expect(text).toContain('£0.00');
        expect(text).toContain('£15.99');

        await basketPage.applyPromoCode('SAVE10');
        expect(await basketPage.getMainText()).toContain('£14.79');
    });

    await test.step('3) Complete checkout and verify discounted total £14.79', async () => {
        await basketPage.proceedToCheckout();
        await page.waitForURL(/\/checkout\.html$/);
        await checkoutPage.waitForReady();
        expect(await checkoutPage.getMainText()).toContain('£14.79');

        await checkoutPage.fillDeliveryDetails(delivery, 'standard');
        await checkoutPage.continueToPayment();
        await page.waitForURL(/\/payment\.html$/);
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
        expect(await confirmationPage.getMainText()).toContain('£14.79');
    });

    console.log('✅ Coupon remove/re-apply + checkout verified!');
});

test('Invalid coupon code is rejected and does not discount checkout @web @stackshop @regression', async ({
    page,
    productsPage,
    basketPage,
    checkoutPage,
}) => {
    await test.step('1) Add Rubber Duck (£6.00) (authenticated via storageState)', async () => {
        await productsPage.addProductToBasket('Rubber Duck');
    });

    await test.step('2) Apply invalid coupon code and verify error', async () => {
        await productsPage.goToBasket();
        await basketPage.waitForTotalsUpdated();
        await basketPage.applyPromoCode('INVALID');

        const basketText = await basketPage.getMainText();
        expect(basketText).toContain('Code not recognised: INVALID');
        expect(basketText).toContain('£9.99');
    });

    await test.step('3) Proceed to checkout and verify no discount is applied', async () => {
        await basketPage.proceedToCheckout();
        await page.waitForURL(/\/checkout\.html$/);
        await checkoutPage.waitForReady();
        expect(await checkoutPage.getMainText()).toContain('£9.99');
    });

    console.log('✅ Invalid coupon rejection + checkout verified!');
});
