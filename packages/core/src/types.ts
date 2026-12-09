/** Row types for the tables in db/migrations/001_initial.sql. */

export const PLATFORMS = ['shopify', 'woocommerce', 'shopware', 'generic'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PROJECT_STATUSES = ['active', 'delivered', 'monitoring', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TEMPLATE_TYPES = [
  'home',
  'collection',
  'product',
  'cart',
  'search',
  'account',
  'cms',
  'blog',
  'other',
] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export type PageSource = 'sitemap' | 'platform' | 'menu' | 'manual';
export type Device = 'desktop' | 'mobile';
export type FindingSource = 'axe' | 'check' | 'manual';

export const IMPACTS = ['critical', 'serious', 'moderate', 'minor'] as const;
export type Impact = (typeof IMPACTS)[number];

export type FindingStatus = 'open' | 'fixed' | 'wontfix' | 'third-party';
export type ManualResult = 'pass' | 'fail' | 'na';

export interface Project {
  id: number;
  slug: string;
  client_name: string | null;
  url: string;
  platform: Platform | null;
  /** JSON array of strings: why the platform was detected (T02). */
  platform_evidence: string | null;
  /** CSS selector of the cookie banner's reject/close button, if the defaults miss it. */
  cookie_selector: string | null;
  theme: string | null;
  language: string;
  status: ProjectStatus;
  created_at: string;
}
export interface NewProject {
  slug: string;
  url: string;
  client_name?: string | null;
  platform?: Platform | null;
  theme?: string | null;
  language?: string;
}

export interface Page {
  id: number;
  project_id: number;
  url: string;
  template_type: TemplateType;
  source: PageSource;
}
export type NewPage = Omit<Page, 'id'>;

export interface ScanRun {
  id: number;
  project_id: number;
  label: string;
  device: Device;
  started_at: string;
  tool_versions: string;
  /** axe results that need manual review (listed in T07). */
  incomplete_count: number;
  /** How the cookie banner was handled, e.g. "closed: Shopify consent (reject)". */
  cookie_banner: string | null;
}
export interface NewScanRun {
  project_id: number;
  label: string;
  device: Device;
  started_at?: string;
  tool_versions?: Record<string, string>;
}

export interface Finding {
  id: number;
  scan_run_id: number;
  page_id: number;
  source: FindingSource;
  rule_id: string;
  wcag_sc: string | null;
  en301549_clause: string | null;
  impact: Impact;
  selector: string | null;
  html_snippet: string | null;
  screenshot_path: string | null;
  fingerprint: string;
  status: FindingStatus;
}
export type NewFinding = Omit<
  Finding,
  'id' | 'status' | 'wcag_sc' | 'en301549_clause' | 'selector' | 'html_snippet' | 'screenshot_path'
> &
  Partial<
    Pick<
      Finding,
      'status' | 'wcag_sc' | 'en301549_clause' | 'selector' | 'html_snippet' | 'screenshot_path'
    >
  >;

export interface ManualCheck {
  id: number;
  project_id: number;
  wcag_sc: string;
  template_type: string;
  result: ManualResult;
  note: string | null;
  tester: string | null;
  tested_at: string;
}
export type NewManualCheck = Omit<ManualCheck, 'id' | 'note' | 'tester' | 'tested_at'> &
  Partial<Pick<ManualCheck, 'note' | 'tester' | 'tested_at'>>;

export interface Fix {
  id: number;
  finding_fingerprint: string;
  platform: string;
  fix_ref: string | null;
  commit_ref: string | null;
  note: string | null;
}
export type NewFix = Omit<Fix, 'id' | 'fix_ref' | 'commit_ref' | 'note'> &
  Partial<Pick<Fix, 'fix_ref' | 'commit_ref' | 'note'>>;

export interface Lead {
  id: number;
  email: string;
  url_scanned: string;
  consent_text: string;
  consent_at: string;
  consent_ip: string | null;
  doi_confirmed_at: string | null;
  source: string;
}
export type NewLead = Omit<Lead, 'id' | 'consent_ip' | 'doi_confirmed_at'> &
  Partial<Pick<Lead, 'consent_ip' | 'doi_confirmed_at'>>;

export interface RobotsException {
  id: number;
  project_id: number;
  url: string;
  /** The robots.txt rule that disallows the URL, e.g. "Disallow: /account". */
  rule: string;
  reason: string;
  created_at: string;
}
export type NewRobotsException = Omit<RobotsException, 'id' | 'created_at'>;
