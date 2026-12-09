# Verificare manuală — shopware-demo

Magazin: http://127.0.0.1:9500/ · generat: 2026-11-29 · 103 puncte

> Unelte: tastatura, NVDA + Firefox/Chrome (opțional VoiceOver), zoom din browser, DevTools la 320 px.
> Marchează: `[x]` trece · `[!]` nu trece · `[-]` nu se aplică · `[ ]` netestat.
> La `[!]` scrie dedesubt `  > Notă: ce nu merge și unde` (opțional `  > Impact: critical|serious|moderate|minor`).
> Import: `pnpm a11y manual import shopware-demo clients/shopware-demo/manual-check.md`

## Tot site-ul (verificat pe start: http://127.0.0.1:9500/)

- [-] `1.2.1@home` **1.2.1 Audio-only and Video-only (Prerecorded)** · manual · doar dacă: video fără sunet sau audio fără imagine
  - Video fără sunet: există descriere text a ce se vede? Audio: există transcriere?

- [-] `1.2.2@home` **1.2.2 Captions (Prerecorded)** · manual · doar dacă: video cu vorbire
  - Pornește fiecare video cu vorbire: subtitrările există, sunt sincronizate și complete.

- [-] `1.2.3@home` **1.2.3 Audio Description or Media Alternative (Prerecorded)** · manual · doar dacă: video cu informație vizuală importantă
  - Informația doar vizuală din video (text pe ecran, demonstrații) e spusă în audio sau într-un text alăturat.

- [-] `1.2.4@home` **1.2.4 Captions (Live)** · manual · doar dacă: transmisiuni live
  - Transmisiunile live au subtitrări în timp real.

- [-] `1.2.5@home` **1.2.5 Audio Description (Prerecorded)** · manual · doar dacă: video cu informație vizuală importantă
  - Există o versiune cu audiodescriere sau vorbirea din video acoperă deja tot ce se vede.

- [x] `1.3.4@home` **1.3.4 Orientation** · parțial automat (css-orientation-lock)
  - Pe telefon (sau DevTools) rotește ecranul: site-ul funcționează și în portret, și în peisaj.

- [-] `1.4.2@home` **1.4.2 Audio Control** · parțial automat (check-autoplay-media) · doar dacă: sunet care pornește singur
  - Niciun sunet nu pornește singur mai mult de 3 s, sau poate fi oprit imediat.

- [x] `1.4.12@home` **1.4.12 Text Spacing** · parțial automat (avoid-inline-spacing)
  - Aplică bookmarkletul „Text Spacing” pe start și produs: textul nu se taie și nu se suprapune.

- [x] `1.4.13@home` **1.4.13 Content on Hover or Focus** · manual
  - Mega-meniul / tooltipurile: se pot închide cu Esc, nu dispar când muți mouse-ul peste ele, rămân până pleci.

- [x] `2.1.2@home` **2.1.2 No Keyboard Trap** · parțial automat (check-keyboard-trap)
  - Banner de cookie-uri, chat, popup newsletter, coș lateral: focusul intră și poate ieși (Esc / buton închide).

- [x] `2.1.4@home` **2.1.4 Character Key Shortcuts** · manual
  - Tastele simple (o literă) nu declanșează acțiuni, sau scurtătura se poate opri/schimba.

- [-] `2.2.1@home` **2.2.1 Timing Adjustable** · parțial automat (meta-refresh) · doar dacă: limite de timp (rezervare coș, sesiune, numărătoare)
  - Limitele de timp se anunță înainte și se pot prelungi (min. de 10 ori) sau dezactiva.

- [-] `2.2.2@home` **2.2.2 Pause, Stop, Hide** · parțial automat (check-autoplay-motion, blink, marquee)
  - Caruselele, bara de anunțuri rotativă și animațiile de peste 5 s au buton de pauză, folosibil și cu tastatura.

- [x] `2.3.1@home` **2.3.1 Three Flashes or Below Threshold** · manual
  - Nimic nu clipește de mai mult de 3 ori pe secundă (video, GIF, bannere).

- [x] `2.4.1@home` **2.4.1 Bypass Blocks** · parțial automat (check-skip-link, bypass, region)
  - Primul Tab arată „Direkt zum Inhalt”; Enter duce focusul în conținutul principal.

- [x] `2.4.5@home` **2.4.5 Multiple Ways** · manual
  - Paginile se găsesc pe min. două căi: meniu + căutare (sau sitemap).

- [x] `2.4.11@home` **2.4.11 Focus Not Obscured (Minimum)** · manual · WCAG 2.2, recomandat
  - Tab prin pagină: elementul cu focus nu e acoperit complet de headerul fix, bannerul de cookie-uri sau chat.

- [x] `2.5.1@home` **2.5.1 Pointer Gestures** · manual
  - Galeria/caruselul/zoomul pe imagine merg și cu un singur atingere/click (butoane), nu doar swipe sau ciupire.

- [x] `2.5.2@home` **2.5.2 Pointer Cancellation** · manual
  - Apasă și ține pe un buton, apoi trage cursorul afară și eliberează: acțiunea nu se execută.

- [-] `2.5.4@home` **2.5.4 Motion Actuation** · manual · doar dacă: funcții prin mișcarea telefonului (scuturare, înclinare)
  - Funcțiile declanșate prin mișcare au și un buton, și se pot dezactiva.

- [x] `2.5.7@home` **2.5.7 Dragging Movements** · manual · WCAG 2.2, recomandat · doar dacă: glisoare (preț), drag & drop
  - Ce se face prin tragere (glisor de preț) se poate face și cu click/atingere (câmpuri, butoane).

- [x] `3.1.1@home` **3.1.1 Language of Page** · parțial automat (html-has-lang, html-lang-valid, check-lang-mismatch)
  - NVDA citește pagina cu vocea limbii corecte (germană pe site-ul german).

- [x] `3.2.3@home` **3.2.3 Consistent Navigation** · manual
  - Meniul și subsolul apar în aceeași ordine pe toate paginile.

- [x] `3.2.4@home` **3.2.4 Consistent Identification** · manual
  - Aceeași funcție are același nume peste tot (coș = „Warenkorb” pe toate paginile).

- [x] `3.2.6@home` **3.2.6 Consistent Help** · manual · WCAG 2.2, recomandat
  - Contactul/ajutorul (chat, telefon, e-mail) e în același loc pe toate paginile.

## Pagina de start (http://127.0.0.1:9500/)

- [x] `1.1.1@home` **1.1.1 Non-text Content** · parțial automat (image-alt, input-image-alt, svg-img-alt, role-img-alt, area-alt)
  - Cu NVDA (G = imagine următoare) ascultă textele alternative ale imaginilor de produs și bannerelor.
  - Textul descrie produsul/scopul, nu „image123.jpg” sau numele fișierului; decorativele sunt ignorate.
  - Iconițele-buton (coș, căutare) au nume citit.

- [x] `1.3.1@home` **1.3.1 Info and Relationships** · parțial automat (heading-order, list, listitem, label, th-has-data-cells, aria-required-children)
  - Cu NVDA (H) parcurge titlurile: un singur H1 cu sens, ierarhie logică.
  - Prețul, reducerea, stocul și varianta aleasă se citesc împreună cu produsul.
  - Tabelele (coș, mărimi) au antete citite cu celulele.

- [x] `1.3.2@home` **1.3.2 Meaningful Sequence** · manual
  - Citește pagina cu NVDA de sus în jos (săgeată jos): ordinea are sens, nimic nu sare (ex. prețul înaintea titlului).

- [x] `1.4.3@home` **1.4.3 Contrast (Minimum)** · parțial automat (color-contrast)
  - Verifică cu pipeta (Colour Contrast Analyser) textul peste imagini/bannere și textul din hover: min. 4,5:1 (3:1 la text mare).
  - Etichetele de reducere, prețurile tăiate, placeholderele.

- [x] `1.4.4@home` **1.4.4 Resize Text** · parțial automat (check-text-resize-200, meta-viewport)
  - Zoom 200% în browser (Ctrl/Cmd +): nimic tăiat sau suprapus, meniul și coșul merg.

- [x] `1.4.5@home` **1.4.5 Images of Text** · manual
  - Bannerele cu text scris în imagine: textul există și ca text real (sau imaginea e logo).

- [x] `1.4.10@home` **1.4.10 Reflow** · parțial automat (check-reflow-320)
  - DevTools la 320 px lățime: fără derulare orizontală, nimic tăiat; meniul, filtrele și coșul se pot folosi.

- [x] `2.1.1@home` **2.1.1 Keyboard** · parțial automat (check-keyboard-unreachable, scrollable-region-focusable)
  - Doar cu tastatura: meniu (și submeniuri), filtre, sortare, variante, cantitate, „În coș”, coș lateral.
  - Totul se deschide/activează cu Enter/Spațiu/săgeți.

- [!] `2.4.2@home` **2.4.2 Page Titled** · parțial automat (document-title)
  > Notă: DE: Der Seitentitel der Startseite lautet „Katalog #1“ (Name der Hauptkategorie aus den Demodaten) und beschreibt weder Shop noch Seite (Inhalt, SEO-Titel in der Administration setzen). EN: The home page title is "Katalog #1" (the demo data root category name) and names neither the shop nor the page (content, set the SEO title in the admin).
  > Impact: minor
  - Titlul din tab descrie pagina (produs/categorie + magazin), nu e identic peste tot.

- [x] `2.4.3@home` **2.4.3 Focus Order** · parțial automat (check-focus-order, tabindex)
  - Tab prin pagină: ordinea urmează vizualul.
  - Modale/coș lateral: focusul intră în ele la deschidere și revine la buton la închidere.

- [x] `2.4.4@home` **2.4.4 Link Purpose (In Context)** · parțial automat (link-name)
  - Lista de linkuri din NVDA (Insert+F7): fiecare link are sens („Mehr”, „Hier” singure nu).

- [x] `2.4.6@home` **2.4.6 Headings and Labels** · manual
  - Titlurile și etichetele câmpurilor descriu conținutul/ce se cere („Feld 1” nu).

- [x] `2.4.7@home` **2.4.7 Focus Visible** · parțial automat (check-focus-visible)
  - Tab prin pagină: focusul se vede mereu, inclusiv pe variante, cantitate, coș lateral și în subsol.

- [x] `3.2.1@home` **3.2.1 On Focus** · manual
  - Simplul focus (Tab) nu deschide ferestre, nu trimite formulare și nu schimbă pagina.

- [x] `4.1.2@home` **4.1.2 Name, Role, Value** · parțial automat (button-name, aria-allowed-attr, aria-valid-attr-value, nested-interactive, frame-title)
  - Cu NVDA: meniul, acordeoanele, variantele, cantitatea și caruselul au nume, rol și stare citite (expandat/selectat).
  - Starea se schimbă când le folosești.

## Categorie / colecție (http://127.0.0.1:9500/Lebensmittel/Backwaren/)

- [x] `1.4.1@collection` **1.4.1 Use of Color** · parțial automat (link-in-text-block)
  - Stocul, reducerile, variantele epuizate și erorile nu sunt arătate doar prin culoare.
  - Linkurile din text se deosebesc și altfel decât prin culoare (subliniere).

- [x] `1.4.5@collection` **1.4.5 Images of Text** · manual
  - Bannerele cu text scris în imagine: textul există și ca text real (sau imaginea e logo).

- [x] `1.4.10@collection` **1.4.10 Reflow** · parțial automat (check-reflow-320)
  - DevTools la 320 px lățime: fără derulare orizontală, nimic tăiat; meniul, filtrele și coșul se pot folosi.

- [x] `2.1.1@collection` **2.1.1 Keyboard** · parțial automat (check-keyboard-unreachable, scrollable-region-focusable)
  - Doar cu tastatura: meniu (și submeniuri), filtre, sortare, variante, cantitate, „În coș”, coș lateral.
  - Totul se deschide/activează cu Enter/Spațiu/săgeți.

- [x] `2.4.2@collection` **2.4.2 Page Titled** · parțial automat (document-title)
  - Titlul din tab descrie pagina (produs/categorie + magazin), nu e identic peste tot.

- [x] `2.4.4@collection` **2.4.4 Link Purpose (In Context)** · parțial automat (link-name)
  - Lista de linkuri din NVDA (Insert+F7): fiecare link are sens („Mehr”, „Hier” singure nu).

- [x] `3.2.2@collection` **3.2.2 On Input** · manual
  - Alegerea unei sortări/filtru/variante/cantități nu schimbă pagina pe neașteptate,
  - sau utilizatorul e anunțat dinainte (text lângă control).

- [x] `4.1.3@collection` **4.1.3 Status Messages** · manual
  - Cu NVDA: „Adăugat în coș”, numărul de rezultate după filtru/căutare și actualizarea coșului sunt anunțate fără mutarea focusului.

## Produs (http://127.0.0.1:9500/Variantenprodukt/SWDEMO10005.1)

- [!] `1.1.1@product` **1.1.1 Non-text Content** · parțial automat (image-alt, input-image-alt, svg-img-alt, role-img-alt, area-alt)
  > Notă: DE: Bildergalerie: Die Variantenbilder (blaues, rotes Shirt) haben einen leeren Alternativtext (Inhalt, in der Medienverwaltung pflegen). EN: Product gallery: the variant images (blue and red shirt) have an empty alt text (content, edit in the media management).
  > Impact: moderate
  - Cu NVDA (G = imagine următoare) ascultă textele alternative ale imaginilor de produs și bannerelor.
  - Textul descrie produsul/scopul, nu „image123.jpg” sau numele fișierului; decorativele sunt ignorate.
  - Iconițele-buton (coș, căutare) au nume citit.

- [x] `1.3.1@product` **1.3.1 Info and Relationships** · parțial automat (heading-order, list, listitem, label, th-has-data-cells, aria-required-children)
  - Cu NVDA (H) parcurge titlurile: un singur H1 cu sens, ierarhie logică.
  - Prețul, reducerea, stocul și varianta aleasă se citesc împreună cu produsul.
  - Tabelele (coș, mărimi) au antete citite cu celulele.

- [x] `1.3.2@product` **1.3.2 Meaningful Sequence** · manual
  - Citește pagina cu NVDA de sus în jos (săgeată jos): ordinea are sens, nimic nu sare (ex. prețul înaintea titlului).

- [x] `1.3.3@product` **1.3.3 Sensory Characteristics** · manual
  - Instrucțiunile nu depind doar de formă/poziție/culoare („apasă butonul verde din dreapta”).

- [x] `1.4.1@product` **1.4.1 Use of Color** · parțial automat (link-in-text-block)
  - Stocul, reducerile, variantele epuizate și erorile nu sunt arătate doar prin culoare.
  - Linkurile din text se deosebesc și altfel decât prin culoare (subliniere).

- [x] `1.4.3@product` **1.4.3 Contrast (Minimum)** · parțial automat (color-contrast)
  - Verifică cu pipeta (Colour Contrast Analyser) textul peste imagini/bannere și textul din hover: min. 4,5:1 (3:1 la text mare).
  - Etichetele de reducere, prețurile tăiate, placeholderele.

- [x] `1.4.4@product` **1.4.4 Resize Text** · parțial automat (check-text-resize-200, meta-viewport)
  - Zoom 200% în browser (Ctrl/Cmd +): nimic tăiat sau suprapus, meniul și coșul merg.

- [x] `1.4.10@product` **1.4.10 Reflow** · parțial automat (check-reflow-320)
  - DevTools la 320 px lățime: fără derulare orizontală, nimic tăiat; meniul, filtrele și coșul se pot folosi.

- [x] `1.4.11@product` **1.4.11 Non-text Contrast** · manual
  - Marginile câmpurilor, butoanele de variantă, checkbox-urile și inelul de focus au contrast min. 3:1 față de fundal.
  - Iconițele necesare (coș, căutare, închide) au min. 3:1.

- [x] `2.1.1@product` **2.1.1 Keyboard** · parțial automat (check-keyboard-unreachable, scrollable-region-focusable)
  - Doar cu tastatura: meniu (și submeniuri), filtre, sortare, variante, cantitate, „În coș”, coș lateral.
  - Totul se deschide/activează cu Enter/Spațiu/săgeți.

- [x] `2.4.2@product` **2.4.2 Page Titled** · parțial automat (document-title)
  - Titlul din tab descrie pagina (produs/categorie + magazin), nu e identic peste tot.

- [x] `2.4.3@product` **2.4.3 Focus Order** · parțial automat (check-focus-order, tabindex)
  - Tab prin pagină: ordinea urmează vizualul.
  - Modale/coș lateral: focusul intră în ele la deschidere și revine la buton la închidere.

- [x] `2.4.4@product` **2.4.4 Link Purpose (In Context)** · parțial automat (link-name)
  - Lista de linkuri din NVDA (Insert+F7): fiecare link are sens („Mehr”, „Hier” singure nu).

- [x] `2.4.6@product` **2.4.6 Headings and Labels** · manual
  - Titlurile și etichetele câmpurilor descriu conținutul/ce se cere („Feld 1” nu).

- [x] `2.4.7@product` **2.4.7 Focus Visible** · parțial automat (check-focus-visible)
  - Tab prin pagină: focusul se vede mereu, inclusiv pe variante, cantitate, coș lateral și în subsol.

- [x] `2.5.3@product` **2.5.3 Label in Name** · manual
  - Numele citit al butoanelor conține textul vizibil (vizibil „In den Warenkorb” → nume care îl include).

- [x] `2.5.8@product` **2.5.8 Target Size (Minimum)** · parțial automat (target-size, check-target-size) · WCAG 2.2, recomandat
  - Pe telefon: swatch-urile, butoanele de cantitate și „șterge” din coș se ating ușor (min. 24×24 px sau spațiu suficient).

- [x] `3.1.2@product` **3.1.2 Language of Parts** · manual
  - Pasajele în altă limbă (descrieri preluate în engleză, citate) au `lang` propriu.

- [x] `3.2.1@product` **3.2.1 On Focus** · manual
  - Simplul focus (Tab) nu deschide ferestre, nu trimite formulare și nu schimbă pagina.

- [x] `3.2.2@product` **3.2.2 On Input** · manual
  - Alegerea unei sortări/filtru/variante/cantități nu schimbă pagina pe neașteptate,
  - sau utilizatorul e anunțat dinainte (text lângă control).

- [x] `3.3.2@product` **3.3.2 Labels or Instructions** · parțial automat (label, select-name) · doar dacă: formulare
  - Fiecare câmp are etichetă vizibilă (nu doar placeholder); câmpurile obligatorii și formatul sunt spuse dinainte.

- [x] `4.1.2@product` **4.1.2 Name, Role, Value** · parțial automat (button-name, aria-allowed-attr, aria-valid-attr-value, nested-interactive, frame-title)
  - Cu NVDA: meniul, acordeoanele, variantele, cantitatea și caruselul au nume, rol și stare citite (expandat/selectat).
  - Starea se schimbă când le folosești.

- [x] `4.1.3@product` **4.1.3 Status Messages** · manual
  - Cu NVDA: „Adăugat în coș”, numărul de rezultate după filtru/căutare și actualizarea coșului sunt anunțate fără mutarea focusului.

## Coș (http://127.0.0.1:9500/checkout/cart)

- [x] `1.3.1@cart` **1.3.1 Info and Relationships** · parțial automat (heading-order, list, listitem, label, th-has-data-cells, aria-required-children)
  - Cu NVDA (H) parcurge titlurile: un singur H1 cu sens, ierarhie logică.
  - Prețul, reducerea, stocul și varianta aleasă se citesc împreună cu produsul.
  - Tabelele (coș, mărimi) au antete citite cu celulele.

- [x] `1.3.3@cart` **1.3.3 Sensory Characteristics** · manual
  - Instrucțiunile nu depind doar de formă/poziție/culoare („apasă butonul verde din dreapta”).

- [-] `1.3.5@cart` **1.3.5 Identify Input Purpose** · parțial automat (autocomplete-valid) · doar dacă: formulare cu date personale
  - În DevTools: câmpurile nume, e-mail, adresă, telefon au `autocomplete` corect (given-name, email, street-address…).

- [x] `1.4.1@cart` **1.4.1 Use of Color** · parțial automat (link-in-text-block)
  - Stocul, reducerile, variantele epuizate și erorile nu sunt arătate doar prin culoare.
  - Linkurile din text se deosebesc și altfel decât prin culoare (subliniere).

- [x] `1.4.3@cart` **1.4.3 Contrast (Minimum)** · parțial automat (color-contrast)
  - Verifică cu pipeta (Colour Contrast Analyser) textul peste imagini/bannere și textul din hover: min. 4,5:1 (3:1 la text mare).
  - Etichetele de reducere, prețurile tăiate, placeholderele.

- [x] `1.4.4@cart` **1.4.4 Resize Text** · parțial automat (check-text-resize-200, meta-viewport)
  - Zoom 200% în browser (Ctrl/Cmd +): nimic tăiat sau suprapus, meniul și coșul merg.

- [x] `1.4.10@cart` **1.4.10 Reflow** · parțial automat (check-reflow-320)
  - DevTools la 320 px lățime: fără derulare orizontală, nimic tăiat; meniul, filtrele și coșul se pot folosi.

- [x] `2.1.1@cart` **2.1.1 Keyboard** · parțial automat (check-keyboard-unreachable, scrollable-region-focusable)
  - Doar cu tastatura: meniu (și submeniuri), filtre, sortare, variante, cantitate, „În coș”, coș lateral.
  - Totul se deschide/activează cu Enter/Spațiu/săgeți.

- [x] `2.4.2@cart` **2.4.2 Page Titled** · parțial automat (document-title)
  - Titlul din tab descrie pagina (produs/categorie + magazin), nu e identic peste tot.

- [x] `2.4.3@cart` **2.4.3 Focus Order** · parțial automat (check-focus-order, tabindex)
  - Tab prin pagină: ordinea urmează vizualul.
  - Modale/coș lateral: focusul intră în ele la deschidere și revine la buton la închidere.

- [x] `2.4.7@cart` **2.4.7 Focus Visible** · parțial automat (check-focus-visible)
  - Tab prin pagină: focusul se vede mereu, inclusiv pe variante, cantitate, coș lateral și în subsol.

- [x] `2.5.3@cart` **2.5.3 Label in Name** · manual
  - Numele citit al butoanelor conține textul vizibil (vizibil „In den Warenkorb” → nume care îl include).

- [x] `2.5.8@cart` **2.5.8 Target Size (Minimum)** · parțial automat (target-size, check-target-size) · WCAG 2.2, recomandat
  - Pe telefon: swatch-urile, butoanele de cantitate și „șterge” din coș se ating ușor (min. 24×24 px sau spațiu suficient).

- [x] `3.3.1@cart` **3.3.1 Error Identification** · manual · doar dacă: formulare
  - Trimite formularele goale/greșite (login, newsletter, cantitate invalidă):
  - eroarea e scrisă în text, lângă câmp, și NVDA o citește.

- [x] `3.3.2@cart` **3.3.2 Labels or Instructions** · parțial automat (label, select-name) · doar dacă: formulare
  - Fiecare câmp are etichetă vizibilă (nu doar placeholder); câmpurile obligatorii și formatul sunt spuse dinainte.

- [x] `3.3.3@cart` **3.3.3 Error Suggestion** · manual · doar dacă: formulare
  - Mesajul de eroare spune cum se repară („E-Mail muss @ enthalten”), nu doar „ungültig”.

- [-] `3.3.4@cart` **3.3.4 Error Prevention (Legal, Financial, Data)** · manual · doar dacă: comenzi sau modificări de date (checkout-ul platformei e în afara temei)
  - Înainte de comandă/ștergere cont: datele se pot revedea și corecta, sau acțiunea se poate anula.

- [-] `3.3.7@cart` **3.3.7 Redundant Entry** · manual · WCAG 2.2, recomandat · doar dacă: formulare în mai mulți pași
  - Datele deja introduse (ex. adresa) nu trebuie scrise din nou în același proces.

- [x] `4.1.2@cart` **4.1.2 Name, Role, Value** · parțial automat (button-name, aria-allowed-attr, aria-valid-attr-value, nested-interactive, frame-title)
  - Cu NVDA: meniul, acordeoanele, variantele, cantitatea și caruselul au nume, rol și stare citite (expandat/selectat).
  - Starea se schimbă când le folosești.

- [x] `4.1.3@cart` **4.1.3 Status Messages** · manual
  - Cu NVDA: „Adăugat în coș”, numărul de rezultate după filtru/căutare și actualizarea coșului sunt anunțate fără mutarea focusului.

## Căutare (http://127.0.0.1:9500/search?search=a)

- [x] `3.3.2@search` **3.3.2 Labels or Instructions** · parțial automat (label, select-name) · doar dacă: formulare
  - Fiecare câmp are etichetă vizibilă (nu doar placeholder); câmpurile obligatorii și formatul sunt spuse dinainte.

- [x] `4.1.3@search` **4.1.3 Status Messages** · manual
  - Cu NVDA: „Adăugat în coș”, numărul de rezultate după filtru/căutare și actualizarea coșului sunt anunțate fără mutarea focusului.

## Cont / login (http://127.0.0.1:9500/account/login?redirectTo=frontend.account.home.page&redirectParameters=%7B%22_noStore%22:true%7D)

- [x] `1.3.5@account` **1.3.5 Identify Input Purpose** · parțial automat (autocomplete-valid) · doar dacă: formulare cu date personale
  - În DevTools: câmpurile nume, e-mail, adresă, telefon au `autocomplete` corect (given-name, email, street-address…).

- [x] `1.4.11@account` **1.4.11 Non-text Contrast** · manual
  - Marginile câmpurilor, butoanele de variantă, checkbox-urile și inelul de focus au contrast min. 3:1 față de fundal.
  - Iconițele necesare (coș, căutare, închide) au min. 3:1.

- [x] `2.4.6@account` **2.4.6 Headings and Labels** · manual
  - Titlurile și etichetele câmpurilor descriu conținutul/ce se cere („Feld 1” nu).

- [x] `3.3.1@account` **3.3.1 Error Identification** · manual · doar dacă: formulare
  - Trimite formularele goale/greșite (login, newsletter, cantitate invalidă):
  - eroarea e scrisă în text, lângă câmp, și NVDA o citește.

- [x] `3.3.2@account` **3.3.2 Labels or Instructions** · parțial automat (label, select-name) · doar dacă: formulare
  - Fiecare câmp are etichetă vizibilă (nu doar placeholder); câmpurile obligatorii și formatul sunt spuse dinainte.

- [x] `3.3.3@account` **3.3.3 Error Suggestion** · manual · doar dacă: formulare
  - Mesajul de eroare spune cum se repară („E-Mail muss @ enthalten”), nu doar „ungültig”.

- [-] `3.3.4@account` **3.3.4 Error Prevention (Legal, Financial, Data)** · manual · doar dacă: comenzi sau modificări de date (checkout-ul platformei e în afara temei)
  - Înainte de comandă/ștergere cont: datele se pot revedea și corecta, sau acțiunea se poate anula.

- [x] `3.3.7@account` **3.3.7 Redundant Entry** · manual · WCAG 2.2, recomandat · doar dacă: formulare în mai mulți pași
  - Datele deja introduse (ex. adresa) nu trebuie scrise din nou în același proces.

- [x] `3.3.8@account` **3.3.8 Accessible Authentication (Minimum)** · manual · WCAG 2.2, recomandat
  - Loginul permite lipirea parolei și managerul de parole; fără CAPTCHA de tip puzzle fără alternativă.

## Pagină de conținut (http://127.0.0.1:9500/page/cms/01a228ec59d0768b9243d1a9faedb61e)

- [x] `3.1.2@cms` **3.1.2 Language of Parts** · manual
  - Pasajele în altă limbă (descrieri preluate în engleză, citate) au `lang` propriu.
