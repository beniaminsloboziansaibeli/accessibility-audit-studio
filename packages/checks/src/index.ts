/** @bfsg/checks — custom checks axe does not cover: keyboard, focus, reflow, lang, skip link, autoplay, target size (T04). */
export { checkAutoplay } from './autoplay.js';
export { makeFinding } from './finding.js';
export type { RawFinding } from './finding.js';
export { installHelpers } from './helpers.js';
export { checkKeyboard, MAX_TABS } from './keyboard.js';
export type { KeyboardResult } from './keyboard.js';
export { checkLang, detectLanguage, LANG_MIN_CHARS } from './lang.js';
export { checkReflow320, checkZoom200 } from './reflow.js';
export { checksFor, runChecks } from './run-checks.js';
export { checkSkipLink } from './skip-link.js';
export type { SkipLinkState } from './skip-link.js';
export { checkTargetSize } from './target-size.js';
export { CHECK_DEVICES, CHECK_NAMES } from './types.js';
export type { CheckContext, CheckFinding, CheckName, CheckOptions, CheckRun } from './types.js';
