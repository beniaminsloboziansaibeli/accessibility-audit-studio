# Case study: Shopify Dawn 16.2.0

> The manual check was done with browser automation and the Chromium accessibility tree, without a screen reader.

## English

**Shop:** Shopify development store with Dawn 16.2.0, Shopify's free default theme used by many
existing shops, and Shopify's generated test products (snowboards, ski wax, a gift card), English
storefront. Not a real business.

**What we tested:** 8 pages (home, a collection, 2 products, cart with a product, search, 2
content pages) on desktop and mobile, with axe-core and our own tests, plus a manual check of 94
checkpoints. The login page was not tested: with Shopify's new customer accounts it is hosted by
Shopify, outside the theme. Checkout was not tested (no test order); no screen reader was used.

**Main problem:** on product pages the quantity field had no name for screen readers. The label
"Quantity" is there, but it is hidden from assistive technology, so screen readers get a number
field without saying what it is for.

**What we fixed:** one line in two theme sections, committed separately: the field now uses the
hidden label Dawn already contains ("Quantity", plus how many are in the cart). Tested on an
unpublished copy of the theme, not on the live shop.

**Before / after (automated tests):** 1 place → 0 places (critical). **Manual check after the
fix:** 81 of 94 checkpoints pass, 13 do not apply, none fail. Dawn is a well-built theme: the
problems a shop owner adds later (content, apps, theme changes) matter more than the theme itself.

**Time:** store and theme setup about 15 min; scans about 3 min 40 s per round (8 pages × 2
devices); fix and check about 10 min; manual check 42 min (browser automation by Claude; a person
with a screen reader needs longer); report a few seconds.

**Limits:** automated tests and a manual check find only part of all barriers. This is a
technical check against WCAG 2.1 level AA (EN 301 549), not legal advice.

## Deutsch

<!-- DE: needs native review -->

**Shop:** Shopify-Entwicklungsshop mit Dawn 16.2.0, dem kostenlosen Standard-Theme von Shopify,
das viele bestehende Shops nutzen, und den von Shopify erzeugten Testprodukten (Snowboards,
Skiwachs, ein Geschenkgutschein), englische Storefront. Kein echtes Unternehmen.

**Was wir getestet haben:** 8 Seiten (Startseite, eine Kollektion, 2 Produkte, Warenkorb mit
Produkt, Suche, 2 Inhaltsseiten) auf Desktop und Mobil, mit axe-core und eigenen Tests, dazu eine
manuelle Prüfung von 94 Prüfpunkten. Die Login-Seite wurde nicht getestet: Mit den neuen
Kundenkonten von Shopify wird sie von Shopify bereitgestellt, außerhalb des Themes. Der Checkout
wurde nicht getestet (keine Testbestellung); ein Screenreader wurde nicht verwendet.

**Wichtigstes Problem:** Auf Produktseiten hatte das Mengenfeld keinen Namen für Screenreader. Die
Beschriftung „Quantity“ ist da, aber für assistive Technologien ausgeblendet; Screenreader
erhalten ein Zahlenfeld, ohne zu erfahren, wofür es ist.

**Was wir behoben haben:** eine Zeile in zwei Theme-Abschnitten, einzeln versioniert: Das Feld
nutzt jetzt die ausgeblendete Beschriftung, die Dawn bereits enthält („Quantity“ und die Anzahl im
Warenkorb). Getestet an einer unveröffentlichten Kopie des Themes, nicht am Live-Shop.

**Vorher / nachher (automatische Tests):** 1 Stelle → 0 Stellen (critical). **Manuelle Prüfung
nach der Korrektur:** 81 von 94 Prüfpunkten bestanden, 13 nicht anwendbar, keiner nicht
bestanden. Dawn ist ein gut gebautes Theme: Wichtiger sind die Probleme, die später dazukommen
(Inhalte, Apps, Änderungen am Theme).

**Zeit:** Einrichtung von Shop und Theme ca. 15 Min.; Scans ca. 3 Min. 40 s pro Durchgang (8
Seiten × 2 Geräte); Korrektur und Prüfung ca. 10 Min.; manuelle Prüfung 42 Min.
(Browser-Automatisierung durch Claude; eine Person mit Screenreader braucht länger); Bericht wenige
Sekunden.

**Grenzen:** Automatische Tests und eine manuelle Prüfung finden nur einen Teil aller Barrieren.
Dies ist eine technische Prüfung nach WCAG 2.1 Stufe AA (EN 301 549), keine Rechtsberatung.
