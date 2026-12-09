---
id: WC-STF-04
platform: woocommerce
theme: storefront
rules: [link-in-text-block]
wcag: [1.4.1]
source: WOO-04 (5ff40aa)
minutes: 10
title_en: Underline links inside running text
title_de: Links im Fließtext unterstreichen
---

<!-- DE: needs native review (title_de) -->

# WC-STF-04 · Underline links inside running text

## Problem

axe `link-in-text-block`, WCAG 1.4.1. Links in paragraphs (posts, pages, comments, short product
descriptions) differ from the surrounding text by colour only (`#7f54b3` next to `#6d6d6d`,
1.9:1 between them; 3:1 plus a non-colour cue on focus/hover would be needed).

## Where

Storefront removes underlines globally. Fix in the child theme `style.css`, limited to running
text so that menus and buttons keep their look.

## Before / after

```diff
+/* WCAG 1.4.1 · Links inside paragraphs were shown by colour only (1.9:1 to the text). */
+.entry-content p a:not(.button),
+.comment-content a,
+.woocommerce-product-details__short-description a {
+  text-decoration: underline;
+}
```

## Verify

- Automated: no `link-in-text-block` on blog posts, pages, product short descriptions.
- Manual: links in long descriptions (product tab "Description"), comments and the shop's own
  pages (imprint, terms) are underlined; buttons inside text are not.

## Pitfalls

- Do not "fix" this by raising the link colour contrast only: 1.4.1 needs a non-colour cue or
  3:1 to the text **and** a cue on hover/focus. Underline is the simple, robust answer.
- Page builders (Elementor, Gutenberg columns) may wrap text in `div`, not `p`; extend the
  selector per shop.

## Time

10 min.
