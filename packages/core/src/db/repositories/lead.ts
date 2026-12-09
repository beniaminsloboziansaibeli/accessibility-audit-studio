import { ValidationError } from '../../errors.js';
import { guardRecord } from '../../security/secrets.js';
import type { Lead, NewLead } from '../../types.js';
import type { Db } from '../open.js';
import { insertRow } from './shared.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Leads from the free scanner (T11). Consent text and time are mandatory. */
export class LeadRepository {
  constructor(private readonly db: Db) {}

  create(input: NewLead): Lead {
    if (!EMAIL.test(input.email)) throw new ValidationError(`lead.email: invalid e-mail address`);
    const record = guardRecord('lead', input, { urlFields: ['url_scanned'] });
    const id = insertRow(this.db, 'lead', record);
    return this.db.prepare<[number], Lead>('SELECT * FROM lead WHERE id = ?').get(id) as Lead;
  }

  confirmDoubleOptIn(id: number, at: string = new Date().toISOString()): void {
    this.db.prepare('UPDATE lead SET doi_confirmed_at = ? WHERE id = ?').run(at, id);
  }
}
