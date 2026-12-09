# Shopware 6.7 (default Storefront theme): issues and fixes

Local test shop: Shopware 6.7.16.2 with the official demo data plugin (SwagPlatformDemoData 2.1.0),
German storefront. Scans: 10 pages × desktop + mobile, axe-core 4.14.1 + bfsg-checks 0.1.0.
All fixes live in the plugin [`BfsgA11yFixes`](BfsgA11yFixes) (Twig template overrides only, no
database changes), one commit per ID (`git log --grep SW-`).

| ID | WCAG | Places (baseline) | Problem | Fix |
| --- | --- | --- | --- | --- |
| SW-01 | 2.5.3 | 7 | Currency button shows "€ Euro" but is named "Währung ändern (Euro ist die aktuelle Währung)" | Name starts with the visible text: "Euro – Währung ändern" ([template](BfsgA11yFixes/src/Resources/views/storefront/layout/header/actions/currency-widget.html.twig)) |
| SW-02 | 2.5.3 | 1 | On phones the cart button only shows the count ("1"), but its name says "eine Position" | Name starts with the visible number ([template](BfsgA11yFixes/src/Resources/views/storefront/layout/header/actions/cart-widget.html.twig)) |
| SW-03 | 2.4.2 | 1 | Layouts opened via `/page/cms/{id}` (contact form, shipping page linked from the footer) have an empty `<title>` | Fallback: layout name + shop name ([template](BfsgA11yFixes/src/Resources/views/storefront/layout/meta.html.twig)). The shop should also give these layouts descriptive names in the admin |

Baseline: 9 places (all serious). After: 0 places.

## Found in the manual check (2026-11-29)

103 checkpoints ([`manual-check.md`](manual-check.md)): 88 pass, 2 fail, 13 not applicable, after the
fixes below. Same method as for WooCommerce (keyboard and hover tests driven by Playwright,
accessibility tree, screenshots, error and status states). **No real screen reader was used.**
The category checks were done on `/Bekleidung/`: the two categories `discover` picked
(Backwaren, Fisch) are empty in the demo data.

| ID | WCAG | Problem | Fix |
| --- | --- | --- | --- |
| SW-04 | 1.3.1, 2.4.6 | Category pages had an empty `<h1>` (the category name element rendered nothing) | Falls back to the category name ([template](BfsgA11yFixes/src/Resources/views/storefront/element/cms-element-category-name.html.twig)) |
| SW-05 | 1.3.1 | The contact form title "Kontaktformular" looks like a heading but was a `<div>` | `<h2>` with the same look ([template](BfsgA11yFixes/src/Resources/views/storefront/element/cms-element-form.html.twig)) |
| SW-06 | 4.1.2 | Cart: the checkmark buttons for "add product by number" and "voucher" took their name from the empty text field next to them (`aria-labelledby`), so they had no name | `aria-label` "Produkt hinzufügen" / "Gutschein einlösen" ([cart](BfsgA11yFixes/src/Resources/views/storefront/page/checkout/cart/index.html.twig), [component](BfsgA11yFixes/src/Resources/views/storefront/component/checkout/add-product-by-number.html.twig)) |
| SW-07 | 3.2.2, 2.4.3 | Changing the sort order re-rendered the listing and focus fell back to the top of the page | Focus goes back to the sort select ([`a11y.js`](BfsgA11yFixes/src/Resources/public/a11y.js)) |
| SW-08 | 1.4.13 | Main navigation dropdowns open on hover over the page and Escape did not close them | Escape closes them (same script) |

The script is installed with `bin/console assets:install` and loaded from a `base.html.twig` override.

**Open (content, not code):**
- 1.1.1 product page: the gallery images of the variants (blue, red shirt) have an empty alt text.
- 2.4.2 home page: the title is "Katalog #1" (name of the demo root category).

Both are fixed by the shop owner in the admin (media alt texts, SEO title).

What passed (selection): skip links, keyboard access to the dropdown navigation (Enter opens it,
`aria-expanded`), focus visible on the variant buttons, off-canvas cart as a modal dialog (focus
inside, Escape closes, focus returns), status messages ("1 Produkt zum Warenkorb hinzugefügt",
"Warenkorb aktualisiert"), form errors (inline, `aria-invalid`, `aria-describedby`, focus on the first
field with an error), autocomplete on all address fields, paste allowed, no CAPTCHA, "delivery address
same as billing" (no redundant entry), consistent help (hotline and contact form in the footer on
every page), reflow, zoom, text spacing, orientation.

## Not tested

- **Checkout and payment** (no test order is placed).
- **Screen reader** with real speech output.
- The English storefront (the demo data is German only).

## Findings that turned out to be tool or setup errors

| Where | Symptom | Cause | Fix |
| --- | --- | --- | --- |
| Local setup | First scan: over 200 places, 7 "critical" | PHP's built-in server sent the theme CSS through `index.php` (HTTP 404), so pages were scanned unstyled | `router.php` serves existing files; the scanner now fails a scan whose own stylesheets do not load |
| scanner | "no cookie banner found" | Shopware's own cookie bar was unknown | Click "Nur technisch notwendige" |
| discover | No sitemap pages | `sitemap-*.xml.gz` is gzipped without `Content-Encoding` | Unpack gzip bodies |
| discover | Categories saved as products | Each listing box has its own add-to-cart form | Only the detail buy box marks a product page; SEO URLs `{name}/{number}` are products |
| discover | No CMS page | Footer links `/page/cms/{id}` were unknown, and category URLs used up the attempts | `/page/cms/` is CMS; header/footer links with an exact match are tried first |
| check-keyboard-unreachable | Cart line image link "unreachable" | It has `tabindex="-1"` on purpose; the product name next to it links to the same page | Accept duplicate links taken out of the Tab order |
