/**
 * Static table of the WCAG criteria in scope (T07): how much the tool covers, how to test
 * the rest by hand, and on which page types. Instructions are in Romanian (internal list
 * for the auditor); criterion names are in English and German for the client report (T06).
 * DE: needs native review
 */
import type { TemplateType } from '@bfsg/core';

/** automatic: the tool decides alone · partial: the tool finds some failures, a person
 * checks the rest · manual: no automatic test. */
export type Automation = 'automatic' | 'partial' | 'manual';

/**
 * site: tested once for the whole shop (header, footer, global behaviour), recorded on the
 * home page. Otherwise: the page types the criterion is tested on.
 */
export type Scope = 'site' | readonly TemplateType[];

export interface ManualCriterion {
  sc: string;
  name: { en: string; de: string };
  automation: Automation;
  /** axe rules and our checks that cover the automatic part. */
  automatedBy: readonly string[];
  scope: Scope;
  /** Only tested when the shop has this kind of content (video, forms, …). */
  onlyIf?: string;
  /** 1–3 steps, in Romanian. */
  steps: readonly string[];
}

const BUY: readonly TemplateType[] = ['home', 'collection', 'product', 'cart'];
const FORMS: readonly TemplateType[] = ['product', 'cart', 'search', 'account'];
const FORMS_ACCOUNT: readonly TemplateType[] = ['cart', 'account'];

export const MANUAL_CRITERIA: readonly ManualCriterion[] = [
  {
    sc: '1.1.1',
    name: { en: 'Non-text Content', de: 'Nicht-Text-Inhalt' },
    automation: 'partial',
    automatedBy: ['image-alt', 'input-image-alt', 'svg-img-alt', 'role-img-alt', 'area-alt'],
    scope: ['home', 'product'],
    steps: [
      'Cu NVDA (G = imagine următoare) ascultă textele alternative ale imaginilor de produs și bannerelor.',
      'Textul descrie produsul/scopul, nu „image123.jpg” sau numele fișierului; decorativele sunt ignorate.',
      'Iconițele-buton (coș, căutare) au nume citit.',
    ],
  },
  {
    sc: '1.2.1',
    name: {
      en: 'Audio-only and Video-only (Prerecorded)',
      de: 'Reine Audio- und Videoinhalte (aufgezeichnet)',
    },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'video fără sunet sau audio fără imagine',
    steps: ['Video fără sunet: există descriere text a ce se vede? Audio: există transcriere?'],
  },
  {
    sc: '1.2.2',
    name: { en: 'Captions (Prerecorded)', de: 'Untertitel (aufgezeichnet)' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'video cu vorbire',
    steps: [
      'Pornește fiecare video cu vorbire: subtitrările există, sunt sincronizate și complete.',
    ],
  },
  {
    sc: '1.2.3',
    name: {
      en: 'Audio Description or Media Alternative (Prerecorded)',
      de: 'Audiodeskription oder Medienalternative (aufgezeichnet)',
    },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'video cu informație vizuală importantă',
    steps: [
      'Informația doar vizuală din video (text pe ecran, demonstrații) e spusă în audio sau într-un text alăturat.',
    ],
  },
  {
    sc: '1.2.4',
    name: { en: 'Captions (Live)', de: 'Untertitel (Live)' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'transmisiuni live',
    steps: ['Transmisiunile live au subtitrări în timp real.'],
  },
  {
    sc: '1.2.5',
    name: { en: 'Audio Description (Prerecorded)', de: 'Audiodeskription (aufgezeichnet)' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'video cu informație vizuală importantă',
    steps: [
      'Există o versiune cu audiodescriere sau vorbirea din video acoperă deja tot ce se vede.',
    ],
  },
  {
    sc: '1.3.1',
    name: { en: 'Info and Relationships', de: 'Info und Beziehungen' },
    automation: 'partial',
    automatedBy: [
      'heading-order',
      'list',
      'listitem',
      'label',
      'th-has-data-cells',
      'aria-required-children',
    ],
    scope: ['home', 'product', 'cart'],
    steps: [
      'Cu NVDA (H) parcurge titlurile: un singur H1 cu sens, ierarhie logică.',
      'Prețul, reducerea, stocul și varianta aleasă se citesc împreună cu produsul.',
      'Tabelele (coș, mărimi) au antete citite cu celulele.',
    ],
  },
  {
    sc: '1.3.2',
    name: { en: 'Meaningful Sequence', de: 'Bedeutungstragende Reihenfolge' },
    automation: 'manual',
    automatedBy: [],
    scope: ['home', 'product'],
    steps: [
      'Citește pagina cu NVDA de sus în jos (săgeată jos): ordinea are sens, nimic nu sare (ex. prețul înaintea titlului).',
    ],
  },
  {
    sc: '1.3.3',
    name: { en: 'Sensory Characteristics', de: 'Sensorische Eigenschaften' },
    automation: 'manual',
    automatedBy: [],
    scope: ['product', 'cart'],
    steps: [
      'Instrucțiunile nu depind doar de formă/poziție/culoare („apasă butonul verde din dreapta”).',
    ],
  },
  {
    sc: '1.3.4',
    name: { en: 'Orientation', de: 'Ausrichtung' },
    automation: 'partial',
    automatedBy: ['css-orientation-lock'],
    scope: 'site',
    steps: [
      'Pe telefon (sau DevTools) rotește ecranul: site-ul funcționează și în portret, și în peisaj.',
    ],
  },
  {
    sc: '1.3.5',
    name: { en: 'Identify Input Purpose', de: 'Bestimmung des Eingabezwecks' },
    automation: 'partial',
    automatedBy: ['autocomplete-valid'],
    scope: FORMS_ACCOUNT,
    onlyIf: 'formulare cu date personale',
    steps: [
      'În DevTools: câmpurile nume, e-mail, adresă, telefon au `autocomplete` corect (given-name, email, street-address…).',
    ],
  },
  {
    sc: '1.4.1',
    name: { en: 'Use of Color', de: 'Benutzung von Farbe' },
    automation: 'partial',
    automatedBy: ['link-in-text-block'],
    scope: ['collection', 'product', 'cart'],
    steps: [
      'Stocul, reducerile, variantele epuizate și erorile nu sunt arătate doar prin culoare.',
      'Linkurile din text se deosebesc și altfel decât prin culoare (subliniere).',
    ],
  },
  {
    sc: '1.4.2',
    name: { en: 'Audio Control', de: 'Audio-Steuerelement' },
    automation: 'partial',
    automatedBy: ['check-autoplay-media'],
    scope: 'site',
    onlyIf: 'sunet care pornește singur',
    steps: ['Niciun sunet nu pornește singur mai mult de 3 s, sau poate fi oprit imediat.'],
  },
  {
    sc: '1.4.3',
    name: { en: 'Contrast (Minimum)', de: 'Kontrast (Minimum)' },
    automation: 'partial',
    automatedBy: ['color-contrast'],
    scope: ['home', 'product', 'cart'],
    steps: [
      'Verifică cu pipeta (Colour Contrast Analyser) textul peste imagini/bannere și textul din hover: min. 4,5:1 (3:1 la text mare).',
      'Etichetele de reducere, prețurile tăiate, placeholderele.',
    ],
  },
  {
    sc: '1.4.4',
    name: { en: 'Resize Text', de: 'Textgröße ändern' },
    automation: 'partial',
    automatedBy: ['check-text-resize-200', 'meta-viewport'],
    scope: ['home', 'product', 'cart'],
    steps: ['Zoom 200% în browser (Ctrl/Cmd +): nimic tăiat sau suprapus, meniul și coșul merg.'],
  },
  {
    sc: '1.4.5',
    name: { en: 'Images of Text', de: 'Bilder eines Textes' },
    automation: 'manual',
    automatedBy: [],
    scope: ['home', 'collection'],
    steps: [
      'Bannerele cu text scris în imagine: textul există și ca text real (sau imaginea e logo).',
    ],
  },
  {
    sc: '1.4.10',
    name: { en: 'Reflow', de: 'Umbruch' },
    automation: 'partial',
    automatedBy: ['check-reflow-320'],
    scope: ['home', 'collection', 'product', 'cart'],
    steps: [
      'DevTools la 320 px lățime: fără derulare orizontală, nimic tăiat; meniul, filtrele și coșul se pot folosi.',
    ],
  },
  {
    sc: '1.4.11',
    name: { en: 'Non-text Contrast', de: 'Nicht-Text-Kontrast' },
    automation: 'manual',
    automatedBy: [],
    scope: ['product', 'account'],
    steps: [
      'Marginile câmpurilor, butoanele de variantă, checkbox-urile și inelul de focus au contrast min. 3:1 față de fundal.',
      'Iconițele necesare (coș, căutare, închide) au min. 3:1.',
    ],
  },
  {
    sc: '1.4.12',
    name: { en: 'Text Spacing', de: 'Textabstand' },
    automation: 'partial',
    automatedBy: ['avoid-inline-spacing'],
    scope: 'site',
    steps: [
      'Aplică bookmarkletul „Text Spacing” pe start și produs: textul nu se taie și nu se suprapune.',
    ],
  },
  {
    sc: '1.4.13',
    name: { en: 'Content on Hover or Focus', de: 'Eingeblendete Inhalte bei Hover oder Fokus' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: [
      'Mega-meniul / tooltipurile: se pot închide cu Esc, nu dispar când muți mouse-ul peste ele, rămân până pleci.',
    ],
  },
  {
    sc: '2.1.1',
    name: { en: 'Keyboard', de: 'Tastatur' },
    automation: 'partial',
    automatedBy: ['check-keyboard-unreachable', 'scrollable-region-focusable'],
    scope: BUY,
    steps: [
      'Doar cu tastatura: meniu (și submeniuri), filtre, sortare, variante, cantitate, „În coș”, coș lateral.',
      'Totul se deschide/activează cu Enter/Spațiu/săgeți.',
    ],
  },
  {
    sc: '2.1.2',
    name: { en: 'No Keyboard Trap', de: 'Keine Tastaturfalle' },
    automation: 'partial',
    automatedBy: ['check-keyboard-trap'],
    scope: 'site',
    steps: [
      'Banner de cookie-uri, chat, popup newsletter, coș lateral: focusul intră și poate ieși (Esc / buton închide).',
    ],
  },
  {
    sc: '2.1.4',
    name: { en: 'Character Key Shortcuts', de: 'Tastatur-Kurzbefehle' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: [
      'Tastele simple (o literă) nu declanșează acțiuni, sau scurtătura se poate opri/schimba.',
    ],
  },
  {
    sc: '2.2.1',
    name: { en: 'Timing Adjustable', de: 'Zeitbegrenzungen anpassbar' },
    automation: 'partial',
    automatedBy: ['meta-refresh'],
    scope: 'site',
    onlyIf: 'limite de timp (rezervare coș, sesiune, numărătoare)',
    steps: [
      'Limitele de timp se anunță înainte și se pot prelungi (min. de 10 ori) sau dezactiva.',
    ],
  },
  {
    sc: '2.2.2',
    name: { en: 'Pause, Stop, Hide', de: 'Pausieren, beenden, ausblenden' },
    automation: 'partial',
    automatedBy: ['check-autoplay-motion', 'blink', 'marquee'],
    scope: 'site',
    steps: [
      'Caruselele, bara de anunțuri rotativă și animațiile de peste 5 s au buton de pauză, folosibil și cu tastatura.',
    ],
  },
  {
    sc: '2.3.1',
    name: {
      en: 'Three Flashes or Below Threshold',
      de: 'Grenzwert von dreimaligem Blitzen oder weniger',
    },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: ['Nimic nu clipește de mai mult de 3 ori pe secundă (video, GIF, bannere).'],
  },
  {
    sc: '2.4.1',
    name: { en: 'Bypass Blocks', de: 'Blöcke umgehen' },
    automation: 'partial',
    automatedBy: ['check-skip-link', 'bypass', 'region'],
    scope: 'site',
    steps: ['Primul Tab arată „Direkt zum Inhalt”; Enter duce focusul în conținutul principal.'],
  },
  {
    sc: '2.4.2',
    name: { en: 'Page Titled', de: 'Seite mit Titel versehen' },
    automation: 'partial',
    automatedBy: ['document-title'],
    scope: BUY,
    steps: ['Titlul din tab descrie pagina (produs/categorie + magazin), nu e identic peste tot.'],
  },
  {
    sc: '2.4.3',
    name: { en: 'Focus Order', de: 'Fokus-Reihenfolge' },
    automation: 'partial',
    automatedBy: ['check-focus-order', 'tabindex'],
    scope: ['home', 'product', 'cart'],
    steps: [
      'Tab prin pagină: ordinea urmează vizualul.',
      'Modale/coș lateral: focusul intră în ele la deschidere și revine la buton la închidere.',
    ],
  },
  {
    sc: '2.4.4',
    name: { en: 'Link Purpose (In Context)', de: 'Linkzweck (im Kontext)' },
    automation: 'partial',
    automatedBy: ['link-name'],
    scope: ['home', 'collection', 'product'],
    steps: [
      'Lista de linkuri din NVDA (Insert+F7): fiecare link are sens („Mehr”, „Hier” singure nu).',
    ],
  },
  {
    sc: '2.4.5',
    name: { en: 'Multiple Ways', de: 'Verschiedene Methoden' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: ['Paginile se găsesc pe min. două căi: meniu + căutare (sau sitemap).'],
  },
  {
    sc: '2.4.6',
    name: { en: 'Headings and Labels', de: 'Überschriften und Beschriftungen' },
    automation: 'manual',
    automatedBy: [],
    scope: ['home', 'product', 'account'],
    steps: ['Titlurile și etichetele câmpurilor descriu conținutul/ce se cere („Feld 1” nu).'],
  },
  {
    sc: '2.4.7',
    name: { en: 'Focus Visible', de: 'Fokus sichtbar' },
    automation: 'partial',
    automatedBy: ['check-focus-visible'],
    scope: ['home', 'product', 'cart'],
    steps: [
      'Tab prin pagină: focusul se vede mereu, inclusiv pe variante, cantitate, coș lateral și în subsol.',
    ],
  },
  {
    sc: '2.5.1',
    name: { en: 'Pointer Gestures', de: 'Zeigergesten' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: [
      'Galeria/caruselul/zoomul pe imagine merg și cu un singur atingere/click (butoane), nu doar swipe sau ciupire.',
    ],
  },
  {
    sc: '2.5.2',
    name: { en: 'Pointer Cancellation', de: 'Zeigerstornierung' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: [
      'Apasă și ține pe un buton, apoi trage cursorul afară și eliberează: acțiunea nu se execută.',
    ],
  },
  {
    sc: '2.5.3',
    name: { en: 'Label in Name', de: 'Beschriftung im Namen' },
    automation: 'manual',
    automatedBy: [],
    scope: ['product', 'cart'],
    steps: [
      'Numele citit al butoanelor conține textul vizibil (vizibil „In den Warenkorb” → nume care îl include).',
    ],
  },
  {
    sc: '2.5.4',
    name: { en: 'Motion Actuation', de: 'Betätigung durch Bewegung' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'funcții prin mișcarea telefonului (scuturare, înclinare)',
    steps: ['Funcțiile declanșate prin mișcare au și un buton, și se pot dezactiva.'],
  },
  {
    sc: '3.1.1',
    name: { en: 'Language of Page', de: 'Sprache der Seite' },
    automation: 'partial',
    automatedBy: ['html-has-lang', 'html-lang-valid', 'check-lang-mismatch'],
    scope: 'site',
    steps: ['NVDA citește pagina cu vocea limbii corecte (germană pe site-ul german).'],
  },
  {
    sc: '3.1.2',
    name: { en: 'Language of Parts', de: 'Sprache von Teilen' },
    automation: 'manual',
    automatedBy: [],
    scope: ['product', 'cms'],
    steps: ['Pasajele în altă limbă (descrieri preluate în engleză, citate) au `lang` propriu.'],
  },
  {
    sc: '3.2.1',
    name: { en: 'On Focus', de: 'Bei Fokus' },
    automation: 'manual',
    automatedBy: [],
    scope: ['home', 'product'],
    steps: ['Simplul focus (Tab) nu deschide ferestre, nu trimite formulare și nu schimbă pagina.'],
  },
  {
    sc: '3.2.2',
    name: { en: 'On Input', de: 'Bei Eingabe' },
    automation: 'manual',
    automatedBy: [],
    scope: ['collection', 'product'],
    steps: [
      'Alegerea unei sortări/filtru/variante/cantități nu schimbă pagina pe neașteptate,',
      'sau utilizatorul e anunțat dinainte (text lângă control).',
    ],
  },
  {
    sc: '3.2.3',
    name: { en: 'Consistent Navigation', de: 'Konsistente Navigation' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: ['Meniul și subsolul apar în aceeași ordine pe toate paginile.'],
  },
  {
    sc: '3.2.4',
    name: { en: 'Consistent Identification', de: 'Konsistente Erkennung' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: ['Aceeași funcție are același nume peste tot (coș = „Warenkorb” pe toate paginile).'],
  },
  {
    sc: '3.3.1',
    name: { en: 'Error Identification', de: 'Fehlererkennung' },
    automation: 'manual',
    automatedBy: [],
    scope: FORMS_ACCOUNT,
    onlyIf: 'formulare',
    steps: [
      'Trimite formularele goale/greșite (login, newsletter, cantitate invalidă):',
      'eroarea e scrisă în text, lângă câmp, și NVDA o citește.',
    ],
  },
  {
    sc: '3.3.2',
    name: { en: 'Labels or Instructions', de: 'Beschriftungen oder Anweisungen' },
    automation: 'partial',
    automatedBy: ['label', 'select-name'],
    scope: FORMS,
    onlyIf: 'formulare',
    steps: [
      'Fiecare câmp are etichetă vizibilă (nu doar placeholder); câmpurile obligatorii și formatul sunt spuse dinainte.',
    ],
  },
  {
    sc: '3.3.3',
    name: { en: 'Error Suggestion', de: 'Fehlerempfehlung' },
    automation: 'manual',
    automatedBy: [],
    scope: FORMS_ACCOUNT,
    onlyIf: 'formulare',
    steps: [
      'Mesajul de eroare spune cum se repară („E-Mail muss @ enthalten”), nu doar „ungültig”.',
    ],
  },
  {
    sc: '3.3.4',
    name: {
      en: 'Error Prevention (Legal, Financial, Data)',
      de: 'Fehlervermeidung (rechtlich, finanziell, Daten)',
    },
    automation: 'manual',
    automatedBy: [],
    scope: ['cart', 'account'],
    onlyIf: 'comenzi sau modificări de date (checkout-ul platformei e în afara temei)',
    steps: [
      'Înainte de comandă/ștergere cont: datele se pot revedea și corecta, sau acțiunea se poate anula.',
    ],
  },
  {
    sc: '4.1.1',
    name: { en: 'Parsing', de: 'Syntaxanalyse' },
    automation: 'automatic',
    automatedBy: ['duplicate-id-aria'],
    scope: 'site',
    steps: [
      'Fără test manual: în WCAG 2.2 criteriul e considerat îndeplinit pentru HTML; problemele reale apar la 4.1.2.',
    ],
  },
  {
    sc: '4.1.2',
    name: { en: 'Name, Role, Value', de: 'Name, Rolle, Wert' },
    automation: 'partial',
    automatedBy: [
      'button-name',
      'aria-allowed-attr',
      'aria-valid-attr-value',
      'nested-interactive',
      'frame-title',
    ],
    scope: ['home', 'product', 'cart'],
    steps: [
      'Cu NVDA: meniul, acordeoanele, variantele, cantitatea și caruselul au nume, rol și stare citite (expandat/selectat).',
      'Starea se schimbă când le folosești.',
    ],
  },
  {
    sc: '4.1.3',
    name: { en: 'Status Messages', de: 'Statusmeldungen' },
    automation: 'manual',
    automatedBy: [],
    scope: ['collection', 'product', 'search', 'cart'],
    steps: [
      'Cu NVDA: „Adăugat în coș”, numărul de rezultate după filtru/căutare și actualizarea coșului sunt anunțate fără mutarea focusului.',
    ],
  },
  // WCAG 2.2 additions: recommended (not in EN 301 549 v3.2.1).
  {
    sc: '2.4.11',
    name: { en: 'Focus Not Obscured (Minimum)', de: 'Fokus nicht verdeckt (Minimum)' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: [
      'Tab prin pagină: elementul cu focus nu e acoperit complet de headerul fix, bannerul de cookie-uri sau chat.',
    ],
  },
  {
    sc: '2.5.7',
    name: { en: 'Dragging Movements', de: 'Ziehbewegungen' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    onlyIf: 'glisoare (preț), drag & drop',
    steps: [
      'Ce se face prin tragere (glisor de preț) se poate face și cu click/atingere (câmpuri, butoane).',
    ],
  },
  {
    sc: '2.5.8',
    name: { en: 'Target Size (Minimum)', de: 'Zielgröße (Minimum)' },
    automation: 'partial',
    automatedBy: ['target-size', 'check-target-size'],
    scope: ['product', 'cart'],
    steps: [
      'Pe telefon: swatch-urile, butoanele de cantitate și „șterge” din coș se ating ușor (min. 24×24 px sau spațiu suficient).',
    ],
  },
  {
    sc: '3.2.6',
    name: { en: 'Consistent Help', de: 'Konsistente Hilfe' },
    automation: 'manual',
    automatedBy: [],
    scope: 'site',
    steps: ['Contactul/ajutorul (chat, telefon, e-mail) e în același loc pe toate paginile.'],
  },
  {
    sc: '3.3.7',
    name: { en: 'Redundant Entry', de: 'Redundante Eingabe' },
    automation: 'manual',
    automatedBy: [],
    scope: FORMS_ACCOUNT,
    onlyIf: 'formulare în mai mulți pași',
    steps: ['Datele deja introduse (ex. adresa) nu trebuie scrise din nou în același proces.'],
  },
  {
    sc: '3.3.8',
    name: {
      en: 'Accessible Authentication (Minimum)',
      de: 'Barrierefreie Authentifizierung (Minimum)',
    },
    automation: 'manual',
    automatedBy: [],
    scope: ['account'],
    steps: [
      'Loginul permite lipirea parolei și managerul de parole; fără CAPTCHA de tip puzzle fără alternativă.',
    ],
  },
];

export const MANUAL_BY_SC: ReadonlyMap<string, ManualCriterion> = new Map(
  MANUAL_CRITERIA.map((c) => [c.sc, c]),
);
