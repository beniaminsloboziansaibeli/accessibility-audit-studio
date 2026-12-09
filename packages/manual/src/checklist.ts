/**
 * Builds the manual check list for one project from the static criteria table and the
 * page types the project actually has. Site-wide criteria appear once, on the home page.
 */
import { IMPACTS, TEMPLATE_TYPES, WCAG_CRITERIA } from '@bfsg/core';
import type { Impact, ManualResult, TemplateType } from '@bfsg/core';
import { MANUAL_BY_SC, MANUAL_CRITERIA } from './criteria.js';
import type { Automation, ManualCriterion } from './criteria.js';

export interface ChecklistPage {
  url: string;
  template_type: TemplateType;
}

export interface ChecklistItem {
  /** "<sc>@<template>", e.g. "2.1.1@product". Stable across runs. */
  id: string;
  sc: string;
  /** Page type the item is tested on; "home" for site-wide criteria. */
  template: TemplateType;
  siteWide: boolean;
  url: string;
  name: { en: string; de: string };
  automation: Automation;
  automatedBy: readonly string[];
  onlyIf: string | null;
  steps: readonly string[];
  /** WCAG 2.2 addition: recommended, not required. */
  recommended: boolean;
}

/** Order of page types in the list: the buying path first. */
const ORDER: readonly TemplateType[] = [
  'home',
  'collection',
  'product',
  'cart',
  'search',
  'account',
  'cms',
  'blog',
  'other',
];

export function itemId(sc: string, template: string): string {
  return `${sc}@${template}`;
}

function item(c: ManualCriterion, template: TemplateType, url: string, siteWide: boolean) {
  return {
    id: itemId(c.sc, template),
    sc: c.sc,
    template,
    siteWide,
    url,
    name: c.name,
    automation: c.automation,
    automatedBy: c.automatedBy,
    onlyIf: c.onlyIf ?? null,
    steps: c.steps,
    recommended: WCAG_CRITERIA.get(c.sc)?.recommended ?? false,
  } satisfies ChecklistItem;
}

/** Items to test by hand. Criteria the tool decides alone ("automatic") are left out. */
export function buildChecklist(pages: readonly ChecklistPage[]): ChecklistItem[] {
  const firstOf = new Map<TemplateType, string>();
  for (const p of pages) if (!firstOf.has(p.template_type)) firstOf.set(p.template_type, p.url);
  const homeUrl = firstOf.get('home') ?? pages[0]?.url;
  if (!homeUrl) return [];

  const items: ChecklistItem[] = [];
  for (const c of MANUAL_CRITERIA) {
    if (c.automation === 'automatic') continue;
    if (c.scope === 'site') {
      items.push(item(c, 'home', homeUrl, true));
      continue;
    }
    for (const template of c.scope) {
      const url = firstOf.get(template);
      if (url) items.push(item(c, template, url, false));
    }
  }
  const rank = (i: ChecklistItem) => (i.siteWide ? -1 : ORDER.indexOf(i.template));
  const scKey = (sc: string) =>
    sc
      .split('.')
      .map((n) => n.padStart(2, '0'))
      .join('.');
  return items.sort((a, b) => rank(a) - rank(b) || scKey(a.sc).localeCompare(scKey(b.sc)));
}

/** One result, from the HTML form (JSON) or the Markdown list. */
export interface ManualResultInput {
  sc: string;
  template: TemplateType;
  result: ManualResult;
  note: string | null;
  /** Impact of a failure; default "serious". */
  impact: Impact;
  /** data:image/png|jpeg;base64,… from the form, optional. */
  screenshot: string | null;
}

export class ManualInputError extends Error {
  override name = 'ManualInputError';
}

/** Validates one result; throws ManualInputError with a clear message. */
export function validateResult(input: {
  sc: unknown;
  template: unknown;
  result: unknown;
  note?: unknown;
  impact?: unknown;
  screenshot?: unknown;
}): ManualResultInput {
  const where = `${String(input.sc)}@${String(input.template)}`;
  if (typeof input.sc !== 'string' || !MANUAL_BY_SC.has(input.sc)) {
    throw new ManualInputError(`${where}: unknown WCAG criterion`);
  }
  if (
    typeof input.template !== 'string' ||
    !(TEMPLATE_TYPES as readonly string[]).includes(input.template)
  ) {
    throw new ManualInputError(`${where}: unknown page type`);
  }
  if (input.result !== 'pass' && input.result !== 'fail' && input.result !== 'na') {
    throw new ManualInputError(`${where}: result must be pass, fail or na`);
  }
  const impact = input.impact ?? 'serious';
  if (typeof impact !== 'string' || !(IMPACTS as readonly string[]).includes(impact)) {
    throw new ManualInputError(`${where}: impact must be one of ${IMPACTS.join(', ')}`);
  }
  const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim() : null;
  let screenshot: string | null = null;
  if (typeof input.screenshot === 'string' && input.screenshot) {
    if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(input.screenshot)) {
      throw new ManualInputError(`${where}: screenshot must be a PNG or JPEG data URL`);
    }
    if (input.screenshot.length > 7_000_000) {
      throw new ManualInputError(`${where}: screenshot larger than 5 MB`);
    }
    screenshot = input.screenshot;
  }
  if (input.result === 'fail' && !note) {
    throw new ManualInputError(`${where}: a failed check needs a note (what fails, where)`);
  }
  return {
    sc: input.sc,
    template: input.template as TemplateType,
    result: input.result,
    note,
    impact: impact as Impact,
    screenshot,
  };
}
