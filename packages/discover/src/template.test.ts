import type { Platform, TemplateType } from '@bfsg/core';
import { describe, expect, it } from 'vitest';
import { parse } from 'node-html-parser';
import { fixture, fixtureDom } from './fixtures.test-helper.js';
import {
  hasVariants,
  isSoldOut,
  templateFromDom,
  templateFromUrl,
  templateType,
} from './template.js';

const u = (path: string) => new URL(path, 'https://shop.example.de');

describe('templateFromUrl', () => {
  it.each([
    ['shopify', '/', 'home'],
    ['shopify', '/de/', 'home'],
    ['shopify', '/collections/all', 'collection'],
    ['shopify', '/collections/shirts/products/linen-shirt', 'product'],
    ['shopify', '/de/products/linen-shirt', 'product'],
    ['shopify', '/cart', 'cart'],
    ['shopify', '/search?q=linen', 'search'],
    ['shopify', '/account/login', 'account'],
    ['shopify', '/pages/about', 'cms'],
    ['shopify', '/blogs/news/hello-world', 'blog'],
    ['woocommerce', '/shop/', 'collection'],
    ['woocommerce', '/product-category/clothing/', 'collection'],
    ['woocommerce', '/product/hoodie/', 'product'],
    ['woocommerce', '/warenkorb/', 'cart'],
    ['woocommerce', '/mein-konto/', 'account'],
    ['woocommerce', '/?post_type=product&s=hoodie', 'search'],
    ['woocommerce', '/category/uncategorized/', 'blog'],
    ['woocommerce', '/author/admin/', 'blog'],
    ['woocommerce', '/tag/news/', 'blog'],
    ['woocommerce', '/product-tag/summer/', 'collection'],
    ['woocommerce', '/impressum/', 'cms'],
    ['woocommerce', '/2026/11/hallo-welt/', 'blog'],
    ['shopware', '/detail/0190abc', 'product'],
    ['shopware', '/navigation/0190def', 'collection'],
    ['shopware', '/checkout/cart', 'cart'],
    ['shopware', '/search?search=x', 'search'],
    ['shopware', '/page/cms/01a228ec59d0768b9243d1a9faedb61e', 'cms'],
    ['shopware', '/Variantenprodukt/SWDEMO10005.1', 'product'],
    ['shopware', '/Hauptartikel/SWDEMO10001', 'product'],
    // Category SEO URLs need the DOM (listing) to be told apart from CMS pages.
    ['shopware', '/Lebensmittel/Backwaren/', 'other'],
    ['generic', '/warenkorb', 'cart'],
    ['generic', '/produkte/tasse-blau', 'product'],
    ['generic', '/kategorie/keramik', 'collection'],
    ['generic', '/ueber-uns', 'other'],
  ] as [Platform, string, TemplateType][])('%s %s -> %s', (platform, path, expected) => {
    expect(templateFromUrl(u(path), platform)).toBe(expected);
  });
});

describe('templateFromDom', () => {
  it.each([
    ['shopify/product-simple.html', 'product'],
    ['shopify/cart.html', 'cart'],
    ['shopify/login.html', 'account'],
    ['shopify/search.html', 'search'],
    ['shopify/collection.html', 'collection'],
    ['shopify/page.html', null],
    ['woocommerce/product-simple.html', 'product'],
    ['woocommerce/cart.html', 'cart'],
    ['woocommerce/account.html', 'account'],
    ['woocommerce/shop.html', 'collection'],
    ['woocommerce/blog.html', 'blog'],
    ['shopware/product.html', 'product'],
    // Regression: listing boxes have add-to-cart forms; the page is still a category.
    ['shopware/category.html', 'collection'],
  ] as [string, TemplateType | null][])('%s -> %s', (file, expected) => {
    expect(templateFromDom(fixtureDom(file))).toBe(expected);
  });

  it('ignores the cart drawer outside <main> (Dawn)', () => {
    expect(templateFromDom(fixtureDom('shopify/page.html'))).toBeNull();
  });

  // Regression: on the real Dawn demo, /pages/lookbook was classified as 'cart'.
  it('finds <main> despite unclosed SVG <use>/<path> elements (Dawn)', () => {
    const root = fixtureDom('shopify/page-unclosed-svg.html');
    expect(root.querySelector('main#MainContent')).not.toBeNull();
    expect(root.querySelector('main')?.querySelector('form')).toBeNull();
    expect(templateFromDom(root)).toBeNull();
    expect(templateType(u('/pages/lookbook'), root, 'shopify')).toBe('cms');
  });

  it('ignores header and cart notification forms when <main> is missing', () => {
    const root = parse(
      fixture('shopify/page-unclosed-svg.html').replaceAll(/<\/?main\b[^>]*>/g, ''),
    );
    expect(root.querySelector('main')).toBeNull();
    expect(templateFromDom(root)).toBeNull();
    const drawer = parse(
      '<cart-drawer><form action="/cart"></form></cart-drawer>' +
        '<div id="CartNotification-x"><form action="/cart"></form></div>' +
        '<div id="cart-notification-2"><form action="/cart"></form></div><p>Text</p>',
    );
    expect(templateFromDom(drawer)).toBeNull();
    // Without <main>, a cart form in the page body still counts.
    expect(templateFromDom(parse('<header></header><form action="/cart"></form>'))).toBe('cart');
  });
});

describe('templateType', () => {
  it('lets a specific URL win over DOM signals', () => {
    // A collection page with product cards stays a collection.
    expect(
      templateType(u('/collections/all'), fixtureDom('shopify/product-simple.html'), 'shopify'),
    ).toBe('collection');
  });

  it('uses the DOM for ambiguous URLs', () => {
    expect(
      templateType(u('/kasse-login'), fixtureDom('woocommerce/account.html'), 'woocommerce'),
    ).toBe('account');
    expect(templateType(u('/ueber-uns'), fixtureDom('woocommerce/page.html'), 'woocommerce')).toBe(
      'cms',
    );
  });
});

describe('isSoldOut', () => {
  it.each([
    ['shopify/product-soldout.html', true],
    ['shopify/product-variants.html', false],
    ['shopify/product-simple.html', false],
    ['woocommerce/product-variable.html', false],
    ['woocommerce/product-simple.html', false],
  ] as const)('%s -> %s', (file, expected) => {
    expect(isSoldOut(fixtureDom(file))).toBe(expected);
  });
});

describe('hasVariants', () => {
  it.each([
    ['shopify/product-variants.html', true],
    ['shopify/product-simple.html', false],
    ['woocommerce/product-variable.html', true],
    ['woocommerce/product-simple.html', false],
    ['shopware/product.html', true],
  ] as const)('%s -> %s', (file, expected) => {
    expect(hasVariants(fixtureDom(file))).toBe(expected);
  });
});
