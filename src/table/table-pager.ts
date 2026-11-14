/**
 * @file
 *
 * The pager shown under a paged table, the same in Reading view and Live Preview.
 */

import { invokeAsyncSafely } from '@mnaoumov/typescript-lib/async';
import { noopAsync } from '@mnaoumov/typescript-lib/function';

/**
 * Parameters of the {@link TablePager} constructor.
 */
export interface TablePagerConstructorParams {
  /**
   * The element the pager is appended to.
   */
  readonly containerEl: HTMLElement;

  /**
   * Builds the body rows from `start` (inclusive) to `end` (exclusive).
   */
  readonly loadRows: (start: number, end: number) => Promise<HTMLTableRowElement[]>;

  /**
   * Called by the "Edit table" button. The button is shown only when this is given.
   */
  readonly onEditTable?: () => void;

  /**
   * How many rows a page shows.
   */
  readonly pageSize: number;

  /**
   * The number of body rows in the table.
   */
  readonly rowCount: number;

  /**
   * The rendered table whose body the pager replaces.
   */
  readonly tableEl: HTMLTableElement;
}

/**
 * The class of the pager element.
 */
export const PAGER_CLASS = 'table-pagination-pager';

/**
 * A row of controls under a paged table: first, previous, a page number box, next, last, "Show all" and, in Live
 * Preview, "Edit table".
 */
export class TablePager {
  /**
   * The pager element.
   */
  public readonly pagerEl: HTMLElement;

  /**
   * The page shown, from 0.
   *
   * @returns The page index.
   */
  public get page(): number {
    return this._page;
  }

  /**
   * The number of pages.
   *
   * @returns The page count.
   */
  public get pageCount(): number {
    return Math.max(1, Math.ceil(this.rowCount / this.pageSize));
  }

  private _isShowingAll = false;
  private _page = 0;
  private readonly firstButtonEl: HTMLButtonElement;
  private readonly lastButtonEl: HTMLButtonElement;
  private readonly loadRows: (start: number, end: number) => Promise<HTMLTableRowElement[]>;
  private readonly nextButtonEl: HTMLButtonElement;
  private readonly pageCountEl: HTMLElement;
  private readonly pageInputEl: HTMLInputElement;
  private readonly pageSize: number;
  private readonly previousButtonEl: HTMLButtonElement;
  private readonly rangeEl: HTMLElement;
  private renderSequence = 0;
  private readonly rowCount: number;
  private readonly showAllButtonEl: HTMLButtonElement;
  private readonly tableEl: HTMLTableElement;

  public constructor(params: TablePagerConstructorParams) {
    this.pageSize = Math.max(1, params.pageSize);
    this.rowCount = params.rowCount;
    this.loadRows = params.loadRows;
    this.tableEl = params.tableEl;

    this.pagerEl = params.containerEl.createDiv({ cls: PAGER_CLASS });
    this.rangeEl = this.pagerEl.createSpan({ cls: 'table-pagination-range' });
    this.firstButtonEl = this.createButton('«', 'First page', () => this.goToPage(0));
    this.previousButtonEl = this.createButton('‹', 'Previous page', () => this.goToPage(this._page - 1));

    const pageEl = this.pagerEl.createSpan({ cls: 'table-pagination-page' });
    pageEl.appendText('Page ');
    this.pageInputEl = pageEl.createEl('input', {
      attr: { 'aria-label': 'Page number', 'max': String(this.pageCount), 'min': '1' },
      cls: 'table-pagination-page-input',
      type: 'number'
    });
    this.pageInputEl.addEventListener('change', () => {
      const value = this.pageInputEl.value.trim();
      // An empty or invalid number keeps the page shown.
      invokeAsyncSafely(() => this.goToPage(value === '' ? NaN : Number(value) - 1));
    });
    this.pageCountEl = pageEl.createSpan();

    this.nextButtonEl = this.createButton('›', 'Next page', () => this.goToPage(this._page + 1));
    this.lastButtonEl = this.createButton('»', 'Last page', () => this.goToPage(this.pageCount - 1));
    this.showAllButtonEl = this.createButton('Show all', 'Show all rows', () => this._isShowingAll ? this.goToPage(this._page) : this.showAll());

    const onEditTable = params.onEditTable;
    if (onEditTable) {
      this.createButton('Edit table', 'Edit the table in the editor', () => {
        onEditTable();
        return noopAsync();
      });
    }

    this.updateControls();
  }

  /**
   * Shows a page. A page number outside the table is clamped to the first or the last page.
   *
   * @param page - The page index, from 0.
   */
  public async goToPage(page: number): Promise<void> {
    const clampedPage = Number.isFinite(page) ? Math.min(this.pageCount - 1, Math.max(0, Math.floor(page))) : this._page;
    this._page = clampedPage;
    this._isShowingAll = false;
    this.updateControls();
    const start = clampedPage * this.pageSize;
    await this.render(start, Math.min(this.rowCount, start + this.pageSize));
  }

  /**
   * Shows every row of the table.
   */
  public async showAll(): Promise<void> {
    this._isShowingAll = true;
    this.updateControls();
    await this.render(0, this.rowCount);
  }

  private createButton(text: string, label: string, onClick: () => Promise<void>): HTMLButtonElement {
    const buttonEl = this.pagerEl.createEl('button', { attr: { 'aria-label': label }, cls: 'table-pagination-button', text });
    buttonEl.addEventListener('click', (clickEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      invokeAsyncSafely(onClick);
    });
    return buttonEl;
  }

  private async render(start: number, end: number): Promise<void> {
    const sequence = ++this.renderSequence;
    this.pagerEl.addClass('is-loading');
    try {
      const rowEls = await this.loadRows(start, end);
      // A later click wins: rows that arrive after it are dropped.
      if (sequence === this.renderSequence) {
        replaceBodyRows(this.tableEl, rowEls);
      }
    } finally {
      if (sequence === this.renderSequence) {
        this.pagerEl.removeClass('is-loading');
      }
    }
  }

  private updateControls(): void {
    const isFirst = this._page === 0;
    const isLast = this._page >= this.pageCount - 1;
    const start = this._isShowingAll ? 0 : this._page * this.pageSize;
    const end = this._isShowingAll ? this.rowCount : Math.min(this.rowCount, start + this.pageSize);

    this.rangeEl.setText(`Rows ${formatCount(start + 1)}-${formatCount(end)} of ${formatCount(this.rowCount)}`);
    this.pageInputEl.value = String(this._page + 1);
    this.pageCountEl.setText(` of ${formatCount(this.pageCount)}`);
    this.firstButtonEl.disabled = this._isShowingAll || isFirst;
    this.previousButtonEl.disabled = this._isShowingAll || isFirst;
    this.nextButtonEl.disabled = this._isShowingAll || isLast;
    this.lastButtonEl.disabled = this._isShowingAll || isLast;
    this.pageInputEl.disabled = this._isShowingAll;
    this.showAllButtonEl.setText(this._isShowingAll ? 'Show pages' : 'Show all');
    this.showAllButtonEl.setAttribute('aria-label', this._isShowingAll ? 'Show one page at a time' : 'Show all rows');
  }
}

function formatCount(count: number): string {
  return count.toLocaleString('en-US');
}

function replaceBodyRows(tableEl: HTMLTableElement, rowEls: readonly HTMLTableRowElement[]): void {
  const bodyEl = tableEl.tBodies[0] ?? tableEl.createTBody();
  bodyEl.replaceChildren(...rowEls);
}
