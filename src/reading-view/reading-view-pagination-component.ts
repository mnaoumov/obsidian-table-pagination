/**
 * @file
 *
 * Pages big tables in Reading view, before Obsidian renders them.
 */

import type { MarkdownPostProcessorRegistrar } from '@mnaoumov/obsidian-lib/markdown-post-processor-registrar';
import type {
  App,
  MarkdownPostProcessorContext
} from 'obsidian';

import { ComponentEx } from '@mnaoumov/obsidian-lib/components/component-ex';
import { MonkeyAroundComponent } from '@mnaoumov/obsidian-lib/components/monkey-around-component';
import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';
import { ViewType } from '@obsidian-typings/obsidian-public-latest/implementations';
import {
  MarkdownPreviewRenderer,
  MarkdownRenderChild,
  MarkdownView
} from 'obsidian';

import type { CutResult } from '../table/markdown-tables.ts';
import type { TablePaginationSettings } from '../table/note-settings.ts';

import {
  createLineGetter,
  cutTables
} from '../table/markdown-tables.ts';
import {
  getNoteSettings,
  normalizePageSize
} from '../table/note-settings.ts';
import { TablePager } from '../table/table-pager.ts';
import {
  isRenderingUncut,
  renderTableRows
} from '../table/table-rows-renderer.ts';

interface ReadingViewPaginationComponentConstructorParams {
  readonly app: App;
  readonly getSettings: () => TablePaginationSettings;
  readonly markdownPostProcessorRegistrar: MarkdownPostProcessorRegistrar;
}

/**
 * How many cut notes are remembered for the pager. A renderer sets its text once per change, and the pager of
 * a table is built right after, so only the most recent texts are ever looked up.
 */
const MAX_REMEMBERED_CUTS = 16;

/**
 * Pages big tables in Reading view.
 *
 * Obsidian turns a whole table into HTML in one step whose cost grows with the square of its rows, and only then
 * runs post-processors, so a post-processor cannot save it. Instead, the preview renderer's `set(text)` is
 * patched to blank every row past the first page of each big table before Obsidian parses the text. The blanked
 * rows keep their lines, so every section after the table keeps its line numbers. A post-processor then puts a
 * pager under the cut table, which renders any page, or all rows a chunk at a time, from the note's real rows.
 */
export class ReadingViewPaginationComponent extends ComponentEx {
  private readonly app: App;
  private readonly cuts = new Map<string, CutResult>();
  private readonly getSettings: () => TablePaginationSettings;
  private readonly markdownPostProcessorRegistrar: MarkdownPostProcessorRegistrar;
  private readonly monkeyAroundComponent = new MonkeyAroundComponent();

  public constructor(params: ReadingViewPaginationComponentConstructorParams) {
    super();
    this.app = params.app;
    this.getSettings = params.getSettings;
    this.markdownPostProcessorRegistrar = params.markdownPostProcessorRegistrar;
  }

  /**
   * Cuts a note's text for a preview renderer, and remembers the cut for the pager.
   *
   * @param text - The note's text.
   * @returns The text to render.
   */
  public cutText(text: string): string {
    if (isRenderingUncut()) {
      return text;
    }
    const lines = text.split('\n');
    const settings = getNoteSettings(this.getSettings(), createLineGetter(lines));
    if (!settings.shouldPageInReadingView) {
      return text;
    }
    const cut = cutTables(text, { pageSize: normalizePageSize(settings.pageSize), rowThreshold: settings.rowThreshold });
    if (cut.cutTables.length === 0) {
      return text;
    }
    this.remember(cut);
    return cut.text;
  }

  public override onload(): void {
    this.addChild(this.monkeyAroundComponent);
    this.monkeyAroundComponent.registerMethodPatch({
      $object: MarkdownPreviewRenderer.prototype,
      methodName: 'set',
      patchHandler: ({ originalArguments: [text], originalMethodBound }) => {
        originalMethodBound(this.cutText(text));
      }
    });

    this.markdownPostProcessorRegistrar.registerMarkdownPostProcessor({
      postProcessor: (el, context) => {
        this.addPager(el, context);
      }
    });

    this.register(() => {
      this.cuts.clear();
      this.rerender();
    });
    this.rerender();
  }

  /**
   * Renders every open Reading view again, so a settings change shows at once.
   */
  public rerender(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(ViewType.Markdown)) {
      if (leaf.view instanceof MarkdownView) {
        leaf.view.previewMode.rerender(true);
      }
    }
  }

  private addPager(el: HTMLElement, context: MarkdownPostProcessorContext): void {
    const info = context.getSectionInfo(el);
    if (!info) {
      return;
    }
    const cut = this.cuts.get(info.text);
    const table = cut?.cutTables.find((cutTable) => cutTable.headerLine === info.lineStart);
    const tableEl = el.querySelector('table');
    if (!cut || !table || !tableEl) {
      return;
    }

    const lines = cut.lines;
    const pageSize = normalizePageSize(getNoteSettings(this.getSettings(), createLineGetter(lines)).pageSize);
    const child = new MarkdownRenderChild(el);
    context.addChild(child);
    new TablePager({
      containerEl: el,
      loadRows: (start: number, end: number): Promise<HTMLTableRowElement[]> =>
        renderTableRows({
          app: this.app,
          component: child,
          end,
          lines,
          sourcePath: context.sourcePath,
          start,
          table
        }),
      pageSize,
      rowCount: table.rowCount,
      tableEl
    });
  }

  private remember(cut: CutResult): void {
    this.cuts.delete(cut.text);
    this.cuts.set(cut.text, cut);
    if (this.cuts.size <= MAX_REMEMBERED_CUTS) {
      return;
    }
    this.cuts.delete(ensureNonNullable(this.cuts.keys().next().value));
  }
}
