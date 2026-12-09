/**
 * Runs the custom checks (T04) on an already loaded page. Read-only, except for focus,
 * scroll position, the URL fragment (skip link) and a temporary viewport size.
 * Never navigates to another URL, so the caller's rate limit stays intact.
 */
import type { Page } from 'playwright';
import { checkAutoplay } from './autoplay.js';
import { installHelpers } from './helpers.js';
import { checkKeyboard } from './keyboard.js';
import { checkLang } from './lang.js';
import { checkReflow320, checkZoom200 } from './reflow.js';
import { checkSkipLink } from './skip-link.js';
import { checkTargetSize } from './target-size.js';
import { CHECK_DEVICES, CHECK_NAMES } from './types.js';
import type { CheckContext, CheckFinding, CheckName, CheckOptions, CheckRun } from './types.js';

/** Checks that run for this device (and this `only` list). */
export function checksFor(options: Pick<CheckOptions, 'device' | 'only'>): CheckName[] {
  return CHECK_NAMES.filter(
    (name) =>
      CHECK_DEVICES[name].includes(options.device) &&
      (!options.only || options.only.includes(name)),
  );
}

export async function runChecks(page: Page, options: CheckOptions): Promise<CheckRun> {
  const run: CheckRun = { findings: [], ran: [], notes: [], errors: [], focusOrder: [] };
  const seen = new Set<string>();
  const ctx: CheckContext = {
    page,
    options,
    note: (line) => run.notes.push(line),
    report: async (finding: CheckFinding) => {
      const key = `${finding.rule_id}\u0000${finding.selector}`;
      if (seen.has(key)) return;
      seen.add(key);
      run.findings.push(finding);
      await options.onFinding?.(finding);
    },
  };

  await installHelpers(page);
  for (const name of checksFor(options)) {
    try {
      switch (name) {
        case 'lang':
          await checkLang(ctx);
          break;
        case 'target-size':
          await checkTargetSize(ctx);
          break;
        case 'autoplay':
          await checkAutoplay(ctx);
          break;
        case 'keyboard':
          run.focusOrder = (await checkKeyboard(ctx)).order;
          break;
        case 'reflow-320':
          await checkReflow320(ctx);
          break;
        case 'zoom-200':
          await checkZoom200(ctx);
          break;
        case 'skip-link':
          await checkSkipLink(ctx);
          break;
      }
      run.ran.push(name);
    } catch (error) {
      run.errors.push({ check: name, message: (error as Error).message.split('\n')[0] ?? '' });
    }
  }
  return run;
}
