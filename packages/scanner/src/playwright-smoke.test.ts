import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Browser } from 'playwright';

const fixture = new URL('../../../fixtures/hello.html', import.meta.url).href;

describe('Playwright smoke test', () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });

  afterAll(async () => {
    await browser?.close();
  });

  it('opens fixtures/hello.html headless and reads the title', async () => {
    const page = await browser.newPage();
    await page.goto(fixture);
    expect(await page.title()).toBe('BFSG Studio fixture: hello');
  });
});
