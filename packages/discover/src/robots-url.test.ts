import { describe, expect, it } from 'vitest';
import { fixture } from './fixtures.test-helper.js';
import { Robots } from './robots.js';
import { parseSitemap } from './sitemap.js';
import { dedupeKey, isExcludedPath, isSameSite, normalizePageUrl } from './url.js';

const u = (path: string) => new URL(path, 'https://shop.example.de');

describe('Robots', () => {
  const shopify = Robots.parse(fixture('shopify/robots.txt'), 'BFSGStudioBot/0.1');

  it('applies the * group of a Shopify robots.txt', () => {
    expect(shopify.check(u('/account/login'))).toEqual({
      allowed: false,
      rule: 'Disallow: /account',
    });
    expect(shopify.check(u('/cart'))).toEqual({ allowed: false, rule: 'Disallow: /cart' });
    expect(shopify.check(u('/collections/all?sort_by=price')).allowed).toBe(false);
    expect(shopify.check(u('/collections/all')).allowed).toBe(true);
    expect(shopify.check(u('/products/linen-shirt')).allowed).toBe(true);
    expect(shopify.sitemaps).toEqual(['{{origin}}/sitemap.xml']);
  });

  it('prefers a group for our own user agent', () => {
    const robots = Robots.parse(
      'User-agent: *\nDisallow: /\n\nUser-agent: BFSGStudioBot\nDisallow: /private\n',
      'BFSGStudioBot/0.1',
    );
    expect(robots.check(u('/products/a')).allowed).toBe(true);
    expect(robots.check(u('/private/x')).allowed).toBe(false);
  });

  it('uses longest match, Allow on ties, and $ anchors', () => {
    const robots = Robots.parse(
      'User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\nDisallow: /*.pdf$\n',
      'x',
    );
    expect(robots.check(u('/wp-admin/admin-ajax.php')).allowed).toBe(true);
    expect(robots.check(u('/wp-admin/options.php')).allowed).toBe(false);
    expect(robots.check(u('/files/a.pdf')).allowed).toBe(false);
    expect(robots.check(u('/files/a.pdf?x=1')).allowed).toBe(true);
  });
});

describe('URLs', () => {
  it('normalizes links: no fragment, no tracking or variant parameters', () => {
    expect(
      normalizePageUrl('/products/a?variant=1&utm_source=x#reviews', 'https://shop.example.de')
        ?.href,
    ).toBe('https://shop.example.de/products/a');
    expect(normalizePageUrl('/search?q=a&type=product', 'https://shop.example.de')?.href).toBe(
      'https://shop.example.de/search?q=a&type=product',
    );
  });

  it.each([
    'mailto:a@b.de',
    'tel:+49',
    'javascript:void(0)',
    '/img/a.jpg',
    '/file.pdf',
    'https://u:p@shop.example.de/',
  ])('drops non-page link %s', (href) => {
    expect(normalizePageUrl(href, 'https://shop.example.de')).toBeNull();
  });

  it('treats www and bare host as the same site, other hosts not', () => {
    expect(isSameSite(new URL('https://www.shop.example.de/a'), u('/'))).toBe(true);
    expect(isSameSite(new URL('https://cdn.shop.example.de/a'), u('/'))).toBe(false);
  });

  it('dedupes trailing slashes and case', () => {
    expect(dedupeKey(u('/Pages/About/'))).toBe(dedupeKey(u('/pages/about')));
  });

  it('excludes checkout and admin paths', () => {
    expect(isExcludedPath(u('/checkout/'))).toBe(true);
    expect(isExcludedPath(u('/de/kasse/'))).toBe(true);
    expect(isExcludedPath(u('/checkouts/abc'))).toBe(true);
    expect(isExcludedPath(u('/products/checkout-mat'))).toBe(false);
  });
});

describe('parseSitemap', () => {
  it('reads a sitemap index and decodes entities', () => {
    const result = parseSitemap(fixture('shopify/sitemap.xml'));
    expect(result.isIndex).toBe(true);
    expect(result.locs).toContain('{{origin}}/sitemap_products_1.xml?from=1&to=99');
  });
});
