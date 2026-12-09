---
id: SW6-06
platform: shopware
theme: generic
rules: [button-name, manual-4.1.2]
wcag: [4.1.2]
source: SW-06 (276baaf)
minutes: 20
title_en: Name the add-product and voucher buttons in the cart
title_de: Buttons „Produkt hinzufügen“ und „Gutschein einlösen“ im Warenkorb benennen
---

<!-- DE: needs native review (title_de) -->

# SW6-06 · Name the add-product and voucher buttons in the cart

## Problem

WCAG 4.1.2, found in the manual check. The checkmark submit buttons next to "add product by
number" and "voucher code" take their name from the text field next to them
(`aria-labelledby`), which is empty until something is typed: the buttons have no name. The
automated scan did not report it.

## Where

`storefront/page/checkout/cart/index.html.twig` (blocks `page_checkout_cart_add_product_submit`,
`page_checkout_cart_add_promotion_submit`) and
`storefront/component/checkout/add-product-by-number.html.twig`. Overrides in the fixes plugin +
snippets `bfsgA11y.addProduct` / `bfsgA11y.addPromotion` (DE "Produkt hinzufügen", "Gutschein
einlösen"; EN "Add product", "Redeem voucher").

## Before / after

```diff
+{% block page_checkout_cart_add_product_submit %}
+    <button class="btn btn-outline-secondary add-product-button"
+            type="submit"
+            aria-label="{{ 'bfsgA11y.addProduct'|trans|striptags }}"
+            id="addProductButton">
+        {% sw_icon 'checkmark' %}
+    </button>
+{% endblock %}
+
+{% block page_checkout_cart_add_promotion_submit %}
+    <button class="btn btn-outline-secondary checkout-aside-add-promotion-button"
+            type="submit"
+            aria-label="{{ 'bfsgA11y.addPromotion'|trans|striptags }}"
+            id="addPromotion">
+        {% sw_icon 'checkmark' %}
+    </button>
+{% endblock %}
```

## Verify

- Automated: cart with a product, no `button-name`.
- Manual: accessibility tree shows "Produkt hinzufügen" / "Gutschein einlösen"; an invalid voucher
  still shows the error message.

## Pitfalls

- Override both templates: the add-by-number block exists in the cart page and in the reusable
  component (off-canvas / other layouts).
- `aria-labelledby` pointing at an input gives the input's **value**, not its label: a common
  pattern to look for in other themes too.

## Time

20 min.
