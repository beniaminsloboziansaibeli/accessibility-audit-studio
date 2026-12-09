/**
 * A small synthetic WooCommerce-like shop on 127.0.0.1, so the whole audit can be tried
 * without scanning anyone's real site. The pages are the hand-written fixtures in
 * `fixtures/discover/woocommerce/` (they imitate the Storefront theme's markup; they are not
 * copies of real shops) plus the stylesheet next to this file.
 *
 *   pnpm demo:shop            # http://127.0.0.1:4500
 *   DEMO_FIXED=1 pnpm demo:shop   # same shop with the CSS bugs fixed (for an "after" scan)
 *   PORT=4600 pnpm demo:shop
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const FIXTURES = new URL('../../fixtures/discover/woocommerce/', import.meta.url);
const STYLESHEET = new URL(
  process.env['DEMO_FIXED'] ? './woocommerce.fixed.css' : './woocommerce.css',
  import.meta.url,
);
const port = Number(process.env['PORT'] ?? 4500);
const origin = `http://127.0.0.1:${port}`;

const routes: Record<string, string> = {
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

const types: Record<string, string> = {
  xml: 'application/xml',
  txt: 'text/plain',
  html: 'text/html; charset=utf-8',
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', origin);
  if (url.pathname === '/wp-content/plugins/woocommerce/assets/css/woocommerce.css') {
    res.writeHead(200, { 'content-type': 'text/css' }).end(readFileSync(STYLESHEET));
    return;
  }
  const file =
    url.pathname === '/'
      ? url.searchParams.has('s')
        ? 'search.html'
        : 'home.html'
      : routes[url.pathname];
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/html' }).end('<h1>Not found</h1>');
    return;
  }
  const body = readFileSync(new URL(file, FIXTURES), 'utf8').replaceAll('{{origin}}', origin);
  res.writeHead(200, { 'content-type': types[file.split('.').pop() ?? 'html'] }).end(body);
}).listen(port, '127.0.0.1', () => {
  console.log(
    `Demo shop (${process.env['DEMO_FIXED'] ? 'fixed' : 'with bugs'}) at ${origin} (Ctrl+C to stop)`,
  );
});
