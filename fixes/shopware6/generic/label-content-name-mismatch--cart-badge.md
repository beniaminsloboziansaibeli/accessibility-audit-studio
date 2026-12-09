---
id: SW6-02
platform: shopware
theme: generic
rules: [label-content-name-mismatch]
wcag: [2.5.3]
source: SW-02 (ab555e5)
minutes: 20
title_en: Cart button name starts with the visible item count
title_de: Name des Warenkorb-Buttons beginnt mit der sichtbaren Anzahl
---

<!-- DE: needs native review (title_de) -->

# SW6-02 · Cart button name starts with the visible item count

## Problem

axe `label-content-name-mismatch`, WCAG 2.5.3 (mobile). On phones the cart button only shows
the item count ("1"), but its name comes from "Warenkorb enthält eine Position …" (the number as
a word), so the visible label is not part of the name.

## Where

`storefront/layout/header/actions/cart-widget.html.twig`, block
`layout_header_actions_cart_widget`. Template override in the fixes plugin.

## Before / after

```diff
+{% sw_extends '@Storefront/storefront/layout/header/actions/cart-widget.html.twig' %}
+
+{# WCAG 2.5.3 · The name now starts with the visible number. Core markup otherwise. #}
+{% block layout_header_actions_cart_widget %}
+    {% set lineItemCount = page.cart.lineItems|length %}
     …(core markup unchanged)…
     <span class="visually-hidden" id="cart-widget-aria-label">
+        {% if lineItemCount > 0 %}{{ lineItemCount }} – {% endif %}
         {{ 'checkout.cartScreenReaderUpdate'|trans({ … })|sw_sanitize }}
     </span>
+{% endblock %}
```

Full file: `case-studies/shopware/BfsgA11yFixes/src/Resources/views/storefront/layout/header/actions/cart-widget.html.twig`.

## Verify

- Automated: mobile scan with a product in the cart, no `label-content-name-mismatch` on the
  cart button.
- Manual: name reads "1 – Warenkorb enthält eine Position …"; the off-canvas cart still updates
  the label after adding a product (it replaces the widget via AJAX).

## Pitfalls

- The widget is re-rendered by the off-canvas cart: test after "add to cart", not only on load.
- Empty cart: no badge is shown, so nothing is prepended.

## Time

20 min.
