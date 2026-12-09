import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError, ValidationError } from '../errors.js';
import { openDatabase } from './open.js';
import { createRepositories } from './repositories/index.js';
import type { Repositories } from './repositories/index.js';

let repos: Repositories;

beforeEach(() => {
  repos = createRepositories(openDatabase(':memory:'));
});

function seedProject() {
  return repos.projects.create({
    slug: 'shop-example-de',
    url: 'https://shop.example.de',
    client_name: 'Example GmbH',
    theme: 'Dawn',
  });
}

describe('ProjectRepository', () => {
  it('creates, reads and lists projects with defaults', () => {
    const project = seedProject();
    expect(project).toMatchObject({
      slug: 'shop-example-de',
      url: 'https://shop.example.de/',
      platform: null,
      language: 'de',
      status: 'active',
    });
    expect(repos.projects.getBySlug('shop-example-de').id).toBe(project.id);
    expect(repos.projects.list()).toHaveLength(1);
  });

  it.each(['A', 'Shop_DE', '-shop', 'shop-', 'shop example'])('rejects slug %s', (slug) => {
    expect(() => repos.projects.create({ slug, url: 'https://a.de' })).toThrow(ValidationError);
  });

  it('rejects duplicates and unknown slugs', () => {
    seedProject();
    expect(seedProject).toThrow(/already exists/);
    expect(() => repos.projects.getBySlug('missing')).toThrow(NotFoundError);
  });

  it('refuses credentials in any field', () => {
    expect(() => repos.projects.create({ slug: 'ab', url: 'https://user:pw@a.de' })).toThrow(
      ValidationError,
    );
    expect(() =>
      repos.projects.create({ slug: 'ab', url: 'https://a.de', client_name: 'password: x1y2z3' }),
    ).toThrow(ValidationError);
    expect(repos.projects.list()).toHaveLength(0);
  });
});

describe('pages, scan runs and findings', () => {
  it('stores a scan and summarizes open findings by impact', () => {
    const project = seedProject();
    const home = repos.pages.create({
      project_id: project.id,
      url: 'https://shop.example.de/',
      template_type: 'home',
      source: 'sitemap',
    });
    const product = repos.pages.create({
      project_id: project.id,
      url: 'https://shop.example.de/products/a',
      template_type: 'product',
      source: 'sitemap',
    });
    expect(repos.pages.countByTemplate(project.id)).toEqual([
      { template_type: 'home', count: 1 },
      { template_type: 'product', count: 1 },
    ]);

    const desktop = repos.scanRuns.create({
      project_id: project.id,
      label: 'baseline',
      device: 'desktop',
      tool_versions: { axe: '4.14.1' },
    });
    const mobile = repos.scanRuns.create({
      project_id: project.id,
      label: 'baseline',
      device: 'mobile',
    });
    expect(JSON.parse(desktop.tool_versions)).toEqual({ axe: '4.14.1' });
    expect(repos.scanRuns.latestLabel(project.id)).toBe('baseline');

    const base = { source: 'axe' as const, rule_id: 'image-alt', impact: 'critical' as const };
    repos.findings.create({
      ...base,
      scan_run_id: desktop.id,
      page_id: home.id,
      fingerprint: 'f1',
    });
    repos.findings.create({ ...base, scan_run_id: mobile.id, page_id: home.id, fingerprint: 'f1' });
    repos.findings.create({
      ...base,
      rule_id: 'color-contrast',
      impact: 'serious',
      scan_run_id: desktop.id,
      page_id: product.id,
      fingerprint: 'f2',
    });
    const fixed = repos.findings.create({
      ...base,
      impact: 'minor',
      scan_run_id: desktop.id,
      page_id: product.id,
      fingerprint: 'f3',
    });
    repos.findings.setStatus(fixed.id, 'fixed');

    const counts = repos.findings.countByImpact(project.id, 'baseline');
    expect(counts).toEqual(
      expect.arrayContaining([
        { impact: 'critical', issues: 1, occurrences: 2 },
        { impact: 'serious', issues: 1, occurrences: 1 },
      ]),
    );
    expect(counts).toHaveLength(2);
  });

  it('redacts tokens copied from page markup', () => {
    const project = seedProject();
    const page = repos.pages.create({
      project_id: project.id,
      url: 'https://shop.example.de/',
      template_type: 'home',
      source: 'manual',
    });
    const run = repos.scanRuns.create({
      project_id: project.id,
      label: 'baseline',
      device: 'desktop',
    });
    const finding = repos.findings.create({
      scan_run_id: run.id,
      page_id: page.id,
      source: 'axe',
      rule_id: 'label',
      impact: 'serious',
      fingerprint: 'f',
      html_snippet: '<input data-k="shp' + 'at_0123456789abcdef0123456789abcdef">',
    });
    expect(finding.html_snippet).toBe('<input data-k="[REDACTED]">');
  });

  it('deletes dependent rows with the project', () => {
    const project = seedProject();
    repos.pages.create({
      project_id: project.id,
      url: 'https://shop.example.de/',
      template_type: 'home',
      source: 'manual',
    });
    repos.projects.delete(project.id);
    expect(repos.pages.listByProject(project.id)).toEqual([]);
  });
});

describe('manual checks, fixes and leads', () => {
  it('stores manual check results', () => {
    const project = seedProject();
    repos.manualChecks.create({
      project_id: project.id,
      wcag_sc: '2.4.3',
      template_type: 'cart',
      result: 'fail',
      note: 'Focus jumps to footer after removing an item',
      tester: 'Test Tester',
    });
    expect(repos.manualChecks.listByProject(project.id)).toHaveLength(1);
  });

  it('stores fixes but rejects secrets in notes', () => {
    repos.fixes.create({
      finding_fingerprint: 'f1',
      platform: 'shopify',
      fix_ref: 'fixes/shopify/image-alt.md',
    });
    expect(repos.fixes.listByFingerprint('f1')).toHaveLength(1);
    expect(() =>
      repos.fixes.create({
        finding_fingerprint: 'f1',
        platform: 'shopify',
        note: 'token=shp' + 'at_0123456789abcdef01',
      }),
    ).toThrow(ValidationError);
  });

  it('stores a lead with consent and confirms double opt-in', () => {
    const lead = repos.leads.create({
      email: 'info@shop.example.de',
      url_scanned: 'https://shop.example.de',
      consent_text: 'I agree to be contacted about this scan.',
      consent_at: '2026-11-27T10:00:00.000Z',
      source: 'free-scan',
    });
    expect(lead.doi_confirmed_at).toBeNull();
    repos.leads.confirmDoubleOptIn(lead.id, '2026-11-27T10:05:00.000Z');
    expect(() => repos.leads.create({ ...lead, email: 'not-an-email' })).toThrow(ValidationError);
  });
});

describe('discovery data (migration 002)', () => {
  it('stores the detected platform with its evidence', () => {
    const project = seedProject();
    repos.projects.setPlatform(project.id, 'shopify', ['window.Shopify', 'cdn.shopify.com']);
    const updated = repos.projects.getById(project.id);
    expect(updated.platform).toBe('shopify');
    expect(JSON.parse(updated.platform_evidence ?? '[]')).toEqual([
      'window.Shopify',
      'cdn.shopify.com',
    ]);
  });

  it('adds a page only once', () => {
    const project = seedProject();
    const page = {
      project_id: project.id,
      url: 'https://shop.example.de/cart',
      template_type: 'cart' as const,
      source: 'platform' as const,
    };
    expect(repos.pages.createIfMissing(page).added).toBe(true);
    expect(repos.pages.createIfMissing(page).added).toBe(false);
    expect(repos.pages.listByProject(project.id)).toHaveLength(1);
  });

  it('records each robots.txt exception once', () => {
    const project = seedProject();
    const exception = {
      project_id: project.id,
      url: 'https://shop.example.de/account/login',
      rule: 'Disallow: /account',
      reason: 'template page, client consent',
    };
    repos.robotsExceptions.record(exception);
    repos.robotsExceptions.record(exception);
    expect(repos.robotsExceptions.listByProject(project.id)).toHaveLength(1);
  });
});
