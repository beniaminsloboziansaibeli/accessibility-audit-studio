# Case study: Shopware 6 (default Storefront theme)

> The manual check was done with browser automation and the Chromium accessibility tree, without a screen reader.

## English

**Shop:** local test shop, Shopware 6.7.16 with the default Storefront theme and the official
Shopware demo data, German storefront. Not a real business.

**What we tested:** 10 pages (home, 2 categories, 2 products, cart with a product, search,
login, 2 content pages) on desktop and mobile, with axe-core and our own tests, plus a manual
check of 103 checkpoints. The cookie bar was closed with "only technically necessary". Checkout
was not tested (no test order); no screen reader was used.

**Main problems:** two buttons in the header whose spoken name does not contain the text you
see (currency "€ Euro" and the cart count on phones), which makes them hard to use with speech
input, and content pages without a page title. The manual check found more: category pages with
an empty main heading, a form title that is not marked as a heading, two icon buttons in the
cart without a name, keyboard focus jumping to the top of the page after sorting, and navigation
dropdowns that Escape did not close.

**What we fixed:** 8 changes in a small plugin (Twig templates and one small script, no database
changes), each committed separately. The core theme stays untouched.

**Before / after (automated tests):** 9 places → 0 places, all 9 with high impact (serious).
**Manual check after the fixes:** 88 of 103 checkpoints pass, 13 do not apply, 2 fail, both
content the shop owner maintains in the admin (alt texts of the variant images, the home page
title).

**Time:** shop setup 15 min (Composer + demo data, after MySQL was installed); scans 1 min 40 s
per round (10 pages × 2 devices); finding causes and writing the first 3 fixes about 15 min;
report 3 s. Manual check with its 5 fixes: part of about 25 minutes for both test shops together
(browser automation by Claude; a person with a screen reader needs longer).

**Limits:** automated tests and a manual check find only part of all barriers. This is a
technical check against WCAG 2.1 level AA (EN 301 549), not legal advice.

## Deutsch

<!-- DE: needs native review -->

**Shop:** lokaler Testshop, Shopware 6.7.16 mit dem Standard-Theme Storefront und den
offiziellen Shopware-Demodaten, deutsche Storefront. Kein echtes Unternehmen.

**Was wir getestet haben:** 10 Seiten (Startseite, 2 Kategorien, 2 Produkte, Warenkorb mit
Produkt, Suche, Login, 2 Inhaltsseiten) auf Desktop und Mobil, mit axe-core und eigenen Tests,
dazu eine manuelle Prüfung von 103 Prüfpunkten. Der Cookie-Hinweis wurde mit „Nur technisch
notwendige“ geschlossen. Der Checkout wurde nicht getestet (keine Testbestellung); ein
Screenreader wurde nicht verwendet.

**Wichtigste Probleme:** zwei Buttons im Header, deren vorgelesener Name den sichtbaren Text
nicht enthält (Währung „€ Euro“ und die Warenkorb-Anzahl auf dem Smartphone) – mit
Sprachsteuerung schwer zu bedienen – und Inhaltsseiten ohne Seitentitel. Die manuelle Prüfung
fand mehr: Kategorieseiten mit leerer Hauptüberschrift, ein Formulartitel, der nicht als
Überschrift ausgezeichnet ist, zwei Icon-Buttons im Warenkorb ohne Namen, ein Tastaturfokus, der
nach dem Sortieren an den Seitenanfang springt, und Menüs, die sich nicht mit Escape schließen
lassen.

**Was wir behoben haben:** 8 Änderungen in einem kleinen Plugin (Twig-Templates und ein kleines
Skript, keine Datenbankänderungen), jede einzeln versioniert. Das Standard-Theme bleibt
unverändert.

**Vorher / nachher (automatische Tests):** 9 Stellen → 0 Stellen, alle 9 mit hoher Auswirkung
(serious). **Manuelle Prüfung nach den Korrekturen:** 88 von 103 Prüfpunkten bestanden, 13 nicht
anwendbar, 2 nicht bestanden – beides Inhalte, die der Shopbetreiber in der Administration pflegt
(Alternativtexte der Variantenbilder, Titel der Startseite).

**Zeit:** Einrichtung des Shops 15 Min. (Composer + Demodaten, nach der Installation von MySQL);
Scans 1 Min. 40 s pro Durchgang (10 Seiten × 2 Geräte); Ursachen finden und die ersten 3
Korrekturen schreiben ca. 15 Min.; Bericht 3 s. Manuelle Prüfung mit ihren 5 Korrekturen: Teil von
ca. 25 Minuten für beide Testshops zusammen (Browser-Automatisierung durch Claude; eine Person mit
Screenreader braucht länger).

**Grenzen:** Automatische Tests und eine manuelle Prüfung finden nur einen Teil aller Barrieren.
Dies ist eine technische Prüfung nach WCAG 2.1 Stufe AA (EN 301 549), keine Rechtsberatung.
