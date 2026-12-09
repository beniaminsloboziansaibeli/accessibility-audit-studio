import { guardRecord } from '../../security/secrets.js';
import type { NewRobotsException, RobotsException } from '../../types.js';
import type { Db } from '../open.js';
import { now } from './shared.js';

/** URLs fetched despite robots.txt, on the basis of the client's consent (T02). */
export class RobotsExceptionRepository {
  constructor(private readonly db: Db) {}

  /** Records the exception once per project and URL. */
  record(input: NewRobotsException): void {
    const r = guardRecord('robots_exception', input, { urlFields: ['url'] });
    this.db
      .prepare(
        `INSERT INTO robots_exception (project_id, url, rule, reason, created_at)
         VALUES (?, ?, ?, ?, ?) ON CONFLICT (project_id, url) DO NOTHING`,
      )
      .run(r.project_id, r.url, r.rule, r.reason, now());
  }

  listByProject(projectId: number): RobotsException[] {
    return this.db
      .prepare<[number], RobotsException>(
        'SELECT * FROM robots_exception WHERE project_id = ? ORDER BY id',
      )
      .all(projectId);
  }
}
