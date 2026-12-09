/**
 * lang (WCAG 3.1.1): the <html lang> attribute matches the language of the page text.
 * A missing or invalid lang is axe's job (html-has-lang, html-lang-valid); we only report
 * a mismatch, and only when the text is long enough and the detector is clearly sure.
 */
import { francAll } from 'franc-min';
import { makeFinding } from './finding.js';
import type { CheckContext } from './types.js';

/** ISO 639-3 (franc-min) -> ISO 639-1, for the languages franc-min knows that matter here. */
const ISO1: Record<string, string> = {
  deu: 'de',
  eng: 'en',
  fra: 'fr',
  ita: 'it',
  spa: 'es',
  nld: 'nl',
  pol: 'pl',
  por: 'pt',
  ces: 'cs',
  hrv: 'hr',
  hun: 'hu',
  ron: 'ro',
  bul: 'bg',
  swe: 'sv',
  tur: 'tr',
  rus: 'ru',
  ukr: 'uk',
};
const ONLY = Object.keys(ISO1);

export const LANG_MIN_CHARS = 200;

export interface LangDetection {
  declared: string;
  /** ISO 639-1 code, or null when unsure / text too short. */
  detected: string | null;
}

/** Returns the detected ISO 639-1 language, or null when not clearly one of ours. */
export function detectLanguage(text: string, declared?: string): string | null {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length < LANG_MIN_CHARS) return null;
  const scores = francAll(clean, { only: ONLY, minLength: LANG_MIN_CHARS });
  const [best, second] = scores;
  if (!best || best[0] === 'und') return null;
  const code = ISO1[best[0]];
  if (!code) return null;
  if (code === declared) return code;
  // The declared language is a close second: too close to call.
  if (declared) {
    const declaredScore = scores.find(([lang]) => ISO1[lang] === declared)?.[1];
    if (declaredScore !== undefined && declaredScore >= 0.9) return null;
  }
  if (second && second[1] >= 0.95) return null;
  return code;
}

export async function checkLang(ctx: CheckContext): Promise<LangDetection | null> {
  const page = await ctx.page.evaluate(() => {
    const html = document.documentElement;
    const root = document.querySelector('main, [role="main"]') ?? document.body;
    return {
      lang: html.getAttribute('lang') ?? '',
      text: (root as HTMLElement).innerText.slice(0, 6000),
      snippet: html.outerHTML.match(/^<html[^>]*>/i)?.[0] ?? '<html>',
    };
  });
  const declared = page.lang.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  if (!declared || !Object.values(ISO1).includes(declared)) {
    // Missing lang: axe reports it. Language franc-min cannot detect: we cannot judge.
    return null;
  }
  const detected = detectLanguage(page.text, declared);
  if (detected && detected !== declared) {
    await ctx.report(
      makeFinding('check-lang-mismatch', '3.1.1', 'serious', {
        selector: 'html',
        html: page.snippet,
        note: `lang="${page.lang}" but the page text is ${detected}`,
      }),
    );
  }
  return { declared, detected };
}
