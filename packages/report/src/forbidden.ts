/**
 * Wording we never use in client texts (CLAUDE.md, legal rules): no promise of conformity,
 * guarantees or protection from cease-and-desist letters.
 */
export const FORBIDDEN_TERMS = [
  'konform',
  'garantiert',
  'abmahnsicher',
  'compliant',
  'guarantee',
] as const;

export interface ForbiddenHit {
  term: string;
  context: string;
}

/** Case-insensitive search; also catches compounds ("BFSG-konform", "guaranteed"). */
export function findForbiddenTerms(text: string): ForbiddenHit[] {
  const hits: ForbiddenHit[] = [];
  const lower = text.toLowerCase();
  for (const term of FORBIDDEN_TERMS) {
    for (let i = lower.indexOf(term); i !== -1; i = lower.indexOf(term, i + term.length)) {
      hits.push({ term, context: text.slice(Math.max(0, i - 40), i + term.length + 40) });
    }
  }
  return hits;
}

/** Text of an HTML report without the shop's own markup (quoted snippets, selectors, URLs). */
export function ownReportText(html: string): string {
  return html
    .replace(/<style>[\s\S]*?<\/style>/g, ' ')
    .replace(/<pre>[\s\S]*?<\/pre>/g, ' ')
    .replace(/<code>[\s\S]*?<\/code>/g, ' ')
    .replace(/<img [^>]*>/g, ' ')
    .replace(/<a href="[^"]*">/g, ' ')
    .replace(/<figcaption>[\s\S]*?<\/figcaption>/g, ' ')
    .replace(/<p class="rows-url">[\s\S]*?<\/p>/g, ' ')
    .replace(/<span class="rows-url">[\s\S]*?<\/span>/g, ' ');
}
