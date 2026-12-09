import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildChecklist } from './checklist.js';
import { parseResultsJson, renderForm } from './form.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
});
afterAll(() => browser.close());

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('HTML form in a browser', () => {
  it('fills in, keeps progress after reload, and exports a file the importer reads', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bfsg-form-'));
    const items = buildChecklist([
      { url: 'https://shop.example/', template_type: 'home' },
      { url: 'https://shop.example/products/a', template_type: 'product' },
    ]);
    const file = join(dir, 'manual-check.html');
    writeFileSync(
      file,
      renderForm(
        { slug: 'demo', shopUrl: 'https://shop.example', generatedAt: '2026-11-28' },
        items,
      ),
    );
    const shot = join(dir, 'shot.png');
    writeFileSync(shot, PNG);

    const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(file).href);
    expect(await page.locator('fieldset').count()).toBe(items.length);

    await page.fill('#tester', 'BS');
    await page.check('input[name="r-2.4.1@home"][value="pass"]');
    await page.check('input[name="r-1.2.2@home"][value="na"]');
    await page.check('input[name="r-2.1.1@product"][value="fail"]');
    await page.fill('[id="note-2.1.1@product"]', 'Mengenauswahl nicht per Tastatur bedienbar');
    await page.selectOption('[id="impact-2.1.1@product"]', 'critical');
    await page.setInputFiles('[id="shot-2.1.1@product"]', shot);
    await page.waitForFunction(() =>
      (localStorage.getItem('bfsg-manual-demo') ?? '').includes('data:image/png'),
    );
    expect(await page.textContent('#progress')).toContain(`3 / ${items.length}`);

    // Progress survives a reload (localStorage).
    await page.reload();
    expect(await page.isChecked('input[name="r-2.1.1@product"][value="fail"]')).toBe(true);
    expect(await page.inputValue('[id="note-2.1.1@product"]')).toMatch(/Mengenauswahl/);

    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
    const exported = await download.path();
    const parsed = parseResultsJson(readFileSync(exported, 'utf8'));
    expect(parsed).toMatchObject({ slug: 'demo', tester: 'BS', total: items.length });
    expect(parsed.results).toHaveLength(3);
    expect(parsed.results.find((r) => r.sc === '2.1.1')).toMatchObject({
      result: 'fail',
      impact: 'critical',
      note: 'Mengenauswahl nicht per Tastatur bedienbar',
      screenshot: expect.stringMatching(/^data:image\/png;base64,/),
    });
    expect(errors).toEqual([]);
  }, 60_000);

  it('does not export a failure without a note', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bfsg-form-'));
    const items = buildChecklist([{ url: 'https://shop.example/', template_type: 'home' }]);
    const file = join(dir, 'manual-check.html');
    writeFileSync(
      file,
      renderForm(
        { slug: 'demo2', shopUrl: 'https://shop.example', generatedAt: '2026-11-28' },
        items,
      ),
    );
    const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
    await page.goto(pathToFileURL(file).href);
    await page.check('input[name="r-2.4.1@home"][value="fail"]');
    await page.click('#export');
    expect(await page.textContent('#status')).toContain('Lipsește nota la: 2.4.1@home');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('note-2.4.1@home');
  }, 30_000);
});
