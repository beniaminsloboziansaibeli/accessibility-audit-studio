import { join, relative } from 'node:path';
import { IMPACTS, MANUAL_LABEL, ValidationError } from '@bfsg/core';
import type { Device } from '@bfsg/core';
import { parseDevices, scanPages } from '@bfsg/scanner';
import type { ScanOptions } from '@bfsg/scanner';
import type { CliContext } from '../context.js';

export interface ScanCommandOptions {
  devices: string;
  label: string;
  cookieSelector?: string;
  /** false with --no-checks: axe-core only. */
  checks?: boolean;
}

const LABEL = /^[a-z0-9][a-z0-9-]{0,40}$/;

export async function scanProject(
  ctx: CliContext,
  slug: string,
  options: ScanCommandOptions,
  extra: Pick<
    ScanOptions,
    'minIntervalMs' | 'settleMs' | 'userAgentSuffix' | 'checks' | 'motionSampleMs'
  > = {},
): Promise<void> {
  const { projects, pages: pageRepo, scanRuns, findings } = ctx.repos;
  const project = projects.getBySlug(slug);
  if (options.label === MANUAL_LABEL) {
    throw new ValidationError(`--label "${MANUAL_LABEL}" is reserved for the manual check results`);
  }
  if (!LABEL.test(options.label)) {
    throw new ValidationError(
      `--label must be lowercase letters, digits and dashes (e.g. baseline, after)`,
    );
  }
  let devices: Device[];
  try {
    devices = parseDevices(options.devices);
  } catch (error) {
    throw new ValidationError((error as Error).message);
  }
  const pages = pageRepo.listByProject(project.id);
  if (pages.length === 0) {
    throw new ValidationError(`Project "${slug}" has no pages yet. Run: a11y discover ${slug}`);
  }
  if (options.cookieSelector !== undefined) {
    projects.setCookieSelector(project.id, options.cookieSelector || null);
  }
  const cookieSelector = options.cookieSelector ?? project.cookie_selector;

  const runIds = new Map<Device, number>();
  for (const device of devices) {
    runIds.set(
      device,
      scanRuns.create({ project_id: project.id, label: options.label, device }).id,
    );
  }
  const dirFor = (device: Device) =>
    join(ctx.dataDir, project.slug, `${options.label}-${device}-${runIds.get(device) ?? 0}`);

  ctx.out(
    `Scanning ${pages.length} page(s) on ${devices.join(' + ')} (label "${options.label}", 1 page load/s${options.checks === false ? ', axe only' : ', axe + own checks'}) …`,
  );
  const results = await scanPages({
    ...extra,
    pages,
    devices,
    outDirFor: dirFor,
    cookieSelector,
    checks: options.checks ?? extra.checks ?? true,
    log: (line) => ctx.out(line),
  });

  let failedEverywhere = true;
  let brokenStyles = 0;
  for (const result of results) {
    const runId = runIds.get(result.device) as number;
    ctx.db.transaction(() => {
      for (const f of result.findings) {
        findings.create({
          scan_run_id: runId,
          page_id: f.page_id,
          source: f.source,
          rule_id: f.rule_id,
          wcag_sc: f.wcag_sc,
          en301549_clause: f.en301549_clause,
          impact: f.impact,
          selector: f.selector,
          html_snippet: f.html_snippet,
          screenshot_path: f.screenshot_path ? relative(ctx.dataDir, f.screenshot_path) : null,
          fingerprint: f.fingerprint,
        });
      }
      scanRuns.finish(runId, {
        incomplete_count: result.incomplete,
        cookie_banner: result.cookieBanner,
        tool_versions: result.toolVersions,
      });
    })();
    if (result.pagesScanned > 0) failedEverywhere = false;

    const byImpact = new Map<string, Set<string>>();
    for (const f of result.findings) {
      byImpact.set(f.impact, (byImpact.get(f.impact) ?? new Set()).add(f.fingerprint));
    }
    ctx.out();
    ctx.out(
      `${result.device}: ${result.pagesScanned}/${pages.length} pages, cookie banner: ${result.cookieBanner}`,
    );
    if (result.cartFilled === false) ctx.out('  cart: no product could be added (scanned empty)');
    for (const impact of IMPACTS) {
      ctx.out(`  ${impact.padEnd(9)} ${byImpact.get(impact)?.size ?? 0} issue(s)`);
    }
    ctx.out(`  needs manual review (axe incomplete): ${result.incomplete}`);
    const checkRules = new Map<string, Set<string>>();
    for (const f of result.findings.filter((x) => x.source === 'check')) {
      checkRules.set(f.rule_id, (checkRules.get(f.rule_id) ?? new Set()).add(f.fingerprint));
    }
    if (options.checks !== false)
      ctx.out(
        `  own checks: ${[...checkRules.values()].reduce((n, s) => n + s.size, 0)} issue(s)` +
          [...checkRules.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([rule, s]) => `\n    ${rule.padEnd(28)} ${s.size}`)
            .join(''),
      );
    for (const n of result.checkNotes) ctx.out(`  note: ${n}`);
    for (const e of result.checkErrors)
      ctx.out(`  check failed: ${e.check} on ${e.url} (${e.message})`);
    for (const e of result.errors) ctx.out(`  failed: ${e.url} (${e.message})`);
    for (const b of result.brokenStyles)
      ctx.out(`  WARNING stylesheet did not load: ${b.stylesheet} on ${b.url}`);
    brokenStyles += result.brokenStyles.length;
  }
  if (failedEverywhere) throw new Error('No page could be scanned.');
  if (brokenStyles > 0) {
    throw new Error(
      `${brokenStyles} stylesheet(s) did not load: the pages were scanned unstyled, so contrast, ` +
        'reflow and target size results are not reliable. Fix the shop (or the network) and scan again.',
    );
  }
  ctx.out();
  ctx.out(`Screenshots: ${relative(process.cwd(), join(ctx.dataDir, project.slug)) || '.'}`);
  ctx.out(`Next: a11y project show ${project.slug}`);
}
