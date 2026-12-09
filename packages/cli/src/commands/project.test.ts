import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRepositories, openDatabase } from '@bfsg/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CliContext } from '../context.js';
import { EXIT, exitCodeFor } from '../exit-codes.js';
import { buildProgram } from '../program.js';

let ctx: CliContext;
let output: string[];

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

beforeEach(() => {
  const db = openDatabase(':memory:');
  ctx = {
    db,
    repos: createRepositories(db),
    clientsDir: mkdtempSync(join(tmpdir(), 'bfsg-clients-')),
    dataDir: mkdtempSync(join(tmpdir(), 'bfsg-data-')),
    out: (line = '') => output.push(line),
  };
});

describe('a11y project', () => {
  it('create writes the project and a client card without secrets', async () => {
    const code = await run(
      'project',
      'create',
      'shop-example-de',
      '--url',
      'https://shop.example.de',
      '--client',
      'Example GmbH',
      '--theme',
      'Dawn',
    );
    expect(code).toBe(EXIT.ok);
    expect(ctx.repos.projects.getBySlug('shop-example-de').client_name).toBe('Example GmbH');

    const card = join(ctx.clientsDir, 'shop-example-de', 'README.md');
    expect(existsSync(card)).toBe(true);
    const text = readFileSync(card, 'utf8');
    expect(text).toContain('# Example GmbH');
    expect(text).toContain('Never write passwords');
    expect(text).toContain('collaborator account');
  });

  it('create refuses credentials and bad input with exit code 2', async () => {
    expect(await run('project', 'create', 'ab', '--url', 'https://admin:pw@a.de')).toBe(EXIT.usage);
    expect(await run('project', 'create', 'Bad Slug', '--url', 'https://a.de')).toBe(EXIT.usage);
    expect(
      await run('project', 'create', 'ab', '--url', 'https://a.de', '--platform', 'magento'),
    ).toBe(EXIT.usage);
    expect(await run('project', 'create', 'ab')).toBe(EXIT.usage); // missing --url
    expect(ctx.repos.projects.list()).toHaveLength(0);
  });

  it('list prints every project', async () => {
    await run('project', 'create', 'shop-a', '--url', 'https://a.de');
    await run('project', 'create', 'shop-b', '--url', 'https://b.at', '--platform', 'shopify');
    expect(await run('project', 'list')).toBe(EXIT.ok);
    expect(output.join('\n')).toMatch(/shop-a\s+\?\s+active\s+https:\/\/a\.de\//);
    expect(output.join('\n')).toMatch(/shop-b\s+shopify\s+active\s+https:\/\/b\.at\//);
  });

  it('show summarizes pages, scan runs and open findings by impact', async () => {
    await run('project', 'create', 'shop-example-de', '--url', 'https://shop.example.de');
    // discover (T02) and scan (T03) are not built yet: seed their results directly.
    const project = ctx.repos.projects.getBySlug('shop-example-de');
    const home = ctx.repos.pages.create({
      project_id: project.id,
      url: 'https://shop.example.de/',
      template_type: 'home',
      source: 'sitemap',
    });
    const run1 = ctx.repos.scanRuns.create({
      project_id: project.id,
      label: 'baseline',
      device: 'desktop',
    });
    ctx.repos.findings.create({
      scan_run_id: run1.id,
      page_id: home.id,
      source: 'axe',
      rule_id: 'image-alt',
      impact: 'critical',
      fingerprint: 'f1',
    });

    expect(await run('project', 'show', 'shop-example-de')).toBe(EXIT.ok);
    const text = output.join('\n');
    expect(text).toContain('Pages (1)');
    expect(text).toMatch(/home\s+1/);
    expect(text).toContain('Scan runs (1)');
    expect(text).toContain('Open findings, latest scan "baseline"');
    expect(text).toMatch(/critical\s+1 issue \(1 occurrence\)/);
    expect(text).toMatch(/serious\s+0 issues/);
  });

  it('show on an unknown project exits with code 2', async () => {
    expect(await run('project', 'show', 'missing')).toBe(EXIT.usage);
  });

  it('commands of later tasks exit with code 1', async () => {
    expect(await run('monitor', 'run')).toBe(EXIT.failure);
    expect(await run('mini', 'https://shop.example.de')).toBe(EXIT.failure);
  });
});
