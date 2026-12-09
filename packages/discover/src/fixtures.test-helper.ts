/** Test helpers: reads fixtures/discover and serves a fixture shop over local HTTP. */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { parseHtml } from './html.js';

export const FIXTURES = new URL('../../../fixtures/discover/', import.meta.url);

export function fixture(path: string): string {
  return readFileSync(new URL(path, FIXTURES), 'utf8');
}

export function fixtureDom(path: string) {
  return parseHtml(fixture(path));
}

type Route = string | ((url: URL) => string | null);

const SHOPIFY: Record<string, Route> = {
  '/': 'home.html',
  '/robots.txt': 'robots.txt',
  '/sitemap.xml': 'sitemap.xml',
  '/sitemap_products_1.xml': 'sitemap_products_1.xml',
  '/sitemap_pages_1.xml': 'sitemap_pages_1.xml',
  '/sitemap_collections_1.xml': 'sitemap_collections_1.xml',
  '/sitemap_blogs_1.xml': 'sitemap_blogs_1.xml',
  '/collections/all': 'collection.html',
  '/collections/shirts': 'collection.html',
  '/products/linen-shirt': 'product-variants.html',
  '/products/simple-tee': 'product-simple.html',
  '/cart': 'cart.html',
  '/search': 'search.html',
  '/account/login': 'login.html',
  '/pages/about': 'page.html',
  '/pages/contact': 'page.html',
  '/policies/privacy-policy': 'page.html',
  '/blogs/news': 'blog.html',
  '/blogs/news/hello-world': 'blog.html',
};

const WOOCOMMERCE: Record<string, Route> = {
  '/': (url) => (url.searchParams.has('s') ? 'search.html' : 'home.html'),
  '/robots.txt': 'robots.txt',
  '/wp-sitemap.xml': 'wp-sitemap.xml',
  '/wp-sitemap-posts-product-1.xml': 'wp-sitemap-posts-product-1.xml',
  '/wp-sitemap-posts-page-1.xml': 'wp-sitemap-posts-page-1.xml',
  '/wp-sitemap-taxonomies-product_cat-1.xml': 'wp-sitemap-taxonomies-product_cat-1.xml',
  '/wp-sitemap-posts-post-1.xml': 'wp-sitemap-posts-post-1.xml',
  '/wp-sitemap-users-1.xml': 'wp-sitemap-users-1.xml',
  '/shop/': 'shop.html',
  '/product-category/clothing/': 'category.html',
  '/product-category/accessories/': 'category.html',
  '/product/hoodie/': 'product-variable.html',
  '/product/beanie/': 'product-simple.html',
  '/cart/': 'cart.html',
  '/my-account/': 'account.html',
  '/impressum/': 'page.html',
  '/datenschutz/': 'page.html',
  '/2026/11/hallo-welt/': 'blog.html',
};

const SHOPS = { shopify: SHOPIFY, woocommerce: WOOCOMMERCE } as const;

export interface FixtureShop {
  origin: string;
  /** Paths requested, in order, with their query string. */
  requests: string[];
  close: () => Promise<void>;
}

/**
 * Starts a local shop on 127.0.0.1 with the given fixture folder.
 * `overrides` replaces routes; `null` makes a path answer 404.
 */
export async function startFixtureShop(
  kind: keyof typeof SHOPS,
  overrides: Record<string, Route | null> = {},
): Promise<FixtureShop> {
  const routes: Record<string, Route | null> = { ...SHOPS[kind], ...overrides };
  const requests: string[] = [];
  let origin = '';
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', origin);
    requests.push(url.pathname + url.search);
    if (url.pathname === '/account') {
      res.writeHead(302, { location: '/account/login' }).end();
      return;
    }
    if (req.method === 'POST' && url.pathname === '/cart/add') {
      req.resume();
      res.writeHead(302, { location: '/cart', 'set-cookie': 'cart=1; Path=/' }).end();
      return;
    }
    // WooCommerce sends a search with exactly one hit straight to that product page.
    if (kind === 'woocommerce' && url.pathname === '/' && url.searchParams.get('s') === 'hoodie') {
      res.writeHead(302, { location: '/product/hoodie/' }).end();
      return;
    }
    if (url.pathname === '/leave') {
      res.writeHead(302, { location: 'https://other-shop.example/' }).end();
      return;
    }
    const route = routes[url.pathname];
    const file = typeof route === 'function' ? route(url) : route;
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/html' }).end('<h1>Not found</h1>');
      return;
    }
    const type = file.endsWith('.xml')
      ? 'application/xml'
      : file.endsWith('.txt')
        ? 'text/plain'
        : 'text/html; charset=utf-8';
    res
      .writeHead(200, { 'content-type': type })
      .end(fixture(`${kind}/${file}`).replaceAll('{{origin}}', origin));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    origin,
    requests,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
