/** Report stylesheet: screen + print (A4). All colour pairs meet 4.5:1 or more. */
import { FONT_FAMILY } from './fonts.js';

export const REPORT_CSS = `
:root {
  --text: #1a1a1a;
  --muted: #4a4a4a;
  --line: #c8c8c8;
  --soft: #f3f4f6;
  --accent: #0b4f8a;
  --red: #a4001d;
  --red-bg: #fde8ea;
  --yellow: #5c4400;
  --yellow-bg: #fff3c4;
  --green: #1d6430;
  --green-bg: #e3f4e6;
  --grey: #4a4a4a;
  --grey-bg: #eceef1;
}
* { box-sizing: border-box; }
html { font-family: '${FONT_FAMILY}', Arial, sans-serif; color: var(--text); background: #fff; font-size: 11pt; line-height: 1.45; }
body { margin: 0; }
main { max-width: 52rem; margin: 0 auto; padding: 1.5rem 1rem 3rem; }
h1, h2, h3 { line-height: 1.2; color: var(--accent); }
h1 { font-size: 2rem; margin: 0 0 0.5rem; }
h2 { font-size: 1.5rem; margin: 2.5rem 0 0.75rem; padding-bottom: 0.25rem; border-bottom: 2px solid var(--accent); }
h3 { font-size: 1.15rem; margin: 1.5rem 0 0.5rem; }
h4 { font-size: 1rem; margin: 1rem 0 0.25rem; }
p, ul, ol { margin: 0.4rem 0 0.8rem; }
a { color: var(--accent); }
code { font-family: Menlo, Consolas, monospace; font-size: 0.85em; overflow-wrap: anywhere; word-break: break-word; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--soft); padding: 0.5rem; border-radius: 4px; font-size: 0.8rem; margin: 0.25rem 0 0.75rem; }
table { border-collapse: collapse; width: 100%; margin: 0.5rem 0 1rem; font-size: 0.9rem; }
caption { text-align: left; font-weight: 700; padding: 0.25rem 0; }
th, td { border: 1px solid var(--line); padding: 0.3rem 0.45rem; text-align: left; vertical-align: top; }
thead th { background: var(--soft); }
tr { break-inside: avoid; }
td.id code { white-space: nowrap; word-break: normal; overflow-wrap: normal; }
.muted { color: var(--muted); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.cover { padding-top: 3rem; }
.cover .kicker { font-size: 1.1rem; color: var(--muted); margin: 0 0 0.25rem; }
.cover dl { display: grid; grid-template-columns: 11rem 1fr; gap: 0.35rem 1rem; margin: 2rem 0; }
.cover dt { font-weight: 700; }
.cover dd { margin: 0; overflow-wrap: anywhere; }
.toc ol { padding-left: 1.25rem; }
.toc li { margin: 0.2rem 0; }
.toc .toc-page { float: right; color: var(--muted); }
.summary li { margin: 0.3rem 0; }
.traffic { list-style: none; padding: 0; margin: 0.5rem 0 1rem; }
.traffic li { display: grid; grid-template-columns: 9.5rem 8.5rem 1fr; gap: 0.75rem; align-items: start; padding: 0.5rem 0; border-bottom: 1px solid var(--line); break-inside: avoid; }
.traffic .step { font-weight: 700; }
.badge { display: inline-flex; align-items: center; gap: 0.35rem; font-weight: 700; padding: 0.1rem 0.5rem; border-radius: 999px; font-size: 0.85rem; white-space: nowrap; }
.badge svg { flex: none; }
.light-red { color: var(--red); background: var(--red-bg); }
.light-yellow { color: var(--yellow); background: var(--yellow-bg); }
.light-green { color: var(--green); background: var(--green-bg); }
.light-grey { color: var(--grey); background: var(--grey-bg); }
.impact-critical, .impact-serious { color: var(--red); background: var(--red-bg); }
.impact-moderate { color: var(--yellow); background: var(--yellow-bg); }
.impact-minor { color: var(--grey); background: var(--grey-bg); }
.issue { border: 1px solid var(--line); border-radius: 6px; padding: 0.75rem 1rem; margin: 1rem 0; break-inside: avoid; }
.issue h3 { margin-top: 0; }
.issue dl { margin: 0; }
.issue dt { font-weight: 700; margin-top: 0.5rem; }
.issue dd { margin: 0; }
.issue ul { margin: 0; padding-left: 1.1rem; }
.meta { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0 0 0.25rem; }
figure { margin: 0.5rem 0; }
figure img { max-width: 100%; max-height: 22rem; border: 1px solid var(--line); display: block; }
figcaption { font-size: 0.85rem; color: var(--muted); margin-top: 0.2rem; overflow-wrap: anywhere; }
.note { border-left: 4px solid var(--accent); background: var(--soft); padding: 0.5rem 0.75rem; }
.rows-url { font-size: 0.85rem; color: var(--muted); overflow-wrap: anywhere; }
.mini main { padding-top: 1rem; }
.mini .issue { padding: 0.4rem 0.75rem; margin: 0.4rem 0; }
.mini .issue p { margin: 0.15rem 0; }
.mini h1 { font-size: 1.5rem; }
.mini h2 { margin-top: 1.25rem; }
@media screen { .toc .toc-page { display: none; } }
@media print {
  html { font-size: 10pt; }
  main { max-width: none; padding: 0; }
  .cover { padding-top: 4rem; }
  .page-break { break-before: page; }
  h2 { margin-top: 0; }
  h2, h3, h4 { break-after: avoid; }
  figure img { max-height: 70mm; }
  a { color: var(--accent); text-decoration: none; }
  .mini main { padding: 0; }
  html:has(body.mini) { font-size: 9pt; }
  .mini h2 { margin-top: 0.75rem; }
}
`;
