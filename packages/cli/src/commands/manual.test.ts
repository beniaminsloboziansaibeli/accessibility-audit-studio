import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRepositories, MANUAL_LABEL, openDatabase } from '@bfsg/core';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CliContext } from '../context.js';
import { EXIT, exitCodeFor } from '../exit-codes.js';
import { buildProgram } from '../program.js';

let ctx: CliContext;
let output: string[] = [];
let projectId = 0;

async function run(...args: string[]): Promise<number> {
  output = [];
  try {
    await buildProgram({ context: () => ctx })
      .configureOutput({ writeOut: () => {}, writeErr: () => {} })
      .parseAsync(args, { from: 'user' });
    return EXIT.ok;
  } catch (error) {
    return exitCodeFor(error);
  }
}

beforeAll(async () => {
  const db = openDatabase(':memory:');
  ctx = {
    db,
    repos: createRepositories(db),
    clientsDir: mkdtempSync(join(tmpdir(), 'bfsg-clients-')),
    dataDir: mkdtempSync(join(tmpdir(), 'bfsg-data-')),
    out: (line = '') => output.push(line),
  };
  await run('project', 'create', 'demo', '--url', 'https://shop.example.de');
  const project = ctx.repos.projects.getBySlug('demo');
  projectId = project.id;
  for (const t of ['home', 'collection', 'product', 'cart', 'account'] as const) {
    ctx.repos.pages.create({
      project_id: project.id,
      url: `https://shop.example.de/${t}`,
      template_type: t,
      source: 'sitemap',
    });
  }
  // An automated scan, so that "show" has both parts.
  const scan = ctx.repos.scanRuns.create({
    project_id: project.id,
    label: 'baseline',
    device: 'desktop',
  });
  const home = ctx.repos.pages.listByProject(project.id)[0];
  ctx.repos.findings.create({
    scan_run_id: scan.id,
    page_id: home?.id ?? 0,
    source: 'axe',
    rule_id: 'image-alt',
    impact: 'critical',
    fingerprint: 'axe1',
  });
});

const mdPath = () => join(ctx.clientsDir, 'demo', 'manual-check.md');

describe('a11y manual (T07)', () => {
  it('generates the Markdown list and the HTML form for the project pages', async () => {
    expect(await run('manual', 'demo')).toBe(EXIT.ok);
    expect(output.join('\n')).toMatch(/Manual check list: \d+ items/);
    expect(existsSync(mdPath())).toBe(true);
    const html = readFileSync(join(ctx.clientsDir, 'demo', 'manual-check.html'), 'utf8');
    expect(html).toContain('2.1.1@product');
    // No search, blog or CMS pages in this project: no items for them.
    expect(readFileSync(mdPath(), 'utf8')).not.toMatch(/@(search|blog|cms)`/);
  });

  it('imports a filled Markdown list: manual_check rows + findings with source "manual"', async () => {
    const filled = readFileSync(mdPath(), 'utf8')
      .replace('- [ ] `2.4.1@home`', '- [x] `2.4.1@home`')
      .replace('- [ ] `1.2.2@home`', '- [-] `1.2.2@home`')
      .replace(
        /- \[ \] `2\.1\.1@product`[^\n]*/,
        '- [!] `2.1.1@product` Mengenauswahl\n  > Notă: Mengenauswahl nicht per Tastatur bedienbar\n  > Impact: critical',
      );
    const file = join(ctx.clientsDir, 'demo', 'filled.md');
    writeFileSync(file, filled);
    expect(await run('manual', 'import', 'demo', file, '--tester', 'BS')).toBe(EXIT.ok);
    expect(output[0]).toBe('Imported 3 manual result(s) for demo: 1 pass, 1 fail, 1 n/a');

    const checks = ctx.repos.manualChecks.listByProject(projectId);
    expect(checks.map((c) => `${c.wcag_sc}@${c.template_type}=${c.result}`).sort()).toEqual([
      '1.2.2@home=na',
      '2.1.1@product=fail',
      '2.4.1@home=pass',
    ]);
    expect(checks[0]?.tester).toBe('BS');

    const run1 = ctx.repos.scanRuns.listByProject(projectId).find((r) => r.label === MANUAL_LABEL);
    const found = ctx.repos.findings.listByScanRun(run1?.id ?? 0);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      source: 'manual',
      rule_id: 'manual-2.1.1',
      wcag_sc: '2.1.1',
      en301549_clause: '9.2.1.1',
      impact: 'critical',
    });
    const product = ctx.repos.pages
      .listByProject(projectId)
      .find((p) => p.template_type === 'product');
    expect(found[0]?.page_id).toBe(product?.id);
    expect(found[0]?.html_snippet).toContain('Mengenauswahl nicht per Tastatur bedienbar');
  });

  it('shows manual results separately from the automatic ones', async () => {
    expect(await run('project', 'show', 'demo')).toBe(EXIT.ok);
    const text = output.join('\n');
    expect(text).toContain('Open findings, latest scan "baseline" (automatic)');
    expect(text).toMatch(/Manual checks \(3\), \d{4}-\d{2}-\d{2} by BS/);
    expect(text).toContain('pass 1 · fail 1 · n/a 1');
    expect(text).toContain('Open findings from the manual check');
    expect(text).toMatch(/Open findings from the manual check\n\s+critical\s+1 issue/);
  });

  it('a JSON export from the form replaces the previous import and stores the screenshot', async () => {
    const file = join(ctx.clientsDir, 'demo', 'manual-results-demo.json');
    writeFileSync(
      file,
      JSON.stringify({
        format: 'bfsg-manual-results',
        version: 1,
        slug: 'demo',
        tester: 'Test Tester',
        activeMinutes: 37,
        total: 80,
        results: [
          {
            sc: '1.4.3',
            template: 'product',
            result: 'fail',
            note: 'Preis auf Bannerbild: Kontrast 2,1:1',
            impact: 'serious',
            screenshot:
              'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          },
          {
            sc: '2.4.1',
            template: 'home',
            result: 'pass',
            note: null,
            impact: null,
            screenshot: null,
          },
        ],
      }),
    );
    expect(await run('manual', 'import', 'demo', file)).toBe(EXIT.ok);
    expect(output.join('\n')).toContain('time in the form: 37 min');
    expect(ctx.repos.manualChecks.listByProject(projectId)).toHaveLength(2);
    const runs = ctx.repos.scanRuns
      .listByProject(projectId)
      .filter((r) => r.label === MANUAL_LABEL);
    expect(runs).toHaveLength(1);
    const [finding] = ctx.repos.findings.listByScanRun(runs[0]?.id ?? 0);
    expect(finding?.rule_id).toBe('manual-1.4.3');
    expect(finding?.screenshot_path).toMatch(/^demo\/manual\/[a-f0-9]{16}\.png$/);
    expect(existsSync(join(ctx.dataDir, finding?.screenshot_path ?? ''))).toBe(true);
    // The automatic scan is untouched.
    expect(ctx.repos.scanRuns.latestLabel(projectId)).toBe('baseline');
  });

  it('refuses bad files without changing anything', async () => {
    const before = ctx.repos.manualChecks.listByProject(projectId);
    const other = join(ctx.clientsDir, 'demo', 'other.json');
    writeFileSync(
      other,
      JSON.stringify({
        format: 'bfsg-manual-results',
        version: 1,
        slug: 'other-shop',
        results: [],
      }),
    );
    expect(await run('manual', 'import', 'demo', other)).toBe(EXIT.usage);

    const secret = join(ctx.clientsDir, 'demo', 'secret.md');
    writeFileSync(secret, '- [!] `2.1.1@product`\n  > Notă: login with password: hunter22 fails\n');
    expect(await run('manual', 'import', 'demo', secret)).toBe(EXIT.usage);

    expect(await run('manual', 'import', 'demo', join(ctx.clientsDir, 'missing.md'))).toBe(
      EXIT.usage,
    );
    expect(await run('manual', 'import', 'nope', other)).toBe(EXIT.usage);
    expect(ctx.repos.manualChecks.listByProject(projectId)).toEqual(before);
  });

  it('reserves the "manual" label', async () => {
    expect(await run('scan', 'demo', '--label', 'manual')).toBe(EXIT.usage);
  });
});
