import { ComponentEx } from '@mnaoumov/obsidian-lib/components/component-ex';
import { noopAsync } from '@mnaoumov/typescript-lib/function';
import { MarkdownRenderer } from 'obsidian';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { fakeMarkdownRender } from '../test-helpers/fake-markdown-render.test.helper.ts';
import { findTables } from './markdown-tables.ts';
import {
  CHUNK_SIZE,
  isRenderingUncut,
  renderMarkdownUncut,
  renderTableRows
} from './table-rows-renderer.ts';

function tableLines(rowCount: number): string[] {
  const lines = ['| # | Name |', '| --- | --- |'];
  for (let row = 1; row <= rowCount; row++) {
    lines.push(`| ${String(row)} | Item ${String(row)} |`);
  }
  return lines;
}

describe('renderMarkdownUncut', () => {
  it('marks the render as uncut only while the renderer reads the text', async () => {
    const seen: boolean[] = [];
    vi.spyOn(MarkdownRenderer, 'render').mockImplementation(() => {
      seen.push(isRenderingUncut());
      return noopAsync();
    });
    await renderMarkdownUncut(App.createConfigured__().asOriginalType__(), 'x', createDiv(), 'note.md', new ComponentEx());
    expect(seen).toStrictEqual([true]);
    expect(isRenderingUncut()).toBe(false);
  });

  it('clears the mark when the renderer throws', async () => {
    vi.spyOn(MarkdownRenderer, 'render').mockImplementation(() => {
      throw new Error('boom');
    });
    await expect(renderMarkdownUncut(App.createConfigured__().asOriginalType__(), 'x', createDiv(), 'note.md', new ComponentEx())).rejects.toThrow('boom');
    expect(isRenderingUncut()).toBe(false);
  });
});

describe('renderTableRows', () => {
  it('renders a range of rows in chunks, each as a small table', async () => {
    const renderSpy = fakeMarkdownRender();
    const lines = tableLines(250);
    const [table] = findTables(lines);
    if (!table) {
      throw new Error('No table');
    }
    const rowEls = await renderTableRows({
      app: App.createConfigured__().asOriginalType__(),
      component: new ComponentEx(),
      end: 250,
      lines,
      sourcePath: 'note.md',
      start: 10,
      table
    });
    expect(rowEls.map((rowEl) => rowEl.firstElementChild?.textContent)).toStrictEqual(Array.from({ length: 240 }, (_, index) => String(index + 11)));
    expect(renderSpy).toHaveBeenCalledTimes(Math.ceil(240 / CHUNK_SIZE));
    expect(renderSpy.mock.calls.map(([, markdown]) => markdown.split('\n').length - 2)).toStrictEqual([100, 100, 40]);
  });
});
