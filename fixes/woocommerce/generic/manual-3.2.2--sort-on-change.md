---
id: WC-GEN-01
platform: woocommerce
theme: generic
rules: [manual-3.2.2]
wcag: [3.2.2]
source: WOO-10 (09659f0)
minutes: 30
title_en: Sort with a button instead of on change
title_de: Sortieren per Button statt bei jeder Auswahländerung
---

<!-- DE: needs native review (title_de) -->

# WC-GEN-01 · Sort with a button instead of on change

## Problem

WCAG 3.2.2, found in the manual check. The product list sort select submits the form as soon
as its value changes. With the keyboard on Windows every arrow key changes the value, so the
page reloads on the first key press and the user cannot reach the option they want.

## Where

WooCommerce template `woocommerce/loop/orderby.php` and the `change` handler in WooCommerce's
`woocommerce.js` (`.woocommerce-ordering` → `select.orderby`). Not Storefront-specific: any
WooCommerce theme using the default template has it (built and tested on Storefront in T08).
Fix: template override in the child theme + remove the handler in a small script enqueued from
the child theme's `functions.php` (enqueue code: see WC-STF-09).

## Before / after

```diff
 <!-- <child-theme>/woocommerce/loop/orderby.php (copy of the shop's WooCommerce version; T08: 9.7.0) -->
 	</select>
+	<button type="submit" class="button bfsg-orderby-submit"><?php echo esc_html_x( 'Sort', 'shop sorting button', 'storefront-child' ); ?></button>
 	<input type="hidden" name="paged" value="1" />
```

```diff
 // js/a11y.js
+if (window.jQuery) {
+  window.jQuery(function ($) {
+    $('.woocommerce-ordering').off('change', 'select.orderby');
+  });
+}
```

```diff
 /* style.css */
+.woocommerce-ordering .bfsg-orderby-submit {
+  margin-left: 0.5em;
+  padding: 0.6em 1em;
+}
```

## Verify

- Manual: category page, Tab to the sort select, arrow keys change the value without reload;
  Tab to "Sort", Enter → sorted list, URL has `?orderby=…`.
- Mouse: choose an option → nothing happens until "Sort" is pressed (tell the client: this is
  intended).
- Check the template version: WooCommerce → Status → Templates must not list the override as
  outdated.

## Pitfalls

- A template override must be kept up to date with WooCommerce (version header in the file);
  note it in the hand-over message.
- Unbinding needs the same delegated selector WooCommerce used; check `woocommerce.js` of the
  shop's version.
- Use the child theme's own text domain (T08: `storefront-child`) and translate the button for
  DE shops: "Sortieren".

## Time

30 min.
