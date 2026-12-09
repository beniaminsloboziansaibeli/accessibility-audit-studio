/** Classifies a page into a template type: URL rules first, then signals in the DOM. */
import type { Platform, TemplateType } from '@bfsg/core';
import type { HTMLElement } from 'node-html-parser';

type UrlRule = [RegExp, TemplateType];

/** Optional locale prefix such as /de/ or /en-at/. */
const L = '(?:/[a-z]{2}(?:-[a-z]{2})?)?';

const RULES: Record<Platform, readonly UrlRule[]> = {
  shopify: [
    [new RegExp(`^${L}/collections/[^/]+/products/[^/]+/?$`), 'product'],
    [new RegExp(`^${L}/products/[^/]+/?$`), 'product'],
    [new RegExp(`^${L}/collections(?:/[^/]+)?/?$`), 'collection'],
    [new RegExp(`^${L}/cart/?$`), 'cart'],
    [new RegExp(`^${L}/search/?$`), 'search'],
    [new RegExp(`^${L}/account(?:/.*)?$`), 'account'],
    [new RegExp(`^${L}/pages/[^/]+/?$`), 'cms'],
    [new RegExp(`^${L}/blogs/[^/]+(?:/[^/]+)?/?$`), 'blog'],
    [new RegExp(`^${L}/policies/[^/]+/?$`), 'cms'],
  ],
  woocommerce: [
    [/^\/(?:product|produkt)\/[^/]+\/?$/, 'product'],
    [/^\/(?:shop|produkte)\/?$/, 'collection'],
    [/^\/(?:product-category|produkt-kategorie|product-tag|produkt-schlagwort)\/.+$/, 'collection'],
    [/^\/(?:cart|warenkorb)\/?$/, 'cart'],
    [/^\/(?:my-account|mein-konto)(?:\/.*)?$/, 'account'],
    [/^\/(?:blog|news)(?:\/.*)?$/, 'blog'],
    [/^\/\d{4}\/\d{2}(?:\/.*)?$/, 'blog'],
    // WordPress post archives; product archives use /product-category/ and /product-tag/.
    [/^\/(?:category|kategorie|tag|schlagwort|author)\/.+$/, 'blog'],
  ],
  shopware: [
    [new RegExp(`^${L}/detail/[^/]+/?$`), 'product'],
    [new RegExp(`^${L}/page/cms/[^/]+/?$`), 'cms'],
    [new RegExp(`^${L}/navigation/[^/]+/?$`), 'collection'],
    [new RegExp(`^${L}/checkout/cart/?$`), 'cart'],
    [new RegExp(`^${L}/account(?:/.*)?$`), 'account'],
    [new RegExp(`^${L}/search/?$`), 'search'],
    [new RegExp(`^${L}/blog(?:/.*)?$`), 'blog'],
    // Default SEO URL "{name}/{productNumber}" (no trailing slash; categories end with "/").
    [new RegExp(`^${L}/[^/]+/[A-Za-z0-9._-]*\\d[A-Za-z0-9._-]*$`), 'product'],
  ],
  generic: [],
};

const GENERIC_RULES: readonly UrlRule[] = [
  [/\/(?:cart|basket|warenkorb)\/?$/i, 'cart'],
  [/\/(?:search|suche)\/?$/i, 'search'],
  [/\/(?:login|account|konto|my-account|mein-konto)(?:\/|$)/i, 'account'],
  [/\/(?:blog|news|magazin)(?:\/|$)/i, 'blog'],
  [/\/(?:products?|produkte?|p)\/[^/]+\/?$/i, 'product'],
  [/\/(?:category|categories|kategorie|collections?|c)\/[^/]+\/?$/i, 'collection'],
];

/** Template type from the URL alone; 'other' if no rule matches. */
export function templateFromUrl(url: URL, platform: Platform): TemplateType {
  const path = url.pathname;
  if (new RegExp(`^${L}/?$`).test(path)) {
    if (platform === 'woocommerce' && url.searchParams.has('s')) return 'search';
    return 'home';
  }
  for (const [pattern, type] of [...RULES[platform], ...GENERIC_RULES]) {
    if (pattern.test(path)) return type;
  }
  // On WordPress and Shopware, plain one-level pages are usually CMS pages (Impressum, AGB, ...).
  if ((platform === 'woocommerce' || platform === 'shopware') && /^\/[^/]+\/?$/.test(path)) {
    return 'cms';
  }
  return 'other';
}

/**
 * Site-wide regions that are never page content. Used when a page has no <main>:
 * Dawn's header group holds `<form action="/cart" id="cart-notification-form">`.
 */
const CHROME_SELECTOR =
  'header, cart-drawer, cart-notification, [id*="cart-notification"], [id*="CartNotification"], [id*="CartDrawer"]';

/**
 * Strong DOM signals inside <main>. Header and drawers are ignored: themes such as
 * Dawn put a cart form and quick-add product forms on every page.
 */
export function templateFromDom(root: HTMLElement): TemplateType | null {
  const main = root.querySelector('main');
  const has = main
    ? (selector: string) => main.querySelector(selector) !== null
    : (selector: string) =>
        root.querySelectorAll(selector).some((el) => el.closest(CHROME_SELECTOR) === null);
  const jsonLd = root
    .querySelectorAll('script[type="application/ld+json"]')
    .map((s) => s.textContent)
    .join('\n');

  if (
    has('form[action*="/cart/add"]') ||
    has('form.cart button[name="add-to-cart"]') ||
    has('.product-detail-buy') ||
    /"@type"\s*:\s*"Product"/.test(jsonLd)
  ) {
    return 'product';
  }
  if (
    has('form[action$="/cart"]') ||
    has('.woocommerce-cart-form') ||
    has('.checkout-cart') ||
    has('cart-items')
  ) {
    return 'cart';
  }
  if (has('input[type="password"]')) return 'account';
  if (
    has('[data-search-results]') ||
    has('.search-results') ||
    has('main-search') ||
    has('.search-page')
  ) {
    return 'search';
  }
  if (has('#product-grid') || has('ul.products') || has('.cms-element-product-listing')) {
    return 'collection';
  }
  if (has('article.article-template') || has('.blog-articles') || has('article.post'))
    return 'blog';
  return null;
}

/**
 * URL rules decide when they are specific. The DOM decides only for ambiguous URLs
 * ('other', or 'cms' on platforms where any one-level path counts as CMS).
 */
export function templateType(url: URL, root: HTMLElement | null, platform: Platform): TemplateType {
  const fromUrl = templateFromUrl(url, platform);
  if (!root || (fromUrl !== 'other' && fromUrl !== 'cms')) return fromUrl;
  return templateFromDom(root) ?? fromUrl;
}

/**
 * True for product pages that cannot be bought right now: every add-to-cart button is
 * disabled (Shopify "Sold out") or WooCommerce shows "out of stock". Such pages are picked
 * last: the scanner cannot fill the cart from them.
 */
export function isSoldOut(root: HTMLElement): boolean {
  const area = root.querySelector('main') ?? root;
  if (area.querySelector('p.stock.out-of-stock')) return true;
  const buttons = area.querySelectorAll(
    'form[action*="/cart/add"] button[type="submit"], form[action*="/cart/add"] button[name="add"]',
  );
  return buttons.length > 0 && buttons.every((b) => b.hasAttribute('disabled'));
}

/** True for product pages with variants (preferred: they exercise more of the theme). */
export function hasVariants(root: HTMLElement): boolean {
  if (
    root.querySelector(
      'variant-selects, variant-radios, form.variations_form, .product-detail-configurator',
    )
  ) {
    return true;
  }
  const select = root.querySelector('form[action*="/cart/add"] select[name="id"]');
  return select !== null && select.querySelectorAll('option').length > 1;
}
