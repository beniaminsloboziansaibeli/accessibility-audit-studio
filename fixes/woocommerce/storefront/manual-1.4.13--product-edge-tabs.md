---
id: WC-STF-12
platform: woocommerce
theme: storefront
rules: [manual-1.4.13, manual-2.4.7]
wcag: [1.4.13, 2.4.7]
source: WOO-14 (d0de5b8)
minutes: 30
title_en: Previous/next product tabs open on focus and close with Escape
title_de: Vorheriges/nächstes Produkt: Reiter öffnen bei Fokus und schließen mit Escape
---

<!-- DE: needs native review (title_de) -->

# WC-STF-12 · Previous/next product tabs open on focus and close with Escape

## Problem

WCAG 1.4.13 and 2.4.7, found in the manual check. On product pages Storefront shows
previous/next product tabs at the screen edges. On hover they slide in as 500 px panels over the
page, and Escape does not close them. With the keyboard they stay almost off-screen while
focused.

## Where

Storefront `storefront_single_product_pagination()` (`.storefront-product-pagination a[rel=prev|next]`).
Fix in the child theme `style.css` + `js/a11y.js` (enqueued as in WC-STF-09).

## Before / after

```diff
 /* style.css */
+.storefront-product-pagination a[rel="prev"]:focus {
+  left: 0;
+}
+.storefront-product-pagination a[rel="next"]:focus {
+  right: 0;
+}
+.storefront-product-pagination a[rel="prev"].bfsg-dismissed {
+  left: -455px !important;
+}
+.storefront-product-pagination a[rel="next"].bfsg-dismissed {
+  right: -455px !important;
+}
```

```diff
 // js/a11y.js
+document.querySelectorAll('.storefront-product-pagination a').forEach(function (tab) {
+  document.addEventListener('keydown', function (event) {
+    if (event.key === 'Escape' && (tab.matches(':hover') || tab === document.activeElement)) {
+      tab.classList.add('bfsg-dismissed');
+    }
+  });
+  tab.addEventListener('mouseenter', function () {
+    tab.classList.remove('bfsg-dismissed');
+  });
+  tab.addEventListener('focus', function () {
+    tab.classList.remove('bfsg-dismissed');
+  });
+});
```

## Verify

- Manual, keyboard: Tab to the tabs at the end of the product page: each slides in fully while
  focused; Escape slides it back; Tab on and back: it opens again.
- Manual, mouse: hover → open; Escape → closed without moving the pointer; leave and hover → open.

## Pitfalls

- The `-455px` offset matches Storefront 4.6; if a theme update changes the panel width, the
  dismissed state shows a gap. Read the parent value in DevTools before copying.
- A simpler alternative for a client who does not need the feature: remove the tabs
  (`remove_action('woocommerce_after_single_product_summary', 'storefront_single_product_pagination', 30)`).
  Offer it, but only with the client's written OK (it removes a feature).

## Time

30 min.
