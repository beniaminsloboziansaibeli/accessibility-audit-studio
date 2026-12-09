import { guardRecord } from '../../security/secrets.js';
import type { NewPage, Page, TemplateType } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow } from './shared.js';

export class PageRepository {
  constructor(private readonly db: Db) {}

  create(input: NewPage): Page {
    const record = guardRecord('page', input, { urlFields: ['url'] });
    const id = insertRow(this.db, 'page', record);
    return this.db.prepare<[number], Page>('SELECT * FROM page WHERE id = ?').get(id) as Page;
  }

  /** Inserts the page unless the project already has it. Returns whether it was added. */
  createIfMissing(input: NewPage): { page: Page; added: boolean } {
    const record = guardRecord('page', input, { urlFields: ['url'] });
    const existing = this.db
      .prepare<[number, string], Page>('SELECT * FROM page WHERE project_id = ? AND url = ?')
      .get(record.project_id, record.url);
    if (existing) return { page: existing, added: false };
    return { page: this.create(record), added: true };
  }

  listByProject(projectId: number): Page[] {
    return this.db
      .prepare<[number], Page>('SELECT * FROM page WHERE project_id = ? ORDER BY id')
      .all(projectId);
  }

  countByTemplate(projectId: number): { template_type: TemplateType; count: number }[] {
    return this.db
      .prepare<[number], { template_type: TemplateType; count: number }>(
        `SELECT template_type, COUNT(*) AS count FROM page
         WHERE project_id = ? GROUP BY template_type ORDER BY template_type`,
      )
      .all(projectId);
  }
}
