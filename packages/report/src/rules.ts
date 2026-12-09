/** Plain-language rule descriptions (src/data/rules.json) with fallbacks. */
import { MANUAL_BY_SC } from '@bfsg/manual';
import data from './data/rules.json' with { type: 'json' };
import type { Lang, Translator } from './i18n.js';

interface RuleTexts {
  title: string;
  what: string;
  fix: string;
}
interface RuleEntry {
  audience: string[];
  de: RuleTexts;
  en: RuleTexts;
}
interface RulesFile {
  audiences: Record<string, Record<Lang, string>>;
  rules: Record<string, RuleEntry>;
}

export const RULES_DATA: RulesFile = data;

export interface RuleText extends RuleTexts {
  /** Who is affected, already translated. */
  who: string[];
}

export const MANUAL_RULE_PREFIX = 'manual-';

/** "1.4.3 Kontrast (Minimum)"; the bare SC when the criterion is unknown. */
export function criterionLabel(sc: string | null, lang: Lang): string {
  if (!sc) return '–';
  const name = MANUAL_BY_SC.get(sc)?.name[lang];
  return name ? `${sc} ${name}` : sc;
}

function audiences(keys: readonly string[], lang: Lang): string[] {
  return keys.map((key) => {
    const audience = RULES_DATA.audiences[key];
    if (!audience) throw new Error(`Unknown audience "${key}" in rules.json`);
    return audience[lang];
  });
}

export function ruleText(ruleId: string, sc: string | null, tr: Translator): RuleText {
  const entry = RULES_DATA.rules[ruleId];
  if (entry) return { ...entry[tr.lang], who: audiences(entry.audience, tr.lang) };

  const scLabel = criterionLabel(sc, tr.lang);
  if (ruleId.startsWith(MANUAL_RULE_PREFIX)) {
    return {
      title: scLabel,
      what: tr.t('manualRule.what'),
      fix: tr.t('manualRule.fix', { sc: scLabel }),
      who: audiences(['various'], tr.lang),
    };
  }
  return {
    title: tr.t('unknownRule.title', { rule: ruleId }),
    what: tr.t('unknownRule.what', { rule: ruleId }),
    fix: tr.t('unknownRule.fix', { sc: scLabel }),
    who: audiences(['various'], tr.lang),
  };
}
