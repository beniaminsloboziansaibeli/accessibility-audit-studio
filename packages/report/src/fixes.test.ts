import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FIX_LIBRARY,
  indexMarkdown,
  libraryJson,
  parseRecipe,
  readLibrary,
  recipesFor,
} from './fixes.js';
import { findForbiddenTerms } from './forbidden.js';
import { translator } from './i18n.js';
import { loadReportInput } from './load.js';
import { buildModel } from './model.js';
import type { ReportModel } from './model.js';
import { renderReport } from './render.js';
import { seedShop } from './seed.test-helper.js';

const root = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const FIXES_DIR = root('fixes');

const VALID = `---
id: WC-STF-99
platform: woocommerce
theme: storefront
rules: [color-contrast, manual-1.4.11]
wcag: [1.4.3]
source: WOO-99 (abc1234)
minutes: 10
title_en: Example
title_de: Beispiel
---

<!-- DE: needs native review (title_de) -->

## Problem
## Where
## Before / after
## Verify
## Pitfalls
## Time
`;
const VALID_PATH = 'woocommerce/storefront/color-contrast--example.md';

describe('fix library (T09)', () => {
  const library = readLibrary(FIXES_DIR);

  it('has at least 15 valid recipes, for every platform of the case studies', () => {
    expect(library.length).toBeGreaterThanOrEqual(15);
    expect(library.filter((r) => r.platform === 'woocommerce').length).toBeGreaterThan(0);
    expect(library.filter((r) => r.platform === 'shopware').length).toBeGreaterThan(0);
    expect(library.filter((r) => r.platform === 'shopify').length).toBeGreaterThan(0);
  });

  it('the generated index and the report library are up to date (run pnpm fixes:index)', () => {
    expect(readFileSync(root('fixes/README.md'), 'utf8')).toBe(indexMarkdown(library));
    expect(readFileSync(root('packages/report/src/data/fixes.json'), 'utf8')).toBe(
      libraryJson(library),
    );
    expect(FIX_LIBRARY).toEqual(library);
  });

  it('every recipe comes from a fix documented in a case study ISSUES.md', () => {
    const issues = ['woocommerce-storefront', 'shopware', 'dawn']
      .map((c) => readFileSync(root(`case-studies/${c}/ISSUES.md`), 'utf8'))
      .join('\n');
    for (const r of library) {
      const sourceId = /^[A-Z]+-\d{2}/.exec(r.source)?.[0];
      expect(sourceId, r.id).toBeDefined();
      expect(issues, r.id).toContain(`| ${sourceId} |`);
    }
  });

  it('client-visible titles have no forbidden wording', () => {
    for (const r of library) {
      expect(findForbiddenTerms(r.title.de), r.id).toEqual([]);
      expect(findForbiddenTerms(r.title.en), r.id).toEqual([]);
    }
  });

  it('parses a valid recipe', () => {
    expect(parseRecipe(VALID, VALID_PATH)).toEqual({
      id: 'WC-STF-99',
      platform: 'woocommerce',
      theme: 'storefront',
      rules: ['color-contrast', 'manual-1.4.11'],
      wcag: ['1.4.3'],
      source: 'WOO-99 (abc1234)',
      minutes: 10,
      title: { en: 'Example', de: 'Beispiel' },
      path: VALID_PATH,
    });
  });

  it.each([
    ['unknown rule', VALID.replace('color-contrast,', 'colour-contrast,'), 'unknown rule'],
    ['unknown manual SC', VALID.replace('manual-1.4.11', 'manual-9.9.9'), 'unknown rule'],
    ['missing section', VALID.replace('## Pitfalls\n', ''), 'missing section "## Pitfalls"'],
    ['no DE marker', VALID.replace(/<!-- DE.*-->/, ''), 'DE: needs native review'],
    ['bad minutes', VALID.replace('minutes: 10', 'minutes: soon'), 'minutes'],
    ['unknown platform', VALID.replace('platform: woocommerce', 'platform: magento'), 'platform'],
  ])('rejects a recipe with %s', (_name, text, message) => {
    expect(() => parseRecipe(text, VALID_PATH)).toThrow(message);
  });

  it('rejects a recipe in the wrong folder or with the wrong file name', () => {
    expect(() => parseRecipe(VALID, 'shopware6/storefront/color-contrast--x.md')).toThrow(
      'belongs in woocommerce/',
    );
    expect(() => parseRecipe(VALID, 'woocommerce/generic/color-contrast--x.md')).toThrow(
      'belongs in woocommerce/storefront/',
    );
    expect(() => parseRecipe(VALID, 'woocommerce/storefront/contrast.md')).toThrow(
      'must start with the first rule',
    );
  });

  it('matches findings by rule id on the same platform only', () => {
    const ids = (rule: string, platform: Parameters<typeof recipesFor>[1]): string[] =>
      recipesFor(rule, platform, library).map((r) => r.id);
    expect(ids('color-contrast', 'woocommerce')).toEqual(['WC-STF-01', 'WC-STF-02', 'WC-STF-03']);
    expect(ids('color-contrast', 'shopware')).toEqual([]);
    expect(ids('label-content-name-mismatch', 'shopware')).toEqual(['SW6-01', 'SW6-02']);
    expect(ids('manual-3.2.2', 'woocommerce')).toEqual(['WC-GEN-01']);
    expect(ids('manual-3.2.2', 'shopware')).toEqual(['SW6-07']);
    expect(ids('color-contrast', 'generic')).toEqual([]);
    expect(ids('color-contrast', null)).toEqual([]);
    expect(ids('image-alt', 'woocommerce')).toEqual([]);
  });

  it('theme-specific recipes come before generic ones', () => {
    const base = parseRecipe(VALID, VALID_PATH);
    const custom = [
      { ...base, id: 'WC-GEN-50', theme: 'generic' },
      { ...base, id: 'WC-STF-50', theme: 'storefront' },
    ];
    expect(recipesFor('color-contrast', 'woocommerce', custom).map((r) => r.id)).toEqual([
      'WC-STF-50',
      'WC-GEN-50',
    ]);
  });
});

describe('report links problems to recipes (T09)', () => {
  function shop(platform: ReportModel['project']['platform']): ReportModel {
    const { repos } = seedShop();
    const m = buildModel(loadReportInput(repos, 'demo', { compare: ['baseline', 'after'] }));
    return { ...m, project: { ...m.project, platform } };
  }
  const opts = {
    type: 'abschluss' as const,
    generatedAt: new Date('2026-11-30T12:00:00.000Z'),
    images: () => undefined,
  };

  it('a WooCommerce report shows the recipe ID and title (DE and EN), never the file path', () => {
    const de = renderReport(shop('woocommerce'), translator('de'), opts);
    expect(de).toContain('Lösungsvorlage aus unserer Sammlung');
    expect(de).toContain(
      'WC-STF-01 – Warenkorb-Anzahl im Kopfbereich lesbar machen (für das Theme Storefront)',
    );
    // Full list: the IDs next to every color-contrast row.
    expect(de).toContain('Lösungsvorlage: WC-STF-01, WC-STF-02, WC-STF-03');
    expect(de).not.toMatch(/fixes\/|color-contrast--/);

    const en = renderReport(shop('woocommerce'), translator('en'), opts);
    expect(en).toContain('Fix recipe from our library');
    expect(en).toContain(
      'WC-STF-01 – Make the header cart count readable (for the Storefront theme)',
    );
  });

  it('manual failures link to recipes by manual-<SC>', () => {
    const m = shop('shopware');
    const failures = m.manual.failures.map((f) => ({ ...f, ruleId: 'manual-3.2.2', sc: '3.2.2' }));
    const html = renderReport({ ...m, manual: { ...m.manual, failures } }, translator('en'), opts);
    expect(html).toContain('SW6-07 – Keep keyboard focus on the sort select after sorting');
  });

  it('no recipe lines for a platform without recipes (generic)', () => {
    const html = renderReport(shop('generic'), translator('de'), opts);
    expect(html).not.toContain('Lösungsvorlage');
  });
});
