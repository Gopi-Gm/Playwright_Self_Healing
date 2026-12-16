/**
 * Test Case: StackShop Authentication & Account Edge Cases
 *
 * Tags: @web @stackshop @master @sanity @regression
 *
 * Steps:
 * 1) Verify empty, invalid-format, wrong-password, and locked-account login rejections
 * 2) Verify case/whitespace-insensitive login, logout, and ?next= redirects
 * 3) Verify open-redirect protection on ?next=https://example.com
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { Helper } from '../../utils/helper';

test.use({ storageState: { cookies: [], origins: [] } });

test('Authentication validation, locked account, and redirects @web @stackshop @master @sanity @regression', async ({
    page,
    productsPage,
    loginPage,
    ordersPage,
}) => {
    const { alexEmail, samEmail, lockedEmail, password } = Helper.getStackShopCredentials();

    await test.step('1) Verify blank and invalid email validations on login page', async () => {
        await productsPage.goToLogin();
        expect(await loginPage.isLoginPageExists()).toBeTruthy();

        await loginPage.login('', '');
        await expect(page.locator('main')).toContainText('Enter your email address');
        await expect(page.locator('main')).toContainText('Enter your password');

        await loginPage.login('not-an-email', password);
        await expect(page.locator('main')).toContainText(
            'Enter an email address in the correct format, like name@example.com'
        );
    });

    await test.step('2) Verify wrong password and locked account rejections', async () => {
        await loginPage.login(alexEmail, 'WrongPassword!');
        await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');

        await loginPage.login(lockedEmail, password);
        await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
    });

    await test.step('3) Verify trimmed/uppercase email login and logout', async () => {
        await loginPage.login(`  ${alexEmail.toUpperCase()}  `, password);
        await page.waitForURL(/index\.html/);
        expect(await productsPage.getLogoutButtonText()).toContain('Alex Tester');

        await productsPage.logout();
        await page.waitForURL(/index\.html/);
        expect(await productsPage.isLoggedOut()).toBeTruthy();
    });

    await test.step('4) Verify ?next=orders.html redirect and open-redirect protection', async () => {
        await page.goto('https://www.webdriveruniversity.com/apps/stackshop/orders.html');
        await page.waitForURL(/login\.html\?next=orders\.html/);
        await loginPage.login(alexEmail, password);
        await page.waitForURL(/\/orders\.html$/);
        await ordersPage.waitForLoaded();
        await expect(page.locator('main')).toContainText('SS-1001');

        await productsPage.logout();
        await loginPage.goto('?next=https://example.com');
        await loginPage.login(samEmail, password);
        await page.waitForURL(/\/index\.html$/);
        expect(await productsPage.getLogoutButtonText()).toContain('Sam Reviewer');
    });

    console.log('✅ StackShop authentication & edge cases verified!');
});
