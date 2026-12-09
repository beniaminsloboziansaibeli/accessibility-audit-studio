import { createHash } from 'node:crypto';

/**
 * Normalizes a CSS selector so the same element keeps the same fingerprint across
 * scans: theme-generated numbers (section IDs, product IDs) are replaced by "#N".
 * Example: "#shopify-section-template--23849__main > .button" ->
 *          "#shopify-section-template--#N__main > .button"
 */
export function normalizeSelector(selector: string): string {
  return selector
    .replace(/\d{3,}/g, '#N')
    .replace(/\s+/g, ' ')
    .trim();
}

/** fingerprint = hash(rule_id + template_type + normalized selector), see docs/05. */
export function findingFingerprint(ruleId: string, templateType: string, selector: string): string {
  return createHash('sha256')
    .update(`${ruleId}\u0000${templateType}\u0000${normalizeSelector(selector)}`)
    .digest('hex')
    .slice(0, 16);
}
