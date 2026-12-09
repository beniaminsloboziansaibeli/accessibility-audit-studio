/**
 * Closes cookie banners, choosing "reject" / "only necessary" wherever possible.
 * Playwright CSS selectors pierce open shadow roots (Usercentrics).
 */
import type { Page } from 'playwright';

interface BannerButton {
  name: string;
  selector: string;
}

/** Known consent tools, reject buttons first. */
export const KNOWN_BANNER_BUTTONS: readonly BannerButton[] = [
  { name: 'Shopify consent (reject)', selector: '#shopify-pc__banner__btn-decline' },
  { name: 'Cookiebot (reject)', selector: '#CybotCookiebotDialogBodyButtonDecline' },
  { name: 'Usercentrics (reject)', selector: '[data-testid="uc-deny-all-button"]' },
  { name: 'Borlabs (only essential)', selector: '._brlbs-refuse-btn, [data-cookie-refuse]' },
  { name: 'OneTrust (reject)', selector: '#onetrust-reject-all-handler' },
  { name: 'Complianz (deny)', selector: '.cmplz-btn.cmplz-deny' },
  { name: 'CookieYes (reject)', selector: '.cky-btn-reject' },
  {
    name: 'Shopware cookie bar (only technically necessary)',
    selector: '.cookie-permission-container .js-cookie-permission-button button',
  },
];

/** Button texts that reject or keep only necessary cookies (DE/EN). */
const REJECT_TEXT =
  /^(?:alle ablehnen|ablehnen|nur notwendige(?: cookies)?(?: akzeptieren| zulassen)?|nur essenzielle(?: cookies)?(?: akzeptieren)?|nur technisch notwendige(?: cookies)?|reject all|reject|decline|only necessary(?: cookies)?|necessary only)$/i;

export interface BannerResult {
  closed: boolean;
  /** For scan_run.cookie_banner, e.g. "closed: Cookiebot (reject)". */
  description: string;
}

async function clickIfVisible(page: Page, selector: string): Promise<boolean> {
  const button = page.locator(selector).first();
  try {
    if (!(await button.isVisible({ timeout: 300 }))) return false;
    await button.click({ timeout: 3000 });
    await page.waitForTimeout(500);
    return true;
  } catch {
    return false;
  }
}

export async function closeCookieBanner(
  page: Page,
  customSelector?: string | null,
): Promise<BannerResult> {
  if (customSelector) {
    if (await clickIfVisible(page, customSelector)) {
      return { closed: true, description: `closed: project selector ${customSelector}` };
    }
  }
  for (const { name, selector } of KNOWN_BANNER_BUTTONS) {
    if (await clickIfVisible(page, selector))
      return { closed: true, description: `closed: ${name}` };
  }
  const byText = page.getByRole('button', { name: REJECT_TEXT }).first();
  try {
    if (await byText.isVisible({ timeout: 300 })) {
      const label = (await byText.innerText()).trim();
      await byText.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      return { closed: true, description: `closed: button "${label}"` };
    }
  } catch {
    // fall through
  }
  return {
    closed: false,
    description: customSelector
      ? `not closed: project selector ${customSelector} not found, no known banner`
      : 'no cookie banner found',
  };
}
