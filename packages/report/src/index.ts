/** @bfsg/report — HTML/PDF report in DE/EN, before/after comparison (T06). */
export const PACKAGE_NAME = '@bfsg/report';

export { FORBIDDEN_TERMS, findForbiddenTerms, ownReportText } from './forbidden.js';
export type { ForbiddenHit } from './forbidden.js';
export {
  DE_REVIEW_MARKER,
  FIX_LIBRARY,
  indexMarkdown,
  isKnownRule,
  libraryJson,
  parseRecipe,
  PLATFORM_DIRS,
  readLibrary,
  recipesFor,
  REQUIRED_SECTIONS,
  themeName,
} from './fixes.js';
export type { FixPlatform, FixRecipe } from './fixes.js';
export { generateReport, miniReportHtml } from './generate.js';
export type { GenerateOptions, GeneratedReport } from './generate.js';
export { DICTIONARIES, flatten, isLang, LANGS, translator } from './i18n.js';
export type { Lang, Translator } from './i18n.js';
export { dataDirImages, loadReportInput } from './load.js';
export type { LoadOptions } from './load.js';
export { buildModel, compareRuns, PURCHASE_STEPS, REPORT_TYPES, trafficLight } from './model.js';
export type {
  Comparison,
  Issue,
  IssueGroup,
  ReportInput,
  ReportModel,
  ReportType,
} from './model.js';
export { htmlToPdf, namedDestinationPages, pdfPageCount } from './pdf.js';
export { renderMiniReport, renderReport } from './render.js';
export type { ImageResolver, RenderOptions } from './render.js';
export { criterionLabel, RULES_DATA, ruleText } from './rules.js';
