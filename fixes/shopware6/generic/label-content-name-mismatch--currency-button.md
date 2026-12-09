---
id: SW6-01
platform: shopware
theme: generic
rules: [label-content-name-mismatch]
wcag: [2.5.3]
source: SW-01 (0c0a558)
minutes: 20
title_en: Currency button name starts with its visible text
title_de: Name des Währungs-Buttons beginnt mit dem sichtbaren Text
---

<!-- DE: needs native review (title_de) -->

# SW6-01 · Currency button name starts with its visible text

## Problem

axe `label-content-name-mismatch`, WCAG 2.5.3 (7 places in T08, every page). The currency
button shows "€ Euro" but its `aria-label` is "Währung ändern (Euro ist die aktuelle Währung)".
Speech input users saying "click Euro" may not reach it.

## Where

Shopware 6 default Storefront theme, `storefront/layout/header/actions/currency-widget.html.twig`,
block `layout_header_actions_currency_widget_dropdown_toggle`. Fix: template override in a small
plugin (T08: `BfsgA11yFixes`) + snippet `bfsgA11y.currencyChange` (DE "Währung ändern", EN
"Change currency"). Tested on Shopware 6.7.16.

## Before / after

```diff
+{% sw_extends '@Storefront/storefront/layout/header/actions/currency-widget.html.twig' %}
+
+{# WCAG 2.5.3 · The accessible name now starts with the visible text: "Euro – Währung ändern". #}
+{% block layout_header_actions_currency_widget_dropdown_toggle %}
+    <button class="btn dropdown-toggle top-bar-nav-btn"
+            type="button"
+            id="currenciesDropdown-{{ position }}"
+            data-bs-toggle="dropdown"
+            aria-haspopup="true"
+            aria-expanded="false"
+            aria-label="{{ context.currency.translated.name }} – {{ 'bfsgA11y.currencyChange'|trans|striptags }}">
+        {% block layout_header_actions_currency_widget_dropdown_toggle_name %}
+            {{ parent() }}
+        {% endblock %}
+    </button>
+{% endblock %}
```

## Verify

- Automated: no `label-content-name-mismatch` on `#currenciesDropdown-*` (header and off-canvas).
- Manual: accessibility tree shows "Euro – Währung ändern"; dropdown still opens with Enter.
- Switch the storefront to English: "Euro – Change currency".

## Pitfalls

- Copy the button markup from **the shop's** Shopware version before overriding the whole block;
  attributes change between minor versions (`data-bs-toggle` in 6.5+).
- The same widget exists for languages (`language-widget.html.twig`): check it too.
- Snippets need `bin/console cache:clear` after install.

## Time

20 min.
