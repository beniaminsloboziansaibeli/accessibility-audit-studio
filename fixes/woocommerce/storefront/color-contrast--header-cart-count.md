---
id: WC-STF-01
platform: woocommerce
theme: storefront
rules: [color-contrast]
wcag: [1.4.3]
source: WOO-01 (a57fe97)
minutes: 10
title_en: Make the header cart count readable
title_de: Warenkorb-Anzahl im Kopfbereich lesbar machen
---

<!-- DE: needs native review (title_de) -->

# WC-STF-01 · Make the header cart count readable

## Problem

axe `color-contrast`, WCAG 1.4.3. The item count next to the header cart ("0 items") is `#333`
drawn at `opacity: .5`, about 3.0:1 against the white header. Appears on every page (8 places in
the T08 baseline: every page type, desktop).

## Where

Storefront parent CSS: `.site-header-cart .cart-contents .count { opacity: .5 }`. Fix goes in the
child theme `style.css`.

## Before / after

```diff
+/* WCAG 1.4.3 · Header cart count ("0 items") was #333 at opacity .5 (about 3.0:1). */
+.site-header-cart .cart-contents .count {
+  opacity: 1;
+}
```

## Verify

- Automated: `a11y scan` → no `color-contrast` on `.cart-contents .count`.
- Manual: DevTools contrast picker on the count ≥ 4.5:1; check with a customised header colour
  (Customizer → Header) too, the theme options can change both colours.

## Pitfalls

- Do not change the colour instead of the opacity: a customised header text colour would then
  be overridden.
- Check the mobile header too; the count is hidden there on small screens in Storefront 4.6.

## Time

10 min (fix + rescan of one page).
