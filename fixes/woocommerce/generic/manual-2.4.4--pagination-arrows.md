---
id: WC-GEN-02
platform: woocommerce
theme: generic
rules: [manual-2.4.4]
wcag: [2.4.4]
source: WOO-12 (e122638)
minutes: 15
title_en: Name the previous/next pagination links
title_de: Vor-/Zurück-Links der Seitennavigation benennen
---

<!-- DE: needs native review (title_de) -->

# WC-GEN-02 · Name the previous/next pagination links

## Problem

WCAG 2.4.4, found in the manual check. The product list pagination links are named only "←" /
"→". axe accepts any text, so it does not report it; screen readers read "right arrow, link".

## Where

WooCommerce `woocommerce/loop/pagination.php` via the `woocommerce_pagination_args` filter. Not
Storefront-specific (tested on Storefront in T08). Fix in the child theme `functions.php`; use the
child theme's own text domain (T08: `storefront-child`).

## Before / after

```diff
+/**
+ * WCAG 2.4.4 · Product list pagination: previous/next links were named only "←" / "→".
+ */
+add_filter('woocommerce_pagination_args', function (array $args): array {
+    $args['prev_text'] = '&larr;<span class="screen-reader-text">' . esc_html__('Previous page', 'storefront-child') . '</span>';
+    $args['next_text'] = '&rarr;<span class="screen-reader-text">' . esc_html__('Next page', 'storefront-child') . '</span>';
+    return $args;
+});
```

## Verify

- Manual: accessibility tree (DevTools) shows "→ Next page" for the link; the arrows look
  unchanged.
- A category with more products than one page (or set "Products per page" low on staging).

## Pitfalls

- The theme must have a `.screen-reader-text` class (Storefront and WordPress core do); in other
  themes check it exists, or the text becomes visible.
- Blog pagination (`the_posts_pagination`) is a different function with its own arguments.
- Translate the strings for DE shops ("Nächste Seite", "Vorherige Seite").

## Time

15 min.
