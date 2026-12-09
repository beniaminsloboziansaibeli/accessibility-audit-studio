import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { discover } from './discover.js';
import { startFixtureShop } from './fixtures.test-helper.js';
import type { FixtureShop } from './fixtures.test-helper.js';
import { DEFAULT_MIN_INTERVAL_MS, HttpClient, HttpError } from './http.js';

let shop: FixtureShop | undefined;
afterEach(async () => {
  await shop?.close();
  shop = undefined;
});

/** Fast rate for tests; the 1 request/second default is checked separately. */
const fast = () => new HttpClient({ minIntervalMs: 5 });

function byType(pages: { template_type: string; url: string }[]) {
  const map: Record<string, string[]> = {};
  for (const p of pages)
    (map[p.template_type] ??= []).push(new URL(p.url).pathname + new URL(p.url).search);
  return map;
}

describe('discover on a Shopify (Dawn-like) shop', () => {
  it('finds home, collection, product, cart, search, login and CMS pages', async () => {
    shop = await startFixtureShop('shopify');
    const result = await discover(shop.origin, { http: fast() });

    expect(result.platform).toBe('shopify');
    const pages = byType(result.pages);
    expect(pages['home']).toEqual(['/']);
    expect(pages['product']).toEqual(['/products/linen-shirt', '/products/simple-tee']); // variants first
    expect(pages['collection']).toEqual(['/collections/all', '/collections/shirts']);
    expect(pages['cart']).toEqual(['/cart']);
    expect(pages['search']).toEqual(['/search?q=linen']);
    expect(pages['account']).toEqual(['/account/login']);
    expect(pages['cms']).toHaveLength(2);
    expect(pages['blog']).toHaveLength(2);
  });

  it('without a product sitemap, takes products from the collection page (password-protected dev store)', async () => {
    shop = await startFixtureShop('shopify', {
      '/sitemap.xml': 'sitemap-password.xml',
      '/sitemap_agentic_discovery.xml': 'sitemap_agentic_discovery.xml',
      '/sitemap_products_1.xml': null,
      '/sitemap_pages_1.xml': null,
      '/sitemap_collections_1.xml': null,
      '/sitemap_blogs_1.xml': null,
    });
    const result = await discover(shop.origin, { http: fast() });

    const pages = byType(result.pages);
    expect(pages['product']).toEqual(['/products/linen-shirt', '/products/simple-tee']); // variants first
    expect(pages['collection']).toEqual(['/collections/all']);
    expect(pages['search']).toEqual(['/search?q=linen']); // search term from the found product
    expect(result.pages.find((p) => p.template_type === 'product')?.source).toBe('menu');
  });

  it('picks sold-out products last, even with variants', async () => {
    shop = await startFixtureShop('shopify', {
      '/sitemap.xml': 'sitemap-password.xml',
      '/sitemap_agentic_discovery.xml': 'sitemap_agentic_discovery.xml',
      '/collections/all': 'collection-soldout-first.html',
      '/products/sold-out-board': 'product-soldout.html',
    });
    const result = await discover(shop.origin, { http: fast() });

    expect(byType(result.pages)['product']).toEqual([
      '/products/linen-shirt',
      '/products/simple-tee',
    ]);
  });

  it('fetches disallowed template pages only as recorded exceptions', async () => {
    shop = await startFixtureShop('shopify');
    const result = await discover(shop.origin, { http: fast() });

    const exceptions = result.pages.filter((p) => p.robotsRule);
    expect(exceptions.map((p) => [new URL(p.url).pathname, p.robotsRule])).toEqual([
      ['/cart', 'Disallow: /cart'],
      ['/search', 'Disallow: /search'],
      ['/account/login', 'Disallow: /account'],
    ]);
    expect(exceptions.every((p) => p.source === 'platform')).toBe(true);
    // Sitemap/menu URLs disallowed by robots.txt are skipped, not fetched.
    expect(result.skippedByRobots.map((url) => new URL(url).pathname)).toContain(
      '/collections/all',
    );
    expect(shop.requests).not.toContain('/collections/all?sort_by=price');
    expect(shop.requests.some((r) => r.startsWith('/checkouts'))).toBe(false);
  });

  it('without client consent, never fetches pages robots.txt disallows', async () => {
    shop = await startFixtureShop('shopify');
    const result = await discover(shop.origin, { http: fast(), robotsConsent: false });

    expect(result.pages.some((p) => p.robotsRule)).toBe(false);
    expect(result.pages.some((p) => ['cart', 'search', 'account'].includes(p.template_type))).toBe(
      false,
    );
    for (const path of ['/cart', '/search', '/account']) {
      expect(
        shop.requests.some((r) => r.startsWith(path)),
        path,
      ).toBe(false);
    }
    expect(result.skippedByRobots.map((url) => new URL(url).pathname)).toEqual(
      expect.arrayContaining(['/cart', '/account/login']),
    );
  });

  it('stays on the site and never returns duplicates', async () => {
    shop = await startFixtureShop('shopify');
    const http = fast();
    const result = await discover(shop.origin, { http });

    const origin = new URL(shop.origin).origin;
    expect(result.pages.every((p) => new URL(p.url).origin === origin)).toBe(true);
    expect(http.log.every((r) => new URL(r.url).origin === origin)).toBe(true);
    const urls = result.pages.map((p) => p.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('respects the page limits', async () => {
    shop = await startFixtureShop('shopify');
    const result = await discover(shop.origin, { http: fast(), max: 5, perType: 1 });
    expect(result.pages.map((p) => p.template_type)).toEqual([
      'home',
      'product',
      'collection',
      'cart',
      'search',
    ]);
  });
});

describe('discover on a WooCommerce (Storefront-like) shop', () => {
  it('finds the same template types', async () => {
    shop = await startFixtureShop('woocommerce');
    const result = await discover(shop.origin, { http: fast() });

    expect(result.platform).toBe('woocommerce');
    const pages = byType(result.pages);
    expect(pages['home']).toEqual(['/']);
    expect(pages['product']).toEqual(['/product/hoodie/', '/product/beanie/']);
    expect(pages['collection']).toEqual(['/shop/', '/product-category/clothing/']);
    expect(pages['cart']).toEqual(['/cart/']);
    // "hoodie" has one hit and redirects to the product page, so the next term is tried.
    expect(pages['search']).toEqual(['/?post_type=product&s=beanie']);
    expect(pages['account']).toEqual(['/my-account/']);
    expect(pages['cms']).toEqual(['/impressum/', '/datenschutz/']);
    expect(pages['blog']).toEqual(['/2026/11/hallo-welt/']);
    expect(result.pages.some((p) => p.robotsRule)).toBe(false);
    expect(shop.requests).not.toContain('/checkout/');
    // The sitemap comes from the robots.txt Sitemap line (WordPress has no /sitemap.xml).
    expect(shop.requests).toContain('/wp-sitemap.xml');
    expect(shop.requests).not.toContain('/sitemap.xml');
  });
});

describe('HttpClient', () => {
  it('defaults to one request per second per host', () => {
    expect(DEFAULT_MIN_INTERVAL_MS).toBe(1000);
  });

  it('spaces requests to the same host', async () => {
    shop = await startFixtureShop('shopify');
    const http = new HttpClient({ minIntervalMs: 150 });
    await Promise.all([
      http.get(shop.origin),
      http.get(`${shop.origin}/cart`),
      http.get(`${shop.origin}/search`),
    ]);
    const times = http.log.map((r) => r.at).sort((a, b) => a - b);
    const gaps = times.slice(1).map((t, i) => t - (times[i] ?? 0));
    expect(gaps).toHaveLength(2);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(150);
  });

  it('identifies itself with its user agent', async () => {
    shop = await startFixtureShop('shopify');
    const http = new HttpClient({ minIntervalMs: 0 });
    expect(http.userAgent).toMatch(/^BFSGStudioBot\//);
  });

  it('follows same-site redirects and refuses foreign ones', async () => {
    shop = await startFixtureShop('shopify');
    const http = new HttpClient({ minIntervalMs: 0 });
    const response = await http.get(`${shop.origin}/account`);
    expect(new URL(response.url).pathname).toBe('/account/login');
    await expect(http.get(`${shop.origin}/leave`)).rejects.toThrow(HttpError);
  });

  // Shopware serves sitemap-*.xml.gz as application/octet-stream without Content-Encoding.
  it('unpacks gzipped bodies served without Content-Encoding', async () => {
    const xml = '<urlset><url><loc>https://shop.example/Hemd/SW10001</loc></url></urlset>';
    const server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(gzipSync(xml));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const http = new HttpClient({ minIntervalMs: 0 });
      const response = await http.get(`http://127.0.0.1:${port}/sitemap-1.xml.gz`);
      expect(response.body).toBe(xml);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
