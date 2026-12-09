/**
 * Atkinson Hyperlegible Next (SIL OFL 1.1), embedded as data URIs so the HTML report is
 * one self-contained file and nothing is loaded from the internet.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const FONT_PACKAGE = '@fontsource/atkinson-hyperlegible-next';
export const FONT_FAMILY = 'Atkinson Hyperlegible Next';

let cached: string | undefined;

/** @font-face rules for weights 400 and 700 (latin + latin-ext). */
export function fontFaceCss(): string {
  if (cached !== undefined) return cached;
  const dir = dirname(require.resolve(`${FONT_PACKAGE}/package.json`));
  cached = ['400', '700']
    .map((weight) =>
      readFileSync(join(dir, `${weight}.css`), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        // Only woff2; drop the woff fallback.
        .replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '')
        .replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, file: string) => {
          const data = readFileSync(join(dir, 'files', file)).toString('base64');
          return `url(data:font/woff2;base64,${data})`;
        }),
    )
    .join('\n');
  return cached;
}
