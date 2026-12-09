import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { IMPACTS, MANUAL_LABEL, PLATFORMS, ValidationError } from '@bfsg/core';
import type { Platform } from '@bfsg/core';
import { renderClientCard } from '../client-card.js';
import type { CliContext } from '../context.js';

export interface CreateProjectOptions {
  url: string;
  client?: string;
  platform?: string;
  theme?: string;
  language?: string;
}

function parsePlatform(value: string | undefined): Platform | undefined {
  if (value === undefined) return undefined;
  if (!(PLATFORMS as readonly string[]).includes(value)) {
    throw new ValidationError(`Unknown platform "${value}". Use one of: ${PLATFORMS.join(', ')}`);
  }
  return value as Platform;
}

/** Path relative to the working directory when inside it, absolute otherwise. */
function displayPath(path: string): string {
  const rel = relative(process.cwd(), path);
  return rel.startsWith('..') || isAbsolute(rel) ? path : rel;
}

export function createProject(ctx: CliContext, slug: string, options: CreateProjectOptions): void {
  const project = ctx.repos.projects.create({
    slug,
    url: options.url,
    client_name: options.client ?? null,
    platform: parsePlatform(options.platform) ?? null,
    theme: options.theme ?? null,
    language: options.language ?? 'de',
  });

  const folder = join(ctx.clientsDir, project.slug);
  const card = join(folder, 'README.md');
  mkdirSync(folder, { recursive: true });
  const cardExists = existsSync(card);
  if (!cardExists) writeFileSync(card, renderClientCard(project), { flag: 'wx' });

  ctx.out(`Created project "${project.slug}" (${project.url})`);
  ctx.out(
    cardExists
      ? `Client card already exists, left unchanged: ${displayPath(card)}`
      : `Client card: ${displayPath(card)}`,
  );
  if (!project.platform) ctx.out('Platform: not detected yet (a11y discover, T02)');
}

export function listProjects(ctx: CliContext): void {
  const projects = ctx.repos.projects.list();
  if (projects.length === 0) {
    ctx.out('No projects yet. Create one with: a11y project create <slug> --url <url>');
    return;
  }
  const width = Math.max(4, ...projects.map((p) => p.slug.length));
  ctx.out(`${'SLUG'.padEnd(width)}  ${'PLATFORM'.padEnd(11)}  ${'STATUS'.padEnd(10)}  URL`);
  for (const p of projects) {
    ctx.out(
      `${p.slug.padEnd(width)}  ${(p.platform ?? '?').padEnd(11)}  ${p.status.padEnd(10)}  ${p.url}`,
    );
  }
}

export function showProject(ctx: CliContext, slug: string): void {
  const { projects, pages, scanRuns } = ctx.repos;
  const project = projects.getBySlug(slug);

  const field = (name: string, value: string): void => ctx.out(`${name.padEnd(10)} ${value}`);
  field('Project', project.slug);
  field('Client', project.client_name ?? '—');
  field('URL', project.url);
  field('Platform', project.platform ?? 'not detected yet (a11y discover)');
  if (project.platform_evidence) {
    for (const e of JSON.parse(project.platform_evidence) as string[])
      ctx.out(`${''.padEnd(10)}   - ${e}`);
  }
  field('Theme', project.theme ?? '—');
  field('Language', project.language);
  field('Status', project.status);
  field('Created', project.created_at.slice(0, 10));

  const templates = pages.countByTemplate(project.id);
  const pageTotal = templates.reduce((sum, t) => sum + t.count, 0);
  ctx.out();
  ctx.out(`Pages (${pageTotal})`);
  if (pageTotal === 0) ctx.out('  none yet (a11y discover)');
  for (const t of templates) ctx.out(`  ${t.template_type.padEnd(11)} ${t.count}`);

  const runs = scanRuns.listByProject(project.id);
  ctx.out();
  ctx.out(`Scan runs (${runs.length})`);
  if (runs.length === 0) ctx.out('  none yet (a11y scan)');
  for (const r of runs) {
    ctx.out(`  ${r.label.padEnd(12)} ${r.device.padEnd(8)} ${r.started_at}`);
    if (r.cookie_banner) ctx.out(`  ${''.padEnd(21)} cookie banner: ${r.cookie_banner}`);
    if (r.incomplete_count > 0) {
      ctx.out(`  ${''.padEnd(21)} needs manual review: ${r.incomplete_count}`);
    }
  }

  const exceptions = ctx.repos.robotsExceptions.listByProject(project.id);
  if (exceptions.length > 0) {
    ctx.out();
    ctx.out(`robots.txt exceptions (${exceptions.length}), fetched with client consent`);
    for (const e of exceptions) ctx.out(`  ${e.rule.padEnd(22)} ${e.url}`);
  }

  const label = scanRuns.latestLabel(project.id);
  if (label)
    showFindings(ctx, project.id, `Open findings, latest scan "${label}" (automatic)`, label);
  showManual(ctx, project.id);
}

function showManual(ctx: CliContext, projectId: number): void {
  const checks = ctx.repos.manualChecks.listByProject(projectId);
  ctx.out();
  if (checks.length === 0) {
    ctx.out('Manual checks: none yet (a11y manual <slug>, then a11y manual import)');
    return;
  }
  const count = ctx.repos.manualChecks.countByResult(projectId);
  const last = checks[checks.length - 1];
  ctx.out(
    `Manual checks (${checks.length}), ${last?.tested_at.slice(0, 10) ?? ''}${last?.tester ? ` by ${last.tester}` : ''}`,
  );
  ctx.out(`  pass ${count.pass} · fail ${count.fail} · n/a ${count.na}`);
  showFindings(ctx, projectId, 'Open findings from the manual check', MANUAL_LABEL);
}

function showFindings(ctx: CliContext, projectId: number, title: string, label: string): void {
  const { findings } = ctx.repos;
  const counts = new Map(findings.countByImpact(projectId, label).map((c) => [c.impact, c]));
  ctx.out();
  ctx.out(title);
  for (const impact of IMPACTS) {
    const c = counts.get(impact);
    const issues = c?.issues ?? 0;
    const occurrences = c?.occurrences ?? 0;
    ctx.out(
      `  ${impact.padEnd(9)} ${issues} ${issues === 1 ? 'issue' : 'issues'} (${occurrences} ${occurrences === 1 ? 'occurrence' : 'occurrences'})`,
    );
  }
}
