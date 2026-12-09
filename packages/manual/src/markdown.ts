/**
 * The manual check list as Markdown (clients/<slug>/manual-check.md), and its parser.
 *
 * Marking an item:  [x] pass · [!] fail · [-] not applicable · [ ] not tested yet.
 * A failed item needs a note line:  "  > Notă: …"; optional "  > Impact: critical".
 */
import type { TemplateType } from '@bfsg/core';
import type { ChecklistItem, ManualResultInput } from './checklist.js';
import { ManualInputError, validateResult } from './checklist.js';

const AUTOMATION_RO = { automatic: 'automat', partial: 'parțial', manual: 'manual' } as const;

const TEMPLATE_RO: Record<TemplateType, string> = {
  home: 'Pagina de start',
  collection: 'Categorie / colecție',
  product: 'Produs',
  cart: 'Coș',
  search: 'Căutare',
  account: 'Cont / login',
  cms: 'Pagină de conținut',
  blog: 'Blog',
  other: 'Alte pagini',
};

export interface ChecklistHeader {
  slug: string;
  shopUrl: string;
  generatedAt: string;
}

export function renderMarkdown(header: ChecklistHeader, items: readonly ChecklistItem[]): string {
  const lines = [
    `# Verificare manuală — ${header.slug}`,
    '',
    `Magazin: ${header.shopUrl} · generat: ${header.generatedAt} · ${items.length} puncte`,
    '',
    '> Unelte: tastatura, NVDA + Firefox/Chrome (opțional VoiceOver), zoom din browser, DevTools la 320 px.',
    '> Marchează: `[x]` trece · `[!]` nu trece · `[-]` nu se aplică · `[ ]` netestat.',
    '> La `[!]` scrie dedesubt `  > Notă: ce nu merge și unde` (opțional `  > Impact: critical|serious|moderate|minor`).',
    '> Import: `pnpm a11y manual import ' +
      header.slug +
      ' clients/' +
      header.slug +
      '/manual-check.md`',
    '',
  ];
  let group = '';
  for (const it of items) {
    const title = it.siteWide
      ? `Tot site-ul (verificat pe start: ${it.url})`
      : `${TEMPLATE_RO[it.template]} (${it.url})`;
    if (title !== group) {
      lines.push(`## ${title}`, '');
      group = title;
    }
    const auto =
      it.automation === 'partial'
        ? ` · parțial automat (${it.automatedBy.join(', ')})`
        : ' · manual';
    const rec = it.recommended ? ' · WCAG 2.2, recomandat' : '';
    const only = it.onlyIf ? ` · doar dacă: ${it.onlyIf}` : '';
    lines.push(`- [ ] \`${it.id}\` **${it.sc} ${it.name.en}**${auto}${rec}${only}`);
    for (const step of it.steps) lines.push(`  - ${step}`);
    lines.push('');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

const ITEM = /^- \[(.)\] `(\d+\.\d+\.\d+)@([a-z]+)`/;
const NOTE = /^\s+>\s*(?:Notă|Nota|Note)\s*:\s*(.*)$/i;
const IMPACT = /^\s+>\s*Impact\s*:\s*([a-z]+)/i;

export interface ParsedMarkdown {
  results: ManualResultInput[];
  /** Items still marked [ ]. */
  untested: string[];
}

/** Parses a filled-in list. Throws ManualInputError (with the line number) on bad input. */
export function parseMarkdown(text: string): ParsedMarkdown {
  const results: ManualResultInput[] = [];
  const untested: string[] = [];
  const lines = text.split(/\r?\n/);
  let current: {
    line: number;
    sc: string;
    template: string;
    mark: string;
    notes: string[];
    impact?: string;
  } | null = null;

  const flush = () => {
    if (!current) return;
    const { mark, sc, template, line } = current;
    const result =
      mark === 'x' || mark === 'X' ? 'pass' : mark === '!' ? 'fail' : mark === '-' ? 'na' : null;
    if (mark === ' ') {
      untested.push(`${sc}@${template}`);
    } else if (!result) {
      throw new ManualInputError(`line ${line}: unknown mark [${mark}] (use x, !, - or space)`);
    } else {
      try {
        results.push(
          validateResult({
            sc,
            template,
            result,
            note: current.notes.join(' '),
            ...(current.impact ? { impact: current.impact.toLowerCase() } : {}),
          }),
        );
      } catch (error) {
        throw new ManualInputError(`line ${line}: ${(error as Error).message}`);
      }
    }
    current = null;
  };

  lines.forEach((raw, index) => {
    const match = ITEM.exec(raw);
    if (match) {
      flush();
      current = {
        line: index + 1,
        mark: match[1] ?? ' ',
        sc: match[2] ?? '',
        template: match[3] ?? '',
        notes: [],
      };
      return;
    }
    if (!current) return;
    const note = NOTE.exec(raw);
    if (note?.[1]?.trim()) current.notes.push(note[1].trim());
    const impact = IMPACT.exec(raw);
    if (impact?.[1]) current.impact = impact[1];
  });
  flush();
  const seen = new Set<string>();
  for (const r of results) {
    const id = `${r.sc}@${r.template}`;
    if (seen.has(id)) throw new ManualInputError(`${id} appears twice`);
    seen.add(id);
  }
  return { results, untested };
}

export { AUTOMATION_RO, TEMPLATE_RO };
