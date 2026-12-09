import { AxeBuilder } from '@axe-core/playwright';
import { en301549For, scFromAxeTags } from '@bfsg/core';
import type { Impact } from '@bfsg/core';
import type { NodeResult, Result } from 'axe-core';
import type { Page } from 'playwright';

/** docs/05: WCAG 2.0/2.1 A + AA, plus WCAG 2.2 AA (reported as recommended). */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

export const MAX_SNIPPET = 500;

export interface AxeNodeFinding {
  rule_id: string;
  wcag_sc: string | null;
  en301549_clause: string | null;
  impact: Impact;
  /** CSS selector; shadow DOM steps joined with " >>> ". */
  selector: string;
  html_snippet: string;
  /** False when the node is inside an iframe (no screenshot possible). */
  inMainFrame: boolean;
}

export interface AxeRun {
  findings: AxeNodeFinding[];
  incomplete: number;
  axeVersion: string;
}

function selectorOf(node: NodeResult): { selector: string; inMainFrame: boolean } {
  const parts = node.target.map((step) =>
    Array.isArray(step) ? step.join(' >>> ') : String(step),
  );
  return { selector: parts.join(' |iframe| '), inMainFrame: parts.length === 1 };
}

function toFindings(result: Result): AxeNodeFinding[] {
  const wcag_sc = scFromAxeTags(result.tags);
  return result.nodes.map((node) => ({
    rule_id: result.id,
    wcag_sc,
    en301549_clause: en301549For(wcag_sc),
    impact: (node.impact ?? result.impact ?? 'minor') as Impact,
    ...selectorOf(node),
    html_snippet:
      node.html.length > MAX_SNIPPET ? `${node.html.slice(0, MAX_SNIPPET - 1)}…` : node.html,
  }));
}

export async function runAxe(page: Page): Promise<AxeRun> {
  const results = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).analyze();
  return {
    findings: results.violations.flatMap(toFindings),
    incomplete: results.incomplete.reduce((sum, r) => sum + r.nodes.length, 0),
    axeVersion: results.testEngine.version,
  };
}
