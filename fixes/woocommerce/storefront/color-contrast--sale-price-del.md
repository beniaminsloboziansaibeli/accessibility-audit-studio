---
id: WC-STF-02
platform: woocommerce
theme: storefront
rules: [color-contrast]
wcag: [1.4.3]
source: WOO-02 (a84481f)
minutes: 10
title_en: Make the struck-through old price readable
title_de: Durchgestrichenen alten Preis lesbar machen
---

<!-- DE: needs native review (title_de) -->

# WC-STF-02 · Make the struck-through old price readable

## Problem

axe `color-contrast`, WCAG 1.4.3. The regular price shown next to a sale price (`<del>`) is
`#6d6d6d` at `opacity: .65`, about 2.6:1. Appears on product lists, product pages and widgets
(5 places in T08).

## Where

Storefront parent CSS on `.price del`. Fix in the child theme `style.css`.

## Before / after

```diff
+/* WCAG 1.4.3 · Regular price next to a sale price: #6d6d6d at opacity .65 (about 2.6:1).
+   Full opacity gives 5.3:1; the line-through still marks it as the old price. */
+.price del,
+.price del .woocommerce-Price-amount {
+  opacity: 1;
+}
```

## Verify

- Automated: no `color-contrast` on `.price del` (product list, product page, "On sale" block).
- Manual: the old price is still visually different (line-through), and a screen reader still
  announces it as removed/old price where the browser supports `<del>`.

## Pitfalls

- axe also checks text inside `<del>`; "it is only the old price" does not exempt it (it is not
  "incidental" text).
- WooCommerce blocks (`wc-block-components-product-price__regular`) use their own class; check
  block-based product lists separately.

## Time

10 min.
