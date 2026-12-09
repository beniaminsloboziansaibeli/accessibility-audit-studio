/**
 * Test data: a shop with 15 pages, a "baseline" and an "after" scan on desktop + mobile,
 * and a manual check. Known numbers, so tests can assert exact counts.
 */
import {
  createRepositories,
  en301549For,
  findingFingerprint,
  MANUAL_LABEL,
  openDatabase,
} from '@bfsg/core';
import type { Device, Impact, Page, Repositories, TemplateType } from '@bfsg/core';

export const PAGE_TYPES: readonly TemplateType[] = [
  'home',
  'collection',
  'collection',
  'collection',
  'product',
  'product',
  'product',
  'product',
  'product',
  'cart',
  'search',
  'account',
  'cms',
  'cms',
  'blog',
];

interface RuleSpec {
  rule: string;
  source: 'axe' | 'check';
  sc: string;
  impact: Impact;
  /** Elements per page. */
  perPage: number;
  templates: readonly TemplateType[];
  /** Fixed in the "after" scan. */
  fixed?: boolean;
  /** Only in the "after" scan. */
  added?: boolean;
  iframe?: boolean;
  note?: string;
}

/** 9 rules: 2 fixed, 1 new; one third-party iframe; one WCAG 2.2 recommendation. */
export const RULE_SPECS: readonly RuleSpec[] = [
  {
    rule: 'color-contrast',
    source: 'axe',
    sc: '1.4.3',
    impact: 'serious',
    perPage: 4,
    templates: ['home', 'collection', 'product', 'cms', 'blog'],
  },
  {
    rule: 'image-alt',
    source: 'axe',
    sc: '1.1.1',
    impact: 'critical',
    perPage: 2,
    templates: ['product', 'collection'],
    fixed: true,
  },
  {
    rule: 'button-name',
    source: 'axe',
    sc: '4.1.2',
    impact: 'critical',
    perPage: 1,
    templates: ['home', 'product', 'cart'],
  },
  {
    rule: 'label',
    source: 'axe',
    sc: '4.1.2',
    impact: 'critical',
    perPage: 1,
    templates: ['search'],
  },
  {
    rule: 'link-name',
    source: 'axe',
    sc: '2.4.4',
    impact: 'serious',
    perPage: 1,
    templates: ['home', 'blog'],
    fixed: true,
  },
  {
    rule: 'frame-title',
    source: 'axe',
    sc: '4.1.2',
    impact: 'serious',
    perPage: 1,
    templates: ['product'],
    iframe: true,
  },
  {
    rule: 'check-focus-visible',
    source: 'check',
    sc: '2.4.7',
    impact: 'serious',
    perPage: 1,
    templates: ['home', 'product'],
    note: 'no visible change when focused',
  },
  {
    rule: 'check-target-size',
    source: 'check',
    sc: '2.5.8',
    impact: 'moderate',
    perPage: 2,
    templates: ['collection'],
  },
  {
    rule: 'check-skip-link',
    source: 'check',
    sc: '2.4.1',
    impact: 'moderate',
    perPage: 1,
    templates: ['account'],
    added: true,
  },
];

export interface Seeded {
  repos: Repositories;
  projectId: number;
  pages: Page[];
  /** Screenshot paths (relative to the data folder) referenced by findings. */
  screenshots: string[];
}

export function seedShop(slug = 'demo'): Seeded {
  const db = openDatabase(':memory:');
  const repos = createRepositories(db);
  const project = repos.projects.create({
    slug,
    url: 'https://shop.example.de/',
    client_name: 'Beispiel Shop GmbH',
    platform: 'shopify',
    theme: 'Dawn',
  });
  const pages = PAGE_TYPES.map((t, i) =>
    repos.pages.create({
      project_id: project.id,
      url: `https://shop.example.de/${t}/${i + 1}`,
      template_type: t,
      source: 'sitemap',
    }),
  );
  const screenshots: string[] = [];
  const versions = {
    'axe-core': '4.14.1',
    chromium: '159.0',
    playwright: '1.65.1',
    'bfsg-checks': '0.1.0',
  };

  for (const [label, startedAt] of [
    ['baseline', '2026-11-01T10:00:00.000Z'],
    ['after', '2026-11-20T10:00:00.000Z'],
  ] as const) {
    for (const device of ['desktop', 'mobile'] as const satisfies readonly Device[]) {
      const run = repos.scanRuns.create({
        project_id: project.id,
        label,
        device,
        started_at: startedAt,
        tool_versions: versions,
      });
      repos.scanRuns.finish(run.id, {
        incomplete_count: 7,
        cookie_banner: 'closed: Shopify consent (reject)',
        tool_versions: versions,
      });
      for (const spec of RULE_SPECS) {
        if (label === 'after' && spec.fixed) continue;
        if (label === 'baseline' && spec.added) continue;
        if (device === 'desktop' && spec.rule === 'check-target-size') continue;
        for (const page of pages.filter((p) => spec.templates.includes(p.template_type))) {
          for (let n = 0; n < spec.perPage; n++) {
            const selector = spec.iframe
              ? `iframe.reviews |iframe| .widget-${n}`
              : `.${spec.rule}-${page.template_type}-${n}`;
            const shot = spec.iframe
              ? null
              : `${slug}/${label}-${device}-${run.id}/${spec.rule}-${page.id}-${n}.png`;
            if (shot) screenshots.push(shot);
            repos.findings.create({
              scan_run_id: run.id,
              page_id: page.id,
              source: spec.source,
              rule_id: spec.rule,
              wcag_sc: spec.sc,
              en301549_clause: en301549For(spec.sc),
              impact: spec.impact,
              selector,
              html_snippet: `${spec.note ? `<!-- bfsg: ${spec.note} -->\n` : ''}<div class="${spec.rule}">Beispiel ${n}</div>`,
              screenshot_path: shot,
              fingerprint: findingFingerprint(spec.rule, page.template_type, selector),
            });
          }
        }
      }
    }
  }

  // Manual check: 4 results, 1 failure (stored like `a11y manual import`).
  const manualRun = repos.scanRuns.create({
    project_id: project.id,
    label: MANUAL_LABEL,
    device: 'desktop',
    tool_versions: { 'bfsg-manual': '0.1.0' },
  });
  const byType = (t: TemplateType) => pages.find((p) => p.template_type === t) as Page;
  for (const [sc, template, result] of [
    ['2.1.1', 'product', 'fail'],
    ['2.4.3', 'home', 'pass'],
    ['1.4.13', 'home', 'pass'],
    ['1.2.2', 'home', 'na'],
  ] as const) {
    repos.manualChecks.create({
      project_id: project.id,
      wcag_sc: sc,
      template_type: template,
      result,
      tester: 'BS',
      tested_at: '2026-11-21T09:00:00.000Z',
      ...(result === 'fail' ? { note: 'Mengenauswahl nicht per Tastatur bedienbar' } : {}),
    });
    if (result === 'fail') {
      repos.findings.create({
        scan_run_id: manualRun.id,
        page_id: byType(template).id,
        source: 'manual',
        rule_id: `manual-${sc}`,
        wcag_sc: sc,
        en301549_clause: en301549For(sc),
        impact: 'critical',
        selector: null,
        html_snippet: '<!-- manual: Mengenauswahl nicht per Tastatur bedienbar -->',
        fingerprint: findingFingerprint(`manual-${sc}`, template, ''),
      });
    }
  }
  repos.robotsExceptions.record({
    project_id: project.id,
    url: 'https://shop.example.de/cart',
    rule: 'Disallow: /cart',
    reason: 'written client consent',
  });
  return { repos, projectId: project.id, pages, screenshots: [...new Set(screenshots)] };
}
