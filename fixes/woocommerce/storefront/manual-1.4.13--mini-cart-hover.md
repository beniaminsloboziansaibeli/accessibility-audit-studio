---
id: WC-STF-09
platform: woocommerce
theme: storefront
rules: [manual-1.4.13, manual-2.4.7]
wcag: [1.4.13, 2.4.7]
source: WOO-09 (b72b66c, 97a7089)
minutes: 40
title_en: Mini cart opens on keyboard focus and closes with Escape
title_de: Mini-Warenkorb öffnet bei Tastaturfokus und schließt mit Escape
---

<!-- DE: needs native review (title_de) -->

# WC-STF-09 · Mini cart opens on keyboard focus and closes with Escape

## Problem

WCAG 2.4.7 and 1.4.13, found in the manual check. The header mini cart (`.widget_shopping_cart`)
only opens on hover (`left: -999em` otherwise). With the keyboard, Tab goes into its links
(remove, view cart, checkout) while the panel stays off-screen: focus is invisible. On hover the
panel covers the page and Escape does not close it.

## Where

Storefront header cart (`storefront_header_cart()`), CSS `.site-header-cart:hover
.widget_shopping_cart`. Fix: child theme `style.css` + a small script `js/a11y.js` enqueued from
`functions.php`.

## Before / after

```diff
 // functions.php (inside wp_enqueue_scripts)
+    wp_enqueue_script(
+        'storefront-child-a11y',
+        get_stylesheet_directory_uri() . '/js/a11y.js',
+        ['jquery', 'woocommerce'],
+        wp_get_theme()->get('Version'),
+        true
+    );
```

```diff
 /* style.css */
+.site-header-cart:focus-within .widget_shopping_cart {
+  left: 0;
+  display: block;
+}
+.site-header-cart.bfsg-dismissed .widget_shopping_cart {
+  left: -999em !important;
+}
```

```diff
 // js/a11y.js
+document.querySelectorAll('.site-header-cart').forEach(function (cart) {
+  document.addEventListener('keydown', function (event) {
+    if (event.key === 'Escape' && (cart.matches(':hover') || cart.matches(':focus-within'))) {
+      cart.classList.add('bfsg-dismissed');
+      var link = cart.querySelector('.cart-contents');
+      if (link && cart.contains(document.activeElement)) link.focus();
+    }
+  });
+  // A new hover, or focus leaving the cart, ends the dismissal.
+  cart.addEventListener('mouseenter', function () {
+    cart.classList.remove('bfsg-dismissed');
+  });
+  cart.addEventListener('focusout', function (event) {
+    if (!cart.contains(event.relatedTarget)) cart.classList.remove('bfsg-dismissed');
+  });
+});
```

## Verify

- Manual, keyboard: Tab to the cart link: the panel opens; Tab through its links (all visible);
  Escape: panel closes, focus on the cart link; Tab out and back: it opens again.
- Manual, mouse: hover opens it; Escape closes it without moving the pointer; leave and hover
  again: it opens (the first version did not reopen, fixed in 97a7089).
- Mini cart with a product (the remove "×" link is inside it).

## Pitfalls

- Resetting the dismissal on `mouseleave` was not enough: the pointer is often still over the
  header when Escape is pressed. Reset on the next `mouseenter` instead.
- `focusout` fires before focus moves; use `event.relatedTarget`, not `document.activeElement`.
- Escape must not be swallowed when the panel is closed (other components need it).

## Time

40 min (script + keyboard and pointer tests).
