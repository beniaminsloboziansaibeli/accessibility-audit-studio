---
id: WC-STF-05
platform: woocommerce
theme: storefront
rules: [target-size, manual-2.4.7]
wcag: [2.4.7, 2.5.8]
source: WOO-05 (a415f17)
minutes: 15
title_en: Hide the closed mobile search panel from keyboard and touch
title_de: Geschlossenes mobiles Suchfeld für Tastatur und Touch ausblenden
---

<!-- DE: needs native review (title_de) -->

# WC-STF-05 · Hide the closed mobile search panel from keyboard and touch

## Problem

axe `target-size` (WCAG 2.5.8, 7 places in T08) and an invisible focus (WCAG 2.4.7). In the
mobile footer bar (`.storefront-handheld-footer-bar`) the closed search panel is only moved
behind the bar (`bottom: -2em`). It stays focusable and tappable: Tab lands on an invisible
field, and its box overlaps the bar's buttons, so the targets are too small.

## Where

Storefront `inc/storefront-template-functions.php` → `storefront_handheld_footer_bar_search()`;
fix in the child theme `style.css`.

## Before / after

```diff
+/* WCAG 2.4.7 / 2.5.8 · The closed search panel sits behind the mobile footer bar but stays
+   focusable and tappable. Hidden until the "Search" button opens it. */
+.storefront-handheld-footer-bar ul li.search:not(.active) .site-search {
+  visibility: hidden;
+}
```

## Verify

- Automated: mobile scan, no `target-size` on the footer bar links.
- Manual (phone viewport): Tab through the page end: focus never disappears into the bar; tap
  "Search": the field opens and gets focus; tap again: it closes.

## Pitfalls

- `visibility: hidden` (not `display: none`) keeps Storefront's slide-in animation working.
- Do not add `tabindex="-1"` to the input: it would stay unreachable after opening.

## Time

15 min.
