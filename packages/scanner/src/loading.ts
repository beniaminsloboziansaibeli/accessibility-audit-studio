/**
 * Waits until client-rendered blocks have finished loading. WooCommerce's cart and checkout
 * blocks show skeleton placeholders for several seconds after `load`; scanning them then
 * reports the placeholders and misses the real controls (and the keyboard check sees the
 * controls replaced mid-walk).
 */
import type { Page } from 'playwright';

export const LOADING_SELECTOR = [
  '.wc-block-components-skeleton',
  '.wc-block-components-skeleton__element',
  '.wc-block-components-loading-mask',
  '[aria-busy="true"]',
].join(', ');

/**
 * Scrolls through the page and back to the top, then waits for finite CSS animations and
 * transitions to end. Themes such as Dawn fade sections in only once they scroll into view
 * ("scroll-trigger"); axe would otherwise measure the contrast of half-transparent text and
 * report it as a failure. Infinite animations (marquees, spinners) are not waited for.
 */
export async function revealOnScroll(page: Page, timeoutMs = 5000): Promise<void> {
  // Each step waits in Playwright, not inside one page script, so the browser renders
  // frames and delivers IntersectionObserver callbacks between the scroll positions.
  const started = Date.now();
  try {
    const { height, step } = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      step: Math.max(200, Math.floor(window.innerHeight * 0.8)),
    }));
    for (let y = step; y < height && Date.now() - started < timeoutMs / 2; y += step) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(100);
    }
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.evaluate(
      async (budget) => {
        const finite = document
          .getAnimations()
          .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity));
        await Promise.race([
          Promise.allSettled(finite.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, budget)),
        ]);
      },
      Math.max(500, timeoutMs - (Date.now() - started)),
    );
  } catch {
    // A page that navigates away or blocks scripts is scanned as it is.
  }
}

/** True if the page finished loading within `timeoutMs`; false if placeholders remain. */
export async function waitForClientRender(page: Page, timeoutMs = 15_000): Promise<boolean> {
  try {
    await page.waitForFunction(
      (selector) => document.querySelector(selector) === null,
      LOADING_SELECTOR,
      { timeout: timeoutMs, polling: 250 },
    );
    return true;
  } catch {
    return false;
  }
}
