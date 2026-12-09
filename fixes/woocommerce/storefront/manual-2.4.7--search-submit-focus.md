---
id: WC-STF-08
platform: woocommerce
theme: storefront
rules: [manual-2.4.7, check-focus-visible]
wcag: [2.4.7]
source: WOO-08 (34b1a11)
minutes: 10
title_en: Show the visually hidden search button while it has focus
title_de: Visuell versteckten Such-Button bei Fokus anzeigen
---

<!-- DE: needs native review (title_de) -->

# WC-STF-08 · Show the visually hidden search button while it has focus

## Problem

WCAG 2.4.7, found in the manual check. The product search submit button is visually hidden
(1 × 1 px, `screen-reader-text` pattern) but stays in the Tab order, so its focus is invisible.

## Where

Header search and mobile footer search (`.widget_product_search form button[type="submit"]`),
WooCommerce `product-searchform.php`. Fix in the child theme `style.css`.

## Before / after

```diff
+/* WCAG 2.4.7 · The search submit button is visually hidden but focusable: shown while focused. */
+.site-search .widget_product_search form button[type="submit"]:focus,
+.storefront-handheld-footer-bar .widget_product_search form button[type="submit"]:focus {
+  clip: auto;
+  clip-path: none;
+  width: auto;
+  height: auto;
+  margin: 0;
+  overflow: visible;
+  position: absolute;
+  top: 0;
+  right: 0;
+  z-index: 10;
+  padding: 0.6em 1em;
+  background-color: #333;
+  color: #fff;
+}
```

## Verify

- Manual: Tab into the search field, Tab again: a visible "Search" button appears over the
  field's right edge with a focus ring; Enter submits.
- Automated: `check-focus-visible` has no finding on the button.

## Pitfalls

- Do not remove the button from the Tab order (`tabindex="-1"`): Enter in the field works, but
  some users and assistive tools expect a real button.
- The same "visually hidden but focusable" pattern is the usual skip-link technique: always
  pair it with a `:focus` rule that shows the element.

## Time

10 min.
