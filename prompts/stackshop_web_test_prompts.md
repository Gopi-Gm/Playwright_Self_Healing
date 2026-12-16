# StackShop Frontend Store – Web Test Scenarios

**Application URL:** `https://www.webdriveruniversity.com/apps/stackshop/index.html`

Implement these scenarios following the framework conventions defined in `playwright-mcp-context.md`.

---

# 1. Authentication & Account Edge Cases

Validate customer login, logout, validation messages, locked accounts, and redirect handling.

1. Open `login.html`.
2. Submit the form with blank email and password and verify field-level validation (`Enter your email address`, `Enter your password`).
3. Submit an invalid email format (`not-an-email`) and verify email format validation (`Enter an email address in the correct format, like name@example.com`).
4. Submit valid email (`alex@stackshop.test`) with an incorrect password and verify the alert (`Email or password is incorrect.`).
5. Submit `locked@stackshop.test` with `Password123!` and verify login is rejected (`Email or password is incorrect.`).
6. Submit `  ALEX@stackshop.test  ` with `Password123!` and verify case-insensitive/trimmed login succeeds and displays `Log out (Alex Tester)`.
7. Click `Log out (Alex Tester)` and verify the user is redirected to `index.html` and `Log in` is shown.
8. Navigate to `orders.html` while logged out and verify redirect to `login.html?next=orders.html`; log in as `alex@stackshop.test` and verify redirect back to `orders.html`.
9. Navigate to `login.html?next=https://example.com`, log in as `sam@stackshop.test`, and verify open-redirect protection falls back to `index.html`.

## Expected Result

All authentication validations, redirects, and open-redirect protections behave as expected.

---

# 2. Catalog, Category Filtering & Search Edge Cases

Validate product browsing, category filtering across all 5 categories, and search edge cases.

1. Open `index.html` and wait for all 12 products to load.
2. Filter by each category (`Mugs` = 3, `Stickers` = 2, `T-Shirts` = 2, `Notebooks` = 2, `Desk` = 3, `All` = 12) and verify product counts and titles.
3. Search for `"Mug"` and verify 3 matching mugs are returned.
4. Search for `"  Duck  "` and verify `Rubber Duck` is returned.
5. Search for `"zzzzzz"` and `<script>alert(1)</script>` and verify `"No products match your search."` is displayed safely without script execution.
6. Search for lowercase `"mug"` (known deliberate bug check: search is currently case-sensitive and returns 0 results).

## Expected Result

Category filtering and safe empty-state search work across all 5 categories; case-insensitive search defect is tracked.

---

# 3. Product Details, Stock & Quantity Edge Cases

Validate product detail pages across all 5 categories, out-of-stock handling, invalid IDs, and quantity boundaries.

1. Open product detail pages across all 5 categories (`p1` Mug, `p3` Sticker, `p5` T-Shirt, `p7` Notebook, `p9` Desk) and verify title, price, stock count, `#qty`, `Add to basket`, and customer reviews where present.
2. Open `product.html?id=p2` (`Red Build Mug`) and verify `Out of stock` is displayed with no `#qty` or `Add to basket` controls.
3. Open `product.html?id=invalid` and `product.html` (missing `id`) and verify `"We can't find that product."` and `"Back to products"` are displayed.
4. On `product.html?id=p1` (stock = 25), test `#qty` boundary values (`0`, `-5`, `1.5`, `999`) — known deliberate bug check: negative, zero, decimal, and over-stock quantities are not rejected.

## Expected Result

All 5 product categories, out-of-stock state, and invalid product IDs render accurately; quantity validation defects are tracked.

---

# 4. Basket, Promo Codes & Free Delivery Threshold

Validate multi-category basket management, discount codes, and the £50.00 free standard delivery threshold.

1. Add one product from each of the 5 categories (`p1`, `p3`, `p5`, `p7`, `p9`) and open `basket.html`.
2. Verify all 5 items, prices, and basket count.
3. Test `Remove` on an item and verify the item is removed and totals update.
4. Test promo codes:
   - Blank code and `INVALID` (`Code not recognised: INVALID`)
   - Lowercase `save10` (10% discount applied)
   - Re-applying `SAVE10` (known deliberate bug check: `SAVE10` stacks multiple times).
5. Test delivery threshold:
   - Subtotal `< £50.00` (`£12.00`) charges `£3.99` standard delivery.
   - Subtotal `> £50.00` (`£51.00`) receives `Free` standard delivery.
   - Exact `£50.00` subtotal (`2 × Bug Hunter T-Shirt` + `1 × Rubber Duck`) — known deliberate bug check: charged `£3.99` instead of `Free`.
6. Test basket quantity `0` and `-2` — known deliberate bug check: negative quantity produces a negative order total.

## Expected Result

Multi-category basket and item removal work; promo stacking, exact £50 boundary, and negative quantity defects are tracked.

---

# 5. End-to-End Checkout, Payment Validation & Confirmation

Validate the complete checkout flow from basket to order confirmation, including delivery and payment edge cases.

1. Log in as `alex@stackshop.test` and add products to the basket.
2. Open `checkout.html` and submit empty delivery fields; verify validation messages (`Enter your full name`, `Enter your address`, `Enter your town or city`, `Enter your postcode`).
3. Enter an over-length address (`5 Cherry Tree Avenue Balerno EH14 5AN GBR`) and invalid postcode (`84058`), and verify `"Address must be 35 characters or less"` and `"Enter a full UK postcode"`.
4. Enter valid UK address (`5 Cherry Tree Avenue`, `Balerno`, `EH14 5AN` or `sw1a 2aa`), select `Express` delivery (`£6.99`), and continue to `payment.html`.
5. On `payment.html`, submit empty payment fields and verify all 4 field errors (`Enter the name on the card`, `Enter the 16-digit card number`, `Enter the expiry date as MM/YY`, `Enter the 3-digit security code (CVV)`).
6. Submit invalid card (`1234`), expired date (`01/20`), and short CVV (`12`), and verify validation (`This card has expired`, etc.).
7. Submit declined test card (`4000 0000 0000 0002` with `12/28`, `123`) and verify `"Your card was declined. Try another card."`.
8. Submit valid test card (`4242 4242 4242 4242` with `12/28`, `123`), verify redirect to `confirmation.html?order=SS-xxxx`, order summary details, and `Basket (0)`.

## Expected Result

Delivery and payment validations reject invalid/declined inputs and complete order placement with the valid test card.

---

# 6. Order History, Cancellation & Practice Data Reset

Validate viewing orders per account, cancelling a processing order, and resetting practice data.

1. Log in as `alex@stackshop.test`, place an order, and open `orders.html`.
2. Verify `SS-1001` (`Delivered`, no `Cancel order` button) and the newly placed `Processing` order (`View order` + `Cancel order`).
3. Click `Cancel order`, dismiss the `confirm` dialog, and verify the order remains `Processing`.
4. Click `Cancel order`, accept the `confirm` dialog, and verify the order status updates to `Cancelled`.
5. Log out, log in as `sam@stackshop.test`, open `orders.html`, and verify Sam's order `SS-1002` (`2 x Rubber Duck`, `£18.99`).
6. Click `Reset practice data`, accept the `confirm` dialog, and verify redirect to `index.html`, logged-out state, and `Basket (0)`.

## Expected Result

Order history, cancellation confirmation dialogs, per-user isolation, and practice data reset all work as expected.

---

# 7. Login Flow (Data Driven using External File)

Validate StackShop login using test data loaded from `testdata/stackshop_logindata.json`, generating one independent test per row.

## Test Data

Load rows from `testdata/stackshop_logindata.json`, where each row contains:
- `testName` — scenario name
- `email` — login email
- `password` — login password
- `expected` — `success` or `failure`
- `expectedUser` — display name when `expected` is `success`

## Expected Result

One independent `@datadriven` test is generated per row and matches the application's actual login behavior.

---

# 8. Separate Product Category E2E Flows (Data Driven)

Validate the complete purchase and order-details journey as a separate independent test for each product category (`Mugs`, `Stickers`, `T-Shirts`, `Notebooks`, `Desk`) using `testdata/stackshop_products.json`.

1. Log in as `alex@stackshop.test`.
2. Filter by the product's category and add the specified product and quantity to the basket.
3. Proceed to `checkout.html`, enter valid UK delivery details, and select the configured delivery method (`standard` or `express`).
4. Complete payment on `payment.html` with `4242 4242 4242 4242`.
5. Verify `confirmation.html` and `orders.html` (`View order`) display the exact product, quantity, total, and payment card.

## Expected Result

Each of the 5 product categories passes its independent end-to-end checkout and order-details verification.

---

# 9. Coupon Code & Checkout Flows (Separate Tests)

Validate applying, removing, and rejecting coupon codes (`SAVE10`, `save10`, `INVALID`) and completing checkout with the discounted total.

1. **Valid coupon `SAVE10` + Checkout**: Add `Flaky Test Sticker` (`£3.00`), apply `SAVE10`, verify `Discount -£0.30` and `Total £6.69`, complete checkout & payment, and verify order confirmation shows `£6.69`.
2. **Lowercase `save10`, Remove & Re-apply + Checkout**: Add `Green Build Mug` (`£12.00`), apply `save10` (`-£1.20`), remove coupon (`£0.00`), re-apply `SAVE10`, verify discount persists on `checkout.html`, and place order.
3. **Invalid coupon `INVALID` + Checkout**: Add `Rubber Duck` (`£6.00`), apply `INVALID`, verify `Code not recognised: INVALID` and `Discount £0.00`, and verify `checkout.html` shows `£9.99` with no discount.

## Expected Result

Each coupon + checkout scenario runs as an independent test and verifies the exact discounted or non-discounted totals through checkout.

---

# 10. Checkout -> Declined Card -> Valid Payment -> View Order & Print Order ID

Validate the full payment recovery and order-details flow as separate tests:

1. **Checkout -> Declined Card -> Valid Payment -> View Order -> Print Order ID**:
   - Add `Flaky Test Sticker` (`£3.00`), apply `SAVE10` (`£6.69`), proceed to `checkout.html`, and enter UK delivery details.
   - On `payment.html`, submit declined card `4000 0000 0000 0002` and verify `"Your card was declined. Try another card."`.
   - Retry with valid card `4242 4242 4242 4242`, proceed to `confirmation.html`, go to `orders.html`, click `View order`, verify order details, and print the Order ID (`SS-xxxx`).
2. **Standalone Declined Card Verification**:
   - Verify `4000 0000 0000 0002` is rejected on `payment.html`, stays on `payment.html`, and preserves `Basket (1)`.

## Expected Result

Declined card errors are handled cleanly without creating an order, and retrying with a valid card completes the order and prints the confirmed Order ID.
