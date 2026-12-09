---
id: WC-STF-10
platform: woocommerce
theme: storefront
rules: [manual-1.4.11]
wcag: [1.4.11]
source: WOO-11 (43d7223)
minutes: 15
title_en: Visible text field borders and quantity button contrast
title_de: Sichtbare Ränder für Eingabefelder und Kontrast der Mengen-Buttons
---

<!-- DE: needs native review (title_de) -->

# WC-STF-10 · Visible text field borders and quantity button contrast

## Problem

WCAG 1.4.11 (non-text contrast), found in the manual check; axe does not test it. Text fields
(search, login, quantity, coupon) are `#f2f2f2` boxes on white without a border (1.1:1), so
their edges are not visible. The "+" quantity button of the cart block is `#6d6d6d` at
`opacity: .6` (about 2.4:1).

## Where

Storefront base form styles; WooCommerce Blocks cart quantity selector. Fix in the child theme
`style.css`.

## Before / after

```diff
+/* WCAG 1.4.11 · Text fields were #f2f2f2 on white without a border (1.1:1); the cart "+"
+   button was #6d6d6d at opacity .6 (about 2.4:1). */
+input[type="text"],
+input[type="search"],
+input[type="email"],
+input[type="password"],
+input[type="number"],
+input[type="tel"],
+input[type="url"],
+textarea {
+  border: 1px solid #767676;
+}
+.wc-block-components-quantity-selector .wc-block-components-quantity-selector__button:not(:disabled) {
+  opacity: 1;
+}
```

## Verify

- Manual: DevTools contrast between border and background ≥ 3:1 (#767676 on white: 4.5:1) for
  search, login, account, cart quantity, coupon fields; "+"/"−" ≥ 3:1 when active.
- The disabled "−" at quantity 1 may stay faint (inactive component).
- Check checkout fields too, but **without placing an order**.

## Pitfalls

- `select` elements and block-checkout fields (`wc-block-components-text-input`) have their own
  styles; check them separately.
- Don't use the field background alone to reach 3:1: the border (or the field's edge) is what
  identifies the control.

## Time

15 min.
