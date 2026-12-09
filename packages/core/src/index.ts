/** @bfsg/core — shared types, data model (SQLite) and utilities. */
export * from './types.js';
export * from './wcag.js';
export { findingFingerprint, normalizeSelector } from './fingerprint.js';
export { NotFoundError, ValidationError } from './errors.js';
export { openDatabase, type Db } from './db/open.js';
export { loadMigrations, migrate, type Migration } from './db/migrate.js';
export * from './db/repositories/index.js';
export {
  assertSafeUrl,
  detectSecret,
  guardRecord,
  redactSecrets,
  type GuardOptions,
} from './security/secrets.js';
