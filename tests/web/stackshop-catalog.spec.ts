/**
 * Test Case: StackShop Catalog, Categories, Product Types & Edge Cases
 *
 * Tags: @web @stackshop @master @regression
 *
 * Steps:
 * 1) Filter all 5 categories (Mugs, Stickers, T-Shirts, Notebooks, Desk) and All
 * 2) Test search with valid keywords, whitespace, no-match, and XSS payload
 * 3) Inspect product detail pages across all 5 categories, out-of-stock, and invalid IDs
 */

import { test, expect } from '../../fixtures/pageFixtures';

test('Catalog category filtering, search, and product detail types @web @stackshop @master @regression', async ({
    productsPage,
    productDetailPage,
}) => {
    await test.step('1) Verify all 5 product categories and total catalog count', async () => {
        const expectedCounts: Record<string, number> = {
            Mugs: 3,
            Stickers: 2,
            'T-Shirts': 2,
            Notebooks: 2,
            Desk: 3,
            All: 12,
        };

        for (const [category, count] of Object.entries(expectedCounts)) {
            await productsPage.filterByCategory(category);
            const titles = await productsPage.getDisplayedProductTitles();
            expect(titles.length).toBe(count);
        }
    });

    await test.step('2) Verify search with matching keyword, whitespace, no-match, and XSS payload', async () => {
        await productsPage.searchProducts('Mug');
        expect((await productsPage.getDisplayedProductTitles()).length).toBe(3);

        await productsPage.searchProducts('  Duck  ');
        expect(await productsPage.getDisplayedProductTitles()).toEqual(['Rubber Duck']);

        await productsPage.searchProducts('zzzzzz');
        expect(await productsPage.getProductsRegionText()).toContain('No products match your search.');

        await productsPage.searchProducts('<script>alert(1)</script>');
        expect(await productsPage.getProductsRegionText()).toContain('No products match your search.');
    });

    await test.step('3) Verify product details across all 5 categories, out-of-stock, and invalid IDs', async () => {
        const inStockIds = ['p1', 'p3', 'p5', 'p7', 'p9'];
        for (const id of inStockIds) {
            await productDetailPage.goto(id);
            expect(await productDetailPage.isQuantityInputVisible()).toBeTruthy();
            expect(await productDetailPage.isAddToBasketVisible()).toBeTruthy();
        }

        // Out-of-stock product (Red Build Mug)
        await productDetailPage.goto('p2');
        expect(await productDetailPage.getMainText()).toContain('Out of stock');
        expect(await productDetailPage.isAddToBasketVisible()).toBeFalsy();

        // Invalid and missing product IDs
        await productDetailPage.goto('invalid');
        expect(await productDetailPage.getMainText()).toContain("We can't find that product.");

        await productDetailPage.goto('');
        expect(await productDetailPage.getMainText()).toContain("We can't find that product.");
    });

    console.log('✅ StackShop catalog & product types verified!');
});

test('Deliberate bug check: case-insensitive search and negative product quantity @web @stackshop @regression', async ({
    productsPage,
    productDetailPage,
}) => {
    test.fail(true, 'Known deliberate StackShop bugs: search is case-sensitive and #qty accepts negative numbers');

    await test.step('1) Lowercase search "mug" should match 3 mugs', async () => {
        await productsPage.searchProducts('mug');
        expect((await productsPage.getDisplayedProductTitles()).length).toBe(3);
    });

    await test.step('2) Zero, negative, decimal, and over-stock quantities on product page should be rejected', async () => {
        for (const badQty of ['0', '-5', '1.5', '999']) {
            await productDetailPage.goto('p1');
            await productDetailPage.addQuantityToBasket(badQty);
            expect(await productDetailPage.getBasketNavText()).toBe('Basket (0)');
        }
    });
});
