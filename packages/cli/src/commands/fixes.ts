/**
 * a11y fixes index [--dir fixes] [--json …] [--check]
 *   -> validates fixes/**\/*.md, writes fixes/README.md + packages/report/src/data/fixes.json
 * a11y fixes list [--platform p] [--rule r]
 *   -> recipes from the bundled library (what the report links to)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PLATFORMS, ValidationError } from '@bfsg/core';
import type { Platform } from '@bfsg/core';
import {
  FIX_LIBRARY,
  indexMarkdown,
  libraryJson,
  readLibrary,
  recipesFor,
  themeName,
} from '@bfsg/report';

export const DEFAULT_FIXES_DIR = 'fixes';
export const DEFAULT_FIXES_JSON = 'packages/report/src/data/fixes.json';

export interface FixesIndexOptions {
  dir?: string;
  json?: string;
  /** Only report whether the generated files are up to date; write nothing. */
  check?: boolean;
}

type Out = (line?: string) => void;

export function indexFixes(out: Out, options: FixesIndexOptions = {}): void {
  const dir = resolve(options.dir ?? DEFAULT_FIXES_DIR);
  if (!existsSync(dir)) throw new ValidationError(`No fixes folder at ${dir}`);
  let recipes;
  try {
    recipes = readLibrary(dir);
  } catch (error) {
    throw new ValidationError((error as Error).message);
  }
  const targets = [
    { path: join(dir, 'README.md'), content: indexMarkdown(recipes) },
    { path: resolve(options.json ?? DEFAULT_FIXES_JSON), content: libraryJson(recipes) },
  ];
  const stale = targets.filter(
    (t) => !existsSync(t.path) || readFileSync(t.path, 'utf8') !== t.content,
  );
  if (options.check) {
    if (stale.length > 0) {
      throw new ValidationError(
        `Out of date: ${stale.map((t) => t.path).join(', ')}. Run: pnpm fixes:index`,
      );
    }
    out(`${recipes.length} recipes valid; index up to date.`);
    return;
  }
  for (const t of stale) writeFileSync(t.path, t.content);
  out(`${recipes.length} recipes valid.`);
  for (const t of targets) out(`  ${stale.includes(t) ? 'written ' : 'unchanged'} ${t.path}`);
  if (stale.some((t) => t.path.endsWith('.json'))) {
    out('Rebuild (pnpm build) so that reports use the new library.');
  }
}

export interface FixesListOptions {
  platform?: string;
  rule?: string;
}

export function listFixes(out: Out, options: FixesListOptions = {}): void {
  const platform = options.platform;
  if (platform && !(PLATFORMS as readonly string[]).includes(platform)) {
    throw new ValidationError(`--platform must be one of: ${PLATFORMS.join(', ')}`);
  }
  let recipes = [...FIX_LIBRARY];
  if (options.rule && platform) recipes = recipesFor(options.rule, platform as Platform);
  else if (options.rule) recipes = recipes.filter((r) => r.rules.includes(options.rule ?? ''));
  else if (platform) recipes = recipes.filter((r) => r.platform === platform);
  if (recipes.length === 0) {
    out('No matching recipes.');
    return;
  }
  for (const r of recipes) {
    out(`${r.id}  ${r.title.en}`);
    out(
      `    ${r.platform}/${themeName(r.theme)} · ${r.rules.join(', ')} · WCAG ${r.wcag.join(', ')} · ~${r.minutes} min`,
    );
    out(`    fixes/${r.path}`);
  }
}
