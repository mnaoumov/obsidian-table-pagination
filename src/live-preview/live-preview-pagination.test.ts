import type {
  Extension,
  StateField
} from '@codemirror/state';
import type { MarkdownFileInfo } from 'obsidian';

import {
  EditorState,
  StateEffect
} from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { waitForAllAsyncOperations } from '@mnaoumov/typescript-test-toolkit/async-operation-tracking';
import {
  editorInfoField,
  editorLivePreviewField,
  MarkdownRenderer
} from 'obsidian';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { TablePaginationSettings } from '../table/note-settings.ts';

import { PAGER_CLASS } from '../table/table-pager.ts';
import {
  fakeMarkdownRender,
  getFirstCells
} from '../test-helpers/fake-markdown-render.test.helper.ts';
import {
  editTableEffect,
  livePreviewPagination,
  PAGED_TABLE_CLASS,
  refreshTablesEffect
} from './live-preview-pagination.ts';

const LIVE_PREVIEW_FIELD = castTo<StateField<boolean>>(editorLivePreviewField);
const INFO_FIELD = castTo<StateField<MarkdownFileInfo>>(editorInfoField);

const SETTINGS: TablePaginationSettings = {
  pageSize: 2,
  rowThreshold: 3,
  shouldPageInLivePreview: true,
  shouldPageInReadingView: true
};

let views: EditorView[] = [];

interface CreateViewOptions {
  readonly extraExtensions?: Extension[];
  readonly isLivePreview?: boolean;
  readonly settings?: TablePaginationSettings;
}

function createView(doc: string, options: CreateViewOptions = {}): EditorView {
  const settings = { ...(options.settings ?? SETTINGS) };
  const view = new EditorView({
    parent: document.body,
    state: EditorState.create({
      doc,
      extensions: [
        LIVE_PREVIEW_FIELD.init(() => options.isLivePreview ?? true),
        livePreviewPagination({ app: App.createConfigured__().asOriginalType__(), getSettings: () => settings }),
        ...(options.extraExtensions ?? [])
      ]
    })
  });
  views.push(view);
  return view;
}

function noteText(rowCount: number, frontmatter = ''): string {
  const lines = ['Intro', '| # | Name |', '| --- | --- |'];
  for (let row = 1; row <= rowCount; row++) {
    lines.push(`| ${String(row)} | Item ${String(row)} |`);
  }
  lines.push('', 'Outro');
  return frontmatter + lines.join('\n');
}

function pagedTables(view: EditorView): HTMLElement[] {
  return [...view.dom.querySelectorAll<HTMLElement>(`:scope .${PAGED_TABLE_CLASS}`)];
}

describe('livePreviewPagination', () => {
  beforeEach(() => {
    fakeMarkdownRender();
  });

  afterEach(() => {
    for (const view of views) {
      view.destroy();
    }
    views = [];
  });

  it('replaces a big table with its first page and a pager', async () => {
    const view = createView(noteText(6), { extraExtensions: [INFO_FIELD.init(() => castTo<MarkdownFileInfo>({ file: { path: 'note.md' } }))] });
    await waitForAllAsyncOperations();
    const [pagedEl] = pagedTables(view);
    expect(pagedEl).toBeDefined();
    const tableEl = pagedEl?.querySelector('table');
    expect(tableEl && getFirstCells(tableEl)).toStrictEqual(['1', '2']);
    expect(pagedEl?.querySelector(`:scope .${PAGER_CLASS}`)?.textContent).toContain('Rows 1-2 of 6');

    pagedEl?.querySelector<HTMLButtonElement>(':scope button[aria-label="Next page"]')?.click();
    await waitForAllAsyncOperations();
    expect(tableEl && getFirstCells(tableEl)).toStrictEqual(['3', '4']);
  });

  it('leaves small tables, Source mode and opted-out notes to Obsidian', async () => {
    const views_ = [
      createView(noteText(3)),
      createView(noteText(6), { isLivePreview: false }),
      createView(noteText(6), { settings: { ...SETTINGS, pageSize: 10 } }),
      createView(noteText(6, '---\ntablePagination:\n  shouldPageInLivePreview: false\n---\n'))
    ];
    await waitForAllAsyncOperations();
    for (const view of views_) {
      expect(pagedTables(view)).toHaveLength(0);
    }
  });

  it('hands a table to the editor with Edit table, and keeps it there while the note is edited', async () => {
    const view = createView(noteText(6));
    await waitForAllAsyncOperations();
    pagedTables(view)[0]?.querySelector<HTMLButtonElement>(':scope button[aria-label="Edit the table in the editor"]')?.click();
    await waitForAllAsyncOperations();
    expect(pagedTables(view)).toHaveLength(0);
    expect(view.state.selection.main.anchor).toBe(view.state.doc.line(2).from);

    view.dispatch({ changes: { from: 0, insert: 'More ' } });
    expect(pagedTables(view)).toHaveLength(0);
  });

  it('rebuilds on a refresh, and keeps its decorations on an unrelated transaction', async () => {
    const view = createView(noteText(6));
    await waitForAllAsyncOperations();
    const [pagedEl] = pagedTables(view);
    view.dispatch({ selection: { anchor: 0 } });
    expect(pagedTables(view)[0]).toBe(pagedEl);
    view.dispatch({ effects: refreshTablesEffect.of(null) });
    expect(pagedTables(view)).toHaveLength(1);
    view.dispatch({ changes: { from: view.state.doc.length, insert: '!' } });
    expect(pagedTables(view)[0]).toBe(pagedEl);
    view.dispatch({ effects: editTableEffect.of(0) });
    expect(pagedTables(view)).toHaveLength(1);
  });

  it('keeps an empty table when the renderer builds none, and reads a note whose frontmatter never closes', async () => {
    vi.mocked(MarkdownRenderer.render).mockResolvedValue();
    const view = createView(noteText(6, '---\n'));
    await waitForAllAsyncOperations();
    const [pagedEl] = pagedTables(view);
    expect(pagedEl?.querySelector('table')).not.toBeNull();
  });

  it('ignores effects it does not own', async () => {
    const otherEffect = StateEffect.define();
    const view = createView(noteText(6));
    await waitForAllAsyncOperations();
    const [pagedEl] = pagedTables(view);
    view.dispatch({ effects: otherEffect.of(null) });
    expect(pagedTables(view)[0]).toBe(pagedEl);
  });

  it('turns paging off when the editor leaves Live Preview', async () => {
    const view = createView(noteText(6));
    await waitForAllAsyncOperations();
    view.setState(EditorState.create({
      doc: noteText(6),
      extensions: [LIVE_PREVIEW_FIELD.init(() => false), livePreviewPagination({ app: App.createConfigured__().asOriginalType__(), getSettings: () => SETTINGS })]
    }));
    expect(pagedTables(view)).toHaveLength(0);
  });
});
