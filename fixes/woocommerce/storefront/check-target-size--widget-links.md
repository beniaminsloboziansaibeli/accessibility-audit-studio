---
id: WC-STF-06
platform: woocommerce
theme: storefront
rules: [check-target-size, target-size]
wcag: [2.5.8]
source: WOO-06 (0d00690)
minutes: 10
title_en: Larger tap targets for small text links in widgets and post meta
title_de: Größere Tippflächen für kleine Textlinks in Widgets und Beitragsdaten
---

<!-- DE: needs native review (title_de) -->

# WC-STF-06 · Larger tap targets for small text links in widgets and post meta

## Problem

Own check `check-target-size`, WCAG 2.5.8 (WCAG 2.2, reported as a recommendation). The "Latest
posts" / "Latest comments" widget links and the post date are 18 px high and stacked without
spacing (5 places in T08, mobile).

## Where

Sidebar and footer widgets, `.posted-on` in post meta. Fix in the child theme `style.css`.

## Before / after

```diff
+/* WCAG 2.5.8 · Widget links and the post date were 18 px high and stacked tightly.
+   3 px padding above and below gives at least 24 px. */
+.widget li a,
+.wp-block-latest-posts__post-title,
+.wp-block-latest-comments__comment-author,
+.wp-block-latest-comments__comment-link,
+.posted-on a {
+  display: inline-block;
+  padding-block: 3px;
+}
```

## Verify

- Automated: mobile scan, no `check-target-size` / `target-size` on these links.
- Manual: the sidebar does not visibly jump; multi-line widget links still wrap correctly.

## Pitfalls

- 2.5.8 accepts small targets with enough spacing; padding is the least intrusive way to get
  both size and spacing.
- `inline-block` can change line wrapping of very long titles: check the narrowest viewport.

## Time

10 min.
