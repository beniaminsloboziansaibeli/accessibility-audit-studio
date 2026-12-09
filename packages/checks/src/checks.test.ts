import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, devices } from 'playwright';
import type { Browser, BrowserContext, Page } from 'playwright';
import type { Device } from '@bfsg/core';
import { checkSkipLink } from './skip-link.js';
import { installHelpers } from './helpers.js';
import { detectLanguage } from './lang.js';
import { makeFinding } from './finding.js';
import { checksFor, runChecks } from './run-checks.js';
import type { CheckName, CheckRun } from './types.js';

const fixture = (name: string) => new URL(`../../../fixtures/checks/${name}`, import.meta.url).href;
const FAST = { motionSampleMs: 2500 } as const;

let browser: Browser;
const contexts = new Map<Device, BrowserContext>();

beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
  contexts.set('desktop', await browser.newContext({ viewport: { width: 1366, height: 768 } }));
  contexts.set('mobile', await browser.newContext({ ...devices['Pixel 7'] }));
});
afterAll(async () => {
  await browser.close();
});

async function open(device: Device, file: string): Promise<Page> {
  const page = await (contexts.get(device) as BrowserContext).newPage();
  await page.goto(fixture(file));
  return page;
}

async function check(device: Device, file: string, only?: CheckName[]): Promise<CheckRun> {
  const page = await open(device, file);
  try {
    return await runChecks(page, { device, ...FAST, ...(only ? { only } : {}) });
  } finally {
    await page.close();
  }
}

const found = (run: CheckRun) => run.findings.map((f) => `${f.rule_id} ${f.selector}`).sort();

interface Case {
  check: CheckName;
  device: Device;
  error: string;
  clean: string;
  expected: string[];
}

const CASES: Case[] = [
  {
    check: 'keyboard',
    device: 'desktop',
    error: 'keyboard-trap-error.html',
    clean: 'keyboard-trap-clean.html',
    expected: ['check-keyboard-trap #newsletter'],
  },
  {
    check: 'keyboard',
    device: 'desktop',
    error: 'keyboard-unreachable-error.html',
    clean: 'keyboard-unreachable-clean.html',
    expected: [
      'check-keyboard-unreachable #fake-button',
      'check-keyboard-unreachable #no-tab-link',
    ],
  },
  {
    check: 'keyboard',
    device: 'desktop',
    error: 'focus-order-error.html',
    clean: 'focus-order-clean.html',
    expected: ['check-focus-order #jump'],
  },
  {
    check: 'keyboard',
    device: 'desktop',
    error: 'focus-visible-error.html',
    clean: 'focus-visible-clean.html',
    expected: ['check-focus-visible #filter', 'check-focus-visible #product-link'],
  },
  {
    check: 'reflow-320',
    device: 'desktop',
    error: 'reflow-error.html',
    clean: 'reflow-clean.html',
    expected: [
      'check-reflow-320 #announcement',
      'check-reflow-320 #price',
      'check-reflow-320 #promo',
    ],
  },
  {
    check: 'zoom-200',
    device: 'desktop',
    error: 'zoom-error.html',
    clean: 'zoom-clean.html',
    expected: ['check-text-resize-200 #card-title', 'check-text-resize-200 #usp'],
  },
  {
    check: 'lang',
    device: 'desktop',
    error: 'lang-error.html',
    clean: 'lang-clean.html',
    expected: ['check-lang-mismatch html'],
  },
  {
    check: 'skip-link',
    device: 'desktop',
    error: 'skip-link-error.html',
    clean: 'skip-link-clean.html',
    expected: ['check-skip-link body'],
  },
  {
    check: 'skip-link',
    device: 'desktop',
    error: 'skip-link-broken.html',
    clean: 'skip-link-clean.html',
    expected: ['check-skip-link #skip'],
  },
  {
    check: 'autoplay',
    device: 'desktop',
    error: 'autoplay-error.html',
    clean: 'autoplay-clean.html',
    expected: [
      'check-autoplay-media #jingle',
      'check-autoplay-motion #bg-video',
      'check-autoplay-motion #hero',
    ],
  },
  {
    check: 'target-size',
    device: 'mobile',
    error: 'target-size-error.html',
    clean: 'target-size-clean.html',
    expected: ['check-target-size #minus', 'check-target-size #plus'],
  },
];

describe('each check on its fixtures', () => {
  for (const c of CASES) {
    it(`${c.check}: finds the known error in ${c.error}`, async () => {
      const run = await check(c.device, c.error, [c.check]);
      expect(run.errors).toEqual([]);
      expect(found(run)).toEqual(c.expected);
    });
    it(`${c.check}: nothing on ${c.clean}`, async () => {
      const run = await check(c.device, c.clean, [c.check]);
      expect(run.errors).toEqual([]);
      expect(found(run)).toEqual([]);
    });
  }
});

describe('clean fixtures with every check', () => {
  const cleanPages = [...new Set(CASES.map((c) => c.clean))];
  for (const device of ['desktop', 'mobile'] as const) {
    it(`no false alarms on ${device}`, async () => {
      for (const file of cleanPages) {
        const run = await check(device, file);
        expect(run.errors, file).toEqual([]);
        expect(found(run), file).toEqual([]);
        expect(run.ran).toEqual(checksFor({ device }));
      }
    }, 120_000);
  }
});

describe('details', () => {
  it('ignores links hidden in a collapsed menu at 200% zoom (Storefront)', async () => {
    const run = await check('desktop', 'zoom-collapsed-menu.html', ['zoom-200']);
    expect(run.errors).toEqual([]);
    expect(found(run)).toEqual([]);
  });

  it('records WCAG SC, EN 301 549 clause, impact and a note', async () => {
    const run = await check('desktop', 'keyboard-trap-error.html', ['keyboard']);
    expect(run.findings[0]).toMatchObject({
      rule_id: 'check-keyboard-trap',
      wcag_sc: '2.1.2',
      en301549_clause: '9.2.1.2',
      impact: 'critical',
      recommended: false,
    });
    expect(run.findings[0]?.html_snippet).toMatch(/^<!-- bfsg: keyboard trap/);
  });

  it('marks target size (WCAG 2.2) as recommended, without an EN clause', async () => {
    const run = await check('mobile', 'target-size-error.html', ['target-size']);
    expect(run.findings[0]).toMatchObject({
      wcag_sc: '2.5.8',
      en301549_clause: null,
      recommended: true,
    });
  });

  it('records the focus order', async () => {
    const run = await check('desktop', 'focus-order-error.html', ['keyboard']);
    // tabindex="3" comes first, then the natural order.
    expect(run.focusOrder).toEqual([
      '#jump',
      'html > body > main > button:nth-of-type(1)',
      'html > body > main > button:nth-of-type(3)',
    ]);
  });

  it('calls onFinding while the page is still at 320 px', async () => {
    const page = await open('desktop', 'reflow-error.html');
    const widths: number[] = [];
    await runChecks(page, {
      device: 'desktop',
      only: ['reflow-320'],
      onFinding: async () => {
        widths.push(page.viewportSize()?.width ?? 0);
      },
    });
    expect(widths).toEqual([320, 320, 320]);
    expect(page.viewportSize()?.width).toBe(1366);
    await page.close();
  });

  it('skip link on the clean page works', async () => {
    const page = await open('desktop', 'skip-link-clean.html');
    await installHelpers(page);
    const state = await checkSkipLink({
      page,
      options: { device: 'desktop' },
      report: async () => {},
      note: () => {},
    });
    expect(state).toBe('ok');
    await page.close();
  });

  it('accepts "skip to content" as the second of two leading skip links (Storefront)', async () => {
    const page = await open('desktop', 'skip-link-two-links.html');
    await installHelpers(page);
    const reported: string[] = [];
    const state = await checkSkipLink({
      page,
      options: { device: 'desktop' },
      report: async (f) => {
        reported.push(f.html_snippet);
      },
      note: () => {},
    });
    expect(reported).toEqual([]);
    expect(state).toBe('ok');
    await page.close();
  });

  it('only runs the checks that apply to the device', () => {
    expect(checksFor({ device: 'mobile' })).toEqual(['lang', 'target-size', 'autoplay']);
    expect(checksFor({ device: 'desktop' })).not.toContain('target-size');
  });
});

describe('detectLanguage', () => {
  const de =
    'Willkommen in unserem Shop für nachhaltige Mode. Hier finden Sie hochwertige Leinenhemden, Hosen aus Bio-Baumwolle und Accessoires für jeden Tag. Der Versand innerhalb Deutschlands ist kostenlos, und Sie können jede Bestellung innerhalb von dreißig Tagen zurückgeben.';
  const en =
    'Welcome to our shop for sustainable fashion. Here you will find high quality linen shirts, trousers made of organic cotton and accessories for every day. Shipping within the European Union is free, and you can return any order within thirty days of delivery.';

  it('detects German and English', () => {
    expect(detectLanguage(de)).toBe('de');
    expect(detectLanguage(en)).toBe('en');
  });

  it('does not guess on short text', () => {
    expect(detectLanguage('Warenkorb · Kasse · Konto')).toBeNull();
  });
});

describe('makeFinding', () => {
  it('rejects an SC that is not in core/wcag.ts', () => {
    expect(() =>
      makeFinding('check-x', '9.9.9', 'minor', { selector: 'a', html: '', note: '' }),
    ).toThrow();
  });
});
