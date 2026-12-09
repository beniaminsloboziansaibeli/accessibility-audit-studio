/** Puts one product in the cart before the cart page is scanned. No order is ever placed. */
import type { Page } from 'playwright';

const ADD_TO_CART = [
  'form[action*="/cart/add"] [type="submit"]',
  'form[action*="/cart/add"] button[name="add"]',
  'form.cart button.single_add_to_cart_button:not(.disabled)',
  'form[action*="/checkout/line-item/add"] .btn-buy',
];

/** Clicks the add-to-cart button on the current product page. Returns whether it worked. */
export async function addCurrentProductToCart(page: Page): Promise<boolean> {
  await chooseFirstVariation(page);
  for (const selector of ADD_TO_CART) {
    const button = page.locator(selector).first();
    try {
      if (!(await button.isVisible({ timeout: 300 })) || !(await button.isEnabled())) continue;
      await Promise.all([
        page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {}),
        button.click({ timeout: 5000 }),
      ]);
      await page.waitForTimeout(1000);
      return true;
    } catch {
      // try the next selector
    }
  }
  return false;
}

/**
 * WooCommerce variable products keep the button disabled until every attribute is chosen
 * (Shopify and Shopware preselect a variant). Picks the first real option of each select.
 */
async function chooseFirstVariation(page: Page): Promise<void> {
  const selects = page.locator('form.variations_form select');
  const count = await selects.count().catch(() => 0);
  for (let i = 0; i < count; i++) {
    const select = selects.nth(i);
    try {
      const value = await select.evaluate((el) => {
        const options = [...(el as HTMLSelectElement).options];
        return options.find((o) => o.value !== '' && !o.disabled)?.value ?? null;
      });
      if (value !== null) await select.selectOption(value, { timeout: 2000 });
    } catch {
      // leave it; the add-to-cart button stays disabled and the next selector is tried
    }
  }
  if (count > 0) await page.waitForTimeout(500);
}
