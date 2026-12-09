/** Reads sitemap.xml files (and sitemap indexes) into a list of page URLs. */
import type { HttpClient } from './http.js';

export interface SitemapOptions {
  /** Maximum sitemap files fetched (index + children). */
  maxFiles?: number;
  /** Maximum URLs kept per sitemap file. */
  maxUrlsPerFile?: number;
}

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

/** Extracts <loc> values and tells whether the document is a sitemap index. */
export function parseSitemap(xml: string): { isIndex: boolean; locs: string[] } {
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  const locs = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => decodeXml(m[1] ?? ''));
  return { isIndex, locs };
}

/**
 * Fetches the given sitemaps breadth-first. Child sitemaps with "product", "collection",
 * "page" or "blog" in their name come first so a small budget still covers every type.
 */
export async function collectSitemapUrls(
  http: HttpClient,
  start: string[],
  options: SitemapOptions = {},
): Promise<string[]> {
  const maxFiles = options.maxFiles ?? 8;
  const maxUrls = options.maxUrlsPerFile ?? 200;
  const queue = [...start];
  const seen = new Set<string>();
  const pages: string[] = [];

  while (queue.length > 0 && seen.size < maxFiles) {
    const next = queue.shift() as string;
    if (seen.has(next)) continue;
    seen.add(next);
    let body: string;
    try {
      const response = await http.get(next);
      if (response.status !== 200) continue;
      body = response.body;
    } catch {
      continue;
    }
    const { isIndex, locs } = parseSitemap(body);
    if (isIndex) {
      const priority = (loc: string) =>
        /product|collection|categor|page|blog|post/i.test(loc) ? 0 : 1;
      queue.push(...[...locs].sort((a, b) => priority(a) - priority(b)));
    } else {
      pages.push(...locs.slice(0, maxUrls));
    }
  }
  return pages;
}
