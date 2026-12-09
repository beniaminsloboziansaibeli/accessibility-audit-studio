import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { loadMigrations, migrate } from './migrate.js';
import { openDatabase } from './open.js';

const TABLES = [
  'project',
  'page',
  'scan_run',
  'finding',
  'manual_check',
  'fix',
  'lead',
  'robots_exception',
];

function tableNames(db: Database.Database): string[] {
  return db
    .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((row) => row.name);
}

describe('migrations', () => {
  it('creates every table from docs/05 and records the version', () => {
    const db = openDatabase(':memory:');
    expect(tableNames(db)).toEqual(expect.arrayContaining([...TABLES, 'schema_migrations']));
    const versions = db.prepare('SELECT version, name FROM schema_migrations').all();
    expect(versions).toEqual([
      { version: 1, name: '001_initial.sql' },
      { version: 2, name: '002_discovery.sql' },
      { version: 3, name: '003_scanning.sql' },
    ]);
  });

  it('is idempotent: a second run applies nothing', () => {
    const db = new Database(':memory:');
    expect(migrate(db)).toEqual([1, 2, 3]);
    expect(migrate(db)).toEqual([]);
  });

  it('applies only the pending migrations', () => {
    const db = new Database(':memory:');
    const all = loadMigrations();
    migrate(db, all);
    const extra = {
      version: all.length + 1,
      name: 'test.sql',
      sql: 'CREATE TABLE extra (id INTEGER)',
    };
    expect(migrate(db, [...all, extra])).toEqual([extra.version]);
    expect(tableNames(db)).toContain('extra');
  });

  it('rolls back a failing migration completely', () => {
    const db = new Database(':memory:');
    const broken = {
      version: 1,
      name: 'broken.sql',
      sql: 'CREATE TABLE a (id INTEGER); BROKEN SQL;',
    };
    expect(() => migrate(db, [broken])).toThrow();
    expect(tableNames(db)).not.toContain('a');
    expect(db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get()).toEqual({ n: 0 });
  });

  it('rejects gaps in the numbering', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bfsg-migrations-'));
    writeFileSync(join(dir, '001_a.sql'), 'SELECT 1;');
    writeFileSync(join(dir, '003_c.sql'), 'SELECT 1;');
    expect(() => loadMigrations(pathToFileURL(dir + '/'))).toThrow(/gap or duplicate/);
  });

  it('enforces foreign keys and value constraints', () => {
    const db = openDatabase(':memory:');
    expect(() =>
      db
        .prepare(
          "INSERT INTO page (project_id, url, template_type, source) VALUES (99, 'https://a.de', 'home', 'manual')",
        )
        .run(),
    ).toThrow(/FOREIGN KEY/);
    expect(() =>
      db
        .prepare(
          "INSERT INTO project (slug, url, status, created_at) VALUES ('ab', 'https://a.de', 'bogus', 'x')",
        )
        .run(),
    ).toThrow(/CHECK/);
  });
});
