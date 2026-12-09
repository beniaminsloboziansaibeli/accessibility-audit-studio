/** Fixed template URLs per platform (docs/05, T02), used when sitemap and menu miss them. */
import type { Platform, TemplateType } from '@bfsg/core';

export interface RuleUrl {
  template: TemplateType;
  path: string;
}

/** `term` is a word that should return search results, e.g. from a product name. */
export function platformRuleUrls(platform: Platform, term: string): RuleUrl[] {
  const q = encodeURIComponent(term);
  switch (platform) {
    case 'shopify':
      return [
        { template: 'cart', path: '/cart' },
        { template: 'search', path: `/search?q=${q}` },
        { template: 'account', path: '/account/login' },
      ];
    case 'woocommerce':
      return [
        { template: 'collection', path: '/shop/' },
        { template: 'cart', path: '/cart/' },
        { template: 'search', path: `/?post_type=product&s=${q}` },
        { template: 'account', path: '/my-account/' },
      ];
    case 'shopware':
      return [
        { template: 'cart', path: '/checkout/cart' },
        { template: 'search', path: `/search?search=${q}` },
        { template: 'account', path: '/account/login' },
      ];
    case 'generic':
      return [];
  }
}

/** A search word taken from a product URL slug ("blue-linen-shirt" -> "blue"). */
export function searchTermFrom(productUrl: string | undefined): string {
  return searchTermsFrom(productUrl ? [productUrl] : [])[0] ?? 'a';
}

/**
 * Search words to try in order: the first word of each product slug, then "a".
 * Several are needed because WooCommerce redirects a search with exactly one hit
 * straight to that product page.
 */
export function searchTermsFrom(productUrls: readonly string[]): string[] {
  const terms = productUrls.flatMap((productUrl) => {
    const slug = new URL(productUrl).pathname.split('/').filter(Boolean).pop() ?? '';
    const word = slug.split(/[-_]/).find((w) => /^[a-zäöüß]{3,}$/i.test(w));
    return word ? [word.toLowerCase()] : [];
  });
  return [...new Set([...terms, 'a'])];
}
