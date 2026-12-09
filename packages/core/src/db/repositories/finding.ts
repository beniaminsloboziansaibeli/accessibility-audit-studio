import { guardRecord } from '../../security/secrets.js';
import type { Finding, FindingStatus, Impact, NewFinding } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow } from './shared.js';

export interface ImpactCount {
  impact: Impact;
  /** Distinct problems (fingerprints), across pages and devices. */
  issues: number;
  /** Individual occurrences. */
  occurrences: number;
}

export class FindingRepository {
  constructor(private readonly db: Db) {}

  create(input: NewFinding): Finding {
    const record = guardRecord('finding', input, { redactFields: ['html_snippet', 'selector'] });
    const id = insertRow(this.db, 'finding', record);
    return this.db
      .prepare<[number], Finding>('SELECT * FROM finding WHERE id = ?')
      .get(id) as Finding;
  }

  listByScanRun(scanRunId: number): Finding[] {
    return this.db
      .prepare<[number], Finding>('SELECT * FROM finding WHERE scan_run_id = ? ORDER BY id')
      .all(scanRunId);
  }

  setStatus(id: number, status: FindingStatus): void {
    this.db.prepare('UPDATE finding SET status = ? WHERE id = ?').run(status, id);
  }

  /** Open findings by impact for all scan runs of a project with the given label. */
  countByImpact(projectId: number, label: string): ImpactCount[] {
    return this.db
      .prepare<[number, string], ImpactCount>(
        `SELECT f.impact AS impact,
                COUNT(DISTINCT f.fingerprint) AS issues,
                COUNT(*) AS occurrences
         FROM finding f JOIN scan_run r ON r.id = f.scan_run_id
         WHERE r.project_id = ? AND r.label = ? AND f.status = 'open'
         GROUP BY f.impact`,
      )
      .all(projectId, label);
  }
}
