import { waitForAllAsyncOperations } from '@mnaoumov/typescript-test-toolkit/async-operation-tracking';
import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { getFirstCells } from '../test-helpers/fake-markdown-render.test.helper.ts';
import {
  PAGER_CLASS,
  TablePager
} from './table-pager.ts';

interface Setup {
  readonly containerEl: HTMLElement;
  readonly loadRows: ReturnType<typeof vi.fn<(start: number, end: number) => Promise<HTMLTableRowElement[]>>>;
  readonly pager: TablePager;
  readonly tableEl: HTMLTableElement;
}

function button(containerEl: HTMLElement, label: string): HTMLButtonElement {
  const buttonEl = containerEl.querySelector<HTMLButtonElement>(`:scope button[aria-label="${CSS.escape(label)}"]`);
  if (!buttonEl) {
    throw new Error(`No button ${label}`);
  }
  return buttonEl;
}

function rows(start: number, end: number): HTMLTableRowElement[] {
  return Array.from({ length: end - start }, (_, index) => {
    const rowEl = createEl('tr');
    rowEl.insertCell().setText(String(start + index + 1));
    return rowEl;
  });
}

function setup(rowCount = 120, pageSize = 50, onEditTable?: () => void): Setup {
  const containerEl = createDiv();
  const tableEl = containerEl.createEl('table');
  const loadRows = vi.fn((start: number, end: number) => Promise.resolve(rows(start, end)));
  const pager = new TablePager({ containerEl, loadRows, pageSize, rowCount, tableEl, ...(onEditTable && { onEditTable }) });
  return { containerEl, loadRows, pager, tableEl };
}

function text(containerEl: HTMLElement): string {
  return containerEl.querySelector(`:scope .${PAGER_CLASS}`)?.textContent ?? '';
}

describe('TablePager', () => {
  it('starts on the first page, with the backward buttons off', () => {
    const { containerEl, pager } = setup();
    expect(pager.page).toBe(0);
    expect(pager.pageCount).toBe(3);
    expect(text(containerEl)).toContain('Rows 1-50 of 120');
    expect(text(containerEl)).toContain(' of 3');
    expect(button(containerEl, 'First page').disabled).toBe(true);
    expect(button(containerEl, 'Previous page').disabled).toBe(true);
    expect(button(containerEl, 'Next page').disabled).toBe(false);
    expect(containerEl.querySelector(':scope button[aria-label="Edit the table in the editor"]')).toBeNull();
  });

  it('moves between pages with the buttons and shows each page\'s rows', async () => {
    const { containerEl, loadRows, tableEl } = setup();
    button(containerEl, 'Next page').click();
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(50, 100);
    expect(getFirstCells(tableEl)[0]).toBe('51');

    button(containerEl, 'Last page').click();
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(100, 120);
    expect(text(containerEl)).toContain('Rows 101-120 of 120');
    expect(button(containerEl, 'Next page').disabled).toBe(true);
    expect(button(containerEl, 'Last page').disabled).toBe(true);

    button(containerEl, 'Previous page').click();
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(50, 100);

    button(containerEl, 'First page').click();
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(0, 50);
  });

  it('jumps to the page typed in the box, clamped to the table', async () => {
    const { containerEl, loadRows, pager } = setup();
    const inputEl = containerEl.querySelector<HTMLInputElement>(':scope input');
    if (!inputEl) {
      throw new Error('No input');
    }
    inputEl.value = '2';
    inputEl.dispatchEvent(new Event('change'));
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(50, 100);

    inputEl.value = '99';
    inputEl.dispatchEvent(new Event('change'));
    await waitForAllAsyncOperations();
    expect(pager.page).toBe(2);

    inputEl.value = 'abc';
    inputEl.dispatchEvent(new Event('change'));
    await waitForAllAsyncOperations();
    expect(pager.page).toBe(2);
    expect(inputEl.value).toBe('3');
  });

  it('shows all rows, then goes back to pages', async () => {
    const { containerEl, loadRows, tableEl } = setup();
    const showAllButtonEl = button(containerEl, 'Show all rows');
    showAllButtonEl.click();
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(0, 120);
    expect(getFirstCells(tableEl)).toHaveLength(120);
    expect(text(containerEl)).toContain('Rows 1-120 of 120');
    expect(showAllButtonEl.textContent).toBe('Show pages');
    expect(button(containerEl, 'Next page').disabled).toBe(true);

    button(containerEl, 'Show one page at a time').click();
    await waitForAllAsyncOperations();
    expect(loadRows).toHaveBeenLastCalledWith(0, 50);
    expect(showAllButtonEl.textContent).toBe('Show all');
  });

  it('keeps the rows of the last request when an earlier one finishes later', async () => {
    const { containerEl, loadRows, pager, tableEl } = setup();
    const releases: (() => void)[] = [];
    loadRows.mockImplementationOnce((start, end) =>
      new Promise((resolve) => {
        releases.push((): void => {
          resolve(rows(start, end));
        });
      })
    );
    const first = pager.goToPage(1);
    await pager.goToPage(2);
    expect(containerEl.querySelector(`:scope .${PAGER_CLASS}`)?.classList.contains('is-loading')).toBe(false);
    for (const release of releases) {
      release();
    }
    await first;
    expect(getFirstCells(tableEl)[0]).toBe('101');
  });

  it('adds the body when the table has none, and calls Edit table', async () => {
    const onEditTable = vi.fn();
    const { containerEl, pager, tableEl } = setup(10, 0, onEditTable);
    expect(pager.pageCount).toBe(10);
    await pager.goToPage(3);
    expect(tableEl.tBodies).toHaveLength(1);
    button(containerEl, 'Edit the table in the editor').click();
    await waitForAllAsyncOperations();
    expect(onEditTable).toHaveBeenCalledTimes(1);
  });
});
