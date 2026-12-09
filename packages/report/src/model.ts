/**
 * Report model: groups findings into issues (one per fingerprint) and issue groups
 * (one per rule), computes the purchase-path traffic light and the before/after comparison.
 * Pure data: no I/O, no texts.
 */
import { IMPACTS, WCAG_CRITERIA } from '@bfsg/core';
import type {
  Device,
  Finding,
  FindingSource,
  FindingStatus,
  Impact,
  ManualCheck,
  Page,
  Project,
  RobotsException,
  ScanRun,
  TemplateType,
} from '@bfsg/core';

export const REPORT_TYPES = ['schnellcheck', 'abschluss', 'monitoring'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface RunSet {
  label: string;
  runs: ScanRun[];
  findings: Finding[];
}

export interface ReportInput {
  project: Project;
  pages: Page[];
  /** The scan the report describes ("after" when comparing). */
  main: RunSet;
  /** The earlier scan for the before/after comparison. */
  baseline?: RunSet;
  manualChecks: ManualCheck[];
  /** Findings with source = manual (the reserved "manual" run). */
  manualFindings: Finding[];
  robotsExceptions: RobotsException[];
}

/** One place with a barrier: all findings that share a fingerprint. */
export interface Issue {
  fingerprint: string;
  ruleId: string;
  source: FindingSource;
  impact: Impact;
  sc: string | null;
  en301549: string | null;
  /** WCAG 2.2 addition: reported as a recommendation. */
  recommended: boolean;
  template: TemplateType;
  pages: Page[];
  devices: Device[];
  selector: string | null;
  /** HTML without our leading explanation comment. */
  snippet: string | null;
  /** Explanation stored by our checks (`<!-- bfsg: … -->`) or the manual tester. */
  note: string | null;
  /** Relative to the data folder; desktop preferred. */
  screenshot: string | null;
  screenshotPage: Page | null;
  status: FindingStatus;
  thirdParty: boolean;
  onPurchasePath: boolean;
  occurrences: number;
}

/** All issues of one rule: the unit of the top-10 list. */
export interface IssueGroup {
  ruleId: string;
  source: FindingSource;
  impact: Impact;
  sc: string | null;
  en301549: string | null;
  recommended: boolean;
  issues: Issue[];
  pages: Page[];
  templates: TemplateType[];
  devices: Device[];
  onPurchasePath: boolean;
  /** The issue shown as an example (with a screenshot when possible). */
  example: Issue;
}

export const PURCHASE_STEPS = [
  'home',
  'collection',
  'product',
  'cart',
  'checkout',
  'account',
] as const;
export type PurchaseStep = (typeof PURCHASE_STEPS)[number];

/** Page types between entering the shop and the cart (checkout is never scanned). */
export const PURCHASE_PATH: readonly TemplateType[] = ['home', 'collection', 'product', 'cart'];

export type Light = 'red' | 'yellow' | 'green' | 'grey';
export interface TrafficLightStep {
  step: PurchaseStep;
  light: Light;
  /** Why grey: no page of this type, or the platform's checkout. */
  reason?: 'no-page' | 'checkout';
  places: number;
  high: number;
  /** Most common rule on this step. */
  topRule?: { ruleId: string; sc: string | null };
}

export interface ImpactCounts {
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
  total: number;
}

export interface Comparison {
  before: { label: string; startedAt: string; counts: ImpactCounts };
  after: { label: string; startedAt: string; counts: ImpactCounts };
  fixed: Issue[];
  added: Issue[];
  open: Issue[];
}

export interface ManualSummary {
  total: number;
  pass: number;
  fail: number;
  na: number;
  checks: ManualCheck[];
  failures: Issue[];
  testers: string[];
  lastTestedAt: string | null;
}

export interface ReportModel {
  project: Project;
  pages: Page[];
  label: string;
  startedAt: string;
  toolVersions: Record<string, string>;
  devices: Device[];
  cookieBanner: string | null;
  incomplete: number;
  issues: Issue[];
  groups: IssueGroup[];
  traffic: TrafficLightStep[];
  manual: ManualSummary;
  comparison?: Comparison;
  robotsExceptions: RobotsException[];
  summary: {
    types: number;
    places: number;
    high: number;
    highOnPath: number;
  };
}

const IMPACT_RANK: Record<Impact, number> = { critical: 4, serious: 3, moderate: 2, minor: 1 };
const DEVICE_ORDER: readonly Device[] = ['desktop', 'mobile'];

export function isHigh(issue: { impact: Impact; recommended: boolean }): boolean {
  return !issue.recommended && IMPACT_RANK[issue.impact] >= IMPACT_RANK.serious;
}

const BFSG_NOTE = /^<!-- (?:bfsg|manual): ([\s\S]*?) -->\n?/;

function splitNote(snippet: string | null): { note: string | null; snippet: string | null } {
  if (!snippet) return { note: null, snippet: null };
  const match = BFSG_NOTE.exec(snippet);
  if (!match) return { note: null, snippet };
  const rest = snippet.slice(match[0].length).trim();
  return { note: match[1] ?? null, snippet: rest || null };
}

function uniqueBy<T>(items: readonly T[], key: (item: T) => string | number): T[] {
  const seen = new Map<string | number, T>();
  for (const item of items) if (!seen.has(key(item))) seen.set(key(item), item);
  return [...seen.values()];
}

/** Groups findings by fingerprint. Findings of unknown pages are ignored. */
export function buildIssues(
  findings: readonly Finding[],
  pages: readonly Page[],
  runs: readonly ScanRun[],
): Issue[] {
  const pageById = new Map(pages.map((p) => [p.id, p]));
  const deviceByRun = new Map(runs.map((r) => [r.id, r.device]));
  const byFingerprint = new Map<string, Finding[]>();
  for (const f of findings) {
    if (!pageById.has(f.page_id)) continue;
    byFingerprint.set(f.fingerprint, [...(byFingerprint.get(f.fingerprint) ?? []), f]);
  }

  const issues: Issue[] = [];
  for (const [fingerprint, group] of byFingerprint) {
    const first = group[0] as Finding;
    const issuePages = uniqueBy(
      group.map((f) => pageById.get(f.page_id) as Page),
      (p) => p.id,
    );
    const devices = DEVICE_ORDER.filter((d) =>
      group.some((f) => (deviceByRun.get(f.scan_run_id) ?? 'desktop') === d),
    );
    const withShot = [...group]
      .filter((f) => f.screenshot_path)
      .sort(
        (a, b) =>
          DEVICE_ORDER.indexOf(deviceByRun.get(a.scan_run_id) ?? 'desktop') -
          DEVICE_ORDER.indexOf(deviceByRun.get(b.scan_run_id) ?? 'desktop'),
      )[0];
    const impact = group.reduce<Impact>(
      (max, f) => (IMPACT_RANK[f.impact] > IMPACT_RANK[max] ? f.impact : max),
      'minor',
    );
    const { note, snippet } = splitNote(first.html_snippet);
    const template = (issuePages[0] as Page).template_type;
    const status: FindingStatus = group.some((f) => f.status === 'open') ? 'open' : first.status;
    issues.push({
      fingerprint,
      ruleId: first.rule_id,
      source: first.source,
      impact,
      sc: first.wcag_sc,
      en301549: first.en301549_clause,
      recommended: first.wcag_sc ? (WCAG_CRITERIA.get(first.wcag_sc)?.recommended ?? false) : false,
      template,
      pages: issuePages,
      devices,
      selector: first.selector,
      snippet,
      note,
      screenshot: withShot?.screenshot_path ?? null,
      screenshotPage: withShot ? (pageById.get(withShot.page_id) ?? null) : null,
      status,
      thirdParty: status === 'third-party' || (first.selector ?? '').includes(' |iframe| '),
      onPurchasePath: PURCHASE_PATH.includes(template),
      occurrences: group.length,
    });
  }
  return issues.sort(compareIssues);
}

export function compareIssues(a: Issue, b: Issue): number {
  return (
    Number(a.recommended) - Number(b.recommended) ||
    IMPACT_RANK[b.impact] - IMPACT_RANK[a.impact] ||
    Number(b.onPurchasePath) - Number(a.onPurchasePath) ||
    b.pages.length - a.pages.length ||
    a.ruleId.localeCompare(b.ruleId) ||
    a.fingerprint.localeCompare(b.fingerprint)
  );
}

export function groupIssues(issues: readonly Issue[]): IssueGroup[] {
  const byRule = new Map<string, Issue[]>();
  for (const issue of issues)
    byRule.set(issue.ruleId, [...(byRule.get(issue.ruleId) ?? []), issue]);

  const groups: IssueGroup[] = [];
  for (const [ruleId, list] of byRule) {
    const sorted = [...list].sort(compareIssues);
    const first = sorted[0] as Issue;
    const pages = uniqueBy(
      sorted.flatMap((i) => i.pages),
      (p) => p.id,
    );
    groups.push({
      ruleId,
      source: first.source,
      impact: first.impact,
      sc: first.sc,
      en301549: first.en301549,
      recommended: sorted.every((i) => i.recommended),
      issues: sorted,
      pages,
      templates: uniqueBy(
        sorted.map((i) => i.template),
        (t) => t,
      ),
      devices: DEVICE_ORDER.filter((d) => sorted.some((i) => i.devices.includes(d))),
      onPurchasePath: sorted.some((i) => i.onPurchasePath),
      example: sorted.find((i) => i.screenshot) ?? first,
    });
  }
  return groups.sort(
    (a, b) =>
      Number(a.recommended) - Number(b.recommended) ||
      IMPACT_RANK[b.impact] - IMPACT_RANK[a.impact] ||
      Number(b.onPurchasePath) - Number(a.onPurchasePath) ||
      b.issues.length - a.issues.length ||
      b.pages.length - a.pages.length ||
      a.ruleId.localeCompare(b.ruleId),
  );
}

/**
 * Red: at least one high-impact barrier (critical/serious, not a WCAG 2.2 recommendation).
 * Yellow: only moderate/minor or recommendations. Green: nothing found.
 * Grey: not tested (checkout, or no page of that type).
 */
export function trafficLight(pages: readonly Page[], issues: readonly Issue[]): TrafficLightStep[] {
  return PURCHASE_STEPS.map((step): TrafficLightStep => {
    if (step === 'checkout') return { step, light: 'grey', reason: 'checkout', places: 0, high: 0 };
    if (!pages.some((p) => p.template_type === step)) {
      return { step, light: 'grey', reason: 'no-page', places: 0, high: 0 };
    }
    const here = issues.filter((i) => i.template === step && i.status !== 'fixed');
    const high = here.filter(isHigh).length;
    const light: Light = here.length === 0 ? 'green' : high > 0 ? 'red' : 'yellow';
    const byRule = new Map<string, Issue[]>();
    for (const i of high > 0 ? here.filter(isHigh) : here) {
      byRule.set(i.ruleId, [...(byRule.get(i.ruleId) ?? []), i]);
    }
    const top = [...byRule.values()].sort(
      (a, b) => b.length - a.length || compareIssues(a[0] as Issue, b[0] as Issue),
    )[0]?.[0];
    return {
      step,
      light,
      places: here.length,
      high,
      ...(top ? { topRule: { ruleId: top.ruleId, sc: top.sc } } : {}),
    };
  });
}

export function countByImpact(issues: readonly Issue[]): ImpactCounts {
  const counts: ImpactCounts = { critical: 0, serious: 0, moderate: 0, minor: 0, total: 0 };
  for (const i of issues) {
    counts[i.impact] += 1;
    counts.total += 1;
  }
  return counts;
}

function startedAt(runs: readonly ScanRun[]): string {
  return [...runs].map((r) => r.started_at).sort()[0] ?? '';
}

/** behoben / neu / offen by fingerprint. */
export function compareRuns(
  baseline: { label: string; runs: ScanRun[]; issues: Issue[] },
  after: { label: string; runs: ScanRun[]; issues: Issue[] },
): Comparison {
  const afterSet = new Set(after.issues.map((i) => i.fingerprint));
  const beforeSet = new Set(baseline.issues.map((i) => i.fingerprint));
  return {
    before: {
      label: baseline.label,
      startedAt: startedAt(baseline.runs),
      counts: countByImpact(baseline.issues),
    },
    after: {
      label: after.label,
      startedAt: startedAt(after.runs),
      counts: countByImpact(after.issues),
    },
    fixed: baseline.issues
      .filter((i) => !afterSet.has(i.fingerprint))
      .map((i) => ({ ...i, status: 'fixed' as const })),
    added: after.issues.filter((i) => !beforeSet.has(i.fingerprint)),
    open: after.issues.filter((i) => beforeSet.has(i.fingerprint)),
  };
}

function mergeToolVersions(runs: readonly ScanRun[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const run of runs) {
    try {
      Object.assign(out, JSON.parse(run.tool_versions) as Record<string, string>);
    } catch {
      // A malformed entry only loses the version line on the cover.
    }
  }
  return out;
}

export function buildModel(input: ReportInput): ReportModel {
  const { project, pages, main, baseline } = input;
  const issues = buildIssues(main.findings, pages, main.runs);
  const manualRuns = uniqueBy(
    input.manualFindings.map((f) => f.scan_run_id),
    (id) => id,
  ).map((id) => ({ id, device: 'desktop' }) as ScanRun);
  const manualFailures = buildIssues(input.manualFindings, pages, manualRuns);
  const groups = groupIssues(issues);

  const checks = input.manualChecks;
  const testedAt = checks.map((c) => c.tested_at).sort();
  const manual: ManualSummary = {
    total: checks.length,
    pass: checks.filter((c) => c.result === 'pass').length,
    fail: checks.filter((c) => c.result === 'fail').length,
    na: checks.filter((c) => c.result === 'na').length,
    checks,
    failures: manualFailures,
    testers: uniqueBy(
      checks.map((c) => c.tester).filter((t): t is string => Boolean(t)),
      (t) => t,
    ),
    lastTestedAt: testedAt[testedAt.length - 1] ?? null,
  };

  const comparison = baseline
    ? compareRuns(
        {
          label: baseline.label,
          runs: baseline.runs,
          issues: buildIssues(baseline.findings, pages, baseline.runs),
        },
        { label: main.label, runs: main.runs, issues },
      )
    : undefined;

  const all = [...issues, ...manualFailures];
  const devices = DEVICE_ORDER.filter((d) => main.runs.some((r) => r.device === d));
  return {
    project,
    pages,
    label: main.label,
    startedAt: startedAt(main.runs),
    toolVersions: mergeToolVersions(main.runs),
    devices,
    cookieBanner: main.runs.map((r) => r.cookie_banner).find((b) => b) ?? null,
    incomplete: Math.max(0, ...main.runs.map((r) => r.incomplete_count)),
    issues,
    groups,
    traffic: trafficLight(pages, all),
    manual,
    ...(comparison ? { comparison } : {}),
    robotsExceptions: input.robotsExceptions,
    summary: {
      types: uniqueBy(all, (i) => i.ruleId).length,
      places: all.length,
      high: all.filter(isHigh).length,
      highOnPath: all.filter((i) => isHigh(i) && i.onPurchasePath).length,
    },
  };
}

export { IMPACTS };
