import { en301549For, WCAG_CRITERIA } from '@bfsg/core';
import type { Impact } from '@bfsg/core';
import type { CheckFinding } from './types.js';

export interface RawFinding {
  selector: string;
  html: string;
  /** Plain-English explanation, stored as a comment in front of the snippet. */
  note: string;
}

/** Builds a finding; the SC must be one of the criteria in core/wcag.ts. */
export function makeFinding(
  ruleId: string,
  sc: string,
  impact: Impact,
  raw: RawFinding,
): CheckFinding {
  const criterion = WCAG_CRITERIA.get(sc);
  if (!criterion) throw new Error(`Unknown WCAG SC ${sc} for ${ruleId}`);
  const note = raw.note.replaceAll('--', '–');
  return {
    rule_id: ruleId,
    wcag_sc: sc,
    en301549_clause: en301549For(sc),
    impact,
    selector: raw.selector,
    html_snippet: `<!-- bfsg: ${note} -->\n${raw.html}`,
    recommended: criterion.recommended,
  };
}
