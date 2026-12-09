/** Platform detection from the home page HTML and response headers. */
import type { Platform } from '@bfsg/core';

export interface PlatformDetection {
  platform: Platform;
  /** Human-readable signals that matched, kept for the report. */
  evidence: string[];
}

interface Signal {
  platform: Exclude<Platform, 'generic'>;
  evidence: string;
  test: (html: string, headers: Headers) => boolean;
}

const SIGNALS: readonly Signal[] = [
  {
    platform: 'shopify',
    evidence: 'assets served from cdn.shopify.com',
    test: (h) => /cdn\.shopify\.com/i.test(h),
  },
  {
    platform: 'shopify',
    evidence: 'window.Shopify object',
    test: (h) => /\bShopify\.(?:shop|theme|locale)\b|window\.Shopify\b/.test(h),
  },
  {
    platform: 'shopify',
    evidence: 'Shopify response header',
    test: (_h, hd) => hd.has('x-shopid') || hd.has('x-shopify-stage'),
  },
  {
    platform: 'woocommerce',
    evidence: 'woocommerce CSS classes',
    test: (h) => /class="[^"]*\bwoocommerce\b/i.test(h),
  },
  {
    platform: 'woocommerce',
    evidence: 'WooCommerce assets or REST API (/wp-json/wc/)',
    test: (h) => /\/wp-content\/plugins\/woocommerce\/|\/wp-json\/wc\//i.test(h),
  },
  {
    platform: 'woocommerce',
    evidence: 'WordPress generator with WooCommerce',
    test: (h) => /<meta[^>]+generator[^>]+WooCommerce/i.test(h),
  },
  {
    platform: 'shopware',
    evidence: 'Shopware 6 theme assets (/theme/…)',
    test: (h) => /["'(]\/theme\/[a-f0-9]{32}\//i.test(h),
  },
  {
    platform: 'shopware',
    evidence: 'Shopware storefront markup (data-…-plugin / sw- classes)',
    test: (h) => /data-(?:offcanvas-cart|add-to-cart|search-widget)=|class="[^"]*\bsw-/i.test(h),
  },
  {
    platform: 'shopware',
    evidence: 'Shopware response header',
    test: (_h, hd) => [...hd.keys()].some((k) => k.startsWith('sw-')),
  },
];

/**
 * Scores each platform by the number of matching signals. Two or more signals are
 * required, or a single header signal, so one stray class name does not decide.
 */
export function detectPlatform(html: string, headers: Headers = new Headers()): PlatformDetection {
  const hits = new Map<Platform, string[]>();
  for (const signal of SIGNALS) {
    if (signal.test(html, headers)) {
      hits.set(signal.platform, [...(hits.get(signal.platform) ?? []), signal.evidence]);
    }
  }
  let best: PlatformDetection = { platform: 'generic', evidence: [] };
  for (const [platform, evidence] of hits) {
    const hasHeader = evidence.some((e) => e.includes('header'));
    if ((evidence.length >= 2 || hasHeader) && evidence.length > best.evidence.length) {
      best = { platform, evidence };
    }
  }
  if (best.platform === 'generic') {
    best.evidence = ['no platform signals (or only one weak signal) found'];
  }
  return best;
}
