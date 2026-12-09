import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRepositories, openDatabase } from '@bfsg/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// The discover package's local fixture shop (test-only helper).
import { startFixtureShop } from '../../../discover/src/fixtures.test-helper.js';
import type { FixtureShop } from '../../../discover/src/fixtures.test-helper.js';
import type { CliContext } from '../context.js';
import { EXIT, exitCodeFor } from '../exit-codes.js';
import { buildProgram } from '../program.js';

let ctx: CliContext;
let output: string[];
let shop: FixtureShop;

async function run(...args: string[]): Promise<number> {
  output = [];
  try {
    await buildProgram({ context: () => ctx, minIntervalMs: 5 })
      .configureOutput({ writeOut: () => {}, writeErr: () => {} })
      .parseAsync(args, { from: 'user' });
    return EXIT.ok;
  } catch (error) {
    return exitCodeFor(error);
  }
}

beforeEach(async () => {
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

afterEach(() => shop.close());

describe('a11y discover', () => {
  it('create -> discover -> show on a local Shopify fixture shop', async () => {
    expect(await run('project', 'create', 'demo-shop', '--url', shop.origin)).toBe(EXIT.ok);
    expect(await run('discover', 'demo-shop')).toBe(EXIT.ok);
    expect(output.join('\n')).toContain('Platform: shopify');
    expect(output.join('\n')).toContain('[robots.txt: Disallow: /account]');

    const project = ctx.repos.projects.getBySlug('demo-shop');
    expect(project.platform).toBe('shopify');
    expect(ctx.repos.pages.listByProject(project.id).map((p) => p.template_type)).toEqual(
      expect.arrayContaining(['home', 'collection', 'product', 'cart', 'search', 'account', 'cms']),
    );
    expect(ctx.repos.robotsExceptions.listByProject(project.id)).toHaveLength(3);

    expect(await run('project', 'show', 'demo-shop')).toBe(EXIT.ok);
    const text = output.join('\n');
    expect(text).toMatch(/Platform\s+shopify/);
    expect(text).toContain('cdn.shopify.com');
    expect(text).toContain('robots.txt exceptions (3)');
  });

  it('is idempotent: a second run adds no pages', async () => {
    await run('project', 'create', 'demo-shop', '--url', shop.origin);
    await run('discover', 'demo-shop');
    const count = ctx.repos.pages.listByProject(
      ctx.repos.projects.getBySlug('demo-shop').id,
    ).length;
    expect(await run('discover', 'demo-shop')).toBe(EXIT.ok);
    expect(output.join('\n')).toContain(`Saved 0 new page(s); ${count} already known.`);
  });

  it('rejects bad limits and unknown projects with exit code 2', async () => {
    await run('project', 'create', 'demo-shop', '--url', shop.origin);
    expect(await run('discover', 'demo-shop', '--max', '0')).toBe(EXIT.usage);
    expect(await run('discover', 'missing')).toBe(EXIT.usage);
  });
});
