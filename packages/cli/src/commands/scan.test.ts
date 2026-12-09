import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRepositories, openDatabase } from '@bfsg/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The discover package's local fixture shop (test-only helper).
import { startFixtureShop } from '../../../discover/src/fixtures.test-helper.js';
import type { FixtureShop } from '../../../discover/src/fixtures.test-helper.js';
import type { CliContext } from '../context.js';
import { EXIT, exitCodeFor } from '../exit-codes.js';
import { buildProgram } from '../program.js';

let ctx: CliContext;
let output: string[] = [];
let shop: FixtureShop;

async function run(...args: string[]): Promise<number> {
  output = [];
  try {
    await buildProgram({
      context: () => ctx,
      minIntervalMs: 0,
      settleMs: 100,
      motionSampleMs: 1500,
    })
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
  shop = await startFixtureShop('shopify');
});

afterAll(() => shop.close());

describe('a11y create -> discover -> scan -> show (T03 acceptance, moved from T05)', () => {
  it('runs end to end on the local Shopify fixture shop', async () => {
    expect(await run('project', 'create', 'demo-shop', '--url', shop.origin)).toBe(EXIT.ok);
    expect(await run('discover', 'demo-shop', '--max', '6', '--per-type', '1')).toBe(EXIT.ok);

    expect(await run('scan', 'demo-shop')).toBe(EXIT.ok);
    const scanText = output.join('\n');
    expect(scanText).toContain(
      'desktop: 6/6 pages, cookie banner: closed: Shopify consent (reject)',
    );
    expect(scanText).toContain('mobile: 6/6 pages');

    const project = ctx.repos.projects.getBySlug('demo-shop');
    const runs = ctx.repos.scanRuns.listByProject(project.id);
    expect(runs.map((r) => `${r.label}/${r.device}`)).toEqual([
      'baseline/desktop',
      'baseline/mobile',
    ]);
    const versions = JSON.parse(runs[0]?.tool_versions ?? '{}') as Record<string, string>;
    expect(Object.keys(versions).sort()).toEqual([
      'axe-core',
      'bfsg-checks',
      'chromium',
      'playwright',
    ]);

    const stored = ctx.repos.findings.listByScanRun(runs[0]?.id ?? 0);
    expect(stored.length).toBeGreaterThan(0);
    const withShot = stored.find((f) => f.screenshot_path);
    expect(withShot?.screenshot_path).toMatch(
      /^demo-shop\/baseline-desktop-\d+\/[a-f0-9]{16}\.png$/,
    );
    expect(existsSync(join(ctx.dataDir, withShot?.screenshot_path ?? ''))).toBe(true);

    expect(await run('project', 'show', 'demo-shop')).toBe(EXIT.ok);
    const showText = output.join('\n');
    expect(showText).toContain('Scan runs (2)');
    expect(showText).toContain('cookie banner: closed: Shopify consent (reject)');
    expect(showText).toContain('Open findings, latest scan "baseline"');
    expect(showText).toMatch(/serious\s+[1-9]\d* issues?/);
  }, 120_000);

  it('refuses to scan a project without pages, or with a bad label or device', async () => {
    await run('project', 'create', 'empty-shop', '--url', shop.origin);
    expect(await run('scan', 'empty-shop')).toBe(EXIT.usage);
    expect(await run('scan', 'demo-shop', '--label', 'Bad Label')).toBe(EXIT.usage);
    expect(await run('scan', 'demo-shop', '--devices', 'tablet')).toBe(EXIT.usage);
  });
});

/** Serves fixtures/checks over local HTTP (pages must be http(s) URLs). */
async function serveCheckFixtures(): Promise<{ origin: string; close: () => Promise<void> }> {
  const dir = new URL('../../../../fixtures/checks/', import.meta.url);
  const server: Server = createServer((req, res) => {
    const name = (req.url ?? '/').split('?')[0]?.replace(/^\//, '') ?? '';
    if (!/^[a-z0-9-]+\.html$/.test(name)) {
      res.writeHead(404).end();
      return;
    }
    try {
      res
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end(readFileSync(new URL(name, dir)));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

describe('a11y scan stores our own checks (T04)', () => {
  let site: Awaited<ReturnType<typeof serveCheckFixtures>>;
  beforeAll(async () => {
    site = await serveCheckFixtures();
  });
  afterAll(() => site.close());

  it('saves check findings with source "check", WCAG SC, EN clause and fingerprint', async () => {
    {
      expect(await run('project', 'create', 'checks-shop', '--url', site.origin)).toBe(EXIT.ok);
      const project = ctx.repos.projects.getBySlug('checks-shop');
      const files = ['keyboard-trap-error.html', 'skip-link-error.html', 'target-size-error.html'];
      for (const [i, file] of files.entries()) {
        ctx.repos.pages.create({
          project_id: project.id,
          url: `${site.origin}/${file}`,
          template_type: i === 0 ? 'home' : 'other',
          source: 'manual',
        });
      }
      expect(await run('scan', 'checks-shop', '--label', 'checks')).toBe(EXIT.ok);
      const text = output.join('\n');
      expect(text).toContain('axe + own checks');
      expect(text).toMatch(/own checks: [1-9]\d* issue/);

      const runs = ctx.repos.scanRuns.listByProject(project.id);
      const byDevice = new Map(runs.map((r) => [r.device, ctx.repos.findings.listByScanRun(r.id)]));
      const desktop = (byDevice.get('desktop') ?? []).filter((f) => f.source === 'check');
      const mobile = (byDevice.get('mobile') ?? []).filter((f) => f.source === 'check');

      const trap = desktop.find((f) => f.rule_id === 'check-keyboard-trap');
      expect(trap).toMatchObject({
        source: 'check',
        wcag_sc: '2.1.2',
        en301549_clause: '9.2.1.2',
        impact: 'critical',
        selector: '#newsletter',
      });
      expect(trap?.fingerprint).toMatch(/^[a-f0-9]{16}$/);
      expect(trap?.screenshot_path).toMatch(/^checks-shop\/checks-desktop-\d+\/[a-f0-9]{16}\.png$/);
      expect(existsSync(join(ctx.dataDir, trap?.screenshot_path ?? ''))).toBe(true);

      expect(desktop.find((f) => f.rule_id === 'check-skip-link')).toMatchObject({
        wcag_sc: '2.4.1',
        en301549_clause: '9.2.4.1',
      });
      // Desktop-only checks do not run on mobile; target size runs only on mobile.
      expect(mobile.some((f) => f.rule_id === 'check-skip-link')).toBe(false);
      expect(desktop.some((f) => f.rule_id === 'check-target-size')).toBe(false);
      // axe reports the same 16×16 buttons as target-size: ours is dropped, not doubled.
      const axeTarget = (byDevice.get('mobile') ?? []).filter((f) => f.rule_id === 'target-size');
      const ownTarget = mobile.filter((f) => f.rule_id === 'check-target-size');
      expect(axeTarget.map((f) => f.selector).sort()).toEqual(['#minus', '#plus']);
      expect(ownTarget).toEqual([]);
    }
  }, 120_000);

  it('--no-checks scans with axe only', async () => {
    expect(await run('scan', 'checks-shop', '--label', 'axe-only', '--no-checks')).toBe(EXIT.ok);
    const project = ctx.repos.projects.getBySlug('checks-shop');
    const runs = ctx.repos.scanRuns.listByProject(project.id).filter((r) => r.label === 'axe-only');
    for (const r of runs) {
      expect(ctx.repos.findings.listByScanRun(r.id).every((f) => f.source === 'axe')).toBe(true);
    }
  }, 120_000);
});
