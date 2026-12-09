/**
 * Minimal robots.txt support (RFC 9309): groups by user agent, Allow/Disallow with
 * longest match, `*` and `$` wildcards, and Sitemap lines.
 */

interface Rule {
  allow: boolean;
  path: string;
  pattern: RegExp;
}

export interface RobotsVerdict {
  allowed: boolean;
  /** The rule that decided, e.g. "Disallow: /account". */
  rule?: string;
}

function toPattern(path: string): RegExp {
  const anchored = path.endsWith('$');
  const body = (anchored ? path.slice(0, -1) : path)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

export class Robots {
  private constructor(
    private readonly rules: Rule[],
    readonly sitemaps: string[],
  ) {}

  /** Robots that allow everything (missing or unreadable robots.txt). */
  static allowAll(): Robots {
    return new Robots([], []);
  }

  /** Parses robots.txt and keeps the group for `agentToken` (or `*` as fallback). */
  static parse(text: string, agentToken: string): Robots {
    const token = agentToken.toLowerCase();
    const groups: { agents: string[]; rules: Rule[] }[] = [];
    const sitemaps: string[] = [];
    let current: { agents: string[]; rules: Rule[] } | undefined;
    let lastWasAgent = false;

    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/#.*$/, '').trim();
      const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
      if (!match) continue;
      const key = (match[1] ?? '').toLowerCase();
      const value = (match[2] ?? '').trim();
      if (key === 'sitemap') {
        if (value) sitemaps.push(value);
        continue;
      }
      if (key === 'user-agent') {
        if (!current || !lastWasAgent) {
          current = { agents: [], rules: [] };
          groups.push(current);
        }
        current.agents.push(value.toLowerCase());
        lastWasAgent = true;
        continue;
      }
      lastWasAgent = false;
      if (!current || (key !== 'allow' && key !== 'disallow') || value === '') continue;
      current.rules.push({ allow: key === 'allow', path: value, pattern: toPattern(value) });
    }

    const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && token.includes(a)));
    const chosen = specific.length > 0 ? specific : groups.filter((g) => g.agents.includes('*'));
    return new Robots(
      chosen.flatMap((g) => g.rules),
      sitemaps,
    );
  }

  /** Longest matching rule wins; Allow wins a tie. */
  check(url: URL): RobotsVerdict {
    const target = url.pathname + url.search;
    let best: Rule | undefined;
    for (const rule of this.rules) {
      if (!rule.pattern.test(target)) continue;
      if (
        !best ||
        rule.path.length > best.path.length ||
        (rule.path.length === best.path.length && rule.allow)
      ) {
        best = rule;
      }
    }
    if (!best) return { allowed: true };
    return { allowed: best.allow, rule: `${best.allow ? 'Allow' : 'Disallow'}: ${best.path}` };
  }
}
