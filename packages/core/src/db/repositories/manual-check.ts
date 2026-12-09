import { guardRecord } from '../../security/secrets.js';
import type { ManualCheck, NewManualCheck } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow, now } from './shared.js';

export class ManualCheckRepository {
  constructor(private readonly db: Db) {}

  create(input: NewManualCheck): ManualCheck {
    const record = guardRecord('manual_check', { ...input, tested_at: input.tested_at ?? now() });
    const id = insertRow(this.db, 'manual_check', record);
    return this.db
      .prepare<[number], ManualCheck>('SELECT * FROM manual_check WHERE id = ?')
      .get(id) as ManualCheck;
  }

  /** Removes all manual results of a project (a new import replaces the previous one). */
  deleteByProject(projectId: number): number {
    return this.db.prepare('DELETE FROM manual_check WHERE project_id = ?').run(projectId).changes;
  }

  countByResult(projectId: number): Record<'pass' | 'fail' | 'na', number> {
    const rows = this.db
      .prepare<[number], { result: 'pass' | 'fail' | 'na'; n: number }>(
        'SELECT result, COUNT(*) AS n FROM manual_check WHERE project_id = ? GROUP BY result',
      )
      .all(projectId);
    const out = { pass: 0, fail: 0, na: 0 };
    for (const r of rows) out[r.result] = r.n;
    return out;
  }

  listByProject(projectId: number): ManualCheck[] {
    return this.db
      .prepare<[number], ManualCheck>('SELECT * FROM manual_check WHERE project_id = ? ORDER BY id')
      .all(projectId);
  }
}
