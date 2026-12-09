/**
 * WCAG success criteria in scope and their EN 301 549 (v3.2.1) web clauses.
 * For web content, EN 301 549 clause 9.x.y.z corresponds to WCAG 2.1 SC x.y.z.
 * Criteria that are new in WCAG 2.2 have no EN clause yet and are "recommended".
 */

export interface WcagCriterion {
  sc: string;
  level: 'A' | 'AA';
  /** EN 301 549 clause, or null when the SC is not part of EN 301 549 v3.2.1. */
  en301549: string | null;
  /** True for WCAG 2.2 additions: reported as recommended, not required. */
  recommended: boolean;
}

const WCAG21: readonly [string, 'A' | 'AA'][] = [
  ['1.1.1', 'A'],
  ['1.2.1', 'A'],
  ['1.2.2', 'A'],
  ['1.2.3', 'A'],
  ['1.2.4', 'AA'],
  ['1.2.5', 'AA'],
  ['1.3.1', 'A'],
  ['1.3.2', 'A'],
  ['1.3.3', 'A'],
  ['1.3.4', 'AA'],
  ['1.3.5', 'AA'],
  ['1.4.1', 'A'],
  ['1.4.2', 'A'],
  ['1.4.3', 'AA'],
  ['1.4.4', 'AA'],
  ['1.4.5', 'AA'],
  ['1.4.10', 'AA'],
  ['1.4.11', 'AA'],
  ['1.4.12', 'AA'],
  ['1.4.13', 'AA'],
  ['2.1.1', 'A'],
  ['2.1.2', 'A'],
  ['2.1.4', 'A'],
  ['2.2.1', 'A'],
  ['2.2.2', 'A'],
  ['2.3.1', 'A'],
  ['2.4.1', 'A'],
  ['2.4.2', 'A'],
  ['2.4.3', 'A'],
  ['2.4.4', 'A'],
  ['2.4.5', 'AA'],
  ['2.4.6', 'AA'],
  ['2.4.7', 'AA'],
  ['2.5.1', 'A'],
  ['2.5.2', 'A'],
  ['2.5.3', 'A'],
  ['2.5.4', 'A'],
  ['3.1.1', 'A'],
  ['3.1.2', 'AA'],
  ['3.2.1', 'A'],
  ['3.2.2', 'A'],
  ['3.2.3', 'AA'],
  ['3.2.4', 'AA'],
  ['3.3.1', 'A'],
  ['3.3.2', 'A'],
  ['3.3.3', 'AA'],
  ['3.3.4', 'AA'],
  ['4.1.1', 'A'],
  ['4.1.2', 'A'],
  ['4.1.3', 'AA'],
];

const WCAG22_NEW: readonly [string, 'A' | 'AA'][] = [
  ['2.4.11', 'AA'],
  ['2.5.7', 'AA'],
  ['2.5.8', 'AA'],
  ['3.2.6', 'A'],
  ['3.3.7', 'A'],
  ['3.3.8', 'AA'],
];

export const WCAG_CRITERIA: ReadonlyMap<string, WcagCriterion> = new Map([
  ...WCAG21.map(([sc, level]): [string, WcagCriterion] => [
    sc,
    { sc, level, en301549: `9.${sc}`, recommended: false },
  ]),
  ...WCAG22_NEW.map(([sc, level]): [string, WcagCriterion] => [
    sc,
    { sc, level, en301549: null, recommended: true },
  ]),
]);

/** "wcag143" -> "1.4.3", "wcag2411" -> "2.4.11"; null for other tags (wcag2aa, ...). */
export function scFromAxeTag(tag: string): string | null {
  const match = /^wcag(\d)(\d)(\d{1,2})$/.exec(tag);
  if (!match) return null;
  const sc = `${match[1]}.${match[2]}.${match[3]}`;
  return WCAG_CRITERIA.has(sc) ? sc : null;
}

/** First in-scope SC found in an axe rule's tags. */
export function scFromAxeTags(tags: readonly string[]): string | null {
  for (const tag of tags) {
    const sc = scFromAxeTag(tag);
    if (sc) return sc;
  }
  return null;
}

export function en301549For(sc: string | null): string | null {
  return sc ? (WCAG_CRITERIA.get(sc)?.en301549 ?? null) : null;
}
