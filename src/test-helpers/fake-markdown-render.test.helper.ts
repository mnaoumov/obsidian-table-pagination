import type { MockInstance } from 'vitest';

import { noopAsync } from '@mnaoumov/typescript-lib/function';
import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';
import { MarkdownRenderer } from 'obsidian';
import { vi } from 'vitest';

import { splitCells } from '../table/markdown-tables.ts';

/**
 * Makes `MarkdownRenderer.render` turn a Markdown table into a real HTML table, as Obsidian does, and record each
 * Markdown it was given. The mock renders nothing on its own.
 *
 * @returns The spy.
 */
export function fakeMarkdownRender(): MockInstance<typeof MarkdownRenderer.render> {
  return vi.spyOn(MarkdownRenderer, 'render').mockImplementation((_app, markdown, el) => {
    const [header, , ...rows] = markdown.split('\n');
    const tableEl = el.createEl('table');
    const headRowEl = tableEl.createTHead().insertRow();
    for (const cell of splitCells(ensureNonNullable(header))) {
      headRowEl.createEl('th', { text: cell });
    }
    const bodyEl = tableEl.createTBody();
    for (const row of rows) {
      const rowEl = bodyEl.insertRow();
      for (const cell of splitCells(row)) {
        rowEl.insertCell().setText(cell);
      }
    }
    return noopAsync();
  });
}

/**
 * Reads the first cell of every body row of a table.
 *
 * @param tableEl - The table.
 * @returns The first cells' text.
 */
export function getFirstCells(tableEl: HTMLTableElement): string[] {
  return [...tableEl.querySelectorAll(':scope > tbody > tr')].map((rowEl) => ensureNonNullable(rowEl.firstElementChild).textContent);
}
