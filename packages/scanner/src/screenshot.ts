/**
 * Screenshot of one element with a red outline and some surrounding context.
 * The outline is a fixed overlay, so overflow:hidden parents cannot clip it.
 */
import type { Page } from 'playwright';

const OVERLAY_ID = '__bfsg_highlight';
const PADDING = 60;

/** Last step of a shadow DOM path; Playwright CSS pierces open shadow roots. */
function locatorSelector(selector: string): string {
  return selector.split(' >>> ').pop() ?? selector;
}

export async function captureElement(page: Page, selector: string, path: string): Promise<boolean> {
  const element = page.locator(locatorSelector(selector)).first();
  try {
    if ((await element.count()) === 0) return false;
    await element.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
    const box = await element.boundingBox();
    const viewport = page.viewportSize();
    if (!box || !viewport || box.width < 1 || box.height < 1) return false;

    await page.evaluate(
      ({ id, x, y, width, height }) => {
        const overlay = document.createElement('div');
        overlay.id = id;
        Object.assign(overlay.style, {
          position: 'fixed',
          left: `${x - 4}px`,
          top: `${y - 4}px`,
          width: `${width + 8}px`,
          height: `${height + 8}px`,
          border: '4px solid #e00000',
          boxSizing: 'border-box',
          zIndex: '2147483647',
          pointerEvents: 'none',
        });
        document.documentElement.appendChild(overlay);
      },
      { id: OVERLAY_ID, ...box },
    );

    const x = Math.max(0, Math.floor(box.x - PADDING));
    const y = Math.max(0, Math.floor(box.y - PADDING));
    const right = Math.min(viewport.width, Math.ceil(box.x + box.width + PADDING));
    const bottom = Math.min(viewport.height, Math.ceil(box.y + box.height + PADDING));
    if (right <= x || bottom <= y) return false;
    await page.screenshot({ path, clip: { x, y, width: right - x, height: bottom - y } });
    return true;
  } catch {
    return false;
  } finally {
    await page.evaluate((id) => document.getElementById(id)?.remove(), OVERLAY_ID).catch(() => {});
  }
}
