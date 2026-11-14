/**
 * @file
 *
 * Renders a range of a table's rows through Obsidian's own Markdown renderer, a bounded chunk at a time.
 */

import type {
  App,
  Component
} from 'obsidian';

import { MarkdownRenderer } from 'obsidian';

import type { MarkdownTable } from './markdown-tables.ts';

import { buildPageMarkdown } from './markdown-tables.ts';

/**
 * Obsidian's Markdown-to-HTML step for one table grows with the square of its rows, so rows are rendered in
 * tables of at most this many rows and then moved into one body.
 */
export const CHUNK_SIZE = 100;

const uncutRenderState = { depth: 0 };

/**
 * Parameters of {@link renderTableRows}.
 */
export interface RenderTableRowsParams {
  /**
   * The app.
   */
  readonly app: App;

  /**
   * The component that owns whatever the rendered cells register.
   */
  readonly component: Component;

  /**
   * The body row after the range's last, counted from the first body row.
   */
  readonly end: number;

  /**
   * The note's lines.
   */
  readonly lines: readonly string[];

  /**
   * The path of the note, to resolve links in the cells.
   */
  readonly sourcePath: string;

  /**
   * The first body row of the range.
   */
  readonly start: number;

  /**
   * The table.
   */
  readonly table: MarkdownTable;
}

/**
 * Whether a render that must not be cut is in progress. The Reading view hook passes such renders through
 * untouched, because they are this plugin's own pages.
 *
 * @returns Whether the current render is one of this plugin's pages.
 */
export function isRenderingUncut(): boolean {
  return uncutRenderState.depth > 0;
}

/**
 * Renders Markdown with {@link MarkdownRenderer.render}, telling the Reading view hook not to cut it.
 *
 * @param app - The app.
 * @param markdown - The Markdown.
 * @param el - The element to render into.
 * @param sourcePath - The note's path.
 * @param component - The owner of the rendered children.
 */
export async function renderMarkdownUncut(app: App, markdown: string, el: HTMLElement, sourcePath: string, component: Component): Promise<void> {
  uncutRenderState.depth++;
  let promise: Promise<void>;
  try {
    // The renderer reads the text synchronously, so the flag only needs to cover the call itself.
    promise = MarkdownRenderer.render(app, markdown, el, sourcePath, component);
  } finally {
    uncutRenderState.depth--;
  }
  await promise;
}

/**
 * Renders the given range of a table's body rows.
 *
 * @param params - The parameters.
 * @returns The rendered rows, detached.
 */
export async function renderTableRows(params: RenderTableRowsParams): Promise<HTMLTableRowElement[]> {
  const { app, component, end, lines, sourcePath, start, table } = params;
  const rowEls: HTMLTableRowElement[] = [];
  for (let chunkStart = start; chunkStart < end; chunkStart += CHUNK_SIZE) {
    const chunkEl = createDiv();
    await renderMarkdownUncut(app, buildPageMarkdown(lines, table, chunkStart, Math.min(end, chunkStart + CHUNK_SIZE)), chunkEl, sourcePath, component);
    rowEls.push(...chunkEl.querySelectorAll<HTMLTableRowElement>(':scope tbody > tr'));
  }
  return rowEls;
}
