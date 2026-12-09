import { ValidationError } from '../errors.js';

/**
 * Secret detection for everything written to the database (CLAUDE.md: never store a
 * client's password or token).
 *
 * - Fields we type ourselves (notes, names, refs) are REJECTED if they contain a secret.
 * - Fields copied from public pages (html_snippet, selector) are REDACTED instead,
 *   so a token embedded in a shop's markup never reaches the database but a scan
 *   does not fail because of it.
 */

interface SecretPattern {
  name: string;
  pattern: RegExp;
}

/** Well-known token formats. High confidence, checked in every field. */
const TOKEN_PATTERNS: readonly SecretPattern[] = [
  { name: 'private key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Shopify token', pattern: /\bshp(?:at|ca|pa|ss)_[A-Fa-f0-9]{16,}/ },
  {
    name: 'GitHub token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/,
  },
  { name: 'Stripe key', pattern: /\b[sr]k_(?:live|test)_[A-Za-z0-9]{10,}/ },
  { name: 'AWS access key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Slack token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: 'JWT', pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/ },
  { name: 'WooCommerce key', pattern: /\bc[ks]_[a-f0-9]{30,}/ },
];

/**
 * "password: hunter2"-style assignments, in the languages we work in.
 * Only for fields we write ourselves: shop markup is full of name="password".
 */
const ASSIGNMENT_PATTERN =
  /\b(?:pass(?:word)?|passwort|kennwort|parol[aă]|pwd|secret|api[_-]?key|access[_-]?token|token)\b\s*[:=]\s*["']?[^\s"'<>]{4,}/i;

/** Query parameters that must never be stored as part of a URL. */
const SECRET_QUERY_PARAMS =
  /^(?:password|passwd|pwd|token|access_token|api_key|apikey|secret|client_secret)$/i;

const REDACTED = '[REDACTED]';

/** Returns the kind of secret found in `value`, or null if it looks clean. */
export function detectSecret(value: string): string | null {
  for (const { name, pattern } of TOKEN_PATTERNS) {
    if (pattern.test(value)) return name;
  }
  if (ASSIGNMENT_PATTERN.test(value)) return 'password or token assignment';
  return null;
}

/** Replaces well-known token formats in text copied from public pages. */
export function redactSecrets(value: string): string {
  return TOKEN_PATTERNS.reduce(
    (text, { pattern }) => text.replace(new RegExp(pattern.source, pattern.flags + 'g'), REDACTED),
    value,
  );
}

/** Throws if a URL carries credentials or is not http(s). Returns the normalized URL. */
export function assertSafeUrl(field: string, value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ValidationError(`${field}: not a valid URL`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ValidationError(`${field}: only http and https URLs are allowed`);
  }
  if (url.username || url.password) {
    throw new ValidationError(`${field}: URLs with a user name or password are not allowed`);
  }
  for (const name of url.searchParams.keys()) {
    if (SECRET_QUERY_PARAMS.test(name)) {
      throw new ValidationError(`${field}: URL contains a secret query parameter (${name})`);
    }
  }
  const secret = detectSecret(value);
  if (secret) throw new ValidationError(`${field}: URL contains a ${secret}`);
  return url.href;
}

export interface GuardOptions {
  /** Fields holding URLs: validated with assertSafeUrl. */
  urlFields?: readonly string[];
  /** Fields copied from public pages: secrets are redacted instead of rejected. */
  redactFields?: readonly string[];
}

/**
 * Validates every string field of a record before it is written.
 * Returns a copy with URL fields normalized and page-derived fields redacted.
 */
export function guardRecord<T extends object>(
  table: string,
  record: T,
  options: GuardOptions = {},
): T {
  const result = { ...record } as Record<string, unknown>;
  for (const [key, value] of Object.entries(result)) {
    if (typeof value !== 'string') continue;
    const field = `${table}.${key}`;
    if (options.urlFields?.includes(key)) {
      result[key] = assertSafeUrl(field, value);
    } else if (options.redactFields?.includes(key)) {
      result[key] = redactSecrets(value);
    } else {
      const secret = detectSecret(value);
      if (secret) {
        throw new ValidationError(
          `${field}: looks like a ${secret}. Passwords and tokens must never be stored.`,
        );
      }
    }
  }
  return result as T;
}
