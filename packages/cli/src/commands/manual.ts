/**
 * a11y manual <slug>          -> clients/<slug>/manual-check.md + manual-check.html
 * a11y manual import <slug> f -> manual_check rows; failures become findings (source 'manual')
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { en301549For, findingFingerprint, MANUAL_LABEL, ValidationError } from '@bfsg/core';
import {
  buildChecklist,
  ManualInputError,
  parseMarkdown,
  parseResultsJson,
  renderForm,
  renderMarkdown,
} from '@bfsg/manual';
import type { ManualResultInput } from '@bfsg/manual';
import type { CliContext } from '../context.js';

export function generateManual(ctx: CliContext, slug: string): void {
  const project = ctx.repos.projects.getBySlug(slug);
  const pages = ctx.repos.pages.listByProject(project.id);
  if (pages.length === 0) {
    throw new ValidationError(`Project "${slug}" has no pages yet. Run: a11y discover ${slug}`);
  }
  const items = buildChecklist(pages);
  const header = {
    slug: project.slug,
    shopUrl: project.url,
    generatedAt: new Date().toISOString().slice(0, 10),
  };
  const dir = join(ctx.clientsDir, project.slug);
  mkdirSync(dir, { recursive: true });
  const md = join(dir, 'manual-check.md');
  const html = join(dir, 'manual-check.html');
  writeFileSync(md, renderMarkdown(header, items));
  writeFileSync(html, renderForm(header, items));

  const siteWide = items.filter((i) => i.siteWide).length;
  const types = [...new Set(items.filter((i) => !i.siteWide).map((i) => i.template))];
  ctx.out(
    `Manual check list: ${items.length} items (${siteWide} site-wide, the rest on ${types.join(', ')})`,
  );
  ctx.out(`  ${relative(process.cwd(), md)}`);
  ctx.out(`  ${relative(process.cwd(), html)}  (open in a browser, then "Exportă")`);
  ctx.out(
    `Import: a11y manual import ${project.slug} <manual-results-${project.slug}.json | manual-check.md>`,
  );
}

export interface ManualImportOptions {
  tester?: string;
}

export function importManual(
  ctx: CliContext,
  slug: string,
  file: string,
  options: ManualImportOptions = {},
): void {
  const { projects, pages: pageRepo, scanRuns, findings, manualChecks } = ctx.repos;
  const project = projects.getBySlug(slug);
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new ValidationError(`Cannot read ${file}`);
  }

  let results: ManualResultInput[];
  let tester = options.tester ?? null;
  let notes: string[] = [];
  try {
    if (file.endsWith('.json')) {
      const parsed = parseResultsJson(text);
      if (parsed.slug !== project.slug) {
        throw new ManualInputError(`file is for project "${parsed.slug}", not "${project.slug}"`);
      }
      results = parsed.results;
      tester ??= parsed.tester;
      if (parsed.activeMinutes !== null)
        notes.push(`time in the form: ${parsed.activeMinutes} min`);
      if (parsed.total !== null)
        notes.push(`${parsed.results.length}/${parsed.total} items answered`);
    } else {
      const parsed = parseMarkdown(text);
      results = parsed.results;
      notes = [`${parsed.untested.length} item(s) not tested yet`];
    }
  } catch (error) {
    if (error instanceof ManualInputError) {
      throw new ValidationError(`${file}: ${error.message}`);
    }
    throw error;
  }
  if (results.length === 0) throw new ValidationError(`${file}: no results marked yet`);

  const pages = pageRepo.listByProject(project.id);
  const pageFor = (template: string) =>
    pages.find((p) => p.template_type === template) ??
    pages.find((p) => p.template_type === 'home') ??
    pages[0];
  if (!pageFor('home')) {
    throw new ValidationError(`Project "${slug}" has no pages yet. Run: a11y discover ${slug}`);
  }

  // Screenshots are written first, outside the transaction; the paths go into the findings.
  const shotDir = join(ctx.dataDir, project.slug, MANUAL_LABEL);
  const prepared = results.map((r) => {
    const fingerprint = findingFingerprint(`manual-${r.sc}`, r.template, '');
    let screenshot: string | null = null;
    if (r.result === 'fail' && r.screenshot) {
      const match = /^data:image\/(png|jpeg);base64,(.+)$/.exec(r.screenshot);
      if (match?.[2]) {
        mkdirSync(shotDir, { recursive: true });
        const path = join(shotDir, `${fingerprint}.${match[1] === 'png' ? 'png' : 'jpg'}`);
        writeFileSync(path, Buffer.from(match[2], 'base64'));
        screenshot = relative(ctx.dataDir, path);
      }
    }
    return { ...r, fingerprint, screenshotPath: screenshot };
  });

  const testedAt = new Date().toISOString();
  ctx.db.transaction(() => {
    // A new import replaces the previous manual results of this project.
    manualChecks.deleteByProject(project.id);
    scanRuns.deleteByLabel(project.id, MANUAL_LABEL);
    const run = scanRuns.create({
      project_id: project.id,
      label: MANUAL_LABEL,
      device: 'desktop',
      started_at: testedAt,
      tool_versions: { 'bfsg-manual': '0.1.0' },
    });
    for (const r of prepared) {
      manualChecks.create({
        project_id: project.id,
        wcag_sc: r.sc,
        template_type: r.template,
        result: r.result,
        note: r.note,
        tester,
        tested_at: testedAt,
      });
      if (r.result !== 'fail') continue;
      const page = pageFor(r.template);
      if (!page) continue;
      findings.create({
        scan_run_id: run.id,
        page_id: page.id,
        source: 'manual',
        rule_id: `manual-${r.sc}`,
        wcag_sc: r.sc,
        en301549_clause: en301549For(r.sc),
        impact: r.impact,
        selector: null,
        html_snippet: r.note ? `<!-- manual: ${r.note.replaceAll('--', '–')} -->` : null,
        screenshot_path: r.screenshotPath,
        fingerprint: r.fingerprint,
      });
    }
  })();

  const count = { pass: 0, fail: 0, na: 0 };
  for (const r of results) count[r.result]++;
  ctx.out(
    `Imported ${results.length} manual result(s) for ${project.slug}: ${count.pass} pass, ${count.fail} fail, ${count.na} n/a`,
  );
  for (const n of notes) ctx.out(`  ${n}`);
  ctx.out(`  failures saved as findings (source "manual", run "${MANUAL_LABEL}")`);
  ctx.out(`Next: a11y project show ${project.slug}`);
}
