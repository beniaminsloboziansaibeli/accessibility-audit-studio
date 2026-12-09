/**
 * Report texts in German and English (src/i18n/*.json).
 * DE: needs native review — every German report carries that marker as an HTML comment.
 */
import de from './i18n/de.json' with { type: 'json' };
import en from './i18n/en.json' with { type: 'json' };

export const LANGS = ['de', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export interface Dictionary {
  [key: string]: string | Dictionary;
}

export const DICTIONARIES: Readonly<Record<Lang, Dictionary>> = { de, en };

export type Vars = Readonly<Record<string, string | number>>;

export interface Translator {
  lang: Lang;
  locale: string;
  /** Looks up a dotted key ("top.title") and fills {placeholders}; throws on gaps. */
  t(key: string, vars?: Vars): string;
  /** Long date, e.g. "28. November 2026". */
  date(iso: string | Date): string;
  number(n: number): string;
}

export function isLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

function lookup(dict: Dictionary, key: string): string {
  let node: string | Dictionary | undefined = dict;
  for (const part of key.split('.')) {
    node = typeof node === 'object' ? node[part] : undefined;
  }
  if (typeof node !== 'string') throw new Error(`Missing report text "${key}"`);
  return node;
}

/**
 * Fills {name}. {name|one|other} prints the number followed by the singular or plural
 * words: "{n|Stelle|Stellen}" -> "1 Stelle", "5 Stellen".
 */
export function fill(template: string, vars: Vars = {}): string {
  return template.replace(
    /\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g,
    (_, name: string, one?: string, other?: string) => {
      const value = vars[name];
      if (value === undefined) throw new Error(`Missing value {${name}} in "${template}"`);
      if (one === undefined || other === undefined) return String(value);
      const n = typeof value === 'number' ? value : Number(String(value).replace(/\D/g, ''));
      return `${value} ${n === 1 ? one : other}`;
    },
  );
}

export function translator(lang: Lang): Translator {
  const dict = DICTIONARIES[lang];
  const locale = lookup(dict, 'locale');
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
  const numberFormat = new Intl.NumberFormat(locale);
  return {
    lang,
    locale,
    t: (key, vars) => fill(lookup(dict, key), vars),
    date: (value) => dateFormat.format(typeof value === 'string' ? new Date(value) : value),
    number: (n) => numberFormat.format(n),
  };
}

/** All "path = text" pairs of a dictionary (for key-parity and wording tests). */
export function flatten(dict: Dictionary, prefix = ''): [string, string][] {
  return Object.entries(dict).flatMap(([key, value]): [string, string][] =>
    typeof value === 'string' ? [[`${prefix}${key}`, value]] : flatten(value, `${prefix}${key}.`),
  );
}
