/**
 * Scanner (T03): runs axe-core on every page, on desktop and mobile, with screenshots
 * and fingerprints. Pure data in, data out; the CLI stores the results.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { runChecks } from '@bfsg/checks';
import type { CheckFinding } from '@bfsg/checks';
import { findingFingerprint } from '@bfsg/core';
import type { Device, Impact, TemplateType } from '@bfsg/core';
import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { revealOnScroll, waitForClientRender } from './loading.js';
import { runAxe } from './axe.js';
import type { AxeNodeFinding } from './axe.js';
import { addCurrentProductToCart } from './cart.js';
import { closeCookieBanner } from './cookie-banner.js';
import { contextOptions } from './devices.js';
import { captureElement } from './screenshot.js';
import { NavigationThrottle } from './throttle.js';

export const DEFAULT_USER_AGENT_SUFFIX = 'BFSGStudioBot/0.1';
/** Version of our own checks, stored in scan_run.tool_versions. Bump when a check changes. */
export const CHECKS_VERSION = '0.1.0';

export interface ScanPage {
  id: number;
  url: string;
  template_type: TemplateType;
}

export interface ScanOptions {
  pages: readonly ScanPage[];
  devices: readonly Device[];
  /** Folder for this device's screenshots. */
  outDirFor: (device: Device) => string;
  cookieSelector?: string | null;
  /** Minimum ms between two page loads on one host. Default 1000. */
  minIntervalMs?: number;
  userAgentSuffix?: string;
  /** Wait after the load event, for late scripts and banners. Default 1000 ms. */
  settleMs?: number;
  /** Screenshot limit per device run. Default 150. */
  maxScreenshots?: number;
  /** Run the custom checks (T04) after axe on every page. Default true. */
  checks?: boolean;
  /** How long the autoplay check watches for movement. Default 6000 ms. */
  motionSampleMs?: number;
  log?: (line: string) => void;
}

export interface ScannedFinding {
  page_id: number;
  /** 'axe' for axe-core rules, 'check' for our own checks (T04). */
  source: 'axe' | 'check';
  rule_id: string;
  wcag_sc: string | null;
  en301549_clause: string | null;
  impact: Impact;
  selector: string;
  html_snippet: string;
  screenshot_path: string | null;
  fingerprint: string;
}

export interface DeviceScan {
  device: Device;
  toolVersions: Record<string, string>;
  findings: ScannedFinding[];
  incomplete: number;
  cookieBanner: string;
  /** null when there is no cart page or no product to add. */
  cartFilled: boolean | null;
  pagesScanned: number;
  errors: { url: string; message: string }[];
  /** Custom checks that threw on a page (the page and the other checks still count). */
  checkErrors: { url: string; check: string; message: string }[];
  /** Notes from the custom checks, e.g. a keyboard traversal that hit the 150 Tab limit. */
  checkNotes: string[];
  /**
   * Pages whose own (same-host) stylesheets failed to load (HTTP >= 400 or network error).
   * Results on an unstyled page are not meaningful (contrast, reflow, target size).
   */
  brokenStyles: { url: string; stylesheet: string }[];
}

const require = createRequire(import.meta.url);
const playwrightVersion = (require('playwright/package.json') as { version: string }).version;

function sameHost(a: string, b: string): boolean {
  try {
    return new URL(a).host === new URL(b).host;
  } catch {
    return false;
  }
}

/** Home first (cookie banner), cart last (after a product was added). */
function scanOrder(pages: readonly ScanPage[]): ScanPage[] {
  const rank = (p: ScanPage) =>
    p.template_type === 'home' ? 0 : p.template_type === 'cart' ? 2 : 1;
  return [...pages].sort((a, b) => rank(a) - rank(b));
}

async function scanDevice(
  browser: Browser,
  device: Device,
  options: ScanOptions,
  throttle: NavigationThrottle,
): Promise<DeviceScan> {
  const log = options.log ?? (() => {});
  const outDir = options.outDirFor(device);
  mkdirSync(outDir, { recursive: true });
  const context = await browser.newContext(
    contextOptions(device, options.userAgentSuffix ?? DEFAULT_USER_AGENT_SUFFIX),
  );
  const page = await context.newPage();
  const settle = options.settleMs ?? 1000;
  const maxShots = options.maxScreenshots ?? 150;

  const result: DeviceScan = {
    device,
    toolVersions: { playwright: playwrightVersion, chromium: browser.version() },
    findings: [],
    incomplete: 0,
    cookieBanner: 'no home page scanned',
    cartFilled: null,
    pagesScanned: 0,
    errors: [],
    checkErrors: [],
    checkNotes: [],
    brokenStyles: [],
  };
  /** Stylesheet URL -> reason; a 404 also fires requestfailed, the first reason is kept. */
  const failedStyles = new Map<string, string>();
  page.on('response', (response) => {
    if (response.request().resourceType() === 'stylesheet' && response.status() >= 400) {
      if (!failedStyles.has(response.url()))
        failedStyles.set(response.url(), `HTTP ${response.status()}`);
    }
  });
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'stylesheet' && !failedStyles.has(request.url())) {
      failedStyles.set(request.url(), request.failure()?.errorText ?? 'failed');
    }
  });
  const shotFor = new Map<string, string | null>();

  const open = async (url: string) => {
    await throttle.wait(url);
    failedStyles.clear();
    await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
    for (const [href, reason] of failedStyles) {
      const stylesheet = `${href} (${reason})`;
      // The shop's own CSS must load; a failing third-party stylesheet (fonts, widgets) is
      // only noted, since it does not leave the whole page unstyled.
      if (result.brokenStyles.some((b) => b.url === url && b.stylesheet === stylesheet)) continue;
      if (sameHost(href, url)) {
        result.brokenStyles.push({ url, stylesheet });
        log(`  [${device}] WARNING stylesheet did not load on ${url}: ${stylesheet}`);
      } else {
        result.checkNotes.push(`${url}: third-party stylesheet did not load: ${stylesheet}`);
      }
    }
    await page.waitForTimeout(settle);
    if (!(await waitForClientRender(page))) {
      result.checkNotes.push(`${url}: page still showed loading placeholders after 15 s`);
      log(`  [${device}] still loading after 15 s: ${url}`);
    }
    // Sections that fade in on scroll would otherwise be measured half-transparent.
    await revealOnScroll(page);
  };

  /** One screenshot per fingerprint and run, taken the first time it is seen. */
  const shoot = async (fingerprint: string, selector: string, inMainFrame: boolean) => {
    if (!shotFor.has(fingerprint)) {
      let path: string | null = null;
      if (inMainFrame && shotFor.size < maxShots) {
        const file = join(outDir, `${fingerprint}.png`);
        if (await captureElement(page, selector, file)) path = file;
      }
      shotFor.set(fingerprint, path);
    }
    return shotFor.get(fingerprint) ?? null;
  };

  /** Runs axe and screenshots each new fingerprint. Returns the findings for this page. */
  const analyze = async (target: ScanPage): Promise<ScannedFinding[]> => {
    const run = await runAxe(page);
    result.toolVersions['axe-core'] = run.axeVersion;
    result.incomplete += run.incomplete;
    const findings: ScannedFinding[] = [];
    for (const f of run.findings) {
      const fingerprint = findingFingerprint(f.rule_id, target.template_type, f.selector);
      const shot = await shoot(fingerprint, f.selector, f.inMainFrame);
      findings.push(toScanned(target, f, fingerprint, shot));
    }
    return findings;
  };

  /**
   * Custom checks (T04), after axe. Screenshots are taken from onFinding, while the page
   * still shows the problem (320 px width, element focused). A target-size finding on an
   * element axe already reported for target-size is dropped (same problem, twice).
   */
  const analyzeChecks = async (
    target: ScanPage,
    axeFindings: readonly ScannedFinding[],
  ): Promise<ScannedFinding[]> => {
    const axeTargets = axeFindings
      .filter((f) => f.rule_id === 'target-size')
      .map((f) => f.selector.split(' >>> ').pop() ?? f.selector);
    const findings: ScannedFinding[] = [];
    const run = await runChecks(page, {
      device,
      ...(options.motionSampleMs !== undefined ? { motionSampleMs: options.motionSampleMs } : {}),
      onFinding: async (f: CheckFinding) => {
        if (f.rule_id === 'check-target-size' && axeTargets.length > 0) {
          const ours = f.selector.split(' >>> ').pop() ?? f.selector;
          const same = await page
            .evaluate(
              ({ ours, theirs }) => {
                const el = document.querySelector(ours);
                return Boolean(el) && theirs.some((s) => document.querySelector(s) === el);
              },
              { ours, theirs: axeTargets },
            )
            .catch(() => false);
          if (same) return;
        }
        const fingerprint = findingFingerprint(f.rule_id, target.template_type, f.selector);
        const shot = await shoot(fingerprint, f.selector, true);
        findings.push({
          page_id: target.id,
          source: 'check',
          rule_id: f.rule_id,
          wcag_sc: f.wcag_sc,
          en301549_clause: f.en301549_clause,
          impact: f.impact,
          selector: f.selector,
          html_snippet: f.html_snippet,
          screenshot_path: shot,
          fingerprint,
        });
      },
    });
    result.toolVersions['bfsg-checks'] = CHECKS_VERSION;
    for (const e of run.errors) {
      result.checkErrors.push({ url: target.url, ...e });
      log(`  [${device}] check ${e.check} failed on ${target.url}: ${e.message}`);
    }
    for (const n of run.notes) result.checkNotes.push(`${target.url}: ${n}`);
    return findings;
  };

  const runCustom = options.checks ?? true;
  const products = options.pages.filter((p) => p.template_type === 'product');
  try {
    for (const target of scanOrder(options.pages)) {
      try {
        if (target.template_type === 'cart' && products.length > 0) {
          // A product can be sold out or need a choice we cannot make: try the next one.
          result.cartFilled = false;
          for (const product of products) {
            await open(product.url);
            if (await addCurrentProductToCart(page)) {
              result.cartFilled = true;
              break;
            }
          }
          log(`  [${device}] cart ${result.cartFilled ? 'filled' : 'could not be filled'}`);
        }
        await open(target.url);
        if (target.template_type === 'home') {
          // The banner is in scope: scan with it, close it (reject), scan again.
          const withBanner = await analyze(target);
          const banner = await closeCookieBanner(page, options.cookieSelector);
          result.cookieBanner = banner.description;
          let axeFindings = withBanner;
          if (banner.closed) {
            const after = await analyze(target);
            const seen = new Set(after.map((f) => f.fingerprint + f.selector));
            axeFindings = [
              ...after,
              ...withBanner.filter((f) => !seen.has(f.fingerprint + f.selector)),
            ];
          }
          result.findings.push(...axeFindings);
          // Custom checks once, after the banner is gone (or with it, if it stayed).
          if (runCustom) result.findings.push(...(await analyzeChecks(target, axeFindings)));
        } else {
          const axeFindings = await analyze(target);
          result.findings.push(...axeFindings);
          if (runCustom) result.findings.push(...(await analyzeChecks(target, axeFindings)));
        }
        result.pagesScanned++;
        log(`  [${device}] ${target.template_type.padEnd(10)} ${target.url}`);
      } catch (error) {
        result.errors.push({
          url: target.url,
          message: (error as Error).message.split('\n')[0] ?? '',
        });
        log(`  [${device}] FAILED ${target.url}: ${(error as Error).message.split('\n')[0]}`);
      }
    }
  } finally {
    await context.close();
  }
  return result;
}

function toScanned(
  target: ScanPage,
  f: AxeNodeFinding,
  fingerprint: string,
  screenshot: string | null,
): ScannedFinding {
  return {
    page_id: target.id,
    source: 'axe',
    rule_id: f.rule_id,
    wcag_sc: f.wcag_sc,
    en301549_clause: f.en301549_clause,
    impact: f.impact,
    selector: f.selector,
    html_snippet: f.html_snippet,
    screenshot_path: screenshot,
    fingerprint,
  };
}

/** Scans all pages on each device in turn, sharing one navigation throttle. */
export async function scanPages(options: ScanOptions): Promise<DeviceScan[]> {
  const throttle = new NavigationThrottle(options.minIntervalMs ?? 1000);
  const browser = await chromium.launch({ headless: true });
  try {
    const results: DeviceScan[] = [];
    for (const device of options.devices) {
      results.push(await scanDevice(browser, device, options, throttle));
    }
    return results;
  } finally {
    await browser.close();
  }
}
