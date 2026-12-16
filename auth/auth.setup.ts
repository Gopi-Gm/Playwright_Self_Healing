import fs from 'fs';
import path from 'path';
import { test as setup, expect, Browser } from '@playwright/test';
import { ProductsPage } from '../pages/ProductsPage';
import { LoginPage } from '../pages/LoginPage';
import { Helper } from '../utils/helper';

export const AUTH_FILE = path.resolve(__dirname, '../playwright/.auth/stackshop-user.json');

const STACKSHOP_URL =
    process.env.STACKSHOP_URL ||
    'https://www.webdriveruniversity.com/apps/stackshop/index.html';

/**
 * Checks whether the saved storageState file exists, has no expired cookies,
 * and still represents an active logged-in session on StackShop.
 */
async function isStoredSessionValid(browser: Browser): Promise<boolean> {
    if (!fs.existsSync(AUTH_FILE)) {
        return false;
    }

    try {
        const raw = fs.readFileSync(AUTH_FILE, 'utf-8');
        const state = JSON.parse(raw) as { cookies?: Array<{ expires?: number }> };
        const nowSeconds = Date.now() / 1000;
        const hasExpiredCookie = (state.cookies ?? []).some(
            (c) => typeof c.expires === 'number' && c.expires > 0 && c.expires <= nowSeconds
        );
        if (hasExpiredCookie) {
            return false;
        }
    } catch {
        return false;
    }

    const context = await browser.newContext({ storageState: AUTH_FILE });
    try {
        const page = await context.newPage();
        await page.goto(STACKSHOP_URL);
        const productsPage = new ProductsPage(page);
        await productsPage.waitForProductsLoaded();
        return !(await productsPage.isLoggedOut());
    } catch {
        return false;
    } finally {
        await context.close();
    }
}

setup('authenticate StackShop user', async ({ browser }) => {
    fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });

    if (await isStoredSessionValid(browser)) {
        console.log(`Reusing valid storageState from ${AUTH_FILE}`);
        return;
    }

    console.log('storageState missing or expired — logging in to refresh session...');
    const { alexEmail, password } = Helper.getStackShopCredentials();

    const context = await browser.newContext();
    try {
        const page = await context.newPage();
        await page.goto(STACKSHOP_URL);

        const productsPage = new ProductsPage(page);
        await productsPage.waitForProductsLoaded();
        await productsPage.goToLogin();

        const loginPage = new LoginPage(page);
        await loginPage.login(alexEmail, password);
        await page.waitForURL(/index\.html/);
        await productsPage.waitForProductsLoaded();

        expect(await productsPage.isLoggedOut()).toBeFalsy();
        await context.storageState({ path: AUTH_FILE });
        console.log(`Saved fresh storageState to ${AUTH_FILE}`);
    } finally {
        await context.close();
    }
});
