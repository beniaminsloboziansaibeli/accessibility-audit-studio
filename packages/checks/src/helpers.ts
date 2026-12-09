/**
 * In-page helpers shared by all checks, installed once per page as window.__bfsg.
 * Everything here runs in the browser: no imports, no outside variables.
 */
import type { Page } from 'playwright';

export interface BfsgHelpers {
  /** Unique CSS selector; shadow DOM parts are joined with " >>> " (like axe). */
  cssPath(el: Element): string;
  /** outerHTML, cut to the start tag when longer than 500 characters. */
  snippet(el: Element): string;
  /** Rendered, not hidden, not a 1px "visually hidden" box, not clipped away by an ancestor. */
  isVisible(el: Element): boolean;
  /** Deepest focused element, through open shadow roots. */
  deepActive(): Element | null;
  /** Interactive elements a keyboard user must be able to reach. */
  interactive(root?: ParentNode): Element[];
  /** True when focus can land on the element (tabIndex >= 0, not disabled). */
  tabbable(el: Element): boolean;
  /** Accessible-ish name: aria-label, title, text, alt of images inside. */
  name(el: Element): string;
  /**
   * Nothing focused, and the sequential focus starting point at the end of the page:
   * the next Tab leaves the page, the one after starts at the top in real Tab order
   * (positive tabindex first), like on a fresh page load.
   */
  resetFocus(): void;
  /** Text nodes under el that are rendered. */
  textNodes(el: Element, limit: number): Text[];
}

declare global {
  interface Window {
    __bfsg: BfsgHelpers;
  }
}

function install(): void {
  // Bundlers such as tsx/esbuild may wrap functions with __name(); give the page a no-op.
  const g = globalThis as unknown as { __name?: unknown };
  g.__name ??= (fn: unknown) => fn;
  if (window.__bfsg) return;

  const INTERACTIVE = [
    'a[href]',
    'area[href]',
    'button',
    'input:not([type="hidden"])',
    'select',
    'textarea',
    'summary',
    '[contenteditable=""]',
    '[contenteditable="true"]',
    '[role="button"]',
    '[role="link"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="combobox"]',
    '[role="slider"]',
    '[onclick]',
  ].join(',');

  const cssPathIn = (el: Element): string => {
    const parts: string[] = [];
    let node: Element | null = el;
    const root = el.getRootNode() as Document | ShadowRoot;
    while (node) {
      if (node.id) {
        const sel = `#${CSS.escape(node.id)}`;
        try {
          if (root.querySelectorAll(sel).length === 1) {
            parts.unshift(sel);
            break;
          }
        } catch {
          /* invalid selector: fall through */
        }
      }
      if (node === document.documentElement) {
        parts.unshift('html');
        break;
      }
      const tag = node.localName;
      const parent: Element | null = node.parentElement;
      const siblings = parent ? Array.from(parent.children).filter((c) => c.localName === tag) : [];
      parts.unshift(
        siblings.length > 1 ? `${tag}:nth-of-type(${siblings.indexOf(node) + 1})` : tag,
      );
      node = parent;
    }
    return parts.join(' > ');
  };

  const cssPath = (el: Element): string => {
    const root = el.getRootNode();
    if (root instanceof ShadowRoot) return `${cssPath(root.host)} >>> ${cssPathIn(el)}`;
    return cssPathIn(el);
  };

  const snippet = (el: Element): string => {
    const html = el.outerHTML;
    if (html.length <= 500) return html;
    const start = /^<[^>]*>/.exec(html)?.[0] ?? html.slice(0, 500);
    return `${start.slice(0, 497)}…`;
  };

  const clippedAway = (el: Element, rect: DOMRect): boolean => {
    let node = el.parentElement;
    while (node && node !== document.body && node !== document.documentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        const box = node.getBoundingClientRect();
        if (
          rect.right <= box.left + 1 ||
          rect.left >= box.right - 1 ||
          rect.bottom <= box.top + 1 ||
          rect.top >= box.bottom - 1
        ) {
          return true;
        }
      }
      node = node.parentElement;
    }
    return false;
  };

  const isVisible = (el: Element): boolean => {
    if (!el.isConnected) return false;
    if (el.closest('[inert], [aria-hidden="true"]')) return false;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 2 || rect.height <= 2) return false;
    const doc = document.documentElement;
    if (rect.right <= 0 || rect.bottom + window.scrollY <= 0) return false;
    if (rect.left >= Math.max(doc.scrollWidth, window.innerWidth)) return false;
    return !clippedAway(el, rect);
  };

  const deepActive = (): Element | null => {
    let el: Element | null = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    return el;
  };

  const interactive = (root: ParentNode = document): Element[] => {
    const out: Element[] = [];
    const walk = (scope: ParentNode) => {
      out.push(...Array.from(scope.querySelectorAll(INTERACTIVE)));
      for (const host of Array.from(scope.querySelectorAll('*'))) {
        if (host.shadowRoot) walk(host.shadowRoot);
      }
    };
    walk(root);
    return out;
  };

  const tabbable = (el: Element): boolean => {
    const html = el as HTMLElement;
    if ((html as HTMLButtonElement).disabled) return false;
    return typeof html.tabIndex === 'number' && html.tabIndex >= 0;
  };

  const name = (el: Element): string => {
    const label = el.getAttribute('aria-label') ?? el.getAttribute('title') ?? '';
    const alts = Array.from(el.querySelectorAll('img[alt]'))
      .map((i) => i.getAttribute('alt'))
      .join(' ');
    return `${label} ${(el as HTMLElement).innerText ?? ''} ${alts}`.replace(/\s+/g, ' ').trim();
  };

  const resetFocus = (): void => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const marker = document.createElement('span');
    marker.tabIndex = -1;
    document.body.append(marker);
    marker.focus({ preventScroll: true });
    marker.remove();
    window.scrollTo(0, 0);
  };

  const textNodes = (el: Element, limit: number): Text[] => {
    const out: Text[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (!n.textContent?.trim()) return NodeFilter.FILTER_REJECT;
        const parent = n.parentElement;
        if (!parent || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(parent.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    while (out.length < limit && walker.nextNode()) out.push(walker.currentNode as Text);
    return out;
  };

  window.__bfsg = {
    cssPath,
    snippet,
    isVisible,
    deepActive,
    interactive,
    tabbable,
    name,
    resetFocus,
    textNodes,
  };
}

export async function installHelpers(page: Page): Promise<void> {
  await page.evaluate(install);
}
