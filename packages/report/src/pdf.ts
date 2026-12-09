/**
 * PDF export with Playwright page.pdf(): A4, page numbers in the footer, tagged PDF with an
 * outline, and a table of contents with page numbers. Chromium has no target-counter(), so
 * the PDF is printed twice: the first pass tells on which page each section starts (from
 * the PDF's named destinations, one per TOC link), the second prints the filled TOC.
 */
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import { FONT_FAMILY } from './fonts.js';
import type { Translator } from './i18n.js';

/** Dictionary bodies of the PDF's objects (stream data skipped). */
function pdfObjects(pdf: Buffer): Map<number, string> {
  const text = pdf.toString('latin1');
  const objects = new Map<number, string>();
  const re = /(\d+) 0 obj\b([\s\S]*?)endobj/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const body = m[2] ?? '';
    const stream = body.indexOf('stream');
    objects.set(Number(m[1]), stream === -1 ? body : body.slice(0, stream));
  }
  return objects;
}

function refs(body: string, key: string): number[] {
  const m = new RegExp(`/${key}\\s*\\[([^\\]]*)\\]`).exec(body);
  return m ? [...(m[1] ?? '').matchAll(/(\d+) 0 R/g)].map((r) => Number(r[1])) : [];
}

function pageOrder(objects: Map<number, string>): number[] {
  const isPages = (body: string) => /\/Type\s*\/Pages\b/.test(body);

  // Page order: walk the page tree from its root (the /Pages node without a /Parent).
  const rootId = [...objects].find(([, body]) => isPages(body) && !/\/Parent\b/.test(body))?.[0];
  const order: number[] = [];
  const walk = (id: number) => {
    const body = objects.get(id) ?? '';
    if (isPages(body)) refs(body, 'Kids').forEach(walk);
    else order.push(id);
  };
  if (rootId !== undefined) walk(rootId);
  return order;
}

/** Number of pages of a PDF printed by Chromium. */
export function pdfPageCount(pdf: Buffer): number {
  return pageOrder(pdfObjects(pdf)).length;
}

/**
 * Maps named destinations (element ids that are link targets) to 1-based page numbers.
 * Exported for tests.
 */
export function namedDestinationPages(pdf: Buffer): Map<string, number> {
  const objects = pdfObjects(pdf);
  const pageNumber = new Map(pageOrder(objects).map((id, i) => [id, i + 1]));

  const result = new Map<string, number>();
  const destsRef = /\/Dests\s+(\d+) 0 R/.exec([...objects.values()].join('\n'))?.[1];
  const dests = destsRef ? (objects.get(Number(destsRef)) ?? '') : '';
  for (const m of dests.matchAll(/\/([^\s/[\]<>()]+)\s*\[\s*(\d+) 0 R/g)) {
    const page = pageNumber.get(Number(m[2]));
    if (page !== undefined) result.set(decodePdfName(m[1] ?? ''), page);
  }
  return result;
}

function decodePdfName(name: string): string {
  return name.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
}

/** Screenshots above this size (bytes of data URI) are re-encoded as JPEG for the PDF. */
export const LARGE_IMAGE = 300_000;

/**
 * Photo-heavy screenshots can be large PNGs; JPEG at 85 % keeps them readable and the
 * PDF small (acceptance: under 10 MB for 15 pages). Only the PDF copy changes.
 */
async function shrinkLargeImages(page: Page): Promise<void> {
  await page.evaluate(async (limit) => {
    for (const img of document.querySelectorAll('img')) {
      if (!img.src.startsWith('data:image/png') || img.src.length <= limit) continue;
      await img.decode().catch(() => {});
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const jpeg = canvas.toDataURL('image/jpeg', 0.85);
      if (jpeg.length < img.src.length) {
        img.src = jpeg;
        await img.decode().catch(() => {});
      }
    }
  }, LARGE_IMAGE);
}

export interface PdfOptions {
  tr: Translator;
  browser?: Browser;
}

function footerTemplate(tr: Translator): string {
  const label = tr
    .t('footer.page', { page: '{page}', total: '{total}' })
    .replace('{page}', '<span class="pageNumber"></span>')
    .replace('{total}', '<span class="totalPages"></span>');
  return `<div style="font-family:'${FONT_FAMILY}',Arial,sans-serif;font-size:8pt;color:#4a4a4a;width:100%;padding:0 15mm;display:flex;justify-content:space-between"><span>BFSG Studio</span><span>${label}</span></div>`;
}

/** Renders report HTML to a PDF buffer. */
export async function htmlToPdf(html: string, { tr, browser }: PdfOptions): Promise<Buffer> {
  const own = browser ? undefined : await chromium.launch();
  const context = await (browser ?? (own as Browser)).newContext();
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.emulateMedia({ media: 'print' });
    await shrinkLargeImages(page);
    const print = () =>
      page.pdf({
        format: 'A4',
        printBackground: true,
        tagged: true,
        outline: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: footerTemplate(tr),
        margin: { top: '16mm', bottom: '18mm', left: '15mm', right: '15mm' },
      });

    const first = await print();
    const pages = namedDestinationPages(first);
    const filled = await page.evaluate(
      (entries) => {
        let n = 0;
        for (const el of document.querySelectorAll<HTMLElement>('.toc-page[data-for]')) {
          const pageNo = entries.find(([id]) => id === el.dataset['for'])?.[1];
          if (pageNo !== undefined) {
            el.textContent = String(pageNo);
            n += 1;
          }
        }
        return n;
      },
      [...pages],
    );
    return filled > 0 ? await print() : first;
  } finally {
    await context.close();
    await own?.close();
  }
}
