# Case study: WooCommerce + Storefront

> The manual check was done with browser automation and the Chromium accessibility tree, without a screen reader.

## English

**Shop:** local test shop, WordPress + WooCommerce + the free Storefront theme, WooCommerce sample
products. Not a real business.

**What we tested:** 11 pages (home, 2 categories, 2 products, cart with a product, search,
login, content page, 2 blog pages) on desktop and mobile, with axe-core and our own tests
(keyboard, focus, 200% zoom, 320 px width, language, skip link, autoplay, touch targets), plus a
manual check of 103 checkpoints (keyboard, hover, error messages, status messages, forms, zoom,
text spacing, orientation). Checkout was not tested (no test order); no screen reader was used.

**Main problems:** text with too little contrast (cart count in the header, old prices next to
sale prices, the add-to-cart button before a size is chosen), links in running text marked by
colour only, an invisible search field on mobile that keyboard users could still land on, and
small touch targets in the blog widgets. The manual check found more: links that keyboard users
could reach but not see (a hidden second menu, the search button, the mini cart, the product
tabs at the screen edges), sorting that reloaded the page as soon as the selection changed, text
fields without visible borders, pop-ups that Escape did not close, and a "→" link without a clear
name.

**What we fixed:** 14 changes in a child theme (CSS, one small script, one template, one PHP
filter), each tested and committed separately. The parent theme stays untouched, so theme updates
keep working.

**Before / after (automated tests):** 27 places → 0 places. 22 of the 27 had high impact
(serious); 12 of the 27 are WCAG 2.2 touch-target recommendations. **Manual check after the
fixes:** 87 of 103 checkpoints pass, 15 do not apply, 1 fails: the alt texts of the gallery
images, which the shop owner writes in the media library.

**Time:** shop setup 40 min (mostly the sample data import); scans 2.5 min per round
(11 pages × 2 devices); finding causes and writing the first 6 fixes about 15 min; report 3 s.
Manual check with its 8 fixes: about 25 minutes for both test shops together (browser automation
by Claude; a person with a screen reader needs longer).

**Limits:** automated tests and a manual check find only part of all barriers. This is a
technical check against WCAG 2.1 level AA (EN 301 549), not legal advice.

## Deutsch

<!-- DE: needs native review -->

**Shop:** lokaler Testshop, WordPress + WooCommerce + das kostenlose Theme Storefront,
WooCommerce-Beispielprodukte. Kein echtes Unternehmen.

**Was wir getestet haben:** 11 Seiten (Startseite, 2 Kategorien, 2 Produkte, Warenkorb mit
Produkt, Suche, Login, Inhaltsseite, 2 Blogseiten) auf Desktop und Mobil, mit axe-core und
eigenen Tests (Tastatur, Fokus, 200 % Zoom, 320 px Breite, Sprache, Skip-Link, Autoplay,
Touch-Ziele), dazu eine manuelle Prüfung von 103 Prüfpunkten (Tastatur, Hover, Fehlermeldungen,
Statusmeldungen, Formulare, Zoom, Textabstände, Ausrichtung). Der Checkout wurde nicht getestet
(keine Testbestellung); ein Screenreader wurde nicht verwendet.

**Wichtigste Probleme:** Text mit zu wenig Kontrast (Warenkorb-Anzahl im Header, alte Preise
neben Angebotspreisen, der „In den Warenkorb“-Button vor der Größenauswahl), Links im Fließtext
nur durch Farbe erkennbar, ein unsichtbares Suchfeld auf dem Smartphone, auf das man mit der
Tastatur trotzdem gelangt, und kleine Touch-Ziele in den Blog-Widgets. Die manuelle Prüfung fand
mehr: Links, die man mit der Tastatur erreicht, aber nicht sieht (ein verstecktes zweites Menü,
der Suchbutton, der Mini-Warenkorb, die Produkt-Reiter am Bildschirmrand), eine Sortierung, die
die Seite sofort beim Ändern der Auswahl neu lädt, Eingabefelder ohne sichtbaren Rahmen,
Einblendungen, die sich nicht mit Escape schließen lassen, und ein „→“-Link ohne verständlichen
Namen.

**Was wir behoben haben:** 14 Änderungen in einem Child-Theme (CSS, ein kleines Skript, ein
Template, ein PHP-Filter), jede einzeln getestet und versioniert. Das Eltern-Theme bleibt
unverändert, Theme-Updates funktionieren weiter.

**Vorher / nachher (automatische Tests):** 27 Stellen → 0 Stellen. 22 der 27 hatten hohe
Auswirkung (serious); 12 der 27 sind Empfehlungen zu Touch-Zielen aus WCAG 2.2. **Manuelle
Prüfung nach den Korrekturen:** 87 von 103 Prüfpunkten bestanden, 15 nicht anwendbar, 1 nicht
bestanden: die Alternativtexte der Galeriebilder, die der Shopbetreiber in der Mediathek pflegt.

**Zeit:** Einrichtung des Shops 40 Min. (vor allem der Import der Beispieldaten); Scans 2,5 Min.
pro Durchgang (11 Seiten × 2 Geräte); Ursachen finden und die ersten 6 Korrekturen schreiben
ca. 15 Min.; Bericht 3 s. Manuelle Prüfung mit ihren 8 Korrekturen: ca. 25 Minuten für beide
Testshops zusammen (Browser-Automatisierung durch Claude; eine Person mit Screenreader braucht
länger).

**Grenzen:** Automatische Tests und eine manuelle Prüfung finden nur einen Teil aller Barrieren.
Dies ist eine technische Prüfung nach WCAG 2.1 Stufe AA (EN 301 549), keine Rechtsberatung.
