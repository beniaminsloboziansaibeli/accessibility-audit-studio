/**
 * a11y report <slug> --lang de|en|de,en [--type …] [--run label] [--compare before,after]
 * -> data/<slug>/reports/report-<type>-<label>-<lang>.html + .pdf
 */
import { join, relative } from 'node:path';
import { ValidationError } from '@bfsg/core';
import { generateReport, isLang, REPORT_TYPES } from '@bfsg/report';
import type { Lang, ReportType } from '@bfsg/report';
import type { CliContext } from '../context.js';

export interface ReportCommandOptions {
  lang: string;
  type?: string;
  run?: string;
  compare?: string;
  screenReader?: string;
  /** false with --no-pdf. */
  pdf?: boolean;
}

/** A report with --compare and no --type is a final report; without, a quick check. */
function reportType(options: ReportCommandOptions): ReportType {
  const type = options.type ?? (options.compare ? 'abschluss' : 'schnellcheck');
  if (!(REPORT_TYPES as readonly string[]).includes(type)) {
    throw new ValidationError(`--type must be one of: ${REPORT_TYPES.join(', ')}`);
  }
  if (type !== 'schnellcheck' && !options.compare) {
    throw new ValidationError(`--type ${type} needs --compare <before>,<after>`);
  }
  return type as ReportType;
}

function parseLangs(value: string): Lang[] {
  const langs = value.split(',').map((l) => l.trim().toLowerCase());
  if (langs.length === 0 || !langs.every(isLang)) {
    throw new ValidationError('--lang must be de, en or de,en');
  }
  return [...new Set(langs)] as Lang[];
}

function parseCompare(value: string | undefined): [string, string] | undefined {
  if (value === undefined) return undefined;
  const parts = value.split(',').map((p) => p.trim());
  if (parts.length !== 2 || !parts[0] || !parts[1] || parts[0] === parts[1]) {
    throw new ValidationError('--compare needs two different scan labels, e.g. baseline,after');
  }
  return [parts[0], parts[1]];
}

export async function reportProject(
  ctx: CliContext,
  slug: string,
  options: ReportCommandOptions,
): Promise<void> {
  const langs = parseLangs(options.lang);
  const type = reportType(options);
  const compare = parseCompare(options.compare);
  const project = ctx.repos.projects.getBySlug(slug);
  const outDir = join(ctx.dataDir, project.slug, 'reports');

  for (const lang of langs) {
    const report = await generateReport(ctx.repos, slug, {
      lang,
      type,
      dataDir: ctx.dataDir,
      outDir,
      pdf: options.pdf !== false,
      ...(options.run ? { run: options.run } : {}),
      ...(compare ? { compare } : {}),
      ...(options.screenReader ? { screenReader: options.screenReader } : {}),
    });
    const s = report.model.summary;
    ctx.out(
      `${lang.toUpperCase()} ${type} (scan "${report.model.label}"${compare ? `, compared with "${compare[0]}"` : ''}): ${s.places} place(s), ${s.types} kind(s), ${s.high} high impact`,
    );
    ctx.out(`  HTML: ${relative(process.cwd(), report.htmlPath)}`);
    if (report.pdfPath) {
      ctx.out(
        `  PDF:  ${relative(process.cwd(), report.pdfPath)} (${(report.pdfBytes ?? 0) / 1024 < 1024 ? `${Math.round((report.pdfBytes ?? 0) / 1024)} KB` : `${((report.pdfBytes ?? 0) / 1024 / 1024).toFixed(1)} MB`})`,
      );
    }
    if (report.forbidden.length > 0) {
      ctx.out(`  WARNING: forbidden wording in the report text (CLAUDE.md legal rules):`);
      for (const hit of report.forbidden) ctx.out(`    "${hit.term}": …${hit.context}…`);
    }
    if (lang === 'de') ctx.out('  German text: needs native review before sending.');
  }
}
