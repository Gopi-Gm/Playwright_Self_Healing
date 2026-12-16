/**
 * Test Case: StackShop Data-Driven Login Flow
 *
 * Tags: @web @stackshop @datadriven @regression
 *
 * Steps:
 * 1) Load test cases from testdata/stackshop_logindata.json
 * 2) Execute one independent login test per data row
 */

import { test, expect } from '../../fixtures/pageFixtures';
import { DataProvider } from '../../utils/DataReader';

test.use({ storageState: { cookies: [], origins: [] } });

interface LoginRow {
    testName: string;
    email: string;
    password: string;
    expected: 'success' | 'failure';
    expectedUser?: string;
}

const loginDataset: LoginRow[] = DataProvider.readJson('testdata/stackshop_logindata.json');

for (const row of loginDataset) {
    test(`StackShop Login: ${row.testName} @web @stackshop @datadriven @regression`, async ({
        page,
        productsPage,
        loginPage,
    }) => {
        await test.step('1) Navigate to login page', async () => {
            await productsPage.goToLogin();
            expect(await loginPage.isLoginPageExists()).toBeTruthy();
        });

        await test.step('2) Submit credentials from dataset', async () => {
            await loginPage.login(row.email, row.password);
        });

        await test.step(`3) Validate expected outcome (${row.expected})`, async () => {
            if (row.expected === 'success') {
                await page.waitForURL(/index\.html/);
                expect(await productsPage.getLogoutButtonText()).toContain(row.expectedUser || '');
            } else {
                expect(page.url()).toContain('login.html');
                await expect(page.locator('main')).toContainText(
                    /Email or password is incorrect\.|Enter your email address|Enter an email address in the correct format/
                );
            }
        });

        console.log(`✅ Data-driven login verified: ${row.testName}`);
    });
}
