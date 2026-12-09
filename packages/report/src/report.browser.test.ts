/**
 * T06 acceptance in a real browser: the report HTML passes axe (no serious/critical), the PDF
 * of a 15-page scan stays under 10 MB, the table of contents gets page numbers, and the
 * mini report fits on one page.
 */
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { AXE_TAGS } from '@bfsg/scanner';
import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateReport, miniReportHtml } from './generate.js';
import type { GeneratedReport } from './generate.js';
import { htmlToPdf, namedDestinationPages, pdfPageCount } from './pdf.js';
import { seedShop } from './seed.test-helper.js';
import type { Seeded } from './seed.test-helper.js';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

let browser: Browser;
let seeded: Seeded;
let dataDir: string;
const reports: Partial<Record<'de' | 'en', GeneratedReport>> = {};

/**
 * Worst realistic screenshots: full-viewport crops (1366 × 768) of a photo-heavy page,
 * soft noise so PNG compresses badly. One image per rule, copied to every path.
 */
async function writeScreenshots(paths: readonly string[]): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const byRule = new Map<string, string>();
  for (const rel of paths) {
    const rule = rel.split('/').pop()?.split('-').slice(0, -2).join('-') ?? 'x';
    const target = join(dataDir, rel);
    mkdirSync(dirname(target), { recursive: true });
    const source = byRule.get(rule);
    if (source) {
      copyFileSync(source, target);
      continue;
    }
    await page.setContent(`<canvas id="c" width="1366" height="768"></canvas>
<h1 style="position:absolute;top:40px;left:60px;font:48px sans-serif;color:#eee">${rule}</h1>
<div style="position:absolute;top:300px;left:500px;width:300px;height:60px;border:4px solid #e00000"></div>`);
    await page.evaluate(
      (seed) => {
        const c = document.getElementById('c') as HTMLCanvasElement;
        const ctx = c.getContext('2d') as CanvasRenderingContext2D;
        const g = ctx.createLinearGradient(0, 0, 1366, 768);
        g.addColorStop(0, `hsl(${seed % 360} 60% 45%)`);
        g.addColorStop(1, `hsl(${(seed * 7) % 360} 50% 70%)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1366, 768);
        const img = ctx.getImageData(0, 0, 1366, 768);
        let x = seed;
        for (let i = 0; i < img.data.length; i += 4) {
          x = (x * 1103515245 + 12345) & 0x7fffffff;
          const n = (x % 24) - 12;
          img.data[i] = (img.data[i] ?? 0) + n;
          img.data[i + 1] = (img.data[i + 1] ?? 0) + n;
          img.data[i + 2] = (img.data[i + 2] ?? 0) + n;
        }
        ctx.putImageData(img, 0, 0);
      },
      byRule.size * 37 + 11,
    );
    await page.screenshot({ path: target });
    byRule.set(rule, target);
  }
  await page.close();
}

beforeAll(async () => {
  browser = await chromium.launch();
  seeded = seedShop();
  dataDir = mkdtempSync(join(tmpdir(), 'bfsg-report-data-'));
  await writeScreenshots(seeded.screenshots);
  const outDir = mkdtempSync(join(tmpdir(), 'bfsg-report-out-'));
  for (const lang of ['de', 'en'] as const) {
    reports[lang] = await generateReport(seeded.repos, 'demo', {
      lang,
      type: 'abschluss',
      compare: ['baseline', 'after'],
      dataDir,
      outDir,
      browser,
      screenReader: 'NVDA 2026.3 + Firefox',
      generatedAt: new Date('2026-11-28T12:00:00.000Z'),
    });
  }
}, 120_000);

afterAll(async () => {
  await browser?.close();
});

describe('T06 acceptance (browser)', () => {
  it('15 scanned pages on 2 devices: the PDF is under 10 MB', () => {
    expect(seeded.pages).toHaveLength(15);
    for (const lang of ['de', 'en'] as const) {
      const report = reports[lang] as GeneratedReport;
      expect(report.pdfBytes).toBeGreaterThan(0);
      expect(report.pdfBytes as number, `${lang}: ${report.pdfBytes} bytes`).toBeLessThan(
        MAX_PDF_BYTES,
      );
      // The report really embeds screenshots (not an empty shell).
      expect(
        report.html.match(/<img src="data:image\/png;base64,/g)?.length,
      ).toBeGreaterThanOrEqual(6);
      expect(report.forbidden).toEqual([]);
    }
  });

  it('the report HTML has no serious or critical axe violations (DE, EN, mini)', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const htmls = {
      de: reports.de?.html ?? '',
      en: reports.en?.html ?? '',
      mini: miniReportHtml((reports.de as GeneratedReport).model, 'de'),
    };
    for (const [name, html] of Object.entries(htmls)) {
      await page.setContent(html, { waitUntil: 'load' });
      const result = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).analyze();
      const bad = result.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(bad, name).toEqual([]);
    }
    await context.close();
  });

  it('the table of contents gets a page number for every section', async () => {
    const pdf = await htmlToPdf(reports.de?.html ?? '', {
      tr: (await import('./i18n.js')).translator('de'),
      browser,
    });
    const pages = namedDestinationPages(pdf);
    const ids = [
      'summary',
      'traffic-light',
      'top-issues',
      'manual-check',
      'method',
      'full-list',
      'before-after',
      'recommendations',
    ];
    const numbers = ids.map((id) => pages.get(id));
    expect(numbers.every((n) => typeof n === 'number')).toBe(true);
    expect(numbers[0]).toBe(2); // page 1 = cover + contents
    expect(numbers[1]).toBe(2); // the traffic light shares the summary's page
    for (let i = 2; i < numbers.length; i++) {
      expect(numbers[i] as number).toBeGreaterThan(numbers[i - 1] as number);
    }
    expect(pdfPageCount(pdf)).toBeGreaterThanOrEqual(numbers.at(-1) as number);
  });

  it('the mini report (summary + top 5) fits on one A4 page', async () => {
    for (const lang of ['de', 'en'] as const) {
      const html = miniReportHtml((reports[lang] as GeneratedReport).model, lang);
      const pdf = await htmlToPdf(html, {
        tr: (await import('./i18n.js')).translator(lang),
        browser,
      });
      expect(pdfPageCount(pdf), lang).toBe(1);
      writeFileSync(join(dataDir, `mini-${lang}.pdf`), pdf);
    }
  });
});
