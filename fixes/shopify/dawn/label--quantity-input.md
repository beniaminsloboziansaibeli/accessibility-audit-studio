---
id: SHOP-DAWN-01
platform: shopify
theme: dawn
rules: [label, manual-4.1.2]
wcag: [4.1.2]
source: DAWN-01 (06ce652)
minutes: 10
title_en: Name the quantity field on product pages
title_de: Mengenfeld auf Produktseiten benennen
---

<!-- DE: needs native review (title_de) -->

# SHOP-DAWN-01 · Name the quantity field on product pages

## Problem

WCAG 4.1.2 (axe `label`, critical). In Dawn 16.2.0 the quantity input on the product page has no
accessible name. Its `<label>` contains the visible text "Quantity", but inside
`<span aria-hidden="true">`, so the label gives the input an empty name. Dawn also renders a
visually hidden span (`#quantity-label-{{ section.id }}`, "Quantity" or "Quantity (2 in cart)"),
but links it with `aria-labelledby` to the `<label>`, not to the input.

## Where

`sections/main-product.liquid` and `sections/featured-product.liquid` (the same block appears in
both), inside the `quantity_selector` block: the `<input class="quantity__input">`.

## Before / after

```diff
                         <input
                           class="quantity__input"
                           type="number"
                           name="quantity"
                           id="Quantity-{{ section.id }}"
+                          aria-labelledby="quantity-label-{{ section.id }}"
                           data-cart-quantity="{{ cart_qty }}"
```

## Verify

- Automated: product page on desktop and mobile, no `label` finding.
- Manual: the accessibility tree (Chromium DevTools or Playwright `ariaSnapshot`) shows
  `spinbutton "Quantity"`; after adding to the cart and reloading, the name includes the cart
  count. The "−" / "+" buttons keep their own names.

## Pitfalls

- Do not remove `aria-labelledby` from the `<label>`: `assets/product-info.js`
  (`updateQuantityRules`) reads it to refresh the hidden text after a variant change.
- Fix both sections: a shop that uses the "Featured product" section on the home page has the
  same field there.
- The cart page (`main-cart-items.liquid`) names its quantity inputs differently and passes;
  check it, but it does not need this change.
- Themes based on Dawn (and older Dawn versions) may have the same markup: search for
  `aria-hidden="true">{{ 'products.product.quantity.label'`.

## Time

10 min (find, fix, verify in the accessibility tree).
