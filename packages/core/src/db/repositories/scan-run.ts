import { guardRecord } from '../../security/secrets.js';
import type { NewScanRun, ScanRun } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow, now } from './shared.js';

/** Label of the scan run that holds the findings of the manual check (T07). */
export const MANUAL_LABEL = 'manual';

export class ScanRunRepository {
  constructor(private readonly db: Db) {}

  create(input: NewScanRun): ScanRun {
    const record = guardRecord('scan_run', {
      project_id: input.project_id,
      label: input.label,
      device: input.device,
      started_at: input.started_at ?? now(),
      tool_versions: JSON.stringify(input.tool_versions ?? {}),
    });
    const id = insertRow(this.db, 'scan_run', record);
    return this.db
      .prepare<[number], ScanRun>('SELECT * FROM scan_run WHERE id = ?')
      .get(id) as ScanRun;
  }

  /** Stores the outcome of a finished run. */
  finish(
    id: number,
    result: {
      incomplete_count: number;
      cookie_banner: string | null;
      tool_versions: Record<string, string>;
    },
  ): void {
    const r = guardRecord('scan_run', {
      incomplete_count: result.incomplete_count,
      cookie_banner: result.cookie_banner,
      tool_versions: JSON.stringify(result.tool_versions),
    });
    this.db
      .prepare(
        'UPDATE scan_run SET incomplete_count = ?, cookie_banner = ?, tool_versions = ? WHERE id = ?',
      )
      .run(r.incomplete_count, r.cookie_banner, r.tool_versions, id);
  }

  getById(id: number): ScanRun {
    return this.db
      .prepare<[number], ScanRun>('SELECT * FROM scan_run WHERE id = ?')
      .get(id) as ScanRun;
  }

  listByProject(projectId: number): ScanRun[] {
    return this.db
      .prepare<[number], ScanRun>(
        'SELECT * FROM scan_run WHERE project_id = ? ORDER BY started_at, id',
      )
      .all(projectId);
  }

  /**
   * Label of the most recent automated scan run (e.g. "baseline", "after"), if any.
   * The run that holds manual results (label MANUAL_LABEL) is not a scan.
   */
  latestLabel(projectId: number): string | undefined {
    return this.db
      .prepare<[number, string], { label: string }>(
        'SELECT label FROM scan_run WHERE project_id = ? AND label <> ? ORDER BY started_at DESC, id DESC LIMIT 1',
      )
      .get(projectId, MANUAL_LABEL)?.label;
  }

  /** Deletes the runs with this label (and, by cascade, their findings). */
  deleteByLabel(projectId: number, label: string): number {
    return this.db
      .prepare('DELETE FROM scan_run WHERE project_id = ? AND label = ?')
      .run(projectId, label).changes;
  }
}
