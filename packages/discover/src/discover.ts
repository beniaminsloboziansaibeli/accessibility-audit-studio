/**
 * Discovery (T02): detects the platform and picks representative template pages
 * from the sitemap, the main menu/footer and platform rules.
 */
import type { PageSource, Platform, TemplateType } from '@bfsg/core';
import { parseHtml } from './html.js';
import type { HTMLElement } from 'node-html-parser';
import { HttpClient } from './http.js';
import type { HttpClientOptions, HttpResponse } from './http.js';
import { detectPlatform } from './platform.js';
import { Robots } from './robots.js';
import { platformRuleUrls, searchTermsFrom } from './rules.js';
import { collectSitemapUrls } from './sitemap.js';
import {
  hasVariants,
  isSoldOut,
  templateFromDom,
  templateFromUrl,
  templateType,
} from './template.js';
import { dedupeKey, isExcludedPath, isSameSite, normalizePageUrl } from './url.js';

/** Order in which template types are filled when the page budget is tight. */
export const TEMPLATE_PRIORITY: readonly TemplateType[] = [
  'home',
  'product',
  'collection',
  'cart',
  'search',
  'account',
  'cms',
  'blog',
];

/** Types with a single page: one cart or login page is enough. */
const SINGLE: ReadonlySet<TemplateType> = new Set(['home', 'cart', 'search', 'account']);

export interface DiscoverOptions extends HttpClientOptions {
  /** Maximum pages in total. Default 15. */
  max?: number;
  /** Maximum pages per template type. Default 2. */
  perType?: number;
  /** Product pages fetched to look for one with variants. Default 4. */
  productSample?: number;
  /** Hard limit on HTTP requests for one discovery run. Default 60. */
  maxRequests?: number;
  /**
   * true (default): the client consented in writing, so fixed template pages (cart, search,
   * login) are fetched even if robots.txt disallows them, and the rule is recorded.
   * false: not our client (demo shops, public scans): robots.txt is respected everywhere.
   */
  robotsConsent?: boolean;
  /** Inject a client (tests). */
  http?: HttpClient;
}

export interface DiscoveredPage {
  url: string;
  template_type: TemplateType;
  source: PageSource;
  /** Set when robots.txt disallows the URL and it was fetched on the basis of client consent. */
  robotsRule?: string;
}

export interface DiscoverResult {
  homeUrl: string;
  platform: Platform;
  evidence: string[];
  pages: DiscoveredPage[];
  /** Sitemap/menu URLs left out because robots.txt disallows them. */
  skippedByRobots: string[];
  requests: number;
}

interface Candidate {
  url: URL;
  source: PageSource;
  type: TemplateType;
}

function linksIn(root: HTMLElement, base: URL): URL[] {
  const anchors = root.querySelectorAll('header a[href], nav a[href], footer a[href]');
  return anchors
    .map((a) => normalizePageUrl(a.getAttribute('href') ?? '', base))
    .filter((u): u is URL => u !== null);
}

export async function discover(
  startUrl: string,
  options: DiscoverOptions = {},
): Promise<DiscoverResult> {
  const http = options.http ?? new HttpClient(options);
  const max = options.max ?? 15;
  const perType = options.perType ?? 2;
  const maxRequests = options.maxRequests ?? 60;
  const budgetLeft = () => http.log.length < maxRequests;

  // 1. Home page and platform.
  const home = await http.get(startUrl);
  if (home.status >= 400)
    throw new Error(`Home page returned HTTP ${home.status}: ${home.url.href}`);
  const site = home.url;
  const homeRoot = parseHtml(home.body);
  const { platform, evidence } = detectPlatform(home.body, home.headers);

  // 2. robots.txt (missing or unreadable: everything allowed).
  let robots = Robots.allowAll();
  try {
    const response = await http.get(new URL('/robots.txt', site));
    if (response.status === 200) robots = Robots.parse(response.body, http.userAgent);
  } catch {
    // keep allowAll
  }

  // 3. Candidates from sitemap and menu/footer.
  // Sitemap URLs are XML files, so they skip the page-link filter.
  const sitemapStarts = robots.sitemaps
    .map((s) => URL.parse(s, site))
    .filter((u): u is URL => u !== null && /^https?:$/.test(u.protocol) && isSameSite(u, site))
    .map((u) => u.href);
  const sitemapUrls = await collectSitemapUrls(
    http,
    sitemapStarts.length > 0 ? sitemapStarts : [new URL('/sitemap.xml', site).href],
  );

  const seen = new Set<string>([dedupeKey(site)]);
  const candidates: Candidate[] = [];
  const skippedByRobots: string[] = [];
  const addCandidate = (url: URL | null, source: PageSource) => {
    if (!url || !isSameSite(url, site) || isExcludedPath(url)) return;
    const key = dedupeKey(url);
    if (seen.has(key)) return;
    seen.add(key);
    const verdict = robots.check(url);
    if (!verdict.allowed) {
      skippedByRobots.push(url.href);
      return;
    }
    candidates.push({ url, source, type: templateFromUrl(url, platform) });
  };
  for (const loc of sitemapUrls) addCandidate(normalizePageUrl(loc, site), 'sitemap');
  for (const link of linksIn(homeRoot, site)) addCandidate(link, 'menu');

  // 4. Pick pages per type, confirming each with a GET (status 200 + DOM).
  const chosen = new Map<TemplateType, DiscoveredPage[]>([
    ['home', [{ url: site.href, template_type: 'home', source: 'manual' }]],
  ]);
  const limitFor = (type: TemplateType) => (SINGLE.has(type) ? 1 : perType);
  const isFull = (type: TemplateType) => (chosen.get(type)?.length ?? 0) >= limitFor(type);
  const isChosen = (url: string) => {
    const key = dedupeKey(new URL(url));
    return [...chosen.values()].some((list) => list.some((p) => dedupeKey(new URL(p.url)) === key));
  };
  const add = (page: DiscoveredPage) => {
    if (isFull(page.template_type) || isChosen(page.url)) return false;
    chosen.set(page.template_type, [...(chosen.get(page.template_type) ?? []), page]);
    return true;
  };
  const fetchPage = async (
    url: URL,
  ): Promise<{ response: HttpResponse; root: HTMLElement } | null> => {
    if (!budgetLeft()) return null;
    try {
      const response = await http.get(url);
      if (response.status !== 200 || !isSameSite(response.url, site)) return null;
      return { response, root: parseHtml(response.body) };
    } catch {
      return null;
    }
  };

  // Products first: sample a few; prefer ones that can be bought (the scanner fills the cart
  // from them), then ones with variants.
  const pickProducts = async (from: Candidate[]) => {
    const products = from.filter((c) => c.type === 'product').slice(0, options.productSample ?? 4);
    const confirmed: { page: DiscoveredPage; variants: boolean; soldOut: boolean }[] = [];
    for (const candidate of products) {
      const fetched = await fetchPage(candidate.url);
      if (!fetched) continue;
      // URL patterns such as Shopware's "{name}/{number}" are a guess: the DOM must not disagree.
      const fromDom = templateFromDom(fetched.root);
      if (fromDom !== null && fromDom !== 'product') continue;
      confirmed.push({
        page: {
          url: fetched.response.url.href,
          template_type: 'product',
          source: candidate.source,
        },
        variants: hasVariants(fetched.root),
        soldOut: isSoldOut(fetched.root),
      });
    }
    confirmed
      .sort(
        (a, b) => Number(a.soldOut) - Number(b.soldOut) || Number(b.variants) - Number(a.variants),
      )
      .forEach(({ page }) => add(page));
  };
  await pickProducts(candidates);

  // Other types in priority order; ambiguous URLs are classified with the DOM.
  const collectionRoots: { root: HTMLElement; base: URL }[] = [];
  for (const type of TEMPLATE_PRIORITY) {
    if (type === 'home' || type === 'product') continue;
    let attempts = 0;
    // Exact URL matches first, links from header/footer before sitemap entries: footer links
    // are the Impressum/Datenschutz/AGB pages, while Shopware category URLs also look like CMS.
    const rank = (c: Candidate) => (c.type === type ? 0 : 2) + (c.source === 'menu' ? 0 : 1);
    const ordered = candidates
      .filter(
        (c) =>
          c.type === type ||
          (c.type === 'other' && (type === 'cms' || type === 'collection')) ||
          // Shopware category SEO URLs ("/Bekleidung/") look like one-level CMS pages.
          (c.type === 'cms' && type === 'collection' && platform === 'shopware'),
      )
      .sort((a, b) => rank(a) - rank(b));
    for (const candidate of ordered) {
      if (isFull(type) || attempts >= limitFor(type) * 2) break;
      attempts++;
      const fetched = await fetchPage(candidate.url);
      if (!fetched) continue;
      const actual = templateType(fetched.response.url, fetched.root, platform);
      if (actual === 'other') continue;
      if (add({ url: fetched.response.url.href, template_type: actual, source: candidate.source }))
        if (actual === 'collection')
          collectionRoots.push({ root: fetched.root, base: fetched.response.url });
    }
  }

  // No product from sitemap or menu (e.g. a password-protected Shopify dev store serves no
  // product sitemap): take product links from the collection pages already fetched.
  // They count as 'menu': reached by following the site's own navigation.
  if (!chosen.has('product')) {
    const before = candidates.length;
    for (const { root, base } of collectionRoots) {
      const area = root.querySelector('main') ?? root;
      for (const a of area.querySelectorAll('a[href]'))
        addCandidate(normalizePageUrl(a.getAttribute('href') ?? '', base), 'menu');
    }
    await pickProducts(candidates.slice(before));
  }

  // 5. Platform rules for what sitemap and menu did not cover. These template pages are
  //    fetched even if robots.txt disallows them (client consent); the rule is recorded.
  const terms = searchTermsFrom((chosen.get('product') ?? []).map((p) => p.url)).slice(0, 3);
  const rules = terms.flatMap((term, i) =>
    platformRuleUrls(platform, term).filter((r) => i === 0 || r.template === 'search'),
  );
  for (const rule of rules) {
    if (isFull(rule.template)) continue;
    const url = new URL(rule.path, site);
    const verdict = robots.check(url);
    if (!verdict.allowed && options.robotsConsent === false) {
      if (!skippedByRobots.includes(url.href)) skippedByRobots.push(url.href);
      continue;
    }
    const fetched = await fetchPage(url);
    if (!fetched) continue;
    // A redirect to another template (e.g. a search with one hit -> the product page,
    // a cart -> the home page) is not the page we asked for.
    const actual = templateType(fetched.response.url, fetched.root, platform);
    if (actual !== rule.template && actual !== 'other' && actual !== 'cms') continue;
    add({
      url: fetched.response.url.href,
      template_type: rule.template,
      source: 'platform',
      ...(verdict.allowed ? {} : { robotsRule: verdict.rule ?? 'Disallow' }),
    });
  }

  // 6. Apply the overall limit in priority order.
  const pages = TEMPLATE_PRIORITY.flatMap((type) => chosen.get(type) ?? []).slice(0, max);
  const unique = new Map(pages.map((p) => [dedupeKey(new URL(p.url)), p]));

  return {
    homeUrl: site.href,
    platform,
    evidence,
    pages: [...unique.values()],
    skippedByRobots,
    requests: http.log.length,
  };
}
