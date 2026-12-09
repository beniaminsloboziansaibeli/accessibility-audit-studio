---
id: SW6-08
platform: shopware
theme: generic
rules: [manual-1.4.13]
wcag: [1.4.13]
source: SW-08 (e378f04)
minutes: 20
title_en: Escape closes the hover dropdowns of the main navigation
title_de: Escape schließt die Hover-Menüs der Hauptnavigation
---

<!-- DE: needs native review (title_de) -->

# SW6-08 · Escape closes the hover dropdowns of the main navigation

## Problem

WCAG 1.4.13, found in the manual check. Main navigation dropdowns open on hover and cover the
page; Escape does not close them, so the user has to move the pointer away.

## Where

Shopware flyout/dropdown navigation (`.main-navigation-menu-list .dropdown-menu`, Bootstrap
dropdowns opened on hover). Fix in the same `a11y.js` as SW6-07 (loading: see SW6-07).

## Before / after

```diff
 // Resources/public/a11y.js
+document.addEventListener('keydown', function (event) {
+  if (event.key !== 'Escape') return;
+  document.querySelectorAll('.main-navigation-menu-list .dropdown-menu.show').forEach(function (menu) {
+    var toggle = menu.parentElement && menu.parentElement.querySelector('[data-bs-toggle="dropdown"]');
+    var instance = toggle && window.bootstrap && window.bootstrap.Dropdown.getInstance(toggle);
+    if (instance) instance.hide();
+    menu.classList.remove('show');
+    if (toggle) toggle.setAttribute('aria-expanded', 'false');
+  });
+});
```

## Verify

- Manual, mouse: hover a top-level category → dropdown; Escape → closed, pointer not moved.
- Manual, keyboard: Enter opens it (`aria-expanded="true"`), Escape closes it (`false`), focus
  stays on the toggle.

## Pitfalls

- The selector depends on the navigation markup of the shop's Shopware version (6.5 flyout vs
  6.6+ dropdown); check it before copying.
- Close through Bootstrap's API when there is an instance, otherwise its internal state and
  `aria-expanded` disagree.

## Time

20 min.
