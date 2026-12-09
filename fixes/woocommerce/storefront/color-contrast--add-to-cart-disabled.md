---
id: WC-STF-03
platform: woocommerce
theme: storefront
rules: [color-contrast]
wcag: [1.4.3]
source: WOO-03 (7066d14, 477effa)
minutes: 15
title_en: Readable add-to-cart button before a variation is chosen
title_de: Lesbarer Warenkorb-Button, bevor eine Variante gewählt ist
---

<!-- DE: needs native review (title_de) -->

# WC-STF-03 · Readable add-to-cart button before a variation is chosen

## Problem

axe `color-contrast`, WCAG 1.4.3. On variable products the add-to-cart button has the class
`.disabled` until size/colour are chosen, and Storefront draws it at `opacity: .5 !important`
(about 2.4:1). It is not a disabled control: pressing it shows which option is missing, so the
contrast exception for inactive components does not apply.

## Where

Product page, `form.cart .single_add_to_cart_button.disabled` (WooCommerce
`single-product/add-to-cart/variation-add-to-cart-button.php`). Fix in the child theme
`style.css`.

## Before / after

```diff
+/* WCAG 1.4.3 · Variable products: add-to-cart is drawn at opacity .5 until options are chosen,
+   but it still works (explains what is missing). Outline style instead.
+   Storefront sets `opacity: .5 !important` on every .disabled button, hence !important. */
+form.cart .single_add_to_cart_button.disabled,
+form.cart .single_add_to_cart_button.disabled:hover {
+  opacity: 1 !important;
+  background-color: #fff;
+  color: #333;
+  border: 2px dashed #333;
+}
```

## Verify

- Automated: product page with variations, no `color-contrast` on the button.
- Manual: the button still looks different from the active state (dashed outline); pressing it
  without a choice shows WooCommerce's message; after choosing options it looks normal.

## Pitfalls

- The first attempt without `!important` had no effect (T08 commit 477effa): Storefront's rule
  wins. Check computed `opacity` in DevTools, not just the stylesheet.
- Keep a visible difference between "choose options first" and "ready", but by shape (outline,
  dashes), not by fading the text.

## Time

15 min.
