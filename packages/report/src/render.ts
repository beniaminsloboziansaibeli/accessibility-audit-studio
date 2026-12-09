/**
 * HTML report (docs/06): cover, summary, purchase-path traffic light, top 10, manual check,
 * method and limits, full list by page type, before/after, recommendations.
 * Plain template functions; every dynamic value goes through esc().
 */
import { TEMPLATE_TYPES } from '@bfsg/core';
import type { ManualCheck, Page, TemplateType } from '@bfsg/core';
import { recipesFor, themeName } from './fixes.js';
import { fontFaceCss } from './fonts.js';
import type { Translator } from './i18n.js';
import { isHigh } from './model.js';
import type {
  Comparison,
  Issue,
  IssueGroup,
  Light,
  ReportModel,
  ReportType,
  TrafficLightStep,
} from './model.js';
import { criterionLabel, ruleText } from './rules.js';
import { REPORT_CSS } from './styles.js';

/** Returns a data: URI for a screenshot path (relative to the data folder), if readable. */
export type ImageResolver = (relativePath: string) => string | undefined;

export interface RenderOptions {
  type: ReportType;
  /** e.g. "NVDA 2026.3 with Firefox"; omitted = no screen reader test. */
  screenReader?: string;
  generatedAt: Date;
  images: ImageResolver;
}

export const TOP_LIMIT = 10;

export function esc(value: string | number): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function shopName(model: ReportModel): string {
  return model.project.client_name ?? new URL(model.project.url).hostname;
}

const SHAPES: Record<Light, string> = {
  red: '<path d="M6 1 11 6 6 11 1 6Z" fill="currentColor"/>',
  yellow: '<path d="M6 1 11 11H1Z" fill="currentColor"/>',
  green: '<circle cx="6" cy="6" r="5" fill="currentColor"/>',
  grey: '<circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="2"/>',
};

function lightBadge(light: Light, tr: Translator): string {
  return `<span class="badge light-${light}"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">${SHAPES[light]}</svg>${esc(tr.t(`traffic.label.${light}`))}</span>`;
}

function impactBadge(issue: { impact: Issue['impact'] }, tr: Translator): string {
  return `<span class="badge impact-${issue.impact}">${esc(tr.t('top.impact'))}: ${esc(tr.t(`impact.${issue.impact}`))}</span>`;
}

function templateName(template: string, tr: Translator): string {
  return tr.t(`template.${template}`);
}

function list(items: readonly string[]): string {
  return items.length === 0 ? '' : `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
}

/** Fix library recipes for a rule on the shop's platform: ID + title, never the file path. */
function recipeItems(ruleId: string, model: ReportModel, tr: Translator): string[] {
  return recipesFor(ruleId, model.project.platform).map((r) => {
    const theme =
      r.theme === 'generic' ? '' : ` (${tr.t('recipe.theme', { theme: themeName(r.theme) })})`;
    return `${esc(r.id)} – ${esc(r.title[tr.lang])}${esc(theme)}`;
  });
}

function recipeBlock(items: readonly string[], tr: Translator): string {
  return items.length === 0
    ? ''
    : `<p><strong>${esc(tr.t('recipe.label'))}:</strong></p>${list(items)}`;
}

function recipeIds(ruleId: string, model: ReportModel, tr: Translator): string {
  const ids = recipesFor(ruleId, model.project.platform).map((r) => r.id);
  return ids.length === 0
    ? ''
    : `<br><span class="muted">${esc(tr.t('recipe.short'))}: ${esc(ids.join(', '))}</span>`;
}

function translateCookieBanner(raw: string | null, tr: Translator): string | null {
  if (!raw) return null;
  if (raw === 'no cookie banner found') return tr.t('method.cookieNone');
  if (raw.startsWith('closed: ')) {
    return tr.t('method.cookieRejected', { how: raw.slice('closed: '.length) });
  }
  return raw;
}

function toolLine(model: ReportModel): string {
  const v = model.toolVersions;
  const parts = [
    v['axe-core'] && `axe-core ${v['axe-core']}`,
    v['bfsg-checks'] && `bfsg-checks ${v['bfsg-checks']}`,
    v['chromium'] && `Chromium ${v['chromium']}`,
    v['playwright'] && `Playwright ${v['playwright']}`,
  ].filter(Boolean);
  return parts.join(' · ') || '–';
}

interface Section {
  id: string;
  title: string;
  html: string;
}

// ---------------------------------------------------------------------------------------
// Sections

function coverSection(model: ReportModel, tr: Translator, opts: RenderOptions): string {
  const rows: [string, string][] = [
    [tr.t('cover.shop'), esc(shopName(model))],
    [tr.t('cover.url'), `<a href="${esc(model.project.url)}">${esc(model.project.url)}</a>`],
    [tr.t('cover.date'), esc(tr.date(opts.generatedAt))],
    [tr.t('cover.type'), esc(tr.t(`reportType.${opts.type}`))],
    [tr.t('cover.standard'), esc(tr.t('cover.standardValue'))],
    [tr.t('cover.pages'), esc(tr.number(model.pages.length))],
    [tr.t('cover.devices'), esc(model.devices.map((d) => tr.t(`device.${d}`)).join(', '))],
    [tr.t('cover.tools'), esc(toolLine(model))],
  ];
  return `<header class="cover">
<p class="kicker">${esc(tr.t(`reportType.${opts.type}`))}</p>
<h1>${esc(tr.t('cover.title'))}: ${esc(shopName(model))}</h1>
<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>
<p class="muted">${esc(tr.t('cover.by'))}</p>
</header>`;
}

function tocNav(sections: readonly Section[], tr: Translator): string {
  return `<nav class="toc" aria-labelledby="toc-title">
<h2 id="toc-title">${esc(tr.t('toc.title'))}</h2>
<ol>${sections
    .map(
      (s) =>
        `<li><a href="#${s.id}">${esc(s.title)}</a><span class="toc-page" data-for="${s.id}"></span></li>`,
    )
    .join('')}</ol>
</nav>`;
}

function summarySection(model: ReportModel, tr: Translator): string {
  const s = model.summary;
  const lines: string[] = [];
  const pages = tr.number(model.pages.length);
  lines.push(
    s.places === 0
      ? tr.t('summary.foundNone', { pages })
      : tr.t('summary.found', { types: s.types, places: s.places, pages }),
  );
  if (s.places > 0) lines.push(tr.t('summary.high', { high: s.high, path: s.highOnPath }));
  const c = model.comparison;
  if (c) {
    const baseline = c.before.counts.total;
    const allFixed = c.fixed.length === baseline && c.open.length === 0 && c.added.length === 0;
    lines.push(
      tr.t(allFixed && baseline > 0 ? 'summary.fixedAll' : 'summary.fixed', {
        fixed: c.fixed.length,
        baseline,
      }),
    );
    lines.push(tr.t('summary.remaining', { open: c.open.length, new: c.added.length }));
  } else {
    lines.push(tr.t('summary.notFixedYet'));
    lines.push(tr.t('summary.remainingNoCompare'));
  }
  const m = model.manual;
  lines.push(
    m.total > 0
      ? tr.t('summary.manual', { total: m.total, pass: m.pass, fail: m.fail, na: m.na })
      : tr.t('summary.manualNone'),
  );
  return `<ol class="summary">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`;
}

function trafficSentence(step: TrafficLightStep, model: ReportModel, tr: Translator): string {
  if (step.light === 'grey') {
    if (step.reason === 'checkout') {
      return model.project.platform === 'shopify'
        ? tr.t('traffic.checkoutPlatform', { platform: 'Shopify' })
        : tr.t('traffic.checkoutGeneric');
    }
    return tr.t('traffic.noPage');
  }
  if (step.light === 'green') return tr.t('traffic.green');
  const rule = step.topRule ? ruleText(step.topRule.ruleId, step.topRule.sc, tr).title : '–';
  return tr.t(`traffic.${step.light}`, { places: step.places, high: step.high, rule });
}

function trafficSection(model: ReportModel, tr: Translator): string {
  return `<p>${esc(tr.t('traffic.intro'))}</p>
<ol class="traffic" aria-label="${esc(tr.t('traffic.caption'))}">${model.traffic
    .map(
      (step) =>
        `<li><span class="step">${esc(templateName(step.step, tr))}:</span> <span>${lightBadge(step.light, tr)}<span class="sr-only">.</span></span> <span>${esc(trafficSentence(step, model, tr))}</span></li>`,
    )
    .join('')}</ol>
<p class="muted">${esc(tr.t('traffic.legend'))}</p>`;
}

/** Tiny or blank crops say little: below this size (bytes of data URI) look further. */
const MIN_USEFUL_SHOT = 6000;
const EXAMPLE_CANDIDATES = 12;

/**
 * The issue to show as an example: the first (most important) one whose screenshot is
 * useful, else the one with the largest screenshot among the first candidates.
 */
export function pickExample(issues: readonly Issue[], images: ImageResolver): Issue | undefined {
  const candidates = issues
    .filter((i) => i.screenshot)
    .slice(0, EXAMPLE_CANDIDATES)
    .map((issue) => ({ issue, size: shotSize(images, issue) }));
  return (
    candidates.find((c) => c.size >= MIN_USEFUL_SHOT)?.issue ??
    [...candidates].sort((a, b) => b.size - a.size)[0]?.issue ??
    issues[0]
  );
}

function shotSize(images: ImageResolver, issue: Issue): number {
  return issue.screenshot ? (images(issue.screenshot)?.length ?? 0) : 0;
}

function screenshotFigure(
  issue: Issue,
  title: string,
  tr: Translator,
  opts: RenderOptions,
): string {
  const src = issue.screenshot ? opts.images(issue.screenshot) : undefined;
  const page = issue.screenshotPage ?? issue.pages[0];
  if (!src || !page) return `<p class="muted">${esc(tr.t('top.noScreenshot'))}</p>`;
  const alt = tr.t('top.screenshotAlt', { title, url: page.url });
  return `<figure><img src="${src}" alt="${esc(alt)}"><figcaption>${esc(page.url)}</figcaption></figure>`;
}

function criterionHtml(sc: string | null, en: string | null, tr: Translator): string {
  const label = esc(criterionLabel(sc, tr.lang));
  return en ? `${label} <span class="muted">(EN 301 549: ${esc(en)})</span>` : label;
}

function groupCard(
  group: IssueGroup,
  index: number,
  model: ReportModel,
  tr: Translator,
  opts: RenderOptions,
  compact = false,
): string {
  const text = ruleText(group.ruleId, group.sc, tr);
  const recipes = recipeItems(group.ruleId, model, tr);
  const places = tr.t('top.places', {
    places: group.issues.length,
    pages: group.pages.length,
    templates: group.templates.map((t) => templateName(t, tr)).join(', '),
    devices: group.devices.map((d) => tr.t(`device.${d}`)).join(' + '),
  });
  const badges = [
    impactBadge(group, tr),
    group.recommended
      ? `<span class="badge light-grey">${esc(tr.t('top.recommended'))}</span>`
      : '',
    group.onPurchasePath
      ? `<span class="badge light-grey">${esc(tr.t('top.purchasePath'))}</span>`
      : '',
  ].join('');
  const header = `<h3 id="top-${index}">${index}. ${esc(text.title)}</h3>
<p class="meta">${badges}</p>`;
  const criterion = criterionHtml(group.sc, group.en301549, tr);
  if (compact) {
    return `<article class="issue" aria-labelledby="top-${index}">
${header}
<p>${esc(text.what)}</p>
<p><strong>${esc(tr.t('top.where'))}</strong> ${esc(places)} · <strong>${esc(tr.t('top.criterion'))}:</strong> ${criterion}</p>
<p><strong>${esc(tr.t('top.todo'))}</strong> ${esc(text.fix)}</p>
</article>`;
  }
  const ex = pickExample(group.issues, opts.images) ?? group.example;
  const selector = ex.selector ? `<code>${esc(truncate(ex.selector, 160))}</code>` : '';
  const snippet = ex.snippet ? `<pre><code>${esc(truncate(ex.snippet, 300))}</code></pre>` : '';
  // Our checks explain their findings in English; shown only in English reports.
  const note = ex.note && tr.lang === 'en' ? `<p class="muted">${esc(ex.note)}</p>` : '';
  return `<article class="issue" aria-labelledby="top-${index}">
${header}
<dl>
<dt>${esc(tr.t('top.what'))}</dt><dd>${esc(text.what)}</dd>
<dt>${esc(tr.t('top.who'))}</dt><dd>${list(text.who.map(esc))}</dd>
<dt>${esc(tr.t('top.where'))}</dt><dd>${esc(places)}<br>${esc(tr.t('top.example'))}: ${selector}${snippet}${note}${screenshotFigure(ex, text.title, tr, opts)}</dd>
<dt>${esc(tr.t('top.criterion'))}</dt><dd>${criterion}</dd>
<dt>${esc(tr.t('top.todo'))}</dt><dd>${esc(text.fix)}</dd>
${recipes.length > 0 ? `<dt>${esc(tr.t('recipe.label'))}</dt><dd>${list(recipes)}</dd>` : ''}
</dl>
</article>`;
}

function topSection(model: ReportModel, tr: Translator, opts: RenderOptions): string {
  if (model.groups.length === 0) return `<p>${esc(tr.t('top.none'))}</p>`;
  const top = model.groups.slice(0, TOP_LIMIT);
  const rest = model.groups.length - top.length;
  return `<p>${esc(tr.t('top.intro'))}</p>
${top.map((g, i) => groupCard(g, i + 1, model, tr, opts)).join('\n')}
${rest > 0 ? `<p>${esc(tr.t('top.more', { n: rest }))}</p>` : ''}`;
}

function manualPageType(check: ManualCheck, tr: Translator): string {
  return TEMPLATE_TYPES.includes(check.template_type as TemplateType)
    ? templateName(check.template_type, tr)
    : check.template_type;
}

function manualSection(model: ReportModel, tr: Translator): string {
  const m = model.manual;
  if (m.total === 0) return `<p>${esc(tr.t('manual.none'))}</p>`;
  const tester =
    m.testers.length > 0 && m.lastTestedAt
      ? `<p class="muted">${esc(tr.t('manual.tester', { tester: m.testers.join(', '), date: tr.date(m.lastTestedAt) }))}</p>`
      : '';
  const failures =
    m.failures.length === 0
      ? `<p>${esc(tr.t('manual.noFailures'))}</p>`
      : m.failures
          .map(
            (f, i) => `<article class="issue" aria-labelledby="manual-${i + 1}">
<h4 id="manual-${i + 1}">${esc(criterionLabel(f.sc, tr.lang))}</h4>
<p class="meta">${impactBadge(f, tr)}<span class="badge light-grey">${esc(templateName(f.template, tr))}</span></p>
${f.note ? `<p>${esc(f.note)}</p>` : ''}
${recipeBlock(recipeItems(f.ruleId, model, tr), tr)}
</article>`,
          )
          .join('\n');
  const rows = [...m.checks]
    .sort((a, b) => a.wcag_sc.localeCompare(b.wcag_sc, 'en', { numeric: true }))
    .map(
      (c) =>
        `<tr><td>${esc(criterionLabel(c.wcag_sc, tr.lang))}</td><td>${esc(manualPageType(c, tr))}</td><td>${esc(tr.t(`manual.result.${c.result}`))}</td><td>${esc(c.note ?? '')}</td></tr>`,
    )
    .join('');
  return `<p>${esc(tr.t('manual.intro'))}</p>
<p>${esc(tr.t('manual.counts', { total: m.total, pass: m.pass, fail: m.fail, na: m.na }))}</p>
${tester}
<h3>${esc(tr.t('manual.failures'))}</h3>
${failures}
<h3>${esc(tr.t('manual.all'))}</h3>
<table><caption>${esc(tr.t('manual.caption'))}</caption>
<thead><tr><th scope="col">${esc(tr.t('manual.colCriterion'))}</th><th scope="col">${esc(tr.t('manual.colPage'))}</th><th scope="col">${esc(tr.t('manual.colResult'))}</th><th scope="col">${esc(tr.t('manual.colNote'))}</th></tr></thead>
<tbody>${rows}</tbody></table>`;
}

function methodSection(model: ReportModel, tr: Translator, opts: RenderOptions): string {
  const v = model.toolVersions;
  const byType = TEMPLATE_TYPES.map(
    (t) => [t, model.pages.filter((p) => p.template_type === t)] as const,
  )
    .filter(([, pages]) => pages.length > 0)
    .map(([t, pages]) => `${templateName(t, tr)} (${pages.length})`);
  const banner = translateCookieBanner(model.cookieBanner, tr);
  const items = [
    tr.t('method.automatic', { axe: v['axe-core'] ?? '–', chromium: v['chromium'] ?? '–' }),
    tr.t('method.devices'),
    tr.t('method.pages', { n: model.pages.length, list: byType.join(', ') }),
    model.startedAt ? tr.t('method.scanDate', { date: tr.date(model.startedAt) }) : '',
    banner ? tr.t('method.cookie', { banner }) : '',
    opts.screenReader
      ? tr.t('method.screenReader', { sr: opts.screenReader })
      : tr.t('method.screenReaderNone'),
    model.manual.total > 0
      ? tr.t('method.manual', { n: model.manual.total })
      : tr.t('method.manualNone'),
    model.incomplete > 0 ? tr.t('method.incomplete', { n: model.incomplete }) : '',
  ].filter(Boolean);
  const robots =
    model.robotsExceptions.length > 0
      ? `<p>${esc(tr.t('method.robots'))}</p>${list(model.robotsExceptions.map((r) => `<span class="rows-url">${esc(r.url)}</span> <span class="muted">(${esc(r.rule)})</span>`))}`
      : '';
  return `${list(items.map(esc))}
<h3>${esc(tr.t('method.limitsTitle'))}</h3>
${list(
  [
    tr.t('method.limitCheckout'),
    tr.t('method.limitThirdParty'),
    tr.t('method.limitAutomatic'),
    tr.t('method.limitScope'),
  ].map(esc),
)}
${robots}
<div class="note" role="note" aria-labelledby="legal-title"><h3 id="legal-title">${esc(tr.t('method.legalTitle'))}</h3><p>${esc(tr.t('method.legal'))}</p></div>`;
}

function statusLabel(issue: Issue, added: ReadonlySet<string>, tr: Translator): string {
  if (issue.status === 'open' && issue.thirdParty) return tr.t('status.third-party');
  const base = tr.t(`status.${issue.status}`);
  return added.has(issue.fingerprint) ? `${base} (${tr.t('status.new')})` : base;
}

function fullSection(model: ReportModel, tr: Translator): string {
  const c = model.comparison;
  const added = new Set(c?.added.map((i) => i.fingerprint) ?? []);
  const rows = [...model.issues, ...(c?.fixed ?? [])];
  const pageTypes = TEMPLATE_TYPES.filter((t) => model.pages.some((p) => p.template_type === t));
  const blocks = pageTypes.map((template) => {
    const here = rows.filter((i) => i.template === template);
    const pages: Page[] = model.pages.filter((p) => p.template_type === template);
    const urls = `<p class="rows-url">${esc(tr.t('full.pagesOfType', { urls: pages.map((p) => p.url).join(', ') }))}</p>`;
    if (here.length === 0) {
      return `<h3>${esc(templateName(template, tr))}</h3>${urls}<p>${esc(tr.t('full.none'))}</p>`;
    }
    const body = here
      .map(
        (i) =>
          `<tr><td class="id"><code>${esc(i.fingerprint.slice(0, 8))}</code></td><td>${esc(ruleText(i.ruleId, i.sc, tr).title)}<br><span class="muted">${esc(criterionLabel(i.sc, tr.lang))}</span>${recipeIds(i.ruleId, model, tr)}</td><td>${esc(tr.t(`impact.${i.impact}`))}</td><td>${i.selector ? `<code>${esc(truncate(i.selector, 120))}</code>` : '–'}</td><td>${esc(statusLabel(i, added, tr))}</td></tr>`,
      )
      .join('');
    return `<h3>${esc(templateName(template, tr))}</h3>${urls}
<table><caption>${esc(tr.t('full.caption', { template: templateName(template, tr) }))}</caption>
<thead><tr><th scope="col">${esc(tr.t('full.colId'))}</th><th scope="col">${esc(tr.t('full.colCriterion'))}</th><th scope="col">${esc(tr.t('full.colImpact'))}</th><th scope="col">${esc(tr.t('full.colElement'))}</th><th scope="col">${esc(tr.t('full.colStatus'))}</th></tr></thead>
<tbody>${body}</tbody></table>`;
  });
  return `<p>${esc(tr.t('full.intro'))}</p>\n${blocks.join('\n')}`;
}

function issueLine(i: Issue, tr: Translator): string {
  return `<code>${esc(i.fingerprint.slice(0, 8))}</code> ${esc(ruleText(i.ruleId, i.sc, tr).title)} <span class="muted">(${esc(templateName(i.template, tr))}, ${esc(tr.t(`impact.${i.impact}`))})</span>`;
}

function compareSection(c: Comparison, tr: Translator, opts: RenderOptions): string {
  const impacts = ['critical', 'serious', 'moderate', 'minor'] as const;
  const rows = impacts
    .map(
      (impact) =>
        `<tr><th scope="row">${esc(tr.t(`impact.${impact}`))}</th><td>${c.before.counts[impact]}</td><td>${c.after.counts[impact]}</td></tr>`,
    )
    .join('');
  const block = (key: 'fixed' | 'new', items: Issue[]) =>
    `<h3>${esc(tr.t(`compare.${key}`, { n: items.length }))}</h3>${items.length === 0 ? `<p>${esc(tr.t('compare.empty'))}</p>` : list(items.map((i) => issueLine(i, tr)))}`;
  const openByRule = new Map<string, Issue[]>();
  for (const i of c.open) openByRule.set(i.ruleId, [...(openByRule.get(i.ruleId) ?? []), i]);
  const openBlock = `<h3>${esc(tr.t('compare.open', { n: c.open.length }))}</h3>${
    c.open.length === 0
      ? `<p>${esc(tr.t('compare.empty'))}</p>`
      : `${list(
          [...openByRule.values()]
            .sort((a, b) => b.length - a.length)
            .map((items) => {
              const first = items[0] as Issue;
              return esc(
                tr.t('compare.openGrouped', {
                  title: ruleText(first.ruleId, first.sc, tr).title,
                  n: items.length,
                }),
              );
            }),
        )}<p class="muted">${esc(tr.t('compare.openNote'))}</p>`
  }`;
  const examples: Issue[] = [];
  const byRule = new Map<string, Issue[]>();
  for (const i of [...c.fixed].sort((a, b) => Number(isHigh(b)) - Number(isHigh(a)))) {
    byRule.set(i.ruleId, [...(byRule.get(i.ruleId) ?? []), i]);
  }
  for (const items of byRule.values()) {
    const ex = pickExample(items, opts.images);
    if (ex?.screenshot && examples.length < 3) examples.push(ex);
  }
  const exampleHtml =
    examples.length === 0
      ? ''
      : `<h3>${esc(tr.t('compare.examples'))}</h3>${examples
          .map((i) => {
            const title = ruleText(i.ruleId, i.sc, tr).title;
            return `<div class="issue"><h4>${esc(title)}</h4><p class="meta">${impactBadge(i, tr)}</p><p><strong>${esc(tr.t('compare.before'))}:</strong></p>${screenshotFigure(i, title, tr, opts)}<p>${esc(tr.t('compare.afterNote'))}</p></div>`;
          })
          .join('')}`;
  return `<p>${esc(
    tr.t('compare.intro', {
      before: c.before.label,
      beforeDate: c.before.startedAt ? tr.date(c.before.startedAt) : '–',
      after: c.after.label,
      afterDate: c.after.startedAt ? tr.date(c.after.startedAt) : '–',
    }),
  )}</p>
<table><caption>${esc(tr.t('compare.caption'))}</caption>
<thead><tr><th scope="col">${esc(tr.t('compare.colImpact'))}</th><th scope="col">${esc(tr.t('compare.colBefore'))}</th><th scope="col">${esc(tr.t('compare.colAfter'))}</th></tr></thead>
<tbody>${rows}<tr><th scope="row">${esc(tr.t('compare.total'))}</th><td>${c.before.counts.total}</td><td>${c.after.counts.total}</td></tr></tbody></table>
${exampleHtml}
${block('fixed', c.fixed)}
${block('new', c.added)}
${openBlock}`;
}

const ALT_TEXT_RULES = new Set([
  'image-alt',
  'input-image-alt',
  'role-img-alt',
  'svg-img-alt',
  'area-alt',
  'object-alt',
]);
const LINK_TEXT_RULES = new Set(['link-name', 'button-name']);

function recommendationsSection(model: ReportModel, tr: Translator): string {
  const open = model.issues.filter((i) => i.status !== 'fixed');
  const thirdParty = open.filter((i) => i.thirdParty).length;
  const alt = open.filter((i) => ALT_TEXT_RULES.has(i.ruleId)).length;
  const links = open.filter((i) => LINK_TEXT_RULES.has(i.ruleId)).length;
  const content = [
    alt > 0 ? tr.t('recommendations.altText', { n: alt }) : '',
    links > 0 ? tr.t('recommendations.linkText', { n: links }) : '',
  ].filter(Boolean);
  return `<h3>${esc(tr.t('recommendations.thirdPartyTitle'))}</h3>
<p>${esc(thirdParty > 0 ? tr.t('recommendations.thirdParty', { n: thirdParty }) : tr.t('recommendations.thirdPartyNone'))}</p>
<h3>${esc(tr.t('recommendations.contentTitle'))}</h3>
${content.length > 0 ? list(content.map(esc)) : `<p>${esc(tr.t('recommendations.contentNone'))}</p>`}
<h3>${esc(tr.t('recommendations.teamTitle'))}</h3>
<ol>${[1, 2, 3, 4, 5].map((n) => `<li>${esc(tr.t(`recommendations.rule${n}`))}</li>`).join('')}</ol>`;
}

// ---------------------------------------------------------------------------------------
// Document

export function documentShell(tr: Translator, title: string, body: string, bodyClass = ''): string {
  const review = tr.lang === 'de' ? '<!-- DE: needs native review -->\n' : '';
  return `<!doctype html>
${review}<html lang="${tr.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${fontFaceCss()}\n${REPORT_CSS}</style>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<main>
${body}
</main>
</body>
</html>
`;
}

export function reportSections(model: ReportModel, tr: Translator, opts: RenderOptions): Section[] {
  const sections: Section[] = [
    { id: 'summary', title: tr.t('summary.title'), html: summarySection(model, tr) },
    { id: 'traffic-light', title: tr.t('traffic.title'), html: trafficSection(model, tr) },
    { id: 'top-issues', title: tr.t('top.title'), html: topSection(model, tr, opts) },
    { id: 'manual-check', title: tr.t('manual.title'), html: manualSection(model, tr) },
    { id: 'method', title: tr.t('method.title'), html: methodSection(model, tr, opts) },
  ];
  if (opts.type !== 'schnellcheck') {
    sections.push({ id: 'full-list', title: tr.t('full.title'), html: fullSection(model, tr) });
    if (model.comparison) {
      sections.push({
        id: 'before-after',
        title: tr.t('compare.title'),
        html: compareSection(model.comparison, tr, opts),
      });
    }
    sections.push({
      id: 'recommendations',
      title: tr.t('recommendations.title'),
      html: recommendationsSection(model, tr),
    });
  }
  return sections;
}

/** Sections that start on a new PDF page (the traffic light shares the summary's page). */
const SAME_PAGE = new Set(['traffic-light']);

export function renderReport(model: ReportModel, tr: Translator, opts: RenderOptions): string {
  const sections = reportSections(model, tr, opts);
  const body = [
    coverSection(model, tr, opts),
    tocNav(sections, tr),
    ...sections.map(
      (s) =>
        `<section id="${s.id}" aria-labelledby="${s.id}-title"${SAME_PAGE.has(s.id) ? '' : ' class="page-break"'}>
<h2 id="${s.id}-title">${esc(s.title)}</h2>
${s.html}
</section>`,
    ),
  ].join('\n');
  const title = `${tr.t('cover.title')}: ${shopName(model)} (${tr.t(`reportType.${opts.type}`)})`;
  return documentShell(tr, title, body);
}

// ---------------------------------------------------------------------------------------
// One-page report for the free scanner (T11 wires it to the public site).

export const MINI_TOP_LIMIT = 5;

export function renderMiniReport(
  model: ReportModel,
  tr: Translator,
  opts: Pick<RenderOptions, 'generatedAt'>,
): string {
  const s = model.summary;
  const pages = tr.number(model.pages.length);
  const lines = [
    s.places === 0
      ? tr.t('summary.foundNone', { pages })
      : tr.t('summary.found', { types: s.types, places: s.places, pages }),
    s.places > 0 ? tr.t('summary.high', { high: s.high, path: s.highOnPath }) : '',
  ].filter(Boolean);
  const renderOpts: RenderOptions = {
    type: 'schnellcheck',
    generatedAt: opts.generatedAt,
    images: () => undefined,
  };
  const top = model.groups.slice(0, MINI_TOP_LIMIT);
  const body = `<header>
<h1>${esc(tr.t('mini.title'))}: ${esc(shopName(model))}</h1>
<p class="rows-url">${esc(model.project.url)}</p>
<p>${esc(tr.t('mini.intro', { pages: model.pages.length, date: tr.date(opts.generatedAt) }))}</p>
</header>
<section aria-labelledby="mini-summary"><h2 id="mini-summary">${esc(tr.t('summary.title'))}</h2>${list(lines.map(esc))}</section>
<section aria-labelledby="mini-top"><h2 id="mini-top">${esc(tr.t('mini.top'))}</h2>
${top.length === 0 ? `<p>${esc(tr.t('top.none'))}</p>` : top.map((g, i) => groupCard(g, i + 1, model, tr, renderOpts, true)).join('\n')}
</section>
<p class="muted">${esc(tr.t('method.legal'))}</p>`;
  return documentShell(tr, `${tr.t('mini.title')}: ${shopName(model)}`, body, 'mini');
}
