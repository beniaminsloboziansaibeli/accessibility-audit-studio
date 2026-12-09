# Shopify Dawn 16.2.0: issues and fixes

A Shopify development store (Basic plan, Shopify's generated test data: snowboards,
ski wax, a gift card), Dawn 16.2.0 from the Theme Store as the live theme, English storefront.
Not a real business. The theme is in [`theme/`](theme/), committed unchanged first
(`git log -- case-studies/dawn/theme`), then one commit per ID (`git log --grep DAWN-`).

Scans run against the local preview of `shopify theme dev` (127.0.0.1:9292), which serves the
local theme files as an unpublished development theme: the fixes were never pushed to the live
theme. 8 pages × desktop + mobile, axe-core 4.14.1 + bfsg-checks, cart filled with one product.
Login is not part of the scan: the store uses Shopify's new customer accounts, so `/account/login`
leads to a login page hosted by Shopify, outside the theme.

| ID | WCAG | Places (baseline) | Problem | Fix |
| --- | --- | --- | --- | --- |
| DAWN-01 | 4.1.2, 1.3.1 | 1 (critical) | Product page: the quantity field has no accessible name. The visible label text "Quantity" is `aria-hidden`, and Dawn's own visually hidden label is linked to the `<label>` (with `aria-labelledby`), not to the input | The input points to the visually hidden label with `aria-labelledby` ([main-product.liquid](theme/sections/main-product.liquid), same in [featured-product.liquid](theme/sections/featured-product.liquid)). The `<label>` keeps its `aria-labelledby` because `assets/product-info.js` uses it to refresh the "in cart" text |

Baseline: 1 place (critical). After: 0 places. Checked in Chromium's accessibility tree: the
field is now `spinbutton "Quantity"`.

## Manual check (2026-11-30)

94 checkpoints ([`manual-check.md`](manual-check.md)): **81 pass, 0 fail, 13 not applicable**,
in 42 minutes (16:29–17:11, including writing the test scripts). Method as for WooCommerce and
Shopware: keyboard, focus and dialog tests driven by Playwright, accessibility tree, screenshots of
focus states, error and status messages, text spacing, 320 px and 200 % zoom. **No real screen
reader was used.**

Not applicable: no video or audio (1.2.x, 1.4.2), no time limits (2.2.1), no motion control
(2.5.4), no text in another language (3.1.2), no personal data fields in the cart (1.3.5), and
checkout is hosted by Shopify outside the theme (3.3.4, 3.3.7).

What passed (selection): skip link (first Tab, Enter moves to the main content); visible focus on
every control (product cards draw it on `::after` around the whole card, the footer country
selector on `::after`, the account icon of the new customer accounts as a blue ring); search
dialog (focus moves into the field, stays inside, Escape closes it and returns focus to the search
button); "added to cart" dialog (`role="dialog"`, focus moves in, Escape returns focus to "Add to
cart"); mobile menu (Escape closes it and returns focus to "Menu"); sorting and filtering keep
focus and announce "10 of 13 products" (`role="status"`); cart quantity errors ("Only 50 items
were added to your cart due to availability.", `role="alert"`) and the new total ("New estimated
total", polite live region); search results and "No results found" as status messages; contact
form fields with labels and `autocomplete`; no horizontal scrolling at 320 px or at 200 % zoom;
text spacing does not cut off visible text.

Not fully verified: the predictive search dropdown did not return results through the local
preview (it stayed at "Loading…"), so its announcements could not be checked. The contact form
was only checked for the browser's own validation (wrong email format); server-side error messages
were not triggered.

## Tool errors found on Dawn (fixed in the tool, with tests)

| Problem | Fix |
| --- | --- |
| `discover` found no product page: a password-protected dev store serves no product sitemap | Products are taken from the links on the collection pages already fetched |
| The first product picked was a sold-out gift card, so the cart was scanned empty | Sold-out products are picked last; the scanner tries the next product page if one cannot be added |
| 78 false contrast failures: Dawn fades sections in when they scroll into view, and axe measured the half-transparent text | The scanner scrolls through each page step by step and waits for finite animations before axe runs |

## Own checks: 10 places checked by hand

The own checks (`source = check`) found nothing on Dawn, so instead of judging reported problems
we checked 10 places where they could have failed. All 10 "nothing found" results are correct:

| # | Check | Place | Result |
| --- | --- | --- | --- |
| 1 | skip-link | Home: first Tab shows "Skip to content", Enter + Tab lands on "Shop all" in `<main>` | correct |
| 2 | keyboard (trap) | "Added to cart" dialog: focus cycles inside, Escape releases it | correct (not a trap) |
| 3 | keyboard (trap) | Search dialog: focus stays inside, Escape releases it | correct (not a trap) |
| 4 | focus-visible | Header links: 2 px outline | correct |
| 5 | focus-visible | Product cards: ring drawn on the link's `::after` around the card | correct |
| 6 | focus-visible | Footer country selector: ring drawn on `::after` | correct |
| 7 | focus-visible | Account icon (`shopify-account` element): visible ring | correct |
| 8 | reflow-320 | Home, collection, product, cart, contact at 320 px: no horizontal scrolling (one transient 344 px width on a first load, not reproduced in 4 further runs) | correct |
| 9 | zoom-200 | Same 5 pages at 683 × 384: no horizontal scrolling, no cut-off text | correct |
| 10 | autoplay | Home: no carousel or video; the scroll fade-ins end in under 1 s | correct (not motion over 5 s) |
