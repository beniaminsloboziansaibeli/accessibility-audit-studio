import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRepositories, openDatabase } from '@bfsg/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The discover package's local fixture shop (test-only helper).
import { startFixtureShop } from '../../../discover/src/fixtures.test-helper.js';
import type { FixtureShop } from '../../../discover/src/fixtures.test-helper.js';
import type { CliContext } from '../context.js';
import { EXIT, exitCodeFor } from '../exit-codes.js';
import { buildProgram } from '../program.js';

let ctx: CliContext;
let output: string[] = [];
let shop: FixtureShop;

async function run(...args: string[]): Promise<number> {
  output = [];
  try {
    await buildProgram({ context: () => ctx, minIntervalMs: 0, settleMs: 100 })
      .configureOutput({ writeOut: () => {}, writeErr: () => {} })
      .parseAsync(args, { from: 'user' });
    return EXIT.ok;
  } catch (error) {
    return exitCodeFor(error);
  }
}

/**
 * The report as a readable outline (headings, summary, traffic light, card titles, table
 * sizes), with the fixture's port and today's date normalized: stable for a snapshot.
 */
function outline(html: string): string {
  const text = (s: string) =>
    s
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/ ([.:,])/g, '$1')
      .replace(/127\.0\.0\.1:\d+/g, 'SHOP')
      .replace(/\d{1,2}\. \w+ \d{4}|\d{1,2} \w+ \d{4}/g, 'DATE')
      .trim();
  const lines: string[] = [];
  const re =
    /<(h[1-4])[^>]*>([\s\S]*?)<\/\1>|<ol class="summary">([\s\S]*?)<\/ol>|<ol class="traffic"[^>]*>([\s\S]*?)<\/ol>|<tbody>([\s\S]*?)<\/tbody>/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[1]) lines.push(`${m[1]}: ${text(m[2] ?? '')}`);
    else if (m[3])
      for (const li of m[3].split('</li>').filter((x) => x.trim())) lines.push(`  - ${text(li)}`);
    else if (m[4])
      for (const li of m[4].split('</li>').filter((x) => x.trim())) lines.push(`  * ${text(li)}`);
    else lines.push(`  [table: ${(m[5]?.match(/<tr>/g) ?? []).length} rows]`);
  }
  return lines.join('\n');
}

beforeAll(async () => {
  const db = openDatabase(':memory:');
  ctx = {
    db,
    repos: createRepositories(db),
    clientsDir: mkdtempSync(join(tmpdir(), 'bfsg-clients-')),
    dataDir: mkdtempSync(join(tmpdir(), 'bfsg-data-')),
    out: (line = '') => output.push(line),
  };
  shop = await startFixtureShop('shopify');
  expect(await run('project', 'create', 'demo-shop', '--url', shop.origin)).toBe(EXIT.ok);
  expect(await run('discover', 'demo-shop', '--max', '6', '--per-type', '1')).toBe(EXIT.ok);
  for (const label of ['baseline', 'after']) {
    expect(
      await run('scan', 'demo-shop', '--label', label, '--devices', 'desktop', '--no-checks'),
    ).toBe(EXIT.ok);
  }
  // Manual check: one failure, imported like a filled Markdown list.
  expect(await run('manual', 'demo-shop')).toBe(EXIT.ok);
  const md = join(ctx.clientsDir, 'demo-shop', 'manual-check.md');
  const filled = readFileSync(md, 'utf8')
    .replace('- [ ] `2.4.3@home`', '- [x] `2.4.3@home`')
    .replace(
      /- \[ \] `2\.1\.1@product`[^\n]*/,
      '- [!] `2.1.1@product` Menge\n  > Notă: Mengenauswahl nicht per Tastatur bedienbar\n  > Impact: critical',
    );
  writeFileSync(md, filled);
  expect(await run('manual', 'import', 'demo-shop', md, '--tester', 'BS')).toBe(EXIT.ok);
}, 120_000);

afterAll(() => shop.close());

describe('a11y report (T06)', () => {
  it('writes DE + EN HTML and PDF for create -> discover -> scan -> manual on the fixture shop', async () => {
    expect(
      await run(
        'report',
        'demo-shop',
        '--lang',
        'de,en',
        '--compare',
        'baseline,after',
        '--screen-reader',
        'NVDA 2026.3 + Firefox',
      ),
    ).toBe(EXIT.ok);
    const text = output.join('\n');
    expect(text).toMatch(/^DE abschluss \(scan "after", compared with "baseline"\)/);
    expect(text).toContain('German text: needs native review before sending.');
    expect(text).not.toContain('WARNING');

    const dir = join(ctx.dataDir, 'demo-shop', 'reports');
    for (const lang of ['de', 'en']) {
      expect(existsSync(join(dir, `report-abschluss-after-${lang}.html`))).toBe(true);
      const pdf = readFileSync(join(dir, `report-abschluss-after-${lang}.pdf`));
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    }
    const de = readFileSync(join(dir, 'report-abschluss-after-de.html'), 'utf8');
    expect(de).toContain('Screenreader: NVDA 2026.3 + Firefox.');
    expect(outline(de)).toMatchSnapshot();
  }, 60_000);

  it('a quick check without --compare, HTML only', async () => {
    expect(await run('report', 'demo-shop', '--lang', 'en', '--no-pdf')).toBe(EXIT.ok);
    expect(output[0]).toMatch(/^EN schnellcheck \(scan "after"\)/);
    expect(output.join('\n')).not.toContain('PDF:');
    const dir = join(ctx.dataDir, 'demo-shop', 'reports');
    expect(existsSync(join(dir, 'report-schnellcheck-after-en.html'))).toBe(true);
    expect(existsSync(join(dir, 'report-schnellcheck-after-en.pdf'))).toBe(false);
  });

  it('rejects bad options with exit code 2', async () => {
    expect(await run('report', 'demo-shop', '--lang', 'fr')).toBe(EXIT.usage);
    expect(await run('report', 'demo-shop', '--lang', 'de', '--type', 'abschluss')).toBe(
      EXIT.usage,
    );
    expect(await run('report', 'demo-shop', '--lang', 'de', '--type', 'yearly')).toBe(EXIT.usage);
    expect(await run('report', 'demo-shop', '--lang', 'de', '--compare', 'baseline')).toBe(
      EXIT.usage,
    );
    expect(await run('report', 'demo-shop', '--lang', 'de', '--run', 'nope')).toBe(EXIT.usage);
    expect(await run('report', 'nope', '--lang', 'de')).toBe(EXIT.usage);
  });
});
