# WooCommerce + Storefront: issues and fixes

Local test shop: WordPress (latest) + WooCommerce + Storefront 4.6.2, WooCommerce sample products.
Scans: 11 pages × desktop + mobile, axe-core 4.14.1 + bfsg-checks 0.1.0. All fixes live in the
child theme [`storefront-child/style.css`](storefront-child/style.css), one commit per ID
(`git log --grep WOO-`).

| ID | WCAG | Places (baseline) | Problem | Fix |
| --- | --- | --- | --- | --- |
| WOO-01 | 1.4.3 | 8 | Header cart count ("0 items") is `#333` at `opacity: .5`, about 3.0:1 | `opacity: 1` |
| WOO-02 | 1.4.3 | 5 | Struck-through regular price next to a sale price: `#6d6d6d` at `opacity: .65`, about 2.6:1 | `opacity: 1` (5.3:1); the line-through still marks the old price |
| WOO-03 | 1.4.3 | 1 | Add-to-cart on variable products is drawn at `opacity: .5 !important` (about 2.4:1) until a variation is chosen, but it is still a working button | Outline style with full opacity; needs `!important` because Storefront uses it |
| WOO-04 | 1.4.1 | 1 | Links inside running text (posts, comments) differ from the text by colour only (1.9:1) | Underline links in `.entry-content p`, `.comment-content` and short descriptions |
| WOO-05 | 2.4.7, 2.5.8 | 7 | Mobile footer bar: the closed search panel sits behind the bar but stays focusable and tappable (Tab lands on an invisible field; it overlaps the bar's buttons) | `visibility: hidden` until the "Search" button opens it |
| WOO-06 | 2.5.8 (2.2, recommended) | 5 | Latest posts/comments widgets and the post date are 18 px high and stacked tightly | `display: inline-block; padding-block: 3px` (≥ 24 px) |

Baseline: 27 places (22 serious, 5 minor; 12 are WCAG 2.2 recommendations). After: 0 places.

## Found in the manual check (2026-11-29)

103 checkpoints ([`manual-check.md`](manual-check.md)): 87 pass, 1 fail, 15 not applicable, after the
fixes below. Method: keyboard walks (Tab, Enter, Escape, arrow keys) and hover tests in Chromium
driven by Playwright, the accessibility tree instead of a screen reader, screenshots at 320 px,
200% zoom, text spacing and landscape, error states (empty and wrong login, invalid coupon,
missing product options), status messages. **No real screen reader (NVDA/VoiceOver) was used.**

| ID | WCAG | Problem | Fix |
| --- | --- | --- | --- |
| WOO-07 | 2.4.7, 2.4.3 | Without assigned menus Storefront prints the page menu twice; on desktop Tab visits 6 invisible links (0 px high box), on phones the closed menu stays focusable | Hide the second copy on desktop, `visibility: hidden` for the closed phone menu |
| WOO-08 | 2.4.7 | Header search submit button is 1 × 1 px but focusable | Shown while focused |
| WOO-09 | 2.4.7, 1.4.13 | Mini cart: Tab went into its links while the panel stayed off-screen; on hover it covers the page and Escape did not close it | Opens on `:focus-within`; Escape closes it (`js/a11y.js`) |
| WOO-10 | 3.2.2 | Changing the sort order reloaded the page at once (on Windows: on every arrow key) | "Sort" button ([`woocommerce/loop/orderby.php`](storefront-child/woocommerce/loop/orderby.php)), change handler removed |
| WOO-11 | 1.4.11 | Text fields: #f2f2f2 on white without a border (1.1:1); cart "+" button about 2.4:1 | 1px #767676 border; full opacity |
| WOO-12 | 2.4.4 | Pagination link named only "→" | Hidden text "Next page" / "Previous page" (`functions.php`) |
| WOO-13 | 2.4.11 (2.2, recommended) | On phones the fixed footer bar covered focused links near the bottom | `scroll-padding-bottom` |
| WOO-14 | 1.4.13, 2.4.7 | Previous/next product tabs slide in on hover over the page, Escape did not close them; with the keyboard they stayed off-screen | Open on focus; Escape closes them |

**Open (content, not code):** 1.1.1 on the product page: the gallery images are described as
"V-Neck T-Shirt - Image 2/3" and do not say which colour they show. The shop owner fixes this in
the media library.

What passed after checking (selection): skip links, keyboard access to every control on the
purchase path, focus order, error messages (`role="alert"`, focus moved to the message, coupon
field with `aria-invalid` and `aria-describedby`), status messages for add to cart, quantity and
removal, autocomplete on login fields, paste allowed in password fields, no CAPTCHA, reflow at
320 px, 200% zoom, text spacing, both orientations.

## Not tested

- **Checkout and payment** (no test order is placed).
- **Screen reader** with real speech output.
- Automated tests and this check find only part of all barriers; this is not a full audit.

## Findings that turned out to be tool errors (fixed in the tool, not in the shop)

| Tool | Symptom on this shop | Cause | Fix (commit) |
| --- | --- | --- | --- |
| discover | Search page saved as a product page | WooCommerce redirects a search with exactly one hit to the product | Try more search terms, reject redirects to another template |
| discover | `/category/uncategorized/` saved as a product category | WordPress post archives looked like categories | `/category/`, `/tag/`, `/author/` are blog pages |
| scanner | Cart scanned empty | Variable products need a variation before "Add to cart" | Choose the first option of each variation select |
| check-skip-link | 8 places "skip link does not work" | Storefront starts with "Skip to navigation", then "Skip to content" | Accept up to three leading skip links |
| check-text-resize-200 | 17 places "text overlaps" | Links in the collapsed mobile menu (`max-height: 0`) were counted as visible | Ignore text clipped away by `overflow` ancestors |
| check-keyboard-unreachable | 4 cart controls "unreachable" | The cart block renders 3–6 s after `load` | Wait until skeletons, loading masks and `aria-busy` are gone |
