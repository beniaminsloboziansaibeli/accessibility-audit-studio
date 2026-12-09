import type { Device, Impact } from '@bfsg/core';
import type { Page } from 'playwright';

/** Every custom check, in the order runChecks runs them. */
export const CHECK_NAMES = [
  'lang',
  'target-size',
  'autoplay',
  'keyboard',
  'reflow-320',
  'zoom-200',
  'skip-link',
] as const;
export type CheckName = (typeof CHECK_NAMES)[number];

/** Checks that only make sense on one device (docs/05, T04 plan). */
export const CHECK_DEVICES: Record<CheckName, readonly Device[]> = {
  lang: ['desktop', 'mobile'],
  'target-size': ['mobile'],
  autoplay: ['desktop', 'mobile'],
  keyboard: ['desktop'],
  'reflow-320': ['desktop'],
  'zoom-200': ['desktop'],
  'skip-link': ['desktop'],
};

export interface CheckFinding {
  /** Our own rule ID, always prefixed "check-". */
  rule_id: string;
  wcag_sc: string;
  en301549_clause: string | null;
  impact: Impact;
  /** CSS selector of the element (shadow DOM parts joined with " >>> "). */
  selector: string;
  /** Element markup, with a leading "<!-- bfsg: … -->" note explaining the finding. */
  html_snippet: string;
  /** WCAG 2.2 criterion that is not in EN 301 549 v3.2.1: reported as "recommended". */
  recommended: boolean;
}

export interface CheckOptions {
  device: Device;
  /** Run only these checks (default: all that apply to the device). */
  only?: readonly CheckName[];
  /** How long the autoplay check watches for movement. Default 6000 ms. */
  motionSampleMs?: number;
  /** Max findings per rule and page. Default 25. */
  maxPerRule?: number;
  /**
   * Called for each finding while the page is still in the state that shows it
   * (e.g. at 320 px width, element focused), so the caller can take a screenshot.
   */
  onFinding?: (finding: CheckFinding) => Promise<void>;
}

export interface CheckRun {
  findings: CheckFinding[];
  /** Checks that ran. */
  ran: CheckName[];
  /** Short notes for the log (e.g. "keyboard: 150 Tab presses, end not reached"). */
  notes: string[];
  /** A check that threw; the other checks still ran. */
  errors: { check: CheckName; message: string }[];
  /** Focus order recorded by the keyboard check (selectors), desktop only. */
  focusOrder: string[];
}

export interface CheckContext {
  page: Page;
  options: CheckOptions;
  report: (finding: CheckFinding) => Promise<void>;
  note: (line: string) => void;
}
