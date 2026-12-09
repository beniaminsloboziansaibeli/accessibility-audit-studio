import { ValidationError } from '@bfsg/core';
import { Command } from 'commander';
import { discoverProject } from './commands/discover.js';
import { indexFixes, listFixes } from './commands/fixes.js';
import type { FixesIndexOptions, FixesListOptions } from './commands/fixes.js';
import type { DiscoverCommandOptions } from './commands/discover.js';
import { createProject, listProjects, showProject } from './commands/project.js';
import { generateManual, importManual } from './commands/manual.js';
import type { ManualImportOptions } from './commands/manual.js';
import { reportProject } from './commands/report.js';
import type { ReportCommandOptions } from './commands/report.js';
import { scanProject } from './commands/scan.js';
import type { ScanCommandOptions } from './commands/scan.js';
import type { CreateProjectOptions } from './commands/project.js';
import { createContext } from './context.js';
import type { CliContext } from './context.js';

/** A command from docs/05-arhitectura-tool.md, with the task that implements it. */
interface CommandSpec {
  usage: string;
  summary: string;
  task: string;
}

export const COMMANDS: readonly CommandSpec[] = [
  {
    usage: 'project create <slug> --url <url>',
    summary: 'Create a project and detect the platform',
    task: 'T05',
  },
  { usage: 'project list', summary: 'List all projects', task: 'T05' },
  {
    usage: 'project show <slug>',
    summary: 'Summary: pages, scan runs, open findings by impact',
    task: 'T05',
  },
  {
    usage: 'discover <slug> [--max 15] [--per-type 2]',
    summary: 'Find template pages (sitemap, platform rules, menu)',
    task: 'T02',
  },
  {
    usage: 'scan <slug> [--devices desktop,mobile] [--label baseline] [--cookie-selector <css>]',
    summary: 'Run axe-core and the custom checks',
    task: 'T03',
  },
  {
    usage: 'manual <slug>',
    summary: 'Generate the manual check list (Markdown + HTML form)',
    task: 'T07',
  },
  {
    usage: 'manual import <slug> <file> [--tester <name>]',
    summary: 'Import manual check results',
    task: 'T07',
  },
  {
    usage: 'report <slug> --lang de|en|de,en [--compare baseline,after] [--type …]',
    summary: 'Generate the HTML + PDF report',
    task: 'T06',
  },
  {
    usage: 'fixes index [--check]',
    summary: 'Validate the fix library, rewrite its index',
    task: 'T09',
  },
  {
    usage: 'fixes list [--platform <p>] [--rule <id>]',
    summary: 'Recipes from the fix library',
    task: 'T09',
  },
  { usage: 'mini <url>', summary: 'One-page report for the free scanner', task: 'T11' },
  {
    usage: 'monitor run [--all]',
    summary: 'Rescan subscribed projects and compare',
    task: 'T10',
  },
];

/** Thrown by commands that a later task implements. Maps to exit code 1. */
export class NotImplementedError extends Error {
  override readonly name = 'NotImplementedError';
}

function notImplemented(task: string): never {
  throw new NotImplementedError(`Not implemented yet (planned in ${task}).`);
}

export interface ProgramOptions {
  /** Creates the database/folder context; replaced in tests. Called lazily, once. */
  context?: () => CliContext;
  /** Minimum ms between requests to one host. Default 1000; lowered only in tests. */
  minIntervalMs?: number;
  /** Wait after each page load during scans. Default 1000; lowered only in tests. */
  settleMs?: number;
  /** How long the autoplay check watches for movement. Default 6000; lowered only in tests. */
  motionSampleMs?: number;
}

export function buildProgram(options: ProgramOptions = {}): Command {
  let ctx: CliContext | undefined;
  const context = (): CliContext => (ctx ??= (options.context ?? createContext)());

  const program = new Command('a11y')
    .description('BFSG Studio internal accessibility audit tool (WCAG 2.1 AA / EN 301 549)')
    .version('0.0.0')
    // Throw instead of calling process.exit, so main() decides the exit code.
    // Set before adding subcommands: they inherit it when created.
    .exitOverride();

  const project = program.command('project').description('Manage audit projects');
  project
    .command('create <slug>')
    .description('Create a project and its client card (clients/<slug>/README.md)')
    .requiredOption('--url <url>', 'shop URL (public, without credentials)')
    .option('--client <name>', 'client company name')
    .option(
      '--platform <platform>',
      'shopify, woocommerce, shopware or generic (else detected in T02)',
    )
    .option('--theme <name>', 'theme name, e.g. Dawn')
    .option('--language <code>', 'main shop language', 'de')
    .action((slug: string, opts: CreateProjectOptions) => createProject(context(), slug, opts));
  project
    .command('list')
    .description('List all projects')
    .action(() => listProjects(context()));
  project
    .command('show <slug>')
    .description('Summary: pages, scan runs, open findings by impact')
    .action((slug: string) => showProject(context(), slug));

  program
    .command('discover <slug>')
    .description('Detect the platform and find template pages (sitemap, menu, platform rules)')
    .option('--max <n>', 'maximum number of pages', '15')
    .option('--per-type <n>', 'maximum pages per template type', '2')
    .option('--no-consent', 'not a client: respect robots.txt also for cart, search and login')
    .action((slug: string, opts: DiscoverCommandOptions) =>
      discoverProject(context(), slug, opts, {
        ...(process.env['SCANNER_USER_AGENT']
          ? { userAgent: process.env['SCANNER_USER_AGENT'] }
          : {}),
        ...(options.minIntervalMs === undefined ? {} : { minIntervalMs: options.minIntervalMs }),
      }),
    );

  program
    .command('scan <slug>')
    .description(
      'Run axe-core and our own checks on every page (desktop + mobile), with screenshots',
    )
    .option('--devices <list>', 'devices to scan', 'desktop,mobile')
    .option('--label <label>', 'scan run label, e.g. baseline or after', 'baseline')
    .option(
      '--cookie-selector <css>',
      'reject/close button of the cookie banner (saved per project)',
    )
    .option('--no-checks', 'axe-core only, skip our own checks (keyboard, reflow, lang, ...)')
    .action((slug: string, opts: ScanCommandOptions) =>
      scanProject(context(), slug, opts, {
        ...(options.minIntervalMs === undefined ? {} : { minIntervalMs: options.minIntervalMs }),
        ...(options.settleMs === undefined ? {} : { settleMs: options.settleMs }),
        ...(options.motionSampleMs === undefined ? {} : { motionSampleMs: options.motionSampleMs }),
      }),
    );

  const manual = program
    .command('manual')
    .description('Generate the manual check list (Markdown + local HTML form), or import results')
    .argument('[slug]', 'project slug')
    .action((slug: string | undefined) => {
      if (!slug)
        throw new ValidationError('Usage: a11y manual <slug>  |  a11y manual import <slug> <file>');
      generateManual(context(), slug);
    });
  manual
    .command('import <slug> <file>')
    .description('Import results: manual-results-<slug>.json (form) or manual-check.md')
    .option('--tester <name>', 'who tested (default: from the form)')
    .action((slug: string, file: string, opts: ManualImportOptions) =>
      importManual(context(), slug, file, opts),
    );

  program
    .command('report <slug>')
    .description('Generate the HTML + PDF report')
    .requiredOption('--lang <lang>', 'report language: de, en or de,en')
    .option(
      '--type <type>',
      'schnellcheck, abschluss or monitoring (default: abschluss with --compare, else schnellcheck)',
    )
    .option('--run <label>', 'scan label to report on (default: latest scan)')
    .option(
      '--compare <labels>',
      'compare two scans, e.g. baseline,after (report describes the second)',
    )
    .option(
      '--screen-reader <name>',
      'screen reader used in the manual check, e.g. "NVDA 2026.3 + Firefox"',
    )
    .option('--no-pdf', 'HTML only')
    .action((slug: string, opts: ReportCommandOptions) => reportProject(context(), slug, opts));

  // The fix library needs no database: print directly unless a test supplies a context.
  const out = (line = ''): void => (options.context ? context().out(line) : console.log(line));
  const fixes = program.command('fixes').description('Fix library (fixes/)');
  fixes
    .command('index')
    .description('Validate all recipes, rewrite fixes/README.md and the report library JSON')
    .option('--dir <path>', 'fixes folder', 'fixes')
    .option('--json <path>', 'library JSON for the report', 'packages/report/src/data/fixes.json')
    .option('--check', 'only check that the generated files are up to date')
    .action((opts: FixesIndexOptions) => indexFixes(out, opts));
  fixes
    .command('list')
    .description('List recipes, optionally for one platform and/or rule id')
    .option('--platform <platform>', 'shopify, woocommerce or shopware')
    .option('--rule <id>', 'axe rule, own check (check-…) or manual-<SC>')
    .action((opts: FixesListOptions) => listFixes(out, opts));

  program
    .command('mini <url>')
    .description('One-page report for the free scanner')
    .action(() => notImplemented('T11'));

  const monitor = program.command('monitor').description('Monthly monitoring');
  monitor
    .command('run')
    .description('Rescan subscribed projects and compare')
    .option('--all', 'all subscribed projects')
    .action(() => notImplemented('T10'));

  const width = Math.max(...COMMANDS.map((c) => c.usage.length));
  const overview = COMMANDS.map(
    (c) => `  a11y ${c.usage.padEnd(width)}  ${c.summary} [${c.task}]`,
  ).join('\n');
  program.addHelpText('after', `\nCommand overview:\n${overview}\n`);

  return program;
}
