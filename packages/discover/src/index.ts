/** @bfsg/discover — platform detection and template page discovery (T02). */
export { discover, TEMPLATE_PRIORITY } from './discover.js';
export type { DiscoveredPage, DiscoverOptions, DiscoverResult } from './discover.js';
export { DEFAULT_MIN_INTERVAL_MS, DEFAULT_USER_AGENT, HttpClient, HttpError } from './http.js';
export type { HttpClientOptions, HttpResponse } from './http.js';
export { detectPlatform } from './platform.js';
export type { PlatformDetection } from './platform.js';
export { Robots } from './robots.js';
export { platformRuleUrls, searchTermFrom } from './rules.js';
export { collectSitemapUrls, parseSitemap } from './sitemap.js';
export { parseHtml } from './html.js';
export {
  hasVariants,
  isSoldOut,
  templateFromDom,
  templateFromUrl,
  templateType,
} from './template.js';
export { dedupeKey, isExcludedPath, isSameSite, normalizePageUrl } from './url.js';
