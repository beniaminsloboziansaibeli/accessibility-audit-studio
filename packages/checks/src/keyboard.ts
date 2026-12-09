/**
 * keyboard-traversal + focus-visible (desktop):
 * - presses Tab up to 150 times from the top of the page and records the focus order;
 * - trap (WCAG 2.1.2): focus cycles inside a part of the page and Escape does not free it;
 * - unreachable (2.1.1): visible interactive elements that Tab never reaches;
 * - positive tabindex (2.4.3): tabindex > 0 changes the natural focus order;
 * - focus-visible (2.4.7): computed styles with and without focus are identical
 *   (outline, box-shadow, border, background, colour, underline; element, ::before/::after,
 *   parent, label and next sibling).
 */
import { makeFinding } from './finding.js';
import type { RawFinding } from './finding.js';
import type { CheckContext } from './types.js';

export const MAX_TABS = 150;

interface KbState {
  seen: Map<Element, number>;
  order: Element[];
  focusedSig: Map<Element, string>;
  /** order.length at the last moment nothing was focused (focus left the page). */
  lastNoneAt: number;
  sig: (el: Element) => string;
}

declare global {
  interface Window {
    __bfsgKb: KbState;
  }
}

type Step =
  | { kind: 'none' }
  | { kind: 'new' }
  | { kind: 'iframe'; selector: string }
  | { kind: 'repeat'; wrapped: boolean; cycle: number };

export interface KeyboardResult {
  complete: boolean;
  trapped: boolean;
  presses: number;
  order: string[];
}

export async function checkKeyboard(ctx: CheckContext): Promise<KeyboardResult> {
  const { page } = ctx;
  const max = ctx.options.maxPerRule ?? 25;

  await page.evaluate(() => {
    const b = window.__bfsg;
    const PROPS = [
      'outline-style',
      'outline-width',
      'outline-color',
      'outline-offset',
      'box-shadow',
      'border-top-color',
      'border-right-color',
      'border-bottom-color',
      'border-left-color',
      'border-top-width',
      'border-bottom-width',
      'border-top-style',
      'border-bottom-style',
      'background-color',
      'background-image',
      'color',
      'text-decoration-line',
      'text-decoration-thickness',
      'text-underline-offset',
      'transform',
      'opacity',
      'filter',
    ];
    const read = (el: Element, pseudo?: string): string => {
      const s = getComputedStyle(el, pseudo);
      // Properties that draw nothing are ignored (e.g. the UA's outline-offset on a link
      // whose outline was removed).
      const noOutline = s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0;
      return PROPS.map((p) => {
        if (noOutline && p.startsWith('outline-')) return '-';
        if (p.startsWith('border-') && p.endsWith('-color')) {
          const side = p.slice(7, -6);
          const width = parseFloat(s.getPropertyValue(`border-${side}-width`));
          if (width === 0 || s.getPropertyValue(`border-${side}-style`) === 'none') return '-';
        }
        return s.getPropertyValue(p);
      }).join(';');
    };
    const sig = (el: Element): string => {
      const parts = [read(el), read(el, '::before'), read(el, '::after')];
      const rect = el.getBoundingClientRect();
      parts.push(`${b.isVisible(el)}:${Math.round(rect.width)}x${Math.round(rect.height)}`);
      if (el.parentElement) parts.push(read(el.parentElement));
      if (el.nextElementSibling) parts.push(read(el.nextElementSibling));
      for (const label of Array.from((el as HTMLInputElement).labels ?? [])) {
        parts.push(read(label), read(label, '::before'), read(label, '::after'));
      }
      for (const child of Array.from(el.querySelectorAll('*')).slice(0, 4)) {
        parts.push(read(child));
      }
      return parts.join('\n');
    };
    window.__bfsgKb = {
      seen: new Map(),
      order: [],
      focusedSig: new Map(),
      lastNoneAt: 0,
      sig,
    };
    const style = document.createElement('style');
    style.id = '__bfsg_no_transitions';
    style.textContent = '*,*::before,*::after{transition:none!important}';
    document.head.append(style);
    b.resetFocus();
  });

  const step = () =>
    page.evaluate((): Step => {
      const b = window.__bfsg;
      const st = window.__bfsgKb;
      const el = b.deepActive();
      if (!el) {
        st.lastNoneAt = st.order.length;
        return { kind: 'none' };
      }
      if (el.localName === 'iframe' || el.localName === 'frame') {
        if (!st.seen.has(el)) {
          st.seen.set(el, st.order.length);
          st.order.push(el);
        }
        return { kind: 'iframe', selector: b.cssPath(el) };
      }
      const index = st.seen.get(el);
      if (index !== undefined) {
        return { kind: 'repeat', wrapped: st.lastNoneAt > index, cycle: index };
      }
      st.seen.set(el, st.order.length);
      st.order.push(el);
      st.focusedSig.set(el, st.sig(el));
      return { kind: 'new' };
    });

  let complete = false;
  let trapped = false;
  let presses = 0;
  let inFrame = { selector: '', count: 0 };
  let trap: RawFinding | null = null;
  let lastWasNone = false;
  while (presses < MAX_TABS) {
    await page.keyboard.press('Tab');
    presses++;
    const s = await step();
    if (s.kind === 'iframe') {
      lastWasNone = false;
      inFrame =
        inFrame.selector === s.selector
          ? { selector: s.selector, count: inFrame.count + 1 }
          : { selector: s.selector, count: 1 };
      if (inFrame.count > 50) {
        ctx.note(`keyboard: stopped after 50 Tab presses inside ${s.selector}`);
        break;
      }
      continue;
    }
    inFrame = { selector: '', count: 0 };
    if (s.kind === 'none') {
      // Two Tabs in a row with nothing focused: the page has no (more) Tab stops.
      if (lastWasNone) {
        complete = true;
        break;
      }
      lastWasNone = true;
      continue;
    }
    lastWasNone = false;
    if (s.kind !== 'repeat') continue;
    if (s.wrapped) {
      complete = true;
      break;
    }
    // Focus came back without leaving the page: try Escape (a modal dialog may close).
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    presses++;
    const freed = await page.evaluate((cycleStart) => {
      const b = window.__bfsg;
      const st = window.__bfsgKb;
      const el = b.deepActive();
      const cycle = st.order.slice(cycleStart);
      return !el || !cycle.includes(el);
    }, s.cycle);
    if (freed) {
      const again = await step();
      if (again.kind === 'repeat' && again.wrapped) {
        complete = true;
        break;
      }
      continue;
    }
    trap = await page.evaluate((cycleStart) => {
      const b = window.__bfsg;
      const cycle = window.__bfsgKb.order.slice(cycleStart);
      let common: Element | null = cycle[0] ?? null;
      const containsAll = (a: Element) => cycle.every((el) => a.contains(el));
      while (common && !containsAll(common)) common = common.parentElement;
      const target = common ?? document.body;
      return {
        selector: b.cssPath(target),
        html: b.snippet(target),
        note: `keyboard trap: Tab cycles through ${cycle.length} element(s) here and Escape does not leave`,
      };
    }, s.cycle);
    trapped = true;
    break;
  }
  if (!complete && !trapped) {
    ctx.note(`keyboard: ${presses} Tab presses, end of page not reached (unreachable not checked)`);
  }

  const result = await page.evaluate(
    ({ checkUnreachable, limit }) => {
      const b = window.__bfsg;
      const st = window.__bfsgKb;
      b.resetFocus();
      const raw = (el: Element, note: string) => ({
        selector: b.cssPath(el),
        html: b.snippet(el),
        note,
      });
      const invisible: ReturnType<typeof raw>[] = [];
      for (const el of st.order) {
        const focused = st.focusedSig.get(el);
        if (focused === undefined || !el.isConnected) continue;
        if (focused === st.sig(el) && invisible.length < limit) {
          invisible.push(raw(el, 'no visible change when the element receives keyboard focus'));
        }
      }

      const all = b.interactive();
      const positive = all
        .filter((el) => (el as HTMLElement).tabIndex > 0 && b.isVisible(el))
        .slice(0, limit)
        .map((el) =>
          raw(el, `tabindex="${(el as HTMLElement).tabIndex}" changes the natural focus order`),
        );

      const unreachable: ReturnType<typeof raw>[] = [];
      if (checkUnreachable) {
        const reached = st.order;
        const COMPOSITE =
          '[role="tablist"], [role="radiogroup"], [role="listbox"], [role="menu"], [role="menubar"], [role="toolbar"], [role="grid"], [role="tree"]';
        for (const el of all) {
          if (unreachable.length >= limit) break;
          if (st.seen.has(el) || !b.isVisible(el)) continue;
          if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') {
            continue;
          }
          if (reached.some((r) => r.contains(el) || el.contains(r))) continue;
          const group = el.closest(COMPOSITE);
          if (group && reached.some((r) => group.contains(r))) continue;
          const input = el as HTMLInputElement;
          if (input.localName === 'input' && input.type === 'radio' && input.name) {
            const peers = reached.filter(
              (r) =>
                (r as HTMLInputElement).type === 'radio' &&
                (r as HTMLInputElement).name === input.name,
            );
            if (peers.length > 0) continue;
          }
          // Hidden inputs whose visible label is the real control are reached through the label.
          if (input.labels && Array.from(input.labels).some((l) => st.seen.has(l))) continue;
          // A link taken out of the Tab order on purpose (tabindex="-1") whose target is reached
          // by another link, e.g. the product image next to the product name in a cart line.
          const link = el as HTMLAnchorElement;
          if (link.localName === 'a' && link.getAttribute('tabindex') === '-1' && link.href) {
            const twin = reached.some(
              (r) => r.localName === 'a' && (r as HTMLAnchorElement).href === link.href,
            );
            if (twin) continue;
          }
          unreachable.push(raw(el, 'interactive element that keyboard focus never reaches'));
        }
      }
      const order = st.order.map((el) => b.cssPath(el));
      document.getElementById('__bfsg_no_transitions')?.remove();
      return { invisible, positive, unreachable, order };
    },
    { checkUnreachable: complete, limit: max },
  );

  if (trap) await ctx.report(makeFinding('check-keyboard-trap', '2.1.2', 'critical', trap));
  for (const f of result.unreachable) {
    await ctx.report(makeFinding('check-keyboard-unreachable', '2.1.1', 'serious', f));
  }
  for (const f of result.positive) {
    await ctx.report(makeFinding('check-focus-order', '2.4.3', 'moderate', f));
  }
  for (const f of result.invisible) {
    // Focus the element so a screenshot shows the (missing) focus indicator.
    const selector = f.selector.split(' >>> ').pop() ?? f.selector;
    await page
      .locator(selector)
      .first()
      .focus({ timeout: 1000 })
      .catch(() => {});
    await ctx.report(makeFinding('check-focus-visible', '2.4.7', 'serious', f));
  }
  await page.evaluate(() => window.__bfsg.resetFocus());
  return { complete, trapped, presses, order: result.order };
}
