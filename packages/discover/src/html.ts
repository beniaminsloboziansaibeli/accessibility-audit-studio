/** HTML parsing with options that keep real-world theme markup intact. */
import { parse } from 'node-html-parser';
import type { HTMLElement } from 'node-html-parser';

/**
 * Parses a page like a browser would for our purposes.
 *
 * `closeAllByClosing`: an end tag closes every element opened after its match, as in
 * browsers. Without it, node-html-parser ignores `</svg>` when an inner `<use>` or `<path>`
 * was never closed (common in Shopify Dawn icons), leaves `<body>` and `<main>` open, and
 * finally drops them from the tree, so `main` cannot be found.
 */
export function parseHtml(html: string): HTMLElement {
  return parse(html, { closeAllByClosing: true });
}
