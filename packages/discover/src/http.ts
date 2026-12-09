/**
 * Polite HTTP client for discovery: at most one request per second per host,
 * a user agent that identifies us, timeouts, and redirects only within the site.
 */
import { gunzipSync } from 'node:zlib';
import { isSameSite } from './url.js';

export const DEFAULT_USER_AGENT = 'BFSGStudioBot/0.1';
export const DEFAULT_MIN_INTERVAL_MS = 1000;

export interface HttpClientOptions {
  userAgent?: string;
  /** Minimum time between two requests to the same host. Default 1000 ms. */
  minIntervalMs?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
}

export interface HttpResponse {
  /** URL after redirects. */
  url: URL;
  status: number;
  headers: Headers;
  body: string;
}

export class HttpError extends Error {
  override readonly name = 'HttpError';
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class HttpClient {
  readonly userAgent: string;
  private readonly minIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly maxRedirects: number;
  private readonly maxBytes: number;
  private readonly queue = new Map<string, Promise<void>>();
  private readonly lastSent = new Map<string, number>();
  /** Every request sent (including redirect hops) with its send time, for logs and tests. */
  readonly log: { url: string; at: number; status: number }[] = [];

  constructor(options: HttpClientOptions = {}) {
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.minIntervalMs = options.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRedirects = options.maxRedirects ?? 5;
    this.maxBytes = options.maxBytes ?? 5 * 1024 * 1024;
  }

  /**
   * Waits until this host may receive the next request and returns the send time.
   * Requests to one host are queued, and each starts at least `minIntervalMs` after
   * the previous one actually started.
   */
  private async throttle(host: string): Promise<number> {
    const previous = this.queue.get(host) ?? Promise.resolve();
    let release = () => {};
    const turn = new Promise<void>((resolve) => (release = resolve));
    this.queue.set(
      host,
      previous.then(() => turn),
    );
    await previous;
    const earliest = (this.lastSent.get(host) ?? -Infinity) + this.minIntervalMs;
    // Timers may fire a millisecond early; loop until the time is really reached.
    while (Date.now() < earliest) await sleep(earliest - Date.now());
    const sentAt = Date.now();
    this.lastSent.set(host, sentAt);
    release();
    return sentAt;
  }

  /** GET with same-site redirects. Throws HttpError on network errors or foreign redirects. */
  async get(input: string | URL): Promise<HttpResponse> {
    let url = new URL(input);
    for (let hop = 0; hop <= this.maxRedirects; hop++) {
      const sentAt = await this.throttle(url.host);
      let response: Response;
      try {
        response = await fetch(url, {
          redirect: 'manual',
          headers: {
            'user-agent': this.userAgent,
            accept: 'text/html,application/xml;q=0.9,*/*;q=0.5',
          },
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (error) {
        throw new HttpError(`GET ${url.href} failed: ${(error as Error).message}`);
      }
      this.log.push({ url: url.href, at: sentAt, status: response.status });

      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        const next = new URL(location, url);
        if (!isSameSite(next, url)) {
          throw new HttpError(`GET ${url.href} redirects to another site (${next.host})`);
        }
        url = next;
        continue;
      }
      const body = await readLimited(response, this.maxBytes);
      return { url, status: response.status, headers: response.headers, body };
    }
    throw new HttpError(`GET ${input.toString()}: too many redirects`);
  }
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  // Gzipped files served without Content-Encoding (Shopware's sitemap-*.xml.gz).
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try {
      return gunzipSync(bytes, { maxOutputLength: maxBytes }).toString('utf8');
    } catch {
      return '';
    }
  }
  return bytes.toString('utf8');
}
