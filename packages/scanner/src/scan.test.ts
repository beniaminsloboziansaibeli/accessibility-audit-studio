import { existsSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The discover package's local fixture shop (test-only helper).
import { startFixtureShop } from '../../discover/src/fixtures.test-helper.js';
import type { FixtureShop } from '../../discover/src/fixtures.test-helper.js';
import { scanPages } from './scan.js';
import type { DeviceScan, ScanPage } from './scan.js';

const fixtureUrl = (name: string) =>
  new URL(`../../../fixtures/scan/${name}`, import.meta.url).href;
const fast = { minIntervalMs: 0, settleMs: 100 } as const;

function outDir() {
  const dir = mkdtempSync(join(tmpdir(), 'bfsg-scan-'));
  return (device: string) => join(dir, device);
}

const KNOWN = ['button-name', 'color-contrast', 'image-alt', 'label'];

describe('scanner on fixtures/scan', () => {
  let first: DeviceScan[];
  let second: DeviceScan[];
  const pages: ScanPage[] = [
    { id: 1, url: fixtureUrl('errors.html'), template_type: 'other' },
    { id: 2, url: fixtureUrl('clean.html'), template_type: 'cms' },
  ];

  beforeAll(async () => {
    first = await scanPages({
      pages,
      devices: ['desktop', 'mobile'],
      outDirFor: outDir(),
      ...fast,
    });
    second = await scanPages({
      pages,
      devices: ['desktop', 'mobile'],
      outDirFor: outDir(),
      ...fast,
    });
  }, 120_000);

  it('finds exactly the four known errors on both devices', () => {
    for (const run of first) {
      const onErrors = run.findings
        .filter((f) => f.page_id === 1)
        .map((f) => f.rule_id)
        .sort();
      expect(onErrors, run.device).toEqual(KNOWN);
    }
  });

  it('reports nothing on the fixed page', () => {
    for (const run of first) {
      expect(
        run.findings.filter((f) => f.page_id === 2),
        run.device,
      ).toEqual([]);
    }
  });

  it('maps findings to WCAG and EN 301 549', () => {
    const contrast = first[0]?.findings.find((f) => f.rule_id === 'color-contrast');
    expect(contrast).toMatchObject({
      wcag_sc: '1.4.3',
      en301549_clause: '9.1.4.3',
      impact: 'serious',
      selector: '#low-contrast',
    });
    expect(contrast?.html_snippet).toContain('Versandkostenfrei');
  });

  it('reports no broken stylesheets when every stylesheet loads', () => {
    for (const run of first) expect(run.brokenStyles, run.device).toEqual([]);
  });

  it('produces the same fingerprints on two consecutive scans', () => {
    const prints = (runs: DeviceScan[]) =>
      runs.flatMap((r) => r.findings.map((f) => `${r.device}:${f.fingerprint}`)).sort();
    expect(prints(second)).toEqual(prints(first));
  });

  it('saves a screenshot per finding and records tool versions', () => {
    for (const run of first) {
      for (const f of run.findings) {
        expect(f.screenshot_path, `${run.device} ${f.rule_id}`).not.toBeNull();
        expect(existsSync(f.screenshot_path ?? '')).toBe(true);
      }
      expect(Object.keys(run.toolVersions).sort()).toEqual([
        'axe-core',
        'bfsg-checks',
        'chromium',
        'playwright',
      ]);
    }
  });
});

describe('scanner on a page whose own stylesheet does not load', () => {
  it('reports the broken stylesheet (the page was scanned unstyled)', async () => {
    // Like a misconfigured local Shopware: the theme CSS on the same host returns 404.
    const server = createServer((req, res) => {
      if (req.url === '/') {
        res
          .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
          .end(
            '<!doctype html><html lang="en"><head><title>Shop</title>' +
              '<link rel="stylesheet" href="/theme/all.css"></head><body><main><h1>Shop</h1></main></body></html>',
          );
      } else {
        res.writeHead(404, { 'content-type': 'text/html' }).end('Not found');
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const [run] = await scanPages({
        pages: [{ id: 1, url: `${origin}/`, template_type: 'home' }],
        devices: ['desktop'],
        outDirFor: outDir(),
        checks: false,
        ...fast,
      });
      expect(run?.brokenStyles).toEqual([
        { url: `${origin}/`, stylesheet: `${origin}/theme/all.css (HTTP 404)` },
      ]);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }, 60_000);
});

describe('scanner on the Shopify fixture shop', () => {
  let shop: FixtureShop;
  let runs: DeviceScan[];

  beforeAll(async () => {
    shop = await startFixtureShop('shopify', {
      '/products/sold-out-board': 'product-soldout.html',
    });
    const pages: ScanPage[] = [
      { id: 1, url: `${shop.origin}/`, template_type: 'home' },
      // Sold out (add-to-cart disabled): the scanner must move on to the next product.
      { id: 2, url: `${shop.origin}/products/sold-out-board`, template_type: 'product' },
      { id: 3, url: `${shop.origin}/products/linen-shirt`, template_type: 'product' },
      { id: 4, url: `${shop.origin}/cart`, template_type: 'cart' },
    ];
    runs = await scanPages({ pages, devices: ['desktop', 'mobile'], outDirFor: outDir(), ...fast });
  }, 120_000);

  afterAll(() => shop.close());

  it('rejects the cookie banner and still reports problems inside it', () => {
    for (const run of runs) {
      expect(run.cookieBanner).toBe('closed: Shopify consent (reject)');
      // "Mehr erfahren" (#bbb on white) exists only while the banner is open.
      const banner = run.findings.filter((f) => f.html_snippet.includes('Mehr erfahren'));
      expect(
        banner.map((f) => f.rule_id),
        run.device,
      ).toEqual(['color-contrast']);
    }
  });

  it('puts a product in the cart before scanning the cart page, skipping a sold-out one', () => {
    for (const run of runs) {
      expect(run.cartFilled, run.device).toBe(true);
      expect(run.pagesScanned).toBe(4);
      expect(run.errors).toEqual([]);
    }
  });
});
