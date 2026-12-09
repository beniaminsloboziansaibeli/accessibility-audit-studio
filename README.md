# Accessibility Audit Studio

A TypeScript toolkit for **web accessibility audits of EU online shops**: it finds a shop's
template pages, scans them on desktop and mobile with axe-core plus its own browser checks,
guides the manual part of the audit, and produces a client-ready **HTML/PDF report in English
and German**, with a before/after comparison once the fixes are in.

It was built as the internal tool of a small accessibility service for Shopify, WooCommerce and
Shopware 6 shops. Its aim: an audit plus fixes in 15–25 hours instead of 60.

![Summary page of the sample report](examples/sample-report/summary.png)

## The problem

Since **28 June 2025** the **European Accessibility Act (EAA)** applies to e-commerce in the EU.
In Germany it is implemented by the **Barrierefreiheitsstärkungsgesetz (BFSG)**. Shops that sell
to consumers must meet the harmonised standard **EN 301 549**, which for web content means
**WCAG 2.1 level AA**. Many shops run on stock themes with the same recurring barriers: low
contrast, missing labels, invisible focus, small touch targets, keyboard traps.

Automated scanners find only part of these barriers, and their raw output is not something a shop
owner can act on. This toolkit covers the whole audit:

1. **Discover** the pages that matter (home, category, product, cart, search, account, content, blog).
2. **Scan** them automatically: axe-core plus custom checks that axe cannot do.
3. **Check by hand** what cannot be automated, using a generated checklist.
4. **Report** in plain language (DE/EN): a traffic light for the purchase path, top 10 issues with
   screenshots, who is affected, how to fix it (linked to a fix library), and before/after numbers.

## What it checks

| Layer | What |
| --- | --- |
| **axe-core** (via Playwright) | WCAG 2.0/2.1 A + AA rules; WCAG 2.2 AA reported as "recommended". Desktop 1366×768 and a Pixel 7 mobile profile |
| **Custom checks** (`packages/checks`) | Keyboard: focus order, unreachable elements, keyboard traps · visible focus indicator · skip link (must be the first focusable element and work) · reflow at 320 px · 200% zoom (text cut off or overlapping that is not there at 100%) · page language vs. detected content language · autoplaying media · touch target size on mobile |
| **Scan context** | Cookie banner is closed with "reject / only necessary" (never "accept"); a product is added to the cart so the cart page is scanned filled; a scan is refused if the shop's own CSS did not load (unstyled pages give false results) |
| **Manual checklist** (`packages/manual`) | The WCAG 2.1 AA / EN 301 549 criteria that tools cannot decide, only for the page types that exist; generated as Markdown and an offline HTML form, then imported back into the report |
| **Fix library** (`fixes/`) | 23 verified fix recipes for WooCommerce/Storefront, Shopware 6 and Shopify Dawn, matched to findings by rule and platform and cited in the report |

Each finding gets a **fingerprint** (rule + page type + normalised selector), so the same problem
on desktop and mobile, or on two product pages, counts as one place, and scans can be compared.

## Architecture

A pnpm monorepo, TypeScript strict, ES modules. Data lives in a local SQLite database.

```
packages/
  core/       shared types, SQLite schema + migrations, repositories, WCAG ↔ EN 301 549 mapping,
              fingerprints, secret detection/redaction, safe-URL checks
  discover/   platform detection (Shopify, WooCommerce, Shopware, generic), robots.txt,
              sitemaps, menu links, template classification; 1 request/second
  scanner/    Playwright + @axe-core/playwright, desktop/mobile, cookie banner, cart filling,
              screenshots of each failing element
  checks/     the custom browser checks listed above
  manual/     manual checklist (Markdown + local HTML form) and result import
  report/     HTML report (EN/DE) and PDF via Chromium; before/after; fix-recipe matching
  cli/        the `a11y` command line tool that ties it all together
  monitor/    monthly rescans and comparison (planned)
apps/
  web/, api/  public website and a free one-page scanner (placeholders, planned)
fixes/        fix library: one Markdown recipe per problem, per platform and theme
case-studies/ before/after audits of three local test shops (no real businesses)
fixtures/     hand-written HTML pages with known errors, used by the tests
examples/     a synthetic demo shop and a sample report
```

```mermaid
flowchart LR
  A[project create] --> B[discover<br/>platform + template pages]
  B --> C[scan --label baseline<br/>axe-core + custom checks]
  C --> D[manual checklist<br/>generate / import]
  C --> E[fix the theme]
  E --> F[scan --label after]
  D --> G[report --compare baseline,after<br/>HTML + PDF, EN/DE]
  F --> G
```

## Quick start: audit the demo shop

Requirements: **Node.js 26**, **pnpm 12**.

```bash
pnpm install
pnpm --filter @bfsg/scanner exec playwright install chromium
```

Start the demo shop: a small synthetic WooCommerce-style shop built from the test fixtures, with a
few deliberate CSS bugs (low contrast, no focus indicator, tiny menu links).

```bash
pnpm demo:shop
```

In a second terminal, run the audit:

```bash
pnpm a11y project create demo-shop --url http://127.0.0.1:4500
pnpm a11y discover demo-shop
pnpm a11y scan demo-shop --label baseline
```

Stop the shop, start it again with the bugs fixed, scan again and build the report:

```bash
DEMO_FIXED=1 pnpm demo:shop
```

```bash
pnpm a11y scan demo-shop --label after
pnpm a11y report demo-shop --lang en,de --compare baseline,after
```

The database, screenshots and reports go to `data/` (git-ignored); the report path is printed at
the end. Other commands: `pnpm a11y --help`.

Only scan sites you are allowed to test. The scanner identifies itself (`SCANNER_USER_AGENT` in
`.env`), keeps to 1 request per second and respects `robots.txt` unless the shop owner has agreed
otherwise in writing.

## Sample report

The demo audit above produced [`examples/sample-report/demo-shop-report-en.pdf`](examples/sample-report/demo-shop-report-en.pdf)
(17 pages): **95 places before → 8 after**. The 8 that remain are form fields without a label,
which come from the HTML, not from the CSS that was fixed.

| Top issue, with who is affected | Before / after |
| --- | --- |
| ![Top issue page](examples/sample-report/top-issue.png) | ![Before/after page](examples/sample-report/before-after.png) |

The report never claims "guaranteed compliance": it reports the technical issues found against
WCAG 2.1 AA (EN 301 549), and states what automated tests cannot cover.

## Case studies

Three before/after audits on local test shops, with the fix code (child theme, Shopware plugin)
and the final reports in [`case-studies/`](case-studies/):

| Shop | Places before → after (automated) | Manual check after the fixes |
| --- | --- | --- |
| WooCommerce + Storefront | 27 → 0 | 87 pass / 1 fail (content) / 15 n/a |
| Shopware 6 | 9 → 0 | 88 pass / 2 fail (content) / 13 n/a |
| Shopify Dawn 16.2 | 1 → 0 | 81 pass / 0 fail / 13 n/a |

## Development

```bash
pnpm lint        # ESLint + Prettier
pnpm typecheck   # tsc (TypeScript 7)
pnpm test        # Vitest: 281 tests, including real-browser tests on the fixtures
pnpm build
```

Every custom check has a fixture page with a known error and a clean twin (`fixtures/checks/`).
CI (GitHub Actions) runs lint, typecheck, tests and build.

## Stack

Node.js 26 · TypeScript 7 (strict) · pnpm workspaces · Playwright (Chromium) · axe-core ·
better-sqlite3 · Commander · node-html-parser · franc-min · Vitest · ESLint · Prettier · GitHub Actions

## Notes

- The tool's internal working language was partly Romanian: the manual checklist instructions
  (`packages/manual/src/criteria.ts`) are in Romanian; criterion names and all report text are in
  English and German. German texts are marked `DE: needs native review`.
- `monitor`, `mini` (one-page report for a public free scanner) and the `apps/` website are planned
  and not implemented yet.
- No client data is included. All shops in this repository are test shops or synthetic fixtures.

## License

[MIT](LICENSE). The WooCommerce template override in
`case-studies/woocommerce-storefront/storefront-child/woocommerce/` is derived from WooCommerce and
stays under WooCommerce's license (GPL-3.0).
