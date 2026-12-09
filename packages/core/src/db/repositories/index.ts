import type { Db } from '../open.js';
import { FindingRepository } from './finding.js';
import { FixRepository } from './fix.js';
import { LeadRepository } from './lead.js';
import { ManualCheckRepository } from './manual-check.js';
import { PageRepository } from './page.js';
import { ProjectRepository } from './project.js';
import { RobotsExceptionRepository } from './robots-exception.js';
import { ScanRunRepository } from './scan-run.js';

export { FindingRepository, type ImpactCount } from './finding.js';
export { FixRepository } from './fix.js';
export { LeadRepository } from './lead.js';
export { ManualCheckRepository } from './manual-check.js';
export { PageRepository } from './page.js';
export { assertValidSlug, ProjectRepository, SLUG_PATTERN } from './project.js';
export { RobotsExceptionRepository } from './robots-exception.js';
export { MANUAL_LABEL, ScanRunRepository } from './scan-run.js';

export interface Repositories {
  projects: ProjectRepository;
  pages: PageRepository;
  scanRuns: ScanRunRepository;
  findings: FindingRepository;
  manualChecks: ManualCheckRepository;
  fixes: FixRepository;
  leads: LeadRepository;
  robotsExceptions: RobotsExceptionRepository;
}

export function createRepositories(db: Db): Repositories {
  return {
    projects: new ProjectRepository(db),
    pages: new PageRepository(db),
    scanRuns: new ScanRunRepository(db),
    findings: new FindingRepository(db),
    manualChecks: new ManualCheckRepository(db),
    fixes: new FixRepository(db),
    leads: new LeadRepository(db),
    robotsExceptions: new RobotsExceptionRepository(db),
  };
}
