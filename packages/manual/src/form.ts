/**
 * The manual check list as a local HTML form (clients/<slug>/manual-check.html): no server,
 * no outside resources. Progress is kept in the browser (localStorage); "Exportă" downloads
 * manual-results-<slug>.json for `a11y manual import`. The form also counts the time it was
 * open and visible, to measure how long a manual check takes (T07 acceptance).
 */
import type { ChecklistItem, ManualResultInput } from './checklist.js';
import { ManualInputError, validateResult } from './checklist.js';
import type { ChecklistHeader } from './markdown.js';
import { TEMPLATE_RO } from './markdown.js';

export const RESULTS_FORMAT = 'bfsg-manual-results';
export const RESULTS_VERSION = 1;

/** JSON inside <script>: no "</script>", no HTML comments. */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderForm(header: ChecklistHeader, items: readonly ChecklistItem[]): string {
  const data = {
    format: RESULTS_FORMAT,
    version: RESULTS_VERSION,
    slug: header.slug,
    templates: TEMPLATE_RO,
    items: items.map((i) => ({
      id: i.id,
      sc: i.sc,
      template: i.template,
      siteWide: i.siteWide,
      url: i.url,
      name: i.name.en,
      automation: i.automation,
      automatedBy: i.automatedBy,
      onlyIf: i.onlyIf,
      steps: i.steps,
      recommended: i.recommended,
    })),
  };
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:">
<title>Verificare manuală — ${escapeHtml(header.slug)}</title>
<style>
  :root { --fg: #1a1a1a; --muted: #5c5c5c; --line: #d6d6d6; --bg: #fff; --pass: #0a7a2f; --fail: #b3261e; --na: #6b6b6b; --focus: #005fcc; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 15px/1.5 system-ui, sans-serif; color: var(--fg); background: var(--bg); }
  header { position: sticky; top: 0; z-index: 1; background: var(--bg); border-bottom: 1px solid var(--line); padding: 12px 16px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  header h1 { font-size: 18px; margin: 0 auto 0 0; }
  main { max-width: 960px; margin: 0 auto; padding: 16px; }
  h2 { font-size: 16px; margin: 32px 0 8px; padding-bottom: 4px; border-bottom: 2px solid var(--fg); word-break: break-all; }
  fieldset { border: 1px solid var(--line); border-radius: 6px; margin: 0 0 12px; padding: 12px 16px; }
  fieldset.pass { border-left: 6px solid var(--pass); } fieldset.fail { border-left: 6px solid var(--fail); } fieldset.na { border-left: 6px solid var(--na); }
  legend { font-weight: 600; padding: 0 4px; }
  .meta { color: var(--muted); font-size: 13px; margin: 0 0 6px; }
  ol { margin: 4px 0 8px; padding-left: 20px; }
  .choices { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 8px 0; }
  .choices label { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; cursor: pointer; }
  .details { display: grid; gap: 8px; margin-top: 8px; }
  .details[hidden] { display: none; }
  textarea { width: 100%; min-height: 56px; font: inherit; padding: 6px; border: 1px solid #767676; border-radius: 4px; }
  select, input[type=text] { font: inherit; padding: 4px 6px; border: 1px solid #767676; border-radius: 4px; }
  button { font: inherit; min-height: 36px; padding: 0 14px; border: 1px solid var(--fg); border-radius: 4px; background: var(--fg); color: #fff; cursor: pointer; }
  button.secondary { background: transparent; color: var(--fg); }
  :focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .shot { max-width: 240px; border: 1px solid var(--line); }
  #status { font-size: 13px; color: var(--muted); }
  @media (prefers-color-scheme: dark) {
    :root { --fg: #f0f0f0; --muted: #b5b5b5; --line: #444; --bg: #161616; --pass: #5bd17d; --fail: #ff8a80; --na: #a0a0a0; --focus: #7ab7ff; }
    button { color: #161616; }
    textarea, select, input[type=text] { background: #222; color: var(--fg); border-color: #888; }
  }
</style>
</head>
<body>
<header>
  <h1>Verificare manuală — ${escapeHtml(header.slug)}</h1>
  <label>Tester <input type="text" id="tester" autocomplete="name" size="14"></label>
  <span id="progress" aria-live="polite"></span>
  <button type="button" id="export">Exportă rezultatele (.json)</button>
  <button type="button" id="reset" class="secondary">Golește</button>
  <p id="status" role="status"></p>
</header>
<main>
  <p class="meta">Magazin: ${escapeHtml(header.shopUrl)} · generat: ${escapeHtml(header.generatedAt)} · progresul se salvează în acest browser.
  La „nu trece” scrie ce nu merge și unde; captura e opțională.</p>
  <div id="list"></div>
</main>
<script type="application/json" id="data">${jsonForScript(data)}</script>
<script>
(() => {
  const data = JSON.parse(document.getElementById('data').textContent);
  const key = 'bfsg-manual-' + data.slug;
  let state = { tester: '', results: {}, activeSeconds: 0 };
  try { state = Object.assign(state, JSON.parse(localStorage.getItem(key) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) {
    document.getElementById('status').textContent = 'Nu pot salva în browser (fișier prea mare?). Exportă acum.'; } };
  const el = (tag, attrs, ...children) => { const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v !== null && v !== undefined) n.setAttribute(k, v); }
    for (const c of children) n.append(c); return n; };

  const list = document.getElementById('list');
  let group = '';
  for (const it of data.items) {
    const title = it.siteWide ? 'Tot site-ul (verificat pe start: ' + it.url + ')' : data.templates[it.template] + ' (' + it.url + ')';
    if (title !== group) { list.append(el('h2', {}, title)); group = title; }
    const r = state.results[it.id] || {};
    const fs = el('fieldset', { id: 'item-' + it.id, class: r.result || '' });
    fs.append(el('legend', {}, it.sc + ' ' + it.name + (it.recommended ? ' (WCAG 2.2, recomandat)' : '')));
    const meta = (it.automation === 'partial' ? 'Parțial automat: ' + it.automatedBy.join(', ') : 'Doar manual')
      + (it.onlyIf ? ' · doar dacă: ' + it.onlyIf : '') + ' · ' + it.id;
    fs.append(el('p', { class: 'meta' }, meta));
    const ol = el('ol'); for (const s of it.steps) ol.append(el('li', {}, s)); fs.append(ol);
    const choices = el('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'Rezultat ' + it.sc });
    const details = el('div', { class: 'details' }); details.hidden = r.result !== 'fail';
    for (const [value, label] of [['pass', 'Trece'], ['fail', 'Nu trece'], ['na', 'Nu se aplică']]) {
      const input = el('input', { type: 'radio', name: 'r-' + it.id, value });
      input.checked = r.result === value;
      input.addEventListener('change', () => {
        state.results[it.id] = Object.assign(state.results[it.id] || {}, { result: value });
        fs.className = value; details.hidden = value !== 'fail'; save(); progress();
      });
      choices.append(el('label', {}, input, label));
    }
    fs.append(choices);
    const noteId = 'note-' + it.id;
    const note = el('textarea', { id: noteId }); note.value = r.note || '';
    note.addEventListener('input', () => { state.results[it.id] = Object.assign(state.results[it.id] || {}, { note: note.value }); save(); });
    const impact = el('select', { id: 'impact-' + it.id });
    for (const v of ['critical', 'serious', 'moderate', 'minor']) { const o = el('option', { value: v }, v); o.selected = (r.impact || 'serious') === v; impact.append(o); }
    impact.addEventListener('change', () => { state.results[it.id] = Object.assign(state.results[it.id] || {}, { impact: impact.value }); save(); });
    const file = el('input', { type: 'file', accept: 'image/png,image/jpeg', id: 'shot-' + it.id });
    const preview = el('img', { class: 'shot', alt: 'Captură pentru ' + it.id });
    preview.hidden = !r.screenshot; if (r.screenshot) preview.src = r.screenshot;
    file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return;
      if (f.size > 5 * 1024 * 1024) { document.getElementById('status').textContent = 'Captura e mai mare de 5 MB.'; return; }
      const reader = new FileReader(); reader.onload = () => { state.results[it.id] = Object.assign(state.results[it.id] || {}, { screenshot: reader.result });
        preview.src = reader.result; preview.hidden = false; save(); }; reader.readAsDataURL(f); });
    details.append(el('label', { for: noteId }, 'Ce nu merge și unde (obligatoriu)'), note,
      el('label', {}, 'Impact ', impact), el('label', {}, 'Captură (opțional) ', file), preview);
    fs.append(details);
    list.append(fs);
  }

  const tester = document.getElementById('tester'); tester.value = state.tester || '';
  tester.addEventListener('input', () => { state.tester = tester.value; save(); });
  function progress() {
    const done = data.items.filter((i) => state.results[i.id] && state.results[i.id].result).length;
    document.getElementById('progress').textContent = done + ' / ' + data.items.length + ' completate · ' + Math.round(state.activeSeconds / 60) + ' min';
  }
  progress();
  setInterval(() => { if (document.visibilityState === 'visible') { state.activeSeconds += 15; save(); progress(); } }, 15000);

  document.getElementById('export').addEventListener('click', () => {
    const missing = data.items.filter((i) => { const r = state.results[i.id]; return r && r.result === 'fail' && !(r.note || '').trim(); });
    if (missing.length) { document.getElementById('status').textContent = 'Lipsește nota la: ' + missing.map((i) => i.id).join(', ');
      document.getElementById('note-' + missing[0].id).focus(); return; }
    const results = data.items.filter((i) => state.results[i.id] && state.results[i.id].result).map((i) => {
      const r = state.results[i.id];
      return { sc: i.sc, template: i.template, result: r.result, note: r.note || null,
        impact: r.result === 'fail' ? (r.impact || 'serious') : null, screenshot: r.result === 'fail' ? (r.screenshot || null) : null };
    });
    const out = { format: data.format, version: data.version, slug: data.slug, tester: state.tester || null,
      exportedAt: new Date().toISOString(), activeMinutes: Math.round(state.activeSeconds / 60), total: data.items.length, results };
    const a = el('a', { download: 'manual-results-' + data.slug + '.json', href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })) });
    document.body.append(a); a.click(); a.remove();
    document.getElementById('status').textContent = 'Exportat: ' + results.length + ' rezultate.';
  });
  document.getElementById('reset').addEventListener('click', () => {
    if (confirm('Ștergi toate rezultatele din acest browser?')) { localStorage.removeItem(key); location.reload(); } });
})();
</script>
</body>
</html>
`;
}

export interface ParsedResultsFile {
  slug: string;
  tester: string | null;
  activeMinutes: number | null;
  total: number | null;
  results: ManualResultInput[];
}

/** Parses manual-results-<slug>.json exported by the form. */
export function parseResultsJson(text: string): ParsedResultsFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ManualInputError('not valid JSON');
  }
  const obj = raw as Record<string, unknown>;
  if (obj['format'] !== RESULTS_FORMAT || obj['version'] !== RESULTS_VERSION) {
    throw new ManualInputError(`not a ${RESULTS_FORMAT} v${RESULTS_VERSION} file`);
  }
  if (typeof obj['slug'] !== 'string') throw new ManualInputError('missing project slug');
  if (!Array.isArray(obj['results'])) throw new ManualInputError('missing results');
  const results = (obj['results'] as Record<string, unknown>[]).map((r) =>
    validateResult({
      sc: r['sc'],
      template: r['template'],
      result: r['result'],
      note: r['note'],
      ...(r['impact'] ? { impact: r['impact'] } : {}),
      screenshot: r['screenshot'],
    }),
  );
  const seen = new Set<string>();
  for (const r of results) {
    const id = `${r.sc}@${r.template}`;
    if (seen.has(id)) throw new ManualInputError(`${id} appears twice`);
    seen.add(id);
  }
  return {
    slug: obj['slug'],
    tester: typeof obj['tester'] === 'string' && obj['tester'] ? obj['tester'] : null,
    activeMinutes: typeof obj['activeMinutes'] === 'number' ? obj['activeMinutes'] : null,
    total: typeof obj['total'] === 'number' ? obj['total'] : null,
    results,
  };
}
