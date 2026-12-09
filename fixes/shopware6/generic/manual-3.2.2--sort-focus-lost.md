---
id: SW6-07
platform: shopware
theme: generic
rules: [manual-3.2.2, manual-2.4.3]
wcag: [3.2.2, 2.4.3]
source: SW-07 (e378f04)
minutes: 40
title_en: Keep keyboard focus on the sort select after sorting
title_de: Tastaturfokus nach dem Sortieren auf der Sortierauswahl halten
---

<!-- DE: needs native review (title_de) -->

# SW6-07 · Keep keyboard focus on the sort select after sorting

## Problem

WCAG 3.2.2 / 2.4.3, found in the manual check. Changing the sort order re-renders the listing
(including the sort select itself) via AJAX, and keyboard focus falls back to the top of the
page.

## Where

Shopware listing plugin (`listing.plugin`), select `select.sorting`. Fix: a small script in the
fixes plugin (`Resources/public/a11y.js`), loaded from a `storefront/base.html.twig` override
(block `base_body_script`), installed with `bin/console assets:install`.

## Before / after

```diff
 {# storefront/base.html.twig #}
+{% sw_extends '@Storefront/storefront/base.html.twig' %}
+{% block base_body_script %}
+    {{ parent() }}
+    <script src="{{ asset('bundles/bfsga11yfixes/a11y.js', 'asset') }}" defer></script>
+{% endblock %}
```

```diff
 // Resources/public/a11y.js
+document.addEventListener('change', function (event) {
+  var select = event.target;
+  if (!(select instanceof HTMLSelectElement) || !select.classList.contains('sorting')) return;
+  var observer = new MutationObserver(function () {
+    if (document.contains(select)) return;
+    var replacement = document.querySelector('select.sorting');
+    if (replacement) {
+      replacement.focus();
+      observer.disconnect();
+    }
+  });
+  observer.observe(document.body, { childList: true, subtree: true });
+  setTimeout(function () {
+    observer.disconnect();
+  }, 10000);
+});
```

## Verify

- Manual: category page, Tab to the sort select, change it with the keyboard: the list updates
  and focus is on the (new) sort select; Tab continues into the products.
- Pagination links re-render the same way: check whether focus is kept there too (not fixed in
  T08).

## Pitfalls

- Unlike WooCommerce (WC-GEN-01) the page does not reload, so a button is not needed; the
  problem is only the lost focus.
- A plain `<script>` is the least invasive option; a JS plugin built with the Shopware build
  chain is cleaner for bigger changes but needs `bin/build-storefront.sh`.
- Remember `assets:install` + `cache:clear` on deploy.

## Time

40 min.
