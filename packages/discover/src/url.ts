/** URL helpers: normalization, same-site checks and filtering of non-page links. */

/** Query parameters that only track visits or pick a variant; dropped to avoid duplicates. */
const TRACKING_PARAMS =
  /^(?:utm_[a-z_]+|fbclid|gclid|dclid|msclkid|srsltid|mc_cid|mc_eid|ref|_pos|_sid|_ss|_psq|_v|variant)$/i;

const NON_PAGE_EXTENSIONS =
  /\.(?:jpe?g|png|gif|webp|avif|svg|ico|pdf|zip|mp4|webm|mp3|css|js|json|xml|txt|woff2?)$/i;

/** Paths we never audit: checkout is platform-controlled and may create orders. */
const EXCLUDED_PATHS =
  /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:checkout|checkouts|kasse|wp-admin|wp-login\.php|admin)(?:\/|$)/i;

function siteHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, '');
}

/** True if both URLs are on the same site (host ignoring "www.", same port). */
export function isSameSite(a: URL, b: URL): boolean {
  return siteHost(a.host) === siteHost(b.host);
}

/**
 * Resolves `href` against `base` and normalizes it: http(s) only, no fragment,
 * no tracking parameters, sorted query. Returns null for links that are not pages.
 */
export function normalizePageUrl(href: string, base: string | URL): URL | null {
  const trimmed = href.trim();
  if (!trimmed || /^(?:mailto|tel|javascript|data|sms):/i.test(trimmed)) return null;
  let url: URL;
  try {
    url = new URL(trimmed, base);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (NON_PAGE_EXTENSIONS.test(url.pathname)) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url;
}

/** Key used to detect duplicates: host without www, path without trailing slash, query. */
export function dedupeKey(url: URL): string {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  return `${siteHost(url.host)}${path.toLowerCase()}${url.search}`;
}

export function isExcludedPath(url: URL): boolean {
  return EXCLUDED_PATHS.test(url.pathname);
}
