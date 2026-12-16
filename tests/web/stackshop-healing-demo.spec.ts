/**
 * Stage 2 Locator Healing Demo
 *
 * Tags: @web @healing
 *
 * Intentionally uses drifted/broken selectors (#old-search-input, [data-testid="old-search-btn"])
 * to demonstrate how the `heal` fixture:
 * 1) Catches TimeoutError after 4000ms
 * 2) Captures page.locator('body').ariaSnapshot()
 * 3) Resolves an unambiguous (count() === 1) replacement selector
 * 4) Logs the healed selector to test-results/healed-selectors.json
 */

import { test, expect } from '../../fixtures/pageFixtures';

test('Stage 2 locator healing recovers drifted search selectors @web @healing', async ({
    page,
    heal,
    productsPage,
}) => {
    await test.step('1) Fill drifted search input and click drifted search button', async () => {
        await heal.fill('#old-search-input', 'Mug', 'Search products searchbox');
        await heal.click('[data-testid="old-search-btn"]', 'Search button');
        await productsPage.waitForProductsLoaded();
    });

    await test.step('2) Verify search results filtered to Mug', async () => {
        const titles = await productsPage.getDisplayedProductTitles();
        expect(titles).toContain('Green Build Mug');
        expect(titles.length).toBeGreaterThanOrEqual(1);
    });

    await test.step('3) Click drifted Basket navigation link', async () => {
        await heal.click('[data-testid="old-basket-nav"]', 'Basket link');
        await page.waitForURL(/basket\.html/);
    });
});
