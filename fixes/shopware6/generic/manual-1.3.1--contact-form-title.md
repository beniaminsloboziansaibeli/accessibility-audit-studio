---
id: SW6-05
platform: shopware
theme: generic
rules: [manual-1.3.1]
wcag: [1.3.1]
source: SW-05 (c6cb45e)
minutes: 10
title_en: Contact form title is a real heading
title_de: Titel des Kontaktformulars als echte Überschrift
---

<!-- DE: needs native review (title_de) -->

# SW6-05 · Contact form title is a real heading

## Problem

WCAG 1.3.1, found in the manual check. The contact form title ("Kontaktformular") looks like a
heading but is a `<div class="card-title">`, so screen reader users do not find it in the list
of headings.

## Where

`storefront/element/cms-element-form.html.twig`, block `element_form_contact_form_title`.
Template override in the fixes plugin.

## Before / after

```diff
+{% sw_extends '@Storefront/storefront/element/cms-element-form.html.twig' %}
+
+{% block element_form_contact_form_title %}
+    <h2 class="card-title mb-4 h6">
+        {% if element.config.title.value %}
+            {{ element.config.title.value }}
+        {% else %}
+            {{ 'contact.headline'|trans }}
+        {% endif %}
+    </h2>
+{% endblock %}
```

## Verify

- Manual: the heading list shows "Kontaktformular" as `h2`; it looks exactly as before (the `h6`
  utility class keeps the size).
- Check the newsletter form element too (`element_form_newsletter_form_title` in some versions).

## Pitfalls

- Pick the level from the page outline (normally `h2` under the page `h1`), not from the look.

## Time

10 min.
