import { describe, expect, it } from 'vitest';
import { findingFingerprint, normalizeSelector } from './fingerprint.js';
import { en301549For, scFromAxeTag, scFromAxeTags, WCAG_CRITERIA } from './wcag.js';

describe('WCAG -> EN 301 549', () => {
  it('covers the 50 WCAG 2.1 A/AA criteria plus 6 WCAG 2.2 additions', () => {
    const all = [...WCAG_CRITERIA.values()];
    expect(all.filter((c) => !c.recommended)).toHaveLength(50);
    expect(all.filter((c) => c.recommended)).toHaveLength(6);
  });

  it('maps SC x.y.z to clause 9.x.y.z', () => {
    expect(en301549For('1.4.3')).toBe('9.1.4.3');
    expect(en301549For('4.1.2')).toBe('9.4.1.2');
    expect(en301549For('1.4.10')).toBe('9.1.4.10');
  });

  it('marks WCAG 2.2 additions as recommended without an EN clause', () => {
    expect(WCAG_CRITERIA.get('2.5.8')).toMatchObject({ recommended: true, en301549: null });
    expect(en301549For('2.5.8')).toBeNull();
  });

  it('reads the SC from axe tags', () => {
    expect(scFromAxeTag('wcag143')).toBe('1.4.3');
    expect(scFromAxeTag('wcag2411')).toBe('2.4.11');
    expect(scFromAxeTag('wcag2aa')).toBeNull();
    expect(scFromAxeTags(['cat.color', 'wcag2aa', 'wcag143', 'EN-301-549'])).toBe('1.4.3');
    expect(scFromAxeTags(['best-practice'])).toBeNull();
  });
});

describe('fingerprint', () => {
  it('ignores theme-generated numbers in selectors', () => {
    expect(normalizeSelector('#shopify-section-template--23849234__main > .btn')).toBe(
      '#shopify-section-template--#N__main > .btn',
    );
    expect(findingFingerprint('image-alt', 'product', '#product-1234 img')).toBe(
      findingFingerprint('image-alt', 'product', '#product-9876 img'),
    );
  });

  it('differs by rule, template and element', () => {
    const base = findingFingerprint('image-alt', 'product', '.hero img');
    expect(findingFingerprint('label', 'product', '.hero img')).not.toBe(base);
    expect(findingFingerprint('image-alt', 'home', '.hero img')).not.toBe(base);
    expect(findingFingerprint('image-alt', 'product', '.footer img')).not.toBe(base);
    expect(base).toMatch(/^[a-f0-9]{16}$/);
  });
});
