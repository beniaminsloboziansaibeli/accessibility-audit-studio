import { discover } from '@bfsg/discover';
import type { DiscoverOptions } from '@bfsg/discover';
import { ValidationError } from '@bfsg/core';
import type { CliContext } from '../context.js';

export interface DiscoverCommandOptions {
  max: string;
  perType: string;
  /** false with --no-consent: not a client, robots.txt is respected everywhere. */
  consent?: boolean;
}

const ROBOTS_REASON =
  'Template page needed for the audit; fetched with the client’s written consent despite robots.txt.';

function positiveInt(name: string, value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 100) {
    throw new ValidationError(`--${name} must be a whole number between 1 and 100`);
  }
  return n;
}

export async function discoverProject(
  ctx: CliContext,
  slug: string,
  options: DiscoverCommandOptions,
  extra: Pick<DiscoverOptions, 'userAgent' | 'minIntervalMs'> = {},
): Promise<void> {
  const { projects, pages, robotsExceptions } = ctx.repos;
  const project = projects.getBySlug(slug);
  const max = positiveInt('max', options.max);
  const perType = positiveInt('per-type', options.perType);

  ctx.out(`Discovering ${project.url} (max ${max} pages, ${perType} per type, 1 request/s) …`);
  const robotsConsent = options.consent !== false;
  if (!robotsConsent) ctx.out('No client consent: robots.txt is respected for every page.');
  const result = await discover(project.url, { ...extra, max, perType, robotsConsent });

  ctx.out(`Platform: ${result.platform}`);
  for (const e of result.evidence) ctx.out(`  - ${e}`);
  if (project.platform && project.platform !== result.platform) {
    ctx.out(
      `  Note: project is set to "${project.platform}"; kept. Detected "${result.platform}".`,
    );
  } else {
    projects.setPlatform(project.id, result.platform, result.evidence);
  }

  let added = 0;
  ctx.out();
  ctx.out(`Pages (${result.pages.length})`);
  for (const p of result.pages) {
    const { added: isNew } = pages.createIfMissing({
      project_id: project.id,
      url: p.url,
      template_type: p.template_type,
      source: p.source,
    });
    if (isNew) added++;
    if (p.robotsRule) {
      robotsExceptions.record({
        project_id: project.id,
        url: p.url,
        rule: p.robotsRule,
        reason: ROBOTS_REASON,
      });
    }
    const flag = p.robotsRule ? `  [robots.txt: ${p.robotsRule}]` : '';
    ctx.out(`  ${p.template_type.padEnd(11)} ${p.source.padEnd(9)} ${p.url}${flag}`);
  }

  ctx.out();
  ctx.out(`Saved ${added} new page(s); ${result.pages.length - added} already known.`);
  if (result.skippedByRobots.length > 0) {
    ctx.out(
      `Skipped ${result.skippedByRobots.length} sitemap/menu URL(s) disallowed by robots.txt.`,
    );
  }
  ctx.out(`HTTP requests: ${result.requests}`);
}
