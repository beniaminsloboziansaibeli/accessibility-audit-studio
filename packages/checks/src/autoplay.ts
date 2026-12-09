/**
 * autoplay:
 * - WCAG 1.4.2: audio that plays automatically for more than 3 s needs a way to stop it.
 * - WCAG 2.2.2: video, carousels, tickers and animations that start by themselves and move
 *   for more than 5 s need a pause/stop control.
 * Movement is observed, not guessed: candidates are sampled every 250 ms for ~6 s.
 */
import { makeFinding } from './finding.js';
import type { CheckContext } from './types.js';

interface AutoplayRaw {
  rule: 'media' | 'motion';
  selector: string;
  html: string;
  note: string;
}

export async function checkAutoplay(ctx: CheckContext): Promise<number> {
  const sampleMs = ctx.options.motionSampleMs ?? 6000;
  const raw = await ctx.page.evaluate(async (windowMs) => {
    const b = window.__bfsg;
    const PAUSE = /paus|\bstopp?\b|anhalt|\bplay\b|abspiel|wiedergabe|arr[eê]t|detener|ferma/i;
    const PAUSE_CLASS = /pause|autoplay|\bstop/i;
    const CAROUSEL =
      /carousel|slider|slideshow|swiper|slick|splide|glide|flickity|marquee|ticker|announcement|rotat/i;
    const out: AutoplayRaw[] = [];

    // The control must belong to this carousel: look in it and up to 3 wrappers, but never
    // in <main>/<body>, where another carousel's pause button would count by mistake.
    const hasPauseControl = (el: Element): boolean => {
      let scope: Element | null = el;
      for (
        let depth = 0;
        scope && depth < 4 && !scope.matches('body, html, main, [role="main"]');
        depth++
      ) {
        const controls = scope.querySelectorAll(
          'button, [role="button"], input[type="button"], input[type="checkbox"], a[href]',
        );
        for (const c of Array.from(controls)) {
          if (PAUSE.test(b.name(c)) || PAUSE_CLASS.test(c.className.toString())) return true;
        }
        scope = scope.parentElement;
      }
      return false;
    };

    // 1. <video>/<audio> that play by themselves.
    for (const media of Array.from(document.querySelectorAll('video, audio'))) {
      const m = media as HTMLMediaElement;
      if (!(m.autoplay || !m.paused)) continue;
      if (m.controls || hasPauseControl(m)) continue;
      const short = Number.isFinite(m.duration) && m.duration > 0 && !m.loop;
      const audible = !m.muted && m.volume > 0 && (m.localName === 'audio' || m.autoplay);
      if (audible && m.localName === 'audio' && !(short && m.duration <= 3)) {
        out.push({
          rule: 'media',
          selector: b.cssPath(m),
          html: b.snippet(m),
          note: 'audio plays automatically with no control to pause or stop it',
        });
      } else if (m.localName === 'video' && b.isVisible(m) && !(short && m.duration <= 5)) {
        out.push({
          rule: audible ? 'media' : 'motion',
          selector: b.cssPath(m),
          html: b.snippet(m),
          note: audible
            ? 'video with sound plays automatically with no control to pause or stop it'
            : 'video plays automatically for more than 5 s with no pause control',
        });
      }
    }

    // 2. Carousels, tickers and long CSS animations.
    const candidates = Array.from(document.querySelectorAll('body *')).filter((el) => {
      if (el.closest('video, audio')) return false;
      const label = `${el.localName} ${el.id} ${el.className.toString()} ${
        el.getAttribute('aria-roledescription') ?? ''
      }`;
      return (CAROUSEL.test(label) || el.localName === 'marquee') && b.isVisible(el);
    });
    const animated = new Set<Element>();
    for (const anim of document.getAnimations()) {
      const effect = anim.effect as KeyframeEffect | null;
      const target = effect?.target;
      if (!target || anim.playState !== 'running') continue;
      const timing = effect.getComputedTiming();
      const total = Number(timing.endTime ?? 0);
      if (total <= 5000 && Number.isFinite(total)) continue;
      const rect = target.getBoundingClientRect();
      if (rect.width * rect.height < 1024 || !b.isVisible(target)) continue;
      const content = (target as HTMLElement).innerText?.trim() || target.querySelector('img');
      if (content) animated.add(target);
    }

    const nodesOf = (el: Element): Element[] => {
      const nodes: Element[] = [];
      for (const child of Array.from(el.children).slice(0, 20)) {
        nodes.push(child, ...Array.from(child.children).slice(0, 20));
      }
      return nodes.slice(0, 60);
    };
    /**
     * What a slide change looks like: children move sideways by a quarter of the box or
     * more, another child comes into view, aria-hidden / aria-current move. Class changes
     * and the one-off "reveal on scroll" animations of themes such as Dawn (a short
     * slide-up and fade-in) do not count.
     */
    const signature = (el: Element): { slides: string; shown: boolean[] } => {
      const box = el.getBoundingClientRect();
      const step = Math.max(20, box.width / 4);
      const parts = [String(Math.round(el.scrollLeft / step))];
      const shown: boolean[] = [];
      for (const n of nodesOf(el)) {
        const r = n.getBoundingClientRect();
        const overlap = Math.min(r.right, box.right) - Math.max(r.left, box.left);
        const inView = r.width > 0 && overlap >= r.width / 2;
        parts.push(
          `${Math.round((r.left - box.left) / step)}|${inView}|${n.getAttribute('aria-hidden')}|${n.getAttribute('aria-current')}`,
        );
        shown.push(Number(getComputedStyle(n).opacity) > 0.5);
      }
      return { slides: parts.join(';'), shown };
    };
    /** Crossfade: at the same time one child fades in and another fades out. */
    const crossfade = (a: boolean[], b2: boolean[]): boolean =>
      a.some((v, i) => v && b2[i] === false) && a.some((v, i) => !v && b2[i] === true);

    if (candidates.length > 0) {
      // Back to the top, and let reveal animations started by earlier scrolling finish.
      window.scrollTo(0, 0);
      await new Promise((resolve) => setTimeout(resolve, 800));
      const last = candidates.map(signature);
      const changes = candidates.map(() => 0);
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const timer = setInterval(() => {
          candidates.forEach((el, i) => {
            const now = signature(el);
            const before = last[i];
            if (before && (now.slides !== before.slides || crossfade(before.shown, now.shown))) {
              changes[i] = (changes[i] ?? 0) + 1;
            }
            last[i] = now;
          });
          if (performance.now() - start >= windowMs) {
            clearInterval(timer);
            resolve();
          }
        }, 250);
      });
      const moving = candidates.filter((_, i) => (changes[i] ?? 0) > 0);
      for (const el of moving) {
        if (moving.some((other) => other !== el && other.contains(el))) continue;
        if (hasPauseControl(el)) continue;
        out.push({
          rule: 'motion',
          selector: b.cssPath(el),
          html: b.snippet(el),
          note: 'carousel or ticker moves by itself with no pause control',
        });
      }
    }
    for (const el of animated) {
      if (out.some((f) => document.querySelector(f.selector)?.contains(el))) continue;
      if (hasPauseControl(el)) continue;
      out.push({
        rule: 'motion',
        selector: b.cssPath(el),
        html: b.snippet(el),
        note: 'animation runs for more than 5 s with no pause control',
      });
    }
    return out;
  }, sampleMs);

  for (const f of raw) {
    await ctx.report(
      f.rule === 'media'
        ? makeFinding('check-autoplay-media', '1.4.2', 'serious', f)
        : makeFinding('check-autoplay-motion', '2.2.2', 'serious', f),
    );
  }
  return raw.length;
}
