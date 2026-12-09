---
id: WC-STF-11
platform: woocommerce
theme: storefront
rules: [manual-2.4.11]
wcag: [2.4.11]
source: WOO-13 (a3950de)
minutes: 10
title_en: Keep focused elements above the fixed mobile footer bar
title_de: Fokussierte Elemente über der festen mobilen Fußleiste halten
---

<!-- DE: needs native review (title_de) -->

# WC-STF-11 · Keep focused elements above the fixed mobile footer bar

## Problem

WCAG 2.4.11 (WCAG 2.2, reported as a recommendation), found in the manual check. On phones the
fixed footer bar (account, search, cart) covers elements that receive focus near the bottom of
the screen.

## Where

Storefront `.storefront-handheld-footer-bar` (`position: fixed; bottom: 0`). Fix in the child
theme `style.css`. The same pattern applies to any sticky footer bar, cookie bar or chat button.

## Before / after

```diff
+/* WCAG 2.4.11 · On phones the fixed footer bar covered focused elements near the bottom. */
+@media (max-width: 767px) {
+  html {
+    scroll-padding-bottom: 5em;
+  }
+}
```

## Verify

- Manual, 375 px with keyboard: Tab through a long page; every focused element stays fully
  above the bar.
- Measure the bar height in DevTools; `5em` must be at least that.

## Pitfalls

- `scroll-padding` works for focus scrolling in current browsers, but the element must not be
  focused while already in the covered area without scrolling (e.g. on page load at the bottom).
- If the shop adds a cookie bar or chat bubble at the bottom, increase the padding.

## Time

10 min.
