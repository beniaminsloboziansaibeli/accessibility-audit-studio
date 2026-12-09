import { NotFoundError, ValidationError } from '../../errors.js';
import { guardRecord } from '../../security/secrets.js';
import { PLATFORMS } from '../../types.js';
import type { NewProject, Platform, Project, ProjectStatus } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow, now } from './shared.js';

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/;

export function assertValidSlug(slug: string): void {
  if (!SLUG_PATTERN.test(slug)) {
    throw new ValidationError(
      `Invalid slug "${slug}": use 2-63 lowercase letters, digits and dashes (e.g. shop-example-de)`,
    );
  }
}

export class ProjectRepository {
  constructor(private readonly db: Db) {}

  create(input: NewProject): Project {
    assertValidSlug(input.slug);
    if (input.platform && !PLATFORMS.includes(input.platform)) {
      throw new ValidationError(`Unknown platform "${input.platform}"`);
    }
    if (this.findBySlug(input.slug)) {
      throw new ValidationError(`Project "${input.slug}" already exists`);
    }
    const record = guardRecord('project', { ...input, created_at: now() }, { urlFields: ['url'] });
    return this.getById(insertRow(this.db, 'project', record));
  }

  getById(id: number): Project {
    const row = this.db.prepare<[number], Project>('SELECT * FROM project WHERE id = ?').get(id);
    if (!row) throw new NotFoundError(`Project #${id} not found`);
    return row;
  }

  findBySlug(slug: string): Project | undefined {
    return this.db.prepare<[string], Project>('SELECT * FROM project WHERE slug = ?').get(slug);
  }

  getBySlug(slug: string): Project {
    const row = this.findBySlug(slug);
    if (!row) throw new NotFoundError(`Project "${slug}" not found`);
    return row;
  }

  list(): Project[] {
    return this.db.prepare<[], Project>('SELECT * FROM project ORDER BY created_at, id').all();
  }

  /** Stores the detected platform and the evidence for it (shown in the report). */
  setPlatform(id: number, platform: Platform, evidence: readonly string[]): void {
    if (!PLATFORMS.includes(platform)) throw new ValidationError(`Unknown platform "${platform}"`);
    const record = guardRecord('project', { platform_evidence: JSON.stringify(evidence) });
    this.db
      .prepare('UPDATE project SET platform = ?, platform_evidence = ? WHERE id = ?')
      .run(platform, record.platform_evidence, id);
  }

  setCookieSelector(id: number, selector: string | null): void {
    const r = guardRecord('project', { cookie_selector: selector });
    this.db
      .prepare('UPDATE project SET cookie_selector = ? WHERE id = ?')
      .run(r.cookie_selector, id);
  }

  /** Deletes the project and, through ON DELETE CASCADE, its pages, scans and findings. */
  delete(id: number): void {
    this.db.prepare('DELETE FROM project WHERE id = ?').run(id);
  }

  setStatus(id: number, status: ProjectStatus): void {
    this.db.prepare('UPDATE project SET status = ? WHERE id = ?').run(status, id);
  }
}
