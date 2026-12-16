import { test as base } from '@playwright/test';
import dotenv from 'dotenv';
import { createHealApi, HealApi } from './healing';
import { ProductsPage } from '../pages/ProductsPage';
import { LoginPage } from '../pages/LoginPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { BasketPage } from '../pages/BasketPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { PaymentPage } from '../pages/PaymentPage';
import { ConfirmationPage } from '../pages/ConfirmationPage';
import { OrdersPage } from '../pages/OrdersPage';

dotenv.config();

const STACKSHOP_URL =
    process.env.STACKSHOP_URL ||
    'https://www.webdriveruniversity.com/apps/stackshop/index.html';

type PageFixtures = {
    heal: HealApi;
    productsPage: ProductsPage;
    loginPage: LoginPage;
    productDetailPage: ProductDetailPage;
    basketPage: BasketPage;
    checkoutPage: CheckoutPage;
    paymentPage: PaymentPage;
    confirmationPage: ConfirmationPage;
    ordersPage: OrdersPage;
};

export const test = base.extend<PageFixtures>({
    heal: async ({ page }, use, testInfo) => {
        await use(createHealApi(page, testInfo));
    },
    productsPage: async ({ page }, use) => {
        await page.goto(STACKSHOP_URL);
        const productsPage = new ProductsPage(page);
        await productsPage.waitForProductsLoaded();
        await use(productsPage);
    },
    loginPage: async ({ page }, use) => {
        await use(new LoginPage(page));
    },
    productDetailPage: async ({ page }, use) => {
        await use(new ProductDetailPage(page));
    },
    basketPage: async ({ page }, use) => {
        await use(new BasketPage(page));
    },
    checkoutPage: async ({ page }, use) => {
        await use(new CheckoutPage(page));
    },
    paymentPage: async ({ page }, use) => {
        await use(new PaymentPage(page));
    },
    confirmationPage: async ({ page }, use) => {
        await use(new ConfirmationPage(page));
    },
    ordersPage: async ({ page }, use) => {
        await use(new OrdersPage(page));
    },
});

test.afterEach(async ({ page, context }) => {
    try {
        if (!page.isClosed()) {
            await page.close();
        }
        await context.close();
    } catch {
        // ignore if already closed
    }
});

export { expect } from '@playwright/test';
