/** Builds and writes the HTML + PDF report for one project. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Repositories } from '@bfsg/core';
import type { Browser } from 'playwright';
import { findForbiddenTerms, ownReportText } from './forbidden.js';
import type { ForbiddenHit } from './forbidden.js';
import { translator } from './i18n.js';
import type { Lang } from './i18n.js';
import { dataDirImages, loadReportInput } from './load.js';
import type { LoadOptions } from './load.js';
import { buildModel } from './model.js';
import type { ReportModel, ReportType } from './model.js';
import { htmlToPdf } from './pdf.js';
import { renderMiniReport, renderReport } from './render.js';

export interface GenerateOptions extends LoadOptions {
  lang: Lang;
  type: ReportType;
  dataDir: string;
  outDir: string;
  screenReader?: string;
  generatedAt?: Date;
  pdf?: boolean;
  browser?: Browser;
}

export interface GeneratedReport {
  html: string;
  htmlPath: string;
  pdfPath?: string;
  pdfBytes?: number;
  model: ReportModel;
  /** Forbidden wording found in our own texts (should always be empty). */
  forbidden: ForbiddenHit[];
}

export async function generateReport(
  repos: Repositories,
  slug: string,
  options: GenerateOptions,
): Promise<GeneratedReport> {
  const model = buildModel(loadReportInput(repos, slug, options));
  const tr = translator(options.lang);
  const html = renderReport(model, tr, {
    type: options.type,
    generatedAt: options.generatedAt ?? new Date(),
    images: dataDirImages(options.dataDir),
    ...(options.screenReader ? { screenReader: options.screenReader } : {}),
  });

  mkdirSync(options.outDir, { recursive: true });
  const base = `report-${options.type}-${model.label}-${options.lang}`;
  const htmlPath = join(options.outDir, `${base}.html`);
  writeFileSync(htmlPath, html);
  const result: GeneratedReport = {
    html,
    htmlPath,
    model,
    forbidden: findForbiddenTerms(ownReportText(html)),
  };
  if (options.pdf !== false) {
    const pdf = await htmlToPdf(html, {
      tr,
      ...(options.browser ? { browser: options.browser } : {}),
    });
    result.pdfPath = join(options.outDir, `${base}.pdf`);
    result.pdfBytes = pdf.length;
    writeFileSync(result.pdfPath, pdf);
  }
  return result;
}

/** One-page report (summary + top 5) of a model; T11 feeds it from the free scanner. */
export function miniReportHtml(model: ReportModel, lang: Lang, generatedAt = new Date()): string {
  return renderMiniReport(model, translator(lang), { generatedAt });
}
