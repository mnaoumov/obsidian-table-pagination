import {
  evalInObsidian,
  pollInObsidian
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  describe,
  expect,
  it
} from 'vitest';

// Isolation: `npx vitest run --project integration-tests:desktop src/table-pagination.cross-platform.integration.test.ts`, or `integration-tests:android` for a phone.
//
// Each step is its own short closure, and every wait runs in Node through `pollInObsidian`.

interface TableState {
  readonly firstCell: string;
  readonly hasObsidianTableWidget: boolean;
  readonly pagerText: string;
  readonly rowCount: number;
}

const NOTE_PATH = 'tp/Big table.md';
const ROW_COUNT = 1000;
const POLL_TIMEOUT_IN_MILLISECONDS = 60_000;

describe('table pagination', () => {
  it('pages a big table in Reading view and Live Preview, moves between pages, and hands the table back with Edit table', async () => {
    const vaultPath = getTemporaryVault().path;

    async function openNote(mode: string): Promise<void> {
      await evalInObsidian({
        async callback({ app, mode: modeName, notePath, rowCount }): Promise<void> {
          const lines = ['# Big table', '', '| # | Name |', '| --- | --- |'];
          for (let row = 1; row <= rowCount; row++) {
            lines.push(`| ${String(row)} | Item ${String(row)} |`);
          }
          lines.push('', '## After the table', '');
          const content = lines.join('\n');
          let file = app.vault.getFileByPath(notePath);
          if (file) {
            await app.vault.modify(file, content);
          } else {
            if (!app.vault.getFolderByPath('tp')) {
              await app.vault.createFolder('tp');
            }
            file = await app.vault.create(notePath, content);
          }
          const leaf = app.workspace.getLeaf(false);
          await leaf.openFile(file, { active: true, state: modeName === 'preview' ? { mode: 'preview' } : { mode: 'source', source: false } });
        },
        input: { mode, notePath: NOTE_PATH, rowCount: ROW_COUNT },
        vaultPath
      });
    }

    async function waitForTable(step: string, containerSelector: string, isReady: (state: TableState) => boolean): Promise<TableState> {
      return pollInObsidian({
        input: { containerSelector },
        poll({ app, containerSelector: selector }): TableState {
          const containerEl = app.workspace.getMostRecentLeaf()?.view.containerEl.querySelector(selector);
          return {
            firstCell: containerEl?.querySelector(':scope tbody tr td')?.textContent ?? '',
            hasObsidianTableWidget: Boolean(containerEl?.querySelector('.cm-table-widget')),
            pagerText: containerEl?.querySelector('.table-pagination-pager')?.textContent ?? '',
            rowCount: containerEl?.querySelectorAll(':scope tbody tr').length ?? 0
          };
        },
        timeoutInMilliseconds: POLL_TIMEOUT_IN_MILLISECONDS,
        timeoutMessage: step,
        until: isReady,
        vaultPath
      });
    }

    async function clickPagerButton(containerSelector: string, label: string): Promise<void> {
      await evalInObsidian({
        async callback({ app, containerSelector: selector, label: buttonLabel, lib: { clickElement } }): Promise<void> {
          const buttonEl = app.workspace.getMostRecentLeaf()?.view.containerEl.querySelector<HTMLElement>(`${selector} button[aria-label="${CSS.escape(buttonLabel)}"]`);
          if (!buttonEl) {
            throw new Error(`No ${buttonLabel} button.`);
          }
          buttonEl.scrollIntoView({ block: 'center' });
          await clickElement({ element: buttonEl });
        },
        input: { containerSelector, label },
        vaultPath
      });
    }

    // Reading view: only the first page is built, with the pager under it.
    await openNote('preview');
    const reading = await waitForTable('Reading view first page', '.markdown-reading-view', (state) => state.pagerText !== '');
    expect(reading).toMatchObject({ firstCell: '1', rowCount: 50 });
    expect(reading.pagerText).toContain('Rows 1-50 of 1,000');

    await clickPagerButton('.markdown-reading-view', 'Last page');
    const lastPage = await waitForTable('Reading view last page', '.markdown-reading-view', (state) => state.firstCell === '951');
    expect(lastPage.rowCount).toBe(50);

    // Live Preview: the pager replaces Obsidian's own table widget.
    await openNote('live-preview');
    const livePreview = await waitForTable('Live Preview first page', '.markdown-source-view', (state) => state.pagerText !== '');
    expect(livePreview).toMatchObject({ firstCell: '1', hasObsidianTableWidget: false, rowCount: 50 });

    await clickPagerButton('.markdown-source-view', 'Next page');
    await waitForTable('Live Preview next page', '.markdown-source-view', (state) => state.firstCell === '51');

    await clickPagerButton('.markdown-source-view', 'Edit the table in the editor');
    const editing = await waitForTable('Edit table', '.markdown-source-view', (state) => state.pagerText === '' && state.hasObsidianTableWidget);
    expect(editing.rowCount).toBeGreaterThanOrEqual(ROW_COUNT);
  });
});
