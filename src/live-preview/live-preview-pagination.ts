/**
 * @file
 *
 * Pages big tables in Live Preview, in place of Obsidian's own table widget.
 */

import type {
  EditorState,
  Extension,
  Transaction
} from '@codemirror/state';
import type {
  App,
  MarkdownFileInfo
} from 'obsidian';

import {
  Prec,
  RangeSetBuilder,
  StateEffect,
  StateField
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  WidgetType
} from '@codemirror/view';
import { ComponentEx } from '@mnaoumov/obsidian-lib/components/component-ex';
import { invokeAsyncSafely } from '@mnaoumov/typescript-lib/async';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  editorInfoField,
  editorLivePreviewField
} from 'obsidian';

import type { MarkdownTable } from '../table/markdown-tables.ts';
import type { TablePaginationSettings } from '../table/note-settings.ts';

import {
  buildPageMarkdown,
  findTables
} from '../table/markdown-tables.ts';
import {
  getNoteSettings,
  normalizePageSize
} from '../table/note-settings.ts';
import { TablePager } from '../table/table-pager.ts';
import {
  renderMarkdownUncut,
  renderTableRows
} from '../table/table-rows-renderer.ts';

/**
 * Asks every paged table to be built again, after a settings change.
 */
export const refreshTablesEffect = StateEffect.define();

/**
 * Hands one table, by the position of its first character, to Obsidian's own table editor.
 */
export const editTableEffect = StateEffect.define<number>();

/**
 * The class of the element that replaces a paged table.
 */
export const PAGED_TABLE_CLASS = 'table-pagination-live-preview';

/**
 * What the Live Preview extension reads from the plugin.
 */
export interface LivePreviewPaginationParams {
  /**
   * The app.
   */
  readonly app: App;

  /**
   * Returns the current plugin settings.
   */
  readonly getSettings: () => TablePaginationSettings;
}

interface PagedTablesState {
  readonly decorations: ReturnType<typeof Decoration.set>;
  readonly editedTableStarts: readonly number[];
}

interface PagedTableWidgetConstructorParams {
  readonly app: App;
  readonly lines: readonly string[];
  readonly pageSize: number;
  readonly sourcePath: string;
  readonly table: MarkdownTable;
  readonly tableText: string;
}

const ESTIMATED_ROW_HEIGHT_IN_PIXELS = 30;
const HEADER_AND_DELIMITER_ROW_COUNT = 2;

// The obsidian typings resolve the CodeMirror state package as CommonJS and this module as ESM, so the two
// StateField types differ only by declaration.
const LIVE_PREVIEW_FIELD = castTo<StateField<boolean>>(editorLivePreviewField);
const INFO_FIELD = castTo<StateField<MarkdownFileInfo>>(editorInfoField);

/**
 * The component that owns what a widget's DOM rendered, by the DOM. CodeMirror may hand a DOM built by one widget
 * to an equal widget and destroy it through that one, so this cannot live on the widget.
 */
const widgetComponents = new WeakMap<HTMLElement, ComponentEx>();

class PagedTableWidget extends WidgetType {
  public override get estimatedHeight(): number {
    return (Math.min(this.pageSize, this.table.rowCount) + HEADER_AND_DELIMITER_ROW_COUNT) * ESTIMATED_ROW_HEIGHT_IN_PIXELS;
  }

  private readonly app: App;
  private readonly lines: readonly string[];
  private readonly pageSize: number;
  private readonly sourcePath: string;
  private readonly table: MarkdownTable;
  private readonly tableText: string;

  public constructor(params: PagedTableWidgetConstructorParams) {
    super();
    this.app = params.app;
    this.lines = params.lines;
    this.pageSize = params.pageSize;
    this.sourcePath = params.sourcePath;
    this.table = params.table;
    this.tableText = params.tableText;
  }

  public override destroy(dom: HTMLElement): void {
    widgetComponents.get(dom)?.unload();
    widgetComponents.delete(dom);
  }

  public override eq(other: PagedTableWidget): boolean {
    return other.tableText === this.tableText && other.pageSize === this.pageSize && other.sourcePath === this.sourcePath;
  }

  public toDOM(view: EditorView): HTMLElement {
    const { app, lines, pageSize, sourcePath, table } = this;
    const containerEl = createDiv({ cls: [PAGED_TABLE_CLASS, 'markdown-rendered'] });
    const component = new ComponentEx();
    component.load();
    widgetComponents.set(containerEl, component);
    const tableHostEl = containerEl.createDiv();

    invokeAsyncSafely(async () => {
      await renderMarkdownUncut(app, buildPageMarkdown(lines, table, 0, pageSize), tableHostEl, sourcePath, component);
      const tableEl = tableHostEl.querySelector('table') ?? tableHostEl.createEl('table');
      new TablePager({
        containerEl,
        loadRows: (start: number, end: number): Promise<HTMLTableRowElement[]> => renderTableRows({ app, component, end, lines, sourcePath, start, table }),
        onEditTable: (): void => {
          const from = view.posAtDOM(containerEl);
          view.dispatch({ effects: editTableEffect.of(from), selection: { anchor: from } });
          view.focus();
        },
        pageSize,
        rowCount: table.rowCount,
        tableEl
      });
    });
    return containerEl;
  }
}
/**
 * Builds the Live Preview extension: a state field of block replace decorations over every big table, at the
 * highest precedence, so Obsidian's own table widget is never built for them. Each decoration shows a page of
 * the table and a pager with an "Edit table" button, which hands that table back to Obsidian's table editor
 * until the note is opened again.
 *
 * @param params - What the extension reads from the plugin.
 * @returns The extension.
 */
export function livePreviewPagination(params: LivePreviewPaginationParams): Extension {
  const field = StateField.define<PagedTablesState>({
    create(state): PagedTablesState {
      return buildState(params, state, []);
    },
    provide(stateField): Extension {
      return EditorView.decorations.from(stateField, (value) => value.decorations);
    },
    update(value, transaction): PagedTablesState {
      return updateState(params, value, transaction);
    }
  });
  return Prec.highest(field);
}

function buildState(params: LivePreviewPaginationParams, state: EditorState, editedTableStarts: readonly number[]): PagedTablesState {
  const builder = new RangeSetBuilder<Decoration>();
  const empty: PagedTablesState = { decorations: builder.finish(), editedTableStarts };
  if (!state.field(LIVE_PREVIEW_FIELD, false)) {
    return empty;
  }

  const doc = state.doc;
  function getLine(lineIndex: number): string | undefined {
    return lineIndex < doc.lines ? doc.line(lineIndex + 1).text : undefined;
  }
  const settings = getNoteSettings(params.getSettings(), getLine);
  if (!settings.shouldPageInLivePreview) {
    return empty;
  }

  const pageSize = normalizePageSize(settings.pageSize);
  const lines = doc.toString().split('\n');
  const sourcePath = state.field(INFO_FIELD, false)?.file?.path ?? '';
  const pagedBuilder = new RangeSetBuilder<Decoration>();
  for (const table of findTables(lines)) {
    if (table.rowCount <= settings.rowThreshold || table.rowCount <= pageSize) {
      continue;
    }
    const from = doc.line(table.headerLine + 1).from;
    if (editedTableStarts.includes(from)) {
      continue;
    }
    const to = doc.line(table.lastLine + 1).to;
    const tableText = doc.sliceString(from, to);
    pagedBuilder.add(
      from,
      to,
      Decoration.replace({ block: true, widget: new PagedTableWidget({ app: params.app, lines, pageSize, sourcePath, table, tableText }) })
    );
  }
  return { decorations: pagedBuilder.finish(), editedTableStarts };
}

function updateState(params: LivePreviewPaginationParams, value: PagedTablesState, transaction: Transaction): PagedTablesState {
  let editedTableStarts = value.editedTableStarts;
  let shouldRebuild = transaction.docChanged
    || transaction.startState.field(LIVE_PREVIEW_FIELD, false) !== transaction.state.field(LIVE_PREVIEW_FIELD, false);

  if (transaction.docChanged) {
    editedTableStarts = editedTableStarts.map((position) => transaction.changes.mapPos(position));
  }

  for (const effect of transaction.effects) {
    if (effect.is(editTableEffect)) {
      editedTableStarts = [...editedTableStarts, effect.value];
      shouldRebuild = true;
    } else if (effect.is(refreshTablesEffect)) {
      shouldRebuild = true;
    }
  }

  return shouldRebuild ? buildState(params, transaction.state, editedTableStarts) : value;
}
