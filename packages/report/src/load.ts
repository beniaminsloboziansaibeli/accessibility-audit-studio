/** Reads everything a report needs from the database. */
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { MANUAL_LABEL, ValidationError } from '@bfsg/core';
import type { Repositories } from '@bfsg/core';
import type { ReportInput, RunSet } from './model.js';
import type { ImageResolver } from './render.js';

export interface LoadOptions {
  /** Scan label to report on; default: the latest automated scan. */
  run?: string;
  /** [before, after]: the report describes "after" and compares it with "before". */
  compare?: readonly [string, string];
}

function runSet(repos: Repositories, projectId: number, label: string, slug: string): RunSet {
  const runs = repos.scanRuns.listByProject(projectId).filter((r) => r.label === label);
  if (runs.length === 0) {
    const labels = [
      ...new Set(
        repos.scanRuns
          .listByProject(projectId)
          .map((r) => r.label)
          .filter((l) => l !== MANUAL_LABEL),
      ),
    ];
    throw new ValidationError(
      `Project "${slug}" has no scan "${label}". Available: ${labels.join(', ') || 'none (run a11y scan first)'}`,
    );
  }
  return { label, runs, findings: runs.flatMap((r) => repos.findings.listByScanRun(r.id)) };
}

export function loadReportInput(
  repos: Repositories,
  slug: string,
  options: LoadOptions = {},
): ReportInput {
  const project = repos.projects.getBySlug(slug);
  if (options.compare && options.run && options.run !== options.compare[1]) {
    throw new ValidationError(
      '--run and --compare disagree: the report describes the second label of --compare',
    );
  }
  for (const label of [options.run, ...(options.compare ?? [])]) {
    if (label === MANUAL_LABEL) {
      throw new ValidationError(`"${MANUAL_LABEL}" holds the manual results, not a scan`);
    }
  }
  const mainLabel = options.compare?.[1] ?? options.run ?? repos.scanRuns.latestLabel(project.id);
  if (!mainLabel) {
    throw new ValidationError(`Project "${slug}" has no scan yet. Run: a11y scan ${slug}`);
  }
  const main = runSet(repos, project.id, mainLabel, slug);
  const baseline = options.compare
    ? runSet(repos, project.id, options.compare[0], slug)
    : undefined;
  const manualRuns = repos.scanRuns
    .listByProject(project.id)
    .filter((r) => r.label === MANUAL_LABEL);
  return {
    project,
    pages: repos.pages.listByProject(project.id),
    main,
    ...(baseline ? { baseline } : {}),
    manualChecks: repos.manualChecks.listByProject(project.id),
    manualFindings: manualRuns.flatMap((r) => repos.findings.listByScanRun(r.id)),
    robotsExceptions: repos.robotsExceptions.listByProject(project.id),
  };
}

const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/** Embeds screenshots from the data folder; paths outside it are refused. */
export function dataDirImages(dataDir: string): ImageResolver {
  const root = resolve(dataDir);
  const cache = new Map<string, string | undefined>();
  return (relativePath) => {
    if (cache.has(relativePath)) return cache.get(relativePath);
    const path = resolve(join(root, relativePath));
    const type = IMAGE_TYPES[extname(path).toLowerCase()];
    const uri =
      !type || !path.startsWith(root + sep) || !existsSync(path)
        ? undefined
        : `data:${type};base64,${readFileSync(path).toString('base64')}`;
    cache.set(relativePath, uri);
    return uri;
  };
}
