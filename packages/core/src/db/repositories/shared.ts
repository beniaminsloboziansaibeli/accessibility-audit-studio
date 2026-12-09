import type { Db } from '../open.js';

const COLUMN = /^[a-z_][a-z0-9_]*$/;

/** Inserts a record whose keys are column names; undefined values are left to column defaults. */
export function insertRow(db: Db, table: string, record: object): number {
  const entries = Object.entries(record).filter(([, value]) => value !== undefined);
  for (const [column] of entries) {
    if (!COLUMN.test(column)) throw new Error(`Invalid column name: ${column}`);
  }
  const columns = entries.map(([column]) => column).join(', ');
  const placeholders = entries.map(() => '?').join(', ');
  const result = db
    .prepare(`INSERT INTO ${table} (${columns}) VALUES (${placeholders})`)
    .run(...entries.map(([, value]) => value));
  return Number(result.lastInsertRowid);
}

export const now = (): string => new Date().toISOString();
