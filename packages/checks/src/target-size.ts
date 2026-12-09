/**
 * target-size (WCAG 2.2 SC 2.5.8, "recommended"): pointer targets of at least 24×24 px,
 * or enough spacing that a 24 px circle around each small target touches no other target.
 * Exceptions handled: links inside a sentence, checkboxes/radios with a label.
 */
import { makeFinding } from './finding.js';
import type { CheckContext } from './types.js';

export async function checkTargetSize(ctx: CheckContext): Promise<number> {
  const max = ctx.options.maxPerRule ?? 25;
  const raw = await ctx.page.evaluate((limit) => {
    const b = window.__bfsg;
    const targets = b.interactive().filter((el) => {
      if (!b.isVisible(el)) return false;
      if ((el as HTMLButtonElement).disabled) return false;
      if (el.localName === 'input') {
        const input = el as HTMLInputElement;
        if (
          (input.type === 'checkbox' || input.type === 'radio') &&
          input.labels &&
          input.labels.length > 0
        ) {
          return false;
        }
      }
      return true;
    });
    // Exception "inline": a link that is part of a sentence.
    const inSentence = (el: Element): boolean => {
      if (getComputedStyle(el).display !== 'inline') return false;
      const parent = el.parentElement;
      if (!parent) return false;
      const own = Array.from(parent.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join('')
        .trim();
      return own.length >= 10;
    };
    const rects = targets.map((el) => el.getBoundingClientRect());
    const zero = new DOMRect();
    const out: { selector: string; html: string; note: string }[] = [];
    targets.forEach((el, i) => {
      const r = rects[i] ?? zero;
      if (r.width >= 24 && r.height >= 24) return;
      if (inSentence(el)) return;
      // Nested targets (a button inside a link) count as one.
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const crowded = targets.some((other, j) => {
        if (j === i || other.contains(el) || el.contains(other)) return false;
        const o = rects[j] ?? zero;
        // Distance from our center to the other target's box.
        const dx = Math.max(o.left - cx, 0, cx - o.right);
        const dy = Math.max(o.top - cy, 0, cy - o.bottom);
        if (Math.hypot(dx, dy) < 12) return true;
        // Two small targets: their 24 px circles must not overlap.
        if (o.width < 24 || o.height < 24) {
          const ox = o.left + o.width / 2;
          const oy = o.top + o.height / 2;
          return Math.hypot(ox - cx, oy - cy) < 24;
        }
        return false;
      });
      if (!crowded || out.length >= limit) return;
      out.push({
        selector: b.cssPath(el),
        html: b.snippet(el),
        note: `target ${Math.round(r.width)}×${Math.round(r.height)} px, below 24×24 and too close to another target`,
      });
    });
    return out;
  }, max);
  for (const f of raw) {
    await ctx.report(makeFinding('check-target-size', '2.5.8', 'minor', f));
  }
  return raw.length;
}
