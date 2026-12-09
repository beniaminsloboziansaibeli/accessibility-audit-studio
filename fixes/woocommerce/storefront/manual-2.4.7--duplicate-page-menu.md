---
id: WC-STF-07
platform: woocommerce
theme: storefront
rules: [manual-2.4.7, manual-2.4.3]
wcag: [2.4.7, 2.4.3]
source: WOO-07 (fba5dc1)
minutes: 20
title_en: Take hidden menu links out of the Tab order
title_de: Versteckte Menülinks aus der Tab-Reihenfolge nehmen
---

<!-- DE: needs native review (title_de) -->

# WC-STF-07 · Take hidden menu links out of the Tab order

## Problem

Found in the manual check (WCAG 2.4.7, 2.4.3); the automated tools did not report it. When no
menus are assigned (Appearance → Menus), Storefront prints the page menu twice: once as the
primary menu and once as the handheld menu. On desktop the second copy sits in a 0 px high box,
so Tab visits 6 invisible links. On phones the closed menu (`max-height: 0`) keeps its links
focusable too.

## Where

Storefront `storefront_primary_navigation()` (`inc/storefront-template-functions.php`). Fix in
the child theme `style.css`. Better long-term fix for the shop: assign real menus to both
locations.

## Before / after

```diff
+/* WCAG 2.4.7 / 2.4.3 · Without assigned menus the page menu is printed twice. Hidden copies are
+   taken out of the Tab order; the open phone menu is unchanged. */
+@media (min-width: 768px) {
+  .main-navigation > div.menu + div.menu,
+  .main-navigation .handheld-navigation {
+    display: none;
+  }
+}
+@media (max-width: 767px) {
+  .main-navigation:not(.toggled) > div.menu,
+  .main-navigation:not(.toggled) .handheld-navigation {
+    visibility: hidden;
+  }
+}
```

## Verify

- Manual, desktop: Tab from the skip links through the header; every focus stop is visible and
  appears once.
- Manual, 375 px: closed menu → Tab skips it; "Menu" button → links reachable; close → gone again.
- Automated: `check-focus-order` / `check-keyboard-unreachable` stay clean (no new findings).

## Pitfalls

- Check the breakpoint: Storefront switches at 768 px; a child theme with another breakpoint
  needs the media queries adjusted.
- `visibility: hidden` on the closed phone menu must not apply while `.toggled` is set, or the
  open menu becomes empty.
- If the shop assigns menus later, the duplicate disappears and this CSS is harmless.

## Time

20 min (including the keyboard walk on both viewports).
