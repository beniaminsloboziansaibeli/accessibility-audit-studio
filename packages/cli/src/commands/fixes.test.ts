import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRepositories, openDatabase } from '@bfsg/core';
import { describe, expect, it } from 'vitest';
import type { CliContext } from '../context.js';
import { EXIT, exitCodeFor } from '../exit-codes.js';
import { buildProgram } from '../program.js';

const repoFixes = fileURLToPath(new URL('../../../../fixes', import.meta.url));
let output: string[] = [];

async function run(...args: string[]): Promise<number> {
  output = [];
  const db = openDatabase(':memory:');
  const ctx: CliContext = {
    db,
    repos: createRepositories(db),
    clientsDir: tmpdir(),
    dataDir: tmpdir(),
    out: (line = '') => output.push(line),
  };
  try {
    await buildProgram({ context: () => ctx })
      .configureOutput({ writeOut: () => {}, writeErr: () => {} })
      .parseAsync(args, { from: 'user' });
    return EXIT.ok;
  } catch (error) {
    output.push((error as Error).message);
    return exitCodeFor(error);
  }
}

describe('a11y fixes', () => {
  it('index --check passes on the repository library', async () => {
    const json = fileURLToPath(new URL('../../../report/src/data/fixes.json', import.meta.url));
    expect(await run('fixes', 'index', '--check', '--dir', repoFixes, '--json', json)).toBe(
      EXIT.ok,
    );
    expect(output.join('\n')).toMatch(/\d+ recipes valid; index up to date/);
  });

  it('index writes README + JSON, --check then passes; an invalid recipe is a usage error', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bfsg-fixes-'));
    cpSync(repoFixes, dir, { recursive: true });
    writeFileSync(join(dir, 'README.md'), 'stale');
    const json = join(dir, 'fixes.json');
    expect(await run('fixes', 'index', '--dir', dir, '--json', json, '--check')).toBe(EXIT.usage);
    expect(await run('fixes', 'index', '--dir', dir, '--json', json)).toBe(EXIT.ok);
    expect(readFileSync(join(dir, 'README.md'), 'utf8')).toContain('# Fix library');
    expect(await run('fixes', 'index', '--dir', dir, '--json', json, '--check')).toBe(EXIT.ok);

    writeFileSync(join(dir, 'woocommerce/generic/bogus-rule--x.md'), '---\nid: X\n---\n');
    expect(await run('fixes', 'index', '--dir', dir, '--json', json)).toBe(EXIT.usage);
    expect(output.join('\n')).toContain('bogus-rule--x.md');
  });

  it('list filters by platform and rule', async () => {
    expect(
      await run('fixes', 'list', '--platform', 'woocommerce', '--rule', 'color-contrast'),
    ).toBe(EXIT.ok);
    const text = output.join('\n');
    expect(text).toContain('WC-STF-01');
    expect(text).toContain('fixes/woocommerce/storefront/color-contrast--header-cart-count.md');
    expect(text).not.toContain('SW6-');
    expect(await run('fixes', 'list', '--platform', 'magento')).toBe(EXIT.usage);
  });
});
