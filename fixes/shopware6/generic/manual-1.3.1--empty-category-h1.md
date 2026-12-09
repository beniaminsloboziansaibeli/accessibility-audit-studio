---
id: SW6-04
platform: shopware
theme: generic
rules: [manual-1.3.1, manual-2.4.6]
wcag: [1.3.1, 2.4.6]
source: SW-04 (d806500)
minutes: 20
title_en: Category pages get their name as h1 when the element is empty
title_de: Kategorieseiten erhalten ihren Namen als h1, wenn das Element leer ist
---

<!-- DE: needs native review (title_de) -->

# SW6-04 · Category pages get their name as h1 when the element is empty

## Problem

WCAG 1.3.1 / 2.4.6, found in the manual check. The category-name CMS element rendered an empty
`<h1>` on category pages, so the page had no usable main heading. (axe's `empty-heading` is a
best-practice rule outside our tag set, so the scan does not report it.)

## Where

`storefront/element/cms-element-category-name.html.twig`, block `element_category_name_inner`.
Template override in the fixes plugin.

## Before / after

```diff
+{% sw_extends '@Storefront/storefront/element/cms-element-category-name.html.twig' %}
+
+{% block element_category_name_inner %}
+    {% set configuredName = element.data.content|striptags|trim %}
+    {% if not config.content.isStatic and configuredName is empty and page.category is defined and page.category %}
+        <h1 class="cms-element-category-name-headline">
+            {{ page.category.translated.name }}
+        </h1>
+    {% else %}
+        {{ parent() }}
+    {% endif %}
+{% endblock %}
```

## Verify

- Manual: on 2–3 category pages, the heading list (DevTools accessibility tree or a headings
  bookmarklet) starts with an `h1` containing the category name.
- Pages where the element is configured with static text keep that text.

## Pitfalls

- Check why it is empty first: often the layout maps the element to a field the category does
  not fill. Fixing the layout in the admin may be the cleaner option; the override is the
  safety net.
- Don't add a second `h1` if the layout already has one elsewhere.

## Time

20 min.
