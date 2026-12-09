---
id: SW6-03
platform: shopware
theme: generic
rules: [document-title]
wcag: [2.4.2]
source: SW-03 (ebec7af, 3104d0e)
minutes: 20
title_en: Page title fallback for layouts opened via /page/cms
title_de: Ersatz-Seitentitel für Layouts unter /page/cms
---

<!-- DE: needs native review (title_de) -->

# SW6-03 · Page title fallback for layouts opened via /page/cms

## Problem

axe `document-title`, WCAG 2.4.2. Shopping-experience layouts opened directly via
`/page/cms/{id}` (in T08: contact form and shipping page linked from the footer) have no SEO
data, so `<title>` is empty.

## Where

`storefront/layout/meta.html.twig`, block `layout_head_title_inner`. Template override in the
fixes plugin. The shop should also name these layouts descriptively in the admin (Shopping
Experiences) or link the footer to categories with SEO titles.

## Before / after

```diff
+{% sw_extends '@Storefront/storefront/layout/meta.html.twig' %}
+
+{% block layout_head_title_inner %}
+    {%- if metaTitle is not empty -%}
+        {{- parent() -}}
+    {%- elseif page.cmsPage is defined and page.cmsPage.translated.name is not empty -%}
+        {{- page.cmsPage.translated.name ~ ' | ' ~ config('core.basicInformation.shopName') -}}
+    {%- else -%}
+        {{- config('core.basicInformation.shopName') -}}
+    {%- endif -%}
+{% endblock %}
```

## Verify

- Automated: no `document-title` on the footer CMS pages.
- Manual: browser tab shows "Kontakt | Shop name"; pages with SEO data keep their own title.

## Pitfalls

- Twig whitespace control: `-}} | {{` ate the space before the shop name in the first version
  (fixed in 3104d0e). Build the string with `~`.
- A title from the layout name is only as good as the name ("Default listing layout" is not a
  useful title): tell the client to rename the layouts.
- This does not fix titles that exist but are not descriptive (e.g. "Katalog #1" on the demo
  home page): that is content, set in the admin.

## Time

20 min.
