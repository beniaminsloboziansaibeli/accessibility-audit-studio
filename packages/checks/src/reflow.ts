/**
 * reflow-320 (WCAG 1.4.10) and zoom-200 (WCAG 1.4.4), desktop:
 * - reflow-320: at 320 CSS px width the page must not scroll horizontally, and no text may be
 *   cut off (by the viewport or by an overflow:hidden box).
 * - zoom-200: browser zoom at 200% gives the same CSS layout as a viewport of half the size
 *   (683×384 for 1366×768). Text that is cut off or overlaps other text there is reported.
 * Problems that already exist at 100% are not reported again (baseline), so only what the
 * narrow layout breaks is counted.
 */
import type { Page } from 'playwright';
import { makeFinding } from './finding.js';
import type { RawFinding } from './finding.js';
import type { CheckContext } from './types.js';

interface LayoutIssues {
  scroll: { width: number; client: number; culprits: RawFinding[] } | null;
  clipped: RawFinding[];
  overlaps: RawFinding[];
}

interface LayoutState {
  ids: WeakMap<Element, number>;
  next: number;
  baseClipped: Set<number>;
  baseOverlaps: Set<string>;
  analyze: (baseline: boolean, limit: number) => LayoutIssues;
}

declare global {
  interface Window {
    __bfsgLayout: LayoutState;
  }
}

async function installLayout(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (window.__bfsgLayout) return;
    const b = window.__bfsg;
    const state: LayoutState = {
      ids: new WeakMap(),
      next: 1,
      baseClipped: new Set(),
      baseOverlaps: new Set(),
      analyze: () => ({ scroll: null, clipped: [], overlaps: [] }),
    };
    const id = (el: Element): number => {
      let n = state.ids.get(el);
      if (n === undefined) {
        n = state.next++;
        state.ids.set(el, n);
      }
      return n;
    };
    const raw = (el: Element, note: string): RawFinding => ({
      selector: b.cssPath(el),
      html: b.snippet(el),
      note,
    });

    /** Text rectangles per element that has its own visible text. */
    const textRects = (): Map<Element, DOMRect[]> => {
      const map = new Map<Element, DOMRect[]>();
      const visible = new Map<Element, boolean>();
      const range = document.createRange();
      for (const node of b.textNodes(document.body, 4000)) {
        const parent = node.parentElement;
        if (!parent) continue;
        let ok = visible.get(parent);
        if (ok === undefined) {
          // Not b.isVisible: text pushed completely out of its box must still count, and
          // aria-hidden does not matter here (reflow is about what is seen). Carousel slides
          // that are not shown are handled by the rules below.
          const r = parent.getBoundingClientRect();
          ok =
            parent.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
            r.width > 2 &&
            r.height > 2;
          visible.set(parent, ok);
        }
        if (!ok) continue;
        range.selectNodeContents(node);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
        if (rects.length > 0) map.set(parent, [...(map.get(parent) ?? []), ...rects]);
      }
      return map;
    };

    const inFixed = (el: Element): boolean => {
      for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
        if (getComputedStyle(a).position === 'fixed') return true;
      }
      return false;
    };

    /**
     * The part of each text rectangle that is not clipped away by overflow:hidden/clip
     * ancestors. Links in a collapsed menu (e.g. Storefront's handheld menu with
     * max-height: 0) are laid out but not shown, so they cannot overlap anything.
     */
    const shownPart = (el: Element, rects: DOMRect[]): DOMRect[] => {
      let out = rects.map((r) => new DOMRect(r.x, r.y, r.width, r.height));
      for (
        let a: Element | null = el.parentElement;
        a && a !== document.body;
        a = a.parentElement
      ) {
        const s = getComputedStyle(a);
        const hideX = s.overflowX !== 'visible';
        const hideY = s.overflowY !== 'visible';
        if (!hideX && !hideY) continue;
        const box = a.getBoundingClientRect();
        out = out
          .map((r) => {
            const left = hideX ? Math.max(r.left, box.left) : r.left;
            const right = hideX ? Math.min(r.right, box.right) : r.right;
            const top = hideY ? Math.max(r.top, box.top) : r.top;
            const bottom = hideY ? Math.min(r.bottom, box.bottom) : r.bottom;
            return new DOMRect(left, top, right - left, bottom - top);
          })
          .filter((r) => r.width > 1 && r.height > 1);
        if (out.length === 0) break;
      }
      return out;
    };

    state.analyze = (baseline: boolean, limit: number): LayoutIssues => {
      const doc = document.documentElement;
      const vw = doc.clientWidth;
      const texts = textRects();

      // Text cut off by an overflow:hidden/clip ancestor or by the viewport edge.
      const clipped = new Map<Element, string>();
      for (const [el, rects] of texts) {
        let cut: { by: Element; note: string } | null = null;
        // True when a scroll container or an intentional clip (ellipsis, line clamp,
        // visually hidden, a hidden carousel slide) holds the text: it is not lost.
        let contained = false;
        for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
          const s = getComputedStyle(a);
          const scrollX = s.overflowX === 'auto' || s.overflowX === 'scroll';
          const scrollY = s.overflowY === 'auto' || s.overflowY === 'scroll';
          if (scrollX && scrollY) {
            contained = true;
            break;
          }
          const hideX = s.overflowX === 'hidden' || s.overflowX === 'clip';
          const hideY = s.overflowY === 'hidden' || s.overflowY === 'clip';
          if (!hideX && !hideY) continue;
          const box = a.getBoundingClientRect();
          if (
            s.textOverflow === 'ellipsis' ||
            s.getPropertyValue('-webkit-line-clamp') !== 'none' ||
            box.width <= 4 ||
            box.height <= 4 ||
            s.clip !== 'auto' ||
            s.clipPath !== 'none'
          ) {
            contained = true;
            break;
          }
          const outY = rects.some((r) => r.bottom > box.bottom + 2 || r.top < box.top - 2);
          // Completely beside the box: a carousel slide that is not shown right now. Its
          // width is the carousel's business, but text too tall for the box is cut when the
          // slide comes into view (timing-independent: the slide may be off-screen now).
          if (rects.every((r) => r.right <= box.left + 1 || r.left >= box.right - 1)) {
            if (hideY && !scrollY && outY) {
              cut = { by: a, note: 'text is cut off by a box with overflow hidden' };
            } else {
              contained = true;
            }
            break;
          }
          const outX = rects.some((r) => r.right > box.right + 2 || r.left < box.left - 2);
          if ((hideX && !scrollX && outX) || (hideY && !scrollY && outY)) {
            cut = { by: a, note: 'text is cut off by a box with overflow hidden' };
            break;
          }
        }
        if (contained) continue;
        // Fixed badges and tabs that slide in on hover (e.g. the hCaptcha badge Shopify adds)
        // sit partly outside the viewport by design: not content lost by reflow.
        if (!cut && inFixed(el)) continue;
        if (!cut && rects.some((r) => r.left + window.scrollX < -2)) {
          cut = { by: el, note: 'text is pushed out of the page on the left' };
        }
        if (!cut && doc.scrollWidth <= vw + 1 && rects.some((r) => r.right > vw + 2)) {
          cut = {
            by: el,
            note: 'text runs past the right edge of the viewport and cannot be scrolled to',
          };
        }
        if (cut && !clipped.has(cut.by)) clipped.set(cut.by, cut.note);
      }

      // Text of one element drawn over the text of another.
      const overlaps: { a: Element; b: Element }[] = [];
      const boxes = Array.from(texts.entries())
        .slice(0, 600)
        .map(([el, rects]) => ({ el, rects: shownPart(el, rects) }))
        .filter((x) => x.rects.length > 0);
      for (const [i, x] of boxes.entries()) {
        for (const y of boxes.slice(i + 1)) {
          if (x.el.contains(y.el) || y.el.contains(x.el)) continue;
          const hit = x.rects.some((r) =>
            y.rects.some((q) => {
              const w = Math.min(r.right, q.right) - Math.max(r.left, q.left);
              const h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
              if (w <= 0 || h <= 0) return false;
              return w * h > 0.3 * Math.min(r.width * r.height, q.width * q.height);
            }),
          );
          if (hit) overlaps.push({ a: x.el, b: y.el });
        }
      }

      if (baseline) {
        state.baseClipped = new Set(Array.from(clipped.keys()).map(id));
        state.baseOverlaps = new Set(overlaps.map((o) => `${id(o.a)}|${id(o.b)}`));
        return { scroll: null, clipped: [], overlaps: [] };
      }

      let scroll: LayoutIssues['scroll'] = null;
      if (doc.scrollWidth > vw + 1) {
        const culprits: RawFinding[] = [];
        const fits = (el: Element | null) =>
          !el || el === document.body || el.getBoundingClientRect().right <= vw + 1;
        for (const el of Array.from(document.querySelectorAll('body *'))) {
          if (culprits.length >= 5) break;
          const rect = el.getBoundingClientRect();
          if (rect.right <= vw + 1 || !fits(el.parentElement)) continue;
          if (getComputedStyle(el).position === 'fixed' || !b.isVisible(el)) continue;
          let inScroller = false;
          for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
            const ox = getComputedStyle(a).overflowX;
            if (ox !== 'visible') {
              inScroller = true;
              break;
            }
          }
          if (inScroller) continue;
          culprits.push(
            raw(
              el,
              `page scrolls horizontally at ${vw} px: this element is ${Math.round(rect.right)} px wide`,
            ),
          );
        }
        if (culprits.length === 0) {
          culprits.push(
            raw(doc, `page scrolls horizontally at ${vw} px (${doc.scrollWidth} px wide)`),
          );
        }
        scroll = { width: doc.scrollWidth, client: vw, culprits };
      }
      return {
        scroll,
        clipped: Array.from(clipped.entries())
          .filter(([el]) => !state.baseClipped.has(id(el)))
          .slice(0, limit)
          .map(([el, note]) => raw(el, note)),
        overlaps: overlaps
          .filter((o) => !state.baseOverlaps.has(`${id(o.a)}|${id(o.b)}`))
          .slice(0, limit)
          .map((o) => raw(o.a, `text overlaps the text of ${b.cssPath(o.b)}`)),
      };
    };
    window.__bfsgLayout = state;
  });
}

async function settle(page: Page, ms: number): Promise<void> {
  await page.waitForTimeout(ms);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/** Runs fn at a temporary viewport size and restores the original one afterwards. */
async function atViewport<T>(
  page: Page,
  size: { width: number; height: number },
  fn: () => Promise<T>,
): Promise<T> {
  const original = page.viewportSize();
  if (!original) throw new Error('reflow checks need a fixed viewport');
  await page.setViewportSize(size);
  await settle(page, 500);
  try {
    return await fn();
  } finally {
    await page.setViewportSize(original);
    await settle(page, 300);
  }
}

async function baseline(page: Page, limit: number): Promise<void> {
  await installLayout(page);
  await page.evaluate((l) => window.__bfsgLayout.analyze(true, l), limit);
}

export async function checkReflow320(ctx: CheckContext): Promise<number> {
  const limit = ctx.options.maxPerRule ?? 25;
  await baseline(ctx.page, limit);
  return atViewport(ctx.page, { width: 320, height: 640 }, async () => {
    await ctx.page.evaluate(() => window.scrollTo(0, 0));
    const issues = await ctx.page.evaluate((l) => window.__bfsgLayout.analyze(false, l), limit);
    const raws = [...(issues.scroll?.culprits ?? []), ...issues.clipped];
    for (const f of raws) {
      await ctx.report(makeFinding('check-reflow-320', '1.4.10', 'serious', f));
    }
    return raws.length;
  });
}

export async function checkZoom200(ctx: CheckContext): Promise<number> {
  const limit = ctx.options.maxPerRule ?? 25;
  const original = ctx.page.viewportSize();
  if (!original) throw new Error('zoom check needs a fixed viewport');
  await baseline(ctx.page, limit);
  const size = { width: Math.round(original.width / 2), height: Math.round(original.height / 2) };
  return atViewport(ctx.page, size, async () => {
    await ctx.page.evaluate(() => window.scrollTo(0, 0));
    const issues = await ctx.page.evaluate((l) => window.__bfsgLayout.analyze(false, l), limit);
    const raws = [...issues.clipped, ...issues.overlaps];
    for (const f of raws) {
      await ctx.report(makeFinding('check-text-resize-200', '1.4.4', 'serious', f));
    }
    return raws.length;
  });
}
