import { WCAG_CRITERIA } from '@bfsg/core';
import type { TemplateType } from '@bfsg/core';
import { describe, expect, it } from 'vitest';
import { buildChecklist } from './checklist.js';
import { MANUAL_BY_SC, MANUAL_CRITERIA } from './criteria.js';
import { parseResultsJson, renderForm, RESULTS_FORMAT } from './form.js';
import { parseMarkdown, renderMarkdown } from './markdown.js';

const PAGES = (
  ['home', 'collection', 'product', 'cart', 'search', 'account', 'cms', 'blog'] as const
).map((t: TemplateType) => ({ url: `https://shop.example/${t}`, template_type: t }));
const HEADER = { slug: 'demo', shopUrl: 'https://shop.example', generatedAt: '2026-11-28' };

describe('criteria table', () => {
  it('covers all 50 WCAG 2.1 AA criteria and the 6 WCAG 2.2 additions, once each', () => {
    const wcag21 = [...WCAG_CRITERIA.values()].filter((c) => !c.recommended).map((c) => c.sc);
    const wcag22 = [...WCAG_CRITERIA.values()].filter((c) => c.recommended).map((c) => c.sc);
    expect(wcag21).toHaveLength(50);
    expect(MANUAL_CRITERIA.map((c) => c.sc).sort()).toEqual([...wcag21, ...wcag22].sort());
    expect(MANUAL_BY_SC.size).toBe(MANUAL_CRITERIA.length);
  });

  it('gives every criterion a status, 1–3 test steps and names in EN and DE', () => {
    for (const c of MANUAL_CRITERIA) {
      expect(['automatic', 'partial', 'manual'], c.sc).toContain(c.automation);
      expect(c.steps.length, c.sc).toBeGreaterThanOrEqual(1);
      expect(c.steps.length, c.sc).toBeLessThanOrEqual(3);
      expect(c.name.en && c.name.de, c.sc).toBeTruthy();
      // "partial" means some tool covers part of it; "manual" means none does.
      if (c.automation === 'manual') expect(c.automatedBy, c.sc).toEqual([]);
      else expect(c.automatedBy.length, c.sc).toBeGreaterThan(0);
    }
  });

  it('only 4.1.1 is fully automatic (obsolete in WCAG 2.2, satisfied for HTML)', () => {
    expect(MANUAL_CRITERIA.filter((c) => c.automation === 'automatic').map((c) => c.sc)).toEqual([
      '4.1.1',
    ]);
  });
});

describe('buildChecklist', () => {
  it('puts site-wide criteria once on the home page and leaves out automatic ones', () => {
    const items = buildChecklist(PAGES);
    expect(items.find((i) => i.sc === '4.1.1')).toBeUndefined();
    expect(items.filter((i) => i.sc === '2.4.1')).toEqual([
      expect.objectContaining({
        id: '2.4.1@home',
        siteWide: true,
        url: 'https://shop.example/home',
      }),
    ]);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    // A small shop stays well below one item per criterion and page type.
    expect(items.length).toBeGreaterThan(55);
    expect(items.length).toBeLessThan(110);
  });

  it('skips page types the project does not have', () => {
    const items = buildChecklist(PAGES.filter((p) => p.template_type !== 'account'));
    expect(items.some((i) => i.template === 'account')).toBe(false);
    expect(items.find((i) => i.id === '3.3.8@account')).toBeUndefined();
  });

  it('marks WCAG 2.2 criteria as recommended', () => {
    const items = buildChecklist(PAGES);
    expect(items.find((i) => i.sc === '2.5.8')?.recommended).toBe(true);
    expect(items.find((i) => i.sc === '2.1.1')?.recommended).toBe(false);
  });
});

describe('Markdown list', () => {
  const items = buildChecklist(PAGES);
  const md = renderMarkdown(HEADER, items);

  it('lists every item with its id', () => {
    for (const i of items) expect(md).toContain(`- [ ] \`${i.id}\``);
  });

  it('reads pass, fail (note + impact), n/a and untested items', () => {
    const filled = md
      .replace('- [ ] `2.4.1@home`', '- [x] `2.4.1@home`')
      .replace(
        '- [ ] `2.1.1@product`',
        '- [!] `2.1.1@product`\n  > Notă: Mengenauswahl nicht per Tastatur bedienbar\n  > Impact: critical',
      )
      .replace('- [ ] `1.2.2@home`', '- [-] `1.2.2@home`');
    const parsed = parseMarkdown(filled);
    expect(parsed.results).toEqual([
      expect.objectContaining({ sc: '1.2.2', template: 'home', result: 'na' }),
      expect.objectContaining({ sc: '2.4.1', template: 'home', result: 'pass' }),
      expect.objectContaining({
        sc: '2.1.1',
        template: 'product',
        result: 'fail',
        note: 'Mengenauswahl nicht per Tastatur bedienbar',
        impact: 'critical',
      }),
    ]);
    expect(parsed.untested).toHaveLength(items.length - 3);
  });

  it('refuses a failure without a note, an unknown mark or criterion', () => {
    expect(() => parseMarkdown(md.replace('- [ ] `2.4.1@home`', '- [!] `2.4.1@home`'))).toThrow(
      /note/,
    );
    expect(() => parseMarkdown(md.replace('- [ ] `2.4.1@home`', '- [?] `2.4.1@home`'))).toThrow(
      /mark/,
    );
    expect(() => parseMarkdown('- [x] `9.9.9@home`')).toThrow(/unknown WCAG/);
    expect(() => parseMarkdown('- [x] `2.4.1@kitchen`')).toThrow(/page type/);
  });
});

describe('HTML form and its JSON export', () => {
  const items = buildChecklist(PAGES);

  it('is self-contained and carries every item', () => {
    const html = renderForm(HEADER, items);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+href=|https?:\/\/(?!shop\.example)/);
    const json =
      /<script type="application\/json" id="data">(.*?)<\/script>/s.exec(html)?.[1] ?? '';
    expect((JSON.parse(json) as { items: unknown[] }).items).toHaveLength(items.length);
  });

  it('escapes markup in the embedded data', () => {
    const html = renderForm({ ...HEADER, shopUrl: '<script>alert(1)</script>' }, items);
    expect(html).not.toContain('<script>alert(1)</script>');
  });

  it('reads an export and rejects a broken one', () => {
    const file = {
      format: RESULTS_FORMAT,
      version: 1,
      slug: 'demo',
      tester: 'BS',
      activeMinutes: 42,
      total: items.length,
      results: [
        {
          sc: '2.4.1',
          template: 'home',
          result: 'pass',
          note: null,
          impact: null,
          screenshot: null,
        },
        {
          sc: '1.4.3',
          template: 'product',
          result: 'fail',
          note: 'Preis auf Bild: 2,1:1',
          impact: 'serious',
          screenshot: 'data:image/png;base64,iVBORw0KGgo=',
        },
      ],
    };
    const parsed = parseResultsJson(JSON.stringify(file));
    expect(parsed).toMatchObject({ slug: 'demo', tester: 'BS', activeMinutes: 42 });
    expect(parsed.results[1]).toMatchObject({ result: 'fail', impact: 'serious' });

    expect(() => parseResultsJson('{')).toThrow(/JSON/);
    expect(() => parseResultsJson(JSON.stringify({ ...file, format: 'x' }))).toThrow(
      /bfsg-manual-results/,
    );
    const evil = {
      ...file,
      results: [{ ...file.results[1], screenshot: 'data:text/html;base64,PHNjcmlwdD4=' }],
    };
    expect(() => parseResultsJson(JSON.stringify(evil))).toThrow(/PNG or JPEG/);
    const twice = { ...file, results: [file.results[0], file.results[0]] };
    expect(() => parseResultsJson(JSON.stringify(twice))).toThrow(/twice/);
  });
});
