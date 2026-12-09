/**
 * Fix library (T09): recipes in `fixes/<platform>/<theme>/<rule-id>--<topic>.md`.
 *
 * The Markdown files are the source. `a11y fixes index` reads them, validates them and writes
 * `fixes/README.md` (the index) and `src/data/fixes.json` (what the report links to).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Platform } from '@bfsg/core';
import { MANUAL_BY_SC } from '@bfsg/manual';
import data from './data/fixes.json' with { type: 'json' };
import type { Lang } from './i18n.js';
import { MANUAL_RULE_PREFIX, RULES_DATA } from './rules.js';

export type FixPlatform = Exclude<Platform, 'generic'>;

/** Folder name per platform, as in tasks/T09-fix-library.md. */
export const PLATFORM_DIRS: Record<FixPlatform, string> = {
  shopify: 'shopify',
  woocommerce: 'woocommerce',
  shopware: 'shopware6',
};

const PLATFORM_NAMES: Record<FixPlatform, string> = {
  shopify: 'Shopify',
  woocommerce: 'WooCommerce',
  shopware: 'Shopware 6',
};

const THEME_NAMES: Record<string, string> = { storefront: 'Storefront', dawn: 'Dawn' };

export const REQUIRED_SECTIONS = [
  'Problem',
  'Where',
  'Before / after',
  'Verify',
  'Pitfalls',
  'Time',
] as const;

export const DE_REVIEW_MARKER = '<!-- DE: needs native review';

export interface FixRecipe {
  id: string;
  platform: FixPlatform;
  /** Theme folder, or "generic" for any theme of the platform. */
  theme: string;
  /** axe rule ids, own check ids, or `manual-<sc>` for failures found in the manual check. */
  rules: string[];
  wcag: string[];
  /** Where it was first done: issue ID and commits. */
  source: string;
  minutes: number;
  title: Record<Lang, string>;
  /** Relative to the `fixes/` folder, with forward slashes. */
  path: string;
}

interface LibraryFile {
  _note: string;
  recipes: FixRecipe[];
}

/** The bundled library (src/data/fixes.json). */
export const FIX_LIBRARY: readonly FixRecipe[] = (data as LibraryFile).recipes;

const ID_PATTERN = /^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*-\d{2}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function isFixPlatform(value: string): value is FixPlatform {
  return Object.hasOwn(PLATFORM_DIRS, value);
}

/** True for an axe rule / own check we describe, or `manual-<sc>` of a known criterion. */
export function isKnownRule(rule: string): boolean {
  if (rule.startsWith(MANUAL_RULE_PREFIX)) {
    return MANUAL_BY_SC.has(rule.slice(MANUAL_RULE_PREFIX.length));
  }
  return Object.hasOwn(RULES_DATA.rules, rule);
}

function parseFrontMatter(text: string): Map<string, string> | undefined {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match?.[1]) return undefined;
  const fields = new Map<string, string>();
  for (const line of match[1].split('\n')) {
    const kv = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (kv?.[1] !== undefined && kv[2] !== undefined) fields.set(kv[1], kv[2].trim());
  }
  return fields;
}

function parseList(value: string | undefined): string[] {
  const inner = /^\[(.*)\]$/.exec(value ?? '')?.[1];
  if (inner === undefined) return [];
  return inner
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Parses and validates one recipe. `path` is relative to the `fixes/` folder.
 * Throws an Error that lists every problem found.
 */
export function parseRecipe(text: string, path: string): FixRecipe {
  const problems: string[] = [];
  const fields = parseFrontMatter(text.replace(/\r\n/g, '\n'));
  if (!fields) throw new Error(`${path}: missing front matter (--- … ---)`);
  const get = (key: string): string => {
    const value = fields.get(key);
    if (!value) problems.push(`missing "${key}"`);
    return value ?? '';
  };

  const id = get('id');
  if (id && !ID_PATTERN.test(id)) problems.push(`id "${id}" must look like WC-STF-01`);
  const platform = get('platform');
  if (platform && !isFixPlatform(platform)) problems.push(`unknown platform "${platform}"`);
  const theme = get('theme');
  if (theme && !SLUG.test(theme)) problems.push(`theme "${theme}" must be a lowercase slug`);

  const rules = parseList(fields.get('rules'));
  if (rules.length === 0) problems.push('"rules" must be a non-empty list: [rule-a, rule-b]');
  for (const rule of rules) {
    if (!isKnownRule(rule)) {
      problems.push(`unknown rule "${rule}" (not in rules.json, not manual-<known SC>)`);
    }
  }
  const wcag = parseList(fields.get('wcag'));
  if (wcag.length === 0) problems.push('"wcag" must be a non-empty list: [1.4.3]');
  for (const sc of wcag) {
    if (!MANUAL_BY_SC.has(sc)) problems.push(`unknown WCAG criterion "${sc}"`);
  }

  const source = get('source');
  const minutesRaw = get('minutes');
  const minutes = Number(minutesRaw);
  if (minutesRaw && !(Number.isInteger(minutes) && minutes > 0)) {
    problems.push(`minutes "${minutesRaw}" must be a positive whole number`);
  }
  const title = { en: get('title_en'), de: get('title_de') };

  const parts = path.split('/');
  const [dir, themeDir, file] = parts;
  if (parts.length !== 3 || !file) {
    problems.push('must be at <platform>/<theme>/<file>.md');
  } else {
    if (isFixPlatform(platform) && dir !== PLATFORM_DIRS[platform]) {
      problems.push(`platform "${platform}" belongs in ${PLATFORM_DIRS[platform]}/`);
    }
    if (theme && themeDir !== theme) problems.push(`theme "${theme}" belongs in ${dir}/${theme}/`);
    if (rules[0] && !file.startsWith(`${rules[0]}--`)) {
      problems.push(`file name must start with the first rule: ${rules[0]}--<topic>.md`);
    }
  }

  const headings = new Set(
    [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]?.trim()).filter(Boolean),
  );
  for (const section of REQUIRED_SECTIONS) {
    if (!headings.has(section)) problems.push(`missing section "## ${section}"`);
  }
  if (!text.includes(DE_REVIEW_MARKER)) {
    problems.push(`missing "${DE_REVIEW_MARKER} …-->" (title_de is shown to clients)`);
  }

  if (problems.length > 0) throw new Error(`${path}:\n  - ${problems.join('\n  - ')}`);
  return {
    id,
    platform: platform as FixPlatform,
    theme,
    rules,
    wcag,
    source,
    minutes,
    title,
    path,
  };
}

function markdownFiles(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return markdownFiles(full);
      return name.endsWith('.md') && name !== 'README.md' ? [full] : [];
    });
}

/** Reads and validates every recipe under `dir` (the `fixes/` folder), sorted by id. */
export function readLibrary(dir: string): FixRecipe[] {
  const errors: string[] = [];
  const recipes: FixRecipe[] = [];
  for (const file of markdownFiles(dir)) {
    const path = relative(dir, file).split(sep).join('/');
    try {
      recipes.push(parseRecipe(readFileSync(file, 'utf8'), path));
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  const seen = new Map<string, string>();
  for (const r of recipes) {
    const other = seen.get(r.id);
    if (other) errors.push(`${r.path}: id ${r.id} is already used by ${other}`);
    seen.set(r.id, r.path);
  }
  if (errors.length > 0) throw new Error(`Invalid fix recipes:\n${errors.join('\n')}`);
  return recipes.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

/** Content of src/data/fixes.json. */
export function libraryJson(recipes: readonly FixRecipe[]): string {
  const file: LibraryFile = {
    _note:
      'Generated by `a11y fixes index` from fixes/**/*.md; do not edit. DE: needs native review (title.de).',
    recipes: [...recipes],
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** Recipes for one finding: same platform, matching rule id. Theme-specific ones first. */
export function recipesFor(
  ruleId: string,
  platform: Platform | null,
  library: readonly FixRecipe[] = FIX_LIBRARY,
): FixRecipe[] {
  if (!platform || platform === 'generic') return [];
  return library
    .filter((r) => r.platform === platform && r.rules.includes(ruleId))
    .sort(
      (a, b) =>
        Number(a.theme === 'generic') - Number(b.theme === 'generic') ||
        a.id.localeCompare(b.id, 'en', { numeric: true }),
    );
}

export function themeName(theme: string): string {
  return THEME_NAMES[theme] ?? theme.charAt(0).toUpperCase() + theme.slice(1);
}

function platformLabel(r: FixRecipe): string {
  const name = PLATFORM_NAMES[r.platform];
  return r.theme === 'generic' ? name : `${name} (${themeName(r.theme)})`;
}

function cell(text: string): string {
  return text.replace(/\|/g, '\\|');
}

function compareSc(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true });
}

/** fixes/README.md: rule → platforms → links, then every recipe. */
export function indexMarkdown(recipes: readonly FixRecipe[]): string {
  const link = (r: FixRecipe): string => `[${r.id}](${r.path})`;
  const byRule = new Map<string, FixRecipe[]>();
  for (const r of recipes) {
    for (const rule of r.rules) byRule.set(rule, [...(byRule.get(rule) ?? []), r]);
  }
  // The criterion every recipe of the rule shares (a recipe may fix more than one).
  const ruleSc = (rule: string): string => {
    if (rule.startsWith(MANUAL_RULE_PREFIX)) return rule.slice(MANUAL_RULE_PREFIX.length);
    const lists = (byRule.get(rule) ?? []).map((r) => r.wcag);
    const shared = (lists[0] ?? []).filter((sc) => lists.every((l) => l.includes(sc)));
    return (shared.length > 0 ? shared : [...new Set(lists.flat())]).sort(compareSc).join(', ');
  };
  const rules = [...byRule.keys()].sort(
    (a, b) =>
      Number(a.startsWith(MANUAL_RULE_PREFIX)) - Number(b.startsWith(MANUAL_RULE_PREFIX)) ||
      a.localeCompare(b, 'en', { numeric: true }),
  );
  const ruleRows = rules.map((rule) => {
    const list = byRule.get(rule) ?? [];
    const platforms = [...new Set(list.map(platformLabel))]
      .map((label) => {
        const links = list.filter((r) => platformLabel(r) === label).map(link);
        return `${label}: ${links.join(', ')}`;
      })
      .join('<br>');
    return `| \`${rule}\` | ${ruleSc(rule)} | ${platforms} |`;
  });
  const recipeRows = recipes.map(
    (r) =>
      `| ${link(r)} | ${cell(r.title.en)} | ${platformLabel(r)} | ${r.wcag.join(', ')} | ${r.minutes} | ${cell(r.source)} |`,
  );
  const counts = (Object.keys(PLATFORM_DIRS) as FixPlatform[])
    .map((p) => `${PLATFORM_NAMES[p]}: ${recipes.filter((r) => r.platform === p).length}`)
    .join(', ');

  return `<!-- Generated by \`pnpm fixes:index\` (a11y fixes index) from the recipes; do not edit by hand. -->

# Fix library

Reusable fixes, one recipe per problem, written after the fix was made and verified on a test
shop or an audit project. Before writing a new fix, look here first; after a new reusable
fix, add a recipe in the layout below.

${recipes.length} recipes (${counts}).

## Layout

\`\`\`
fixes/<platform>/<theme>/<rule-id>--<topic>.md
\`\`\`

- \`<platform>\`: \`shopify\`, \`woocommerce\`, \`shopware6\`.
- \`<theme>\`: a theme (\`storefront\`, \`dawn\`) or \`generic\` (any theme of that platform).
- \`<rule-id>\`: the first entry of \`rules\`: an axe rule, an own check (\`check-…\`), or
  \`manual-<WCAG SC>\` for problems that only the manual check finds.

Each recipe has front matter (\`id\`, \`platform\`, \`theme\`, \`rules\`, \`wcag\`, \`source\`,
\`minutes\`, \`title_en\`, \`title_de\`) and the sections ${REQUIRED_SECTIONS.map((s) => `"${s}"`).join(', ')}.
\`title_de\` is shown in German client reports, so every recipe carries
\`<!-- DE: needs native review -->\` until a native speaker has checked it.

After adding or changing a recipe run \`pnpm fixes:index\`: it validates all recipes and rewrites
this file and \`packages/report/src/data/fixes.json\`. \`pnpm test\` fails when they are out of date.

## How the report uses it

A finding is linked to every recipe with the same rule id on the project's platform
(theme-specific recipes first). The client report shows only the recipe ID and its title, never
the file path. A recipe is a starting point: the shop's theme version, customisations and apps
decide what actually changes. Never apply it to a live theme (\`CLAUDE.md\`).

## By rule

| Rule | WCAG | Platforms |
| --- | --- | --- |
${ruleRows.join('\n')}

## All recipes

| ID | Title | Platform | WCAG | Minutes | Source |
| --- | --- | --- | --- | --- | --- |
${recipeRows.join('\n')}
`;
}
