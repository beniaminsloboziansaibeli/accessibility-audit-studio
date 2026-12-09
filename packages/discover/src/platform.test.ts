import { describe, expect, it } from 'vitest';
import { fixture } from './fixtures.test-helper.js';
import { detectPlatform } from './platform.js';

describe('detectPlatform', () => {
  it.each([
    ['shopify/home.html', 'shopify'],
    ['shopify/product-variants.html', 'shopify'],
    ['woocommerce/home.html', 'woocommerce'],
    ['woocommerce/product-simple.html', 'woocommerce'],
    ['shopware/home.html', 'shopware'],
    ['shopware/product.html', 'shopware'],
    ['generic/home.html', 'generic'],
  ] as const)('%s -> %s', (file, platform) => {
    const result = detectPlatform(fixture(file));
    expect(result.platform).toBe(platform);
    expect(result.evidence.length).toBeGreaterThan(0);
  });

  it('needs more than one weak signal', () => {
    expect(detectPlatform('<div class="woocommerce"></div>').platform).toBe('generic');
  });

  it('accepts a platform response header on its own', () => {
    const result = detectPlatform('<html></html>', new Headers({ 'x-shopid': '123' }));
    expect(result).toEqual({ platform: 'shopify', evidence: ['Shopify response header'] });
  });
});
