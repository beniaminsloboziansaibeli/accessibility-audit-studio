import { describe, expect, it } from 'vitest';
import { ValidationError } from '../errors.js';
import { assertSafeUrl, detectSecret, guardRecord, redactSecrets } from './secrets.js';

// Fake tokens are split into two strings so secret scanners do not flag this file.
describe('detectSecret', () => {
  it.each([
    ['Shopify admin token', 'shp' + 'at_0123456789abcdef0123456789abcdef'],
    ['GitHub token', 'gh' + 'p_aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'],
    ['Stripe key', 'sk_' + 'live_51HxYzAbCdEfGhIj'],
    ['AWS key', 'AKIAIOSFODNN7EXAMPLE'],
    [
      'JWT',
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
    ],
    ['private key', '-----BEGIN RSA PRIVATE KEY-----'],
    ['WooCommerce key', 'ck_0123456789abcdef0123456789abcdef01234567'],
    ['password (EN)', 'admin password: hunter22'],
    ['password (DE)', 'Passwort = Sommer2026!'],
    ['password (RO)', 'parola: secret123'],
    ['token assignment', 'token=abcd1234efgh'],
  ])('flags a %s', (_kind, value) => {
    expect(detectSecret(value)).not.toBeNull();
  });

  it.each([
    'Client asked for a collaborator account (Themes + Online Store)',
    'Focus trap in the password reset modal',
    'Theme Dawn 15.2, apps: Klaviyo, Judge.me',
    'Passwort:',
  ])('accepts ordinary text: %s', (value) => {
    expect(detectSecret(value)).toBeNull();
  });
});

describe('redactSecrets', () => {
  it('removes tokens from page markup but keeps the markup', () => {
    const html =
      '<div data-key="shp' +
      'at_0123456789abcdef0123456789abcdef"><input type="password" name="password"></div>';
    const redacted = redactSecrets(html);
    expect(redacted).not.toContain('shp' + 'at_');
    expect(redacted).toContain('[REDACTED]');
    expect(redacted).toContain('<input type="password" name="password">');
  });
});

describe('assertSafeUrl', () => {
  it('normalizes a clean shop URL', () => {
    expect(assertSafeUrl('url', 'https://Shop.Example.de')).toBe('https://shop.example.de/');
  });

  it.each([
    ['credentials', 'https://admin:secret@shop.example.de/'],
    ['secret query parameter', 'https://shop.example.de/?access_token=abc'],
    ['non-http scheme', 'file:///etc/passwd'],
    ['garbage', 'not a url'],
  ])('rejects %s', (_kind, url) => {
    expect(() => assertSafeUrl('url', url)).toThrow(ValidationError);
  });
});

describe('guardRecord', () => {
  it('rejects a secret in a field we write ourselves', () => {
    expect(() => guardRecord('fix', { note: 'staging login password: Geheim123' })).toThrow(
      /must never be stored/,
    );
  });

  it('redacts page-derived fields instead of failing', () => {
    const out = guardRecord(
      'finding',
      { html_snippet: '<a data-t="gh' + 'p_aBcDeFgHiJkLmNoPqRsTuVwXyZ012345">x</a>' },
      { redactFields: ['html_snippet'] },
    );
    expect(out.html_snippet).toBe('<a data-t="[REDACTED]">x</a>');
  });
});
