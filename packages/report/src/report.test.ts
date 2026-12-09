import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AXE_TAGS } from '@bfsg/scanner';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { findForbiddenTerms, ownReportText } from './forbidden.js';
import { DICTIONARIES, fill, flatten, translator } from './i18n.js';
import { loadReportInput } from './load.js';
import { buildModel, trafficLight } from './model.js';
import type { Issue } from './model.js';
import { renderMiniReport, renderReport } from './render.js';
import type { RenderOptions } from './render.js';
import { RULES_DATA } from './rules.js';
import { seedShop } from './seed.test-helper.js';

const here = dirname(fileURLToPath(import.meta.url));
const generatedAt = new Date('2026-11-28T12:00:00.000Z');
const opts = (type: RenderOptions['type']): RenderOptions => ({
  type,
  generatedAt,
  images: () => undefined,
});

function model(compare = true) {
  const { repos } = seedShop();
  return buildModel(
    loadReportInput(repos, 'demo', compare ? { compare: ['baseline', 'after'] } : { run: 'after' }),
  );
}

/** Text of one <section id="…"> of the report. */
function section(html: string, id: string): string {
  const match = new RegExp(`<section id="${id}"[\\s\\S]*?</section>`).exec(html);
  if (!match) throw new Error(`no section ${id}`);
  return match[0];
}

describe('texts (i18n + rule descriptions)', () => {
  const de = flatten(DICTIONARIES.de).filter(([k]) => k !== '_review');
  const en = flatten(DICTIONARIES.en).filter(([k]) => k !== '_review');

  it('German and English have the same keys and the same placeholders', () => {
    expect(de.map(([k]) => k)).toEqual(en.map(([k]) => k));
    const names = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();
    const enByKey = new Map(en);
    for (const [key, text] of de) expect(names(text), key).toEqual(names(enByKey.get(key) ?? ''));
  });

  it('the German texts carry the native-review marker', () => {
    expect(DICTIONARIES.de['_review']).toBe('DE: needs native review');
    expect(RULES_DATA).toHaveProperty('_review');
  });

  it('every axe rule we run and every own check has a description in DE and EN', () => {
    const axeRules = axe.getRules([...AXE_TAGS]).map((r) => r.ruleId);
    const checksDir = join(here, '../../checks/src');
    const checkRules = new Set(
      readdirSync(checksDir)
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
        .flatMap((f) => [
          ...readFileSync(join(checksDir, f), 'utf8').matchAll(/'(check-[a-z0-9-]+)'/g),
        ])
        .map((m) => m[1] as string),
    );
    expect(checkRules.size).toBeGreaterThanOrEqual(11);
    for (const rule of [...axeRules, ...checkRules]) {
      const entry = RULES_DATA.rules[rule];
      expect(entry, rule).toBeDefined();
      for (const lang of ['de', 'en'] as const) {
        expect(entry?.[lang].title, `${rule}.${lang}`).toBeTruthy();
        expect(entry?.[lang].what, `${rule}.${lang}`).toBeTruthy();
        expect(entry?.[lang].fix, `${rule}.${lang}`).toBeTruthy();
      }
      for (const a of entry?.audience ?? []) expect(RULES_DATA.audiences[a], a).toBeDefined();
    }
  });

  it('no forbidden wording in any text we write (konform, garantiert, abmahnsicher, compliant, guarantee)', () => {
    const ours = [
      ...de,
      ...en,
      ...Object.entries(RULES_DATA.rules).flatMap(([rule, e]) =>
        (['de', 'en'] as const).flatMap((l) =>
          Object.entries(e[l]).map(([k, v]) => [`${rule}.${l}.${k}`, v]),
        ),
      ),
      ...Object.entries(RULES_DATA.audiences).flatMap(([k, v]) => [
        [k, v.de],
        [k, v.en],
      ]),
    ];
    for (const [key, text] of ours) expect(findForbiddenTerms(text ?? ''), key).toEqual([]);
  });

  it('the forbidden-word search catches compounds and any case', () => {
    expect(findForbiddenTerms('100% BFSG-Konform und Abmahnsicher!').map((h) => h.term)).toEqual([
      'konform',
      'abmahnsicher',
    ]);
    expect(findForbiddenTerms('fully compliant, Guaranteed').map((h) => h.term)).toEqual([
      'compliant',
      'guarantee',
    ]);
    expect(findForbiddenTerms('Die identifizierten Barrieren wurden behoben.')).toEqual([]);
  });

  it('fills placeholders, with singular and plural words', () => {
    expect(fill('{n|Stelle|Stellen} auf {p|Seite|Seiten}', { n: 1, p: 3 })).toBe(
      '1 Stelle auf 3 Seiten',
    );
    expect(fill('{n|page|pages}', { n: '1.234' })).toBe('1.234 pages');
    expect(() => fill('{x}', {})).toThrow(/Missing value \{x\}/);
    expect(() => translator('de').t('no.such.key')).toThrow(/Missing report text/);
  });
});

describe('report model', () => {
  it('groups findings into places (fingerprints) across pages and devices', () => {
    const m = model();
    expect(m.issues).toHaveLength(30);
    expect(m.summary).toEqual({ types: 8, places: 31, high: 28, highOnPath: 19 });
    const contrast = m.groups.find((g) => g.ruleId === 'color-contrast');
    expect(contrast?.issues).toHaveLength(20);
    expect(contrast?.pages).toHaveLength(12);
    expect(contrast?.devices).toEqual(['desktop', 'mobile']);
    // Critical before serious; the WCAG 2.2 recommendation last.
    expect(m.groups[0]?.impact).toBe('critical');
    expect(m.groups.at(-1)?.ruleId).toBe('check-target-size');
    expect(m.groups.at(-1)?.recommended).toBe(true);
    expect(m.issues.find((i) => i.ruleId === 'frame-title')?.thirdParty).toBe(true);
    const focus = m.issues.find((i) => i.ruleId === 'check-focus-visible');
    expect(focus?.note).toBe('no visible change when focused');
    expect(focus?.snippet).toBe('<div class="check-focus-visible">Beispiel 0</div>');
  });

  it('compares two scans by fingerprint: fixed / new / open', () => {
    const c = model().comparison;
    expect(c?.before.counts).toEqual({
      critical: 8,
      serious: 25,
      moderate: 2,
      minor: 0,
      total: 35,
    });
    expect(c?.after.counts).toEqual({ critical: 4, serious: 23, moderate: 3, minor: 0, total: 30 });
    expect(c?.fixed.map((i) => i.ruleId).sort()).toEqual([
      'image-alt',
      'image-alt',
      'image-alt',
      'image-alt',
      'link-name',
      'link-name',
    ]);
    expect(c?.fixed.every((i) => i.status === 'fixed')).toBe(true);
    expect(c?.added.map((i) => i.ruleId)).toEqual(['check-skip-link']);
    expect(c?.open).toHaveLength(29);
  });

  it('traffic light per purchase step (manual failures count too)', () => {
    const m = model();
    expect(m.traffic.map((s) => [s.step, s.light, s.places, s.high])).toEqual([
      ['home', 'red', 6, 6],
      ['collection', 'red', 6, 4],
      ['product', 'red', 8, 8],
      ['cart', 'red', 1, 1],
      ['checkout', 'grey', 0, 0],
      ['account', 'yellow', 1, 0],
    ]);
    expect(m.traffic[0]?.topRule?.ruleId).toBe('color-contrast');
  });

  it('traffic light: green without findings, grey without pages, recommendations only yellow', () => {
    const m = model();
    const home = m.pages.filter((p) => p.template_type === 'home');
    const recommendation = {
      ...(m.issues.find((i) => i.ruleId === 'check-target-size') as Issue),
      template: 'home' as const,
      impact: 'serious' as const,
    };
    expect(trafficLight(home, []).map((s) => s.light)).toEqual([
      'green',
      'grey',
      'grey',
      'grey',
      'grey',
      'grey',
    ]);
    expect(trafficLight(home, [recommendation])[0]?.light).toBe('yellow');
  });

  it('without --compare the report describes one scan and has no comparison', () => {
    const m = model(false);
    expect(m.comparison).toBeUndefined();
    expect(m.label).toBe('after');
  });

  it('rejects unknown labels and the reserved "manual" label', () => {
    const { repos } = seedShop();
    expect(() => loadReportInput(repos, 'demo', { run: 'nope' })).toThrow(
      /no scan "nope". Available: baseline, after/,
    );
    expect(() => loadReportInput(repos, 'demo', { run: 'manual' })).toThrow(/manual results/);
  });
});

describe('HTML report', () => {
  it('has all sections of docs/06 in order, in the right language', () => {
    const m = model();
    const de = renderReport(m, translator('de'), opts('abschluss'));
    expect(de).toMatch(/^<!doctype html>\n<!-- DE: needs native review -->\n<html lang="de">/);
    const ids = [...de.matchAll(/<section id="([^"]+)"/g)].map((x) => x[1]);
    expect(ids).toEqual([
      'summary',
      'traffic-light',
      'top-issues',
      'manual-check',
      'method',
      'full-list',
      'before-after',
      'recommendations',
    ]);
    expect(de).toContain('Prüfbericht Barrierefreiheit: Beispiel Shop GmbH');
    expect(de).toContain(
      'Wir haben 8 Arten von Barrieren an 31 Stellen auf 15 geprüften Seiten gefunden.',
    );
    expect(de).toContain('Seit dem Erst-Scan wurden 6 von 35 gefundenen Stellen behoben.');
    expect(de).toContain('Noch offen: 29 Stellen; neu seit dem Erst-Scan: 1 Stelle.');
    expect(de).toContain('Der Checkout wird von Shopify bereitgestellt');
    expect(de).toContain('1.4.3 Kontrast (Minimum)');
    expect(de).toContain('EN 301 549: 9.1.4.3');
    expect(section(de, 'method')).toContain('keine Rechtsberatung');
    expect(section(de, 'method')).toContain('https://shop.example.de/cart');

    const en = renderReport(m, translator('en'), opts('abschluss'));
    expect(en).toMatch(/^<!doctype html>\n<html lang="en">/);
    expect(en).not.toContain('needs native review');
    expect(en).toContain('We found 8 kinds of barriers in 31 places on 15 tested pages.');
    // English reports show the explanation stored by our checks.
    expect(en).toContain('no visible change when focused');
  });

  it('the quick check (Schnellcheck) has sections 1–5 plus the manual check', () => {
    const html = renderReport(model(false), translator('de'), opts('schnellcheck'));
    const ids = [...html.matchAll(/<section id="([^"]+)"/g)].map((x) => x[1]);
    expect(ids).toEqual(['summary', 'traffic-light', 'top-issues', 'manual-check', 'method']);
    expect(html).toContain('Reparaturen sind noch nicht enthalten');
  });

  it('manual results are in their own section, not among the automated top issues (moved from T07)', () => {
    const html = renderReport(model(), translator('de'), opts('abschluss'));
    const manual = section(html, 'manual-check');
    expect(manual).toContain('4 Prüfpunkte: 2 bestanden, 1 nicht bestanden, 1 nicht anwendbar.');
    expect(manual).toContain('2.1.1 Tastatur');
    expect(manual).toContain('Mengenauswahl nicht per Tastatur bedienbar');
    expect(manual).toContain('Geprüft von BS');
    expect(section(html, 'top-issues')).not.toContain('Mengenauswahl');
    expect(section(html, 'full-list')).not.toContain('Mengenauswahl');
  });

  it('top 10 cards and the full list carry statuses, IDs and the third-party label', () => {
    const html = renderReport(model(), translator('de'), opts('abschluss'));
    const top = section(html, 'top-issues');
    expect(top.match(/<article class="issue"/g)).toHaveLength(7);
    expect(top).toContain('Schaltfläche ohne Namen');
    expect(top).toContain('Menschen mit Sehschwäche und ältere Menschen');
    const full = section(html, 'full-list');
    expect(full).toContain('<th scope="col">Status</th>');
    expect(full).toContain('behoben');
    expect(full).toContain('offen (neu)');
    expect(full).toContain('Drittanbieter');
    expect(section(html, 'recommendations')).toContain(
      '1 Stelle liegt in eingebetteten Inhalten von Drittanbietern.',
    );
  });

  it('none of our report text uses forbidden wording, in DE and EN', () => {
    for (const lang of ['de', 'en'] as const) {
      for (const type of ['schnellcheck', 'abschluss'] as const) {
        const html = renderReport(model(type === 'abschluss'), translator(lang), opts(type));
        expect(findForbiddenTerms(ownReportText(html)), `${lang} ${type}`).toEqual([]);
      }
      const mini = renderMiniReport(model(false), translator(lang), { generatedAt });
      expect(findForbiddenTerms(ownReportText(mini)), `${lang} mini`).toEqual([]);
    }
  });

  it('escapes shop markup and selectors', () => {
    const m = model(false);
    const first = m.groups[0] as (typeof m.groups)[number];
    first.example = { ...first.example, snippet: '<script>alert(1)</script>' };
    first.issues = [first.example];
    const html = renderReport(m, translator('en'), opts('schnellcheck'));
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('the mini report has a summary and at most 5 issues', () => {
    const html = renderMiniReport(model(false), translator('de'), { generatedAt });
    expect(html.match(/<article class="issue"/g)).toHaveLength(5);
    expect(html).toContain('Die 5 wichtigsten Probleme');
    expect(html).toContain('Automatischer Kurztest von 15 Seiten am 28. November 2026.');
  });
});
