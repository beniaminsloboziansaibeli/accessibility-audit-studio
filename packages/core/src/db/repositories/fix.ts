import { guardRecord } from '../../security/secrets.js';
import type { Fix, NewFix } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow } from './shared.js';

export class FixRepository {
  constructor(private readonly db: Db) {}

  create(input: NewFix): Fix {
    const id = insertRow(this.db, 'fix', guardRecord('fix', input));
    return this.db.prepare<[number], Fix>('SELECT * FROM fix WHERE id = ?').get(id) as Fix;
  }

  listByFingerprint(fingerprint: string): Fix[] {
    return this.db
      .prepare<[string], Fix>('SELECT * FROM fix WHERE finding_fingerprint = ? ORDER BY id')
      .all(fingerprint);
  }
}
