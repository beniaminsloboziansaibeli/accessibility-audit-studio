/**
 * skip-link (WCAG 2.4.1, desktop): the first focusable element is a same-page link to the
 * main content, and activating it really moves the keyboard focus point there.
 * Not reported when nothing focusable comes before the main content (nothing to skip).
 * Themes such as Storefront start with several skip links ("Skip to navigation", then
 * "Skip to content"): 2.4.1 is met if one of the first three Tab stops is a working one.
 * Runs last: pressing Enter on the link changes the URL fragment and scroll position.
 */
import { makeFinding } from './finding.js';
import type { CheckContext } from './types.js';

export type SkipLinkState = 'ok' | 'not-needed' | 'missing' | 'broken' | 'not-working' | 'unknown';

const MAX_LEADING_LINKS = 3;

/** Focuses the n-th Tab stop of the page (0 = first), starting from a fresh focus point. */
async function focusTabStop(ctx: CheckContext, n: number): Promise<void> {
  const { page } = ctx;
  await page.evaluate(() => window.__bfsg.resetFocus());
  // First Tab leaves the page (see resetFocus), the second lands on the first Tab stop.
  await page.keyboard.press('Tab');
  if (!(await page.evaluate(() => window.__bfsg.deepActive() !== null))) {
    await page.keyboard.press('Tab');
  }
  for (let i = 0; i < n; i++) await page.keyboard.press('Tab');
}

/** Where the focused element stands as a skip link (no side effects). */
const classify = (ctx: CheckContext) =>
  ctx.page.evaluate(() => {
    const b = window.__bfsg;
    const main =
      document.querySelector('main, [role="main"]') ?? document.querySelector('h1') ?? null;
    if (!main) return { state: 'unknown' as const };
    const before = b
      .interactive()
      .filter(
        (el) =>
          b.tabbable(el) &&
          b.isVisible(el) &&
          !main.contains(el) &&
          Boolean(main.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING),
      );
    if (before.length === 0) return { state: 'not-needed' as const };
    const el = b.deepActive();
    const info = el
      ? { selector: b.cssPath(el), html: b.snippet(el) }
      : { selector: 'body', html: '<body>' };
    const link = el?.closest('a[href]') as HTMLAnchorElement | null;
    const here = location.href.split('#')[0];
    if (!link || !link.hash || link.href.split('#')[0] !== here) {
      return {
        state: 'missing' as const,
        ...info,
        first: el ? b.name(el).slice(0, 60) || el.localName : '(nothing)',
        before: before.length,
      };
    }
    const id = decodeURIComponent(link.hash.slice(1));
    const target =
      document.getElementById(id) ?? document.querySelector(`[name="${CSS.escape(id)}"]`);
    if (!target)
      return { state: 'broken' as const, ...info, reason: `target "#${id}" does not exist` };
    const between = b
      .interactive()
      .filter(
        (x) =>
          b.tabbable(x) &&
          b.isVisible(x) &&
          Boolean(target.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) &&
          Boolean(main.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING) &&
          !main.contains(x) &&
          !target.contains(x),
      );
    const leadsToMain =
      target === main || target.contains(main) || main.contains(target) || between.length === 0;
    if (!leadsToMain) {
      return { state: 'broken' as const, ...info, reason: `"#${id}" is not the main content` };
    }
    return { state: 'candidate' as const, ...info };
  });

/** Activates the focused skip link; true if the next Tab stop is in the main content. */
async function activates(ctx: CheckContext): Promise<boolean | 'navigated'> {
  const { page } = ctx;
  const urlBefore = page.url().split('#')[0];
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  if (page.url().split('#')[0] !== urlBefore) return 'navigated';
  await page.keyboard.press('Tab');
  return page.evaluate(() => {
    const b = window.__bfsg;
    const main = document.querySelector('main, [role="main"]') ?? document.querySelector('h1');
    let el = b.deepActive();
    // Focus inside a web component (e.g. Shop Pay's <shop-login-button>): compare its host,
    // because contains() does not look into shadow roots.
    while (el && el.getRootNode() instanceof ShadowRoot) el = (el.getRootNode() as ShadowRoot).host;
    if (!main || !el) return false;
    return (
      main.contains(el) ||
      Boolean(main.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
    );
  });
}

export async function checkSkipLink(ctx: CheckContext): Promise<SkipLinkState> {
  await focusTabStop(ctx, 0);
  const first = await classify(ctx);

  if (first.state === 'unknown') {
    ctx.note('skip-link: no <main> and no <h1>, cannot tell where the content starts');
    return 'unknown';
  }
  if (first.state === 'not-needed') return 'not-needed';
  if (first.state === 'missing') {
    await ctx.report(
      makeFinding('check-skip-link', '2.4.1', 'moderate', {
        selector: 'body',
        html: first.html,
        note: `no skip link: the first Tab stop is "${first.first}", ${first.before} Tab stop(s) before the main content`,
      }),
    );
    return 'missing';
  }

  // The first Tab stop is a same-page link. Try it and the skip links right after it;
  // the problem reported is the one of the first link.
  let failure: { state: 'broken' | 'not-working'; note: string } | null = null;
  for (let n = 0; n < MAX_LEADING_LINKS; n++) {
    if (n > 0) await focusTabStop(ctx, n);
    const current = n === 0 ? first : await classify(ctx);
    if (current.state !== 'candidate' && current.state !== 'broken') break;
    if (current.state === 'broken') {
      failure ??= { state: 'broken', note: `skip link does not work: ${current.reason}` };
      continue;
    }
    const result = await activates(ctx);
    if (result === 'navigated') {
      ctx.note('skip-link: activating the link loaded another page');
      return 'unknown';
    }
    if (result) return 'ok';
    failure ??= {
      state: 'not-working',
      note: 'skip link does not work: after activating it, Tab still starts before the main content',
    };
  }

  const f = failure ?? {
    state: 'broken' as const,
    note: 'skip link does not work',
  };
  await ctx.report(
    makeFinding('check-skip-link', '2.4.1', 'moderate', {
      selector: first.selector,
      html: first.html,
      note: f.note,
    }),
  );
  return f.state;
}
