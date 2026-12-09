/** @bfsg/manual — manual check list (Markdown + local HTML form) and result import (T07). */
export { buildChecklist, itemId, ManualInputError, validateResult } from './checklist.js';
export type { ChecklistItem, ChecklistPage, ManualResultInput } from './checklist.js';
export { MANUAL_BY_SC, MANUAL_CRITERIA } from './criteria.js';
export type { Automation, ManualCriterion, Scope } from './criteria.js';
export { parseResultsJson, renderForm, RESULTS_FORMAT, RESULTS_VERSION } from './form.js';
export type { ParsedResultsFile } from './form.js';
export { parseMarkdown, renderMarkdown, TEMPLATE_RO } from './markdown.js';
export type { ChecklistHeader, ParsedMarkdown } from './markdown.js';
