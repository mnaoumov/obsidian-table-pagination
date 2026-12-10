/**
 * @file
 *
 * Records the README's hero film: a note holding a 5,000-row table, opened in Reading view one page at a
 * time, paged forward with the pager buttons, sent to the last page and back to the first.
 *
 * It writes PNG frames and a manifest into `demo-films/page-through-table/` through `startFilm()`, and
 * `npm run capture:films` then encodes them into `images/films/` with `encode-demo-films`. The frames are
 * ignored by git; the GIF, the MP4 and the poster are committed.
 *
 * **The film ends on the frame it began with**, so the GIF does not jump when it repeats: the last step
 * goes back to the first page and shoots again. `encode-demo-films --loop=fail` refuses the film otherwise.
 *
 * Excluded from `npm run test:integration` by its file name, and routed by file to the
 * `capture-films:desktop` project in `scripts/vitest-config.ts`.
 */

import { startFilm } from '@mnaoumov/obsidian-dev-toolkit/demo-films/film-recorder';
import { join } from 'node:path';
import process from 'node:process';
import {
  applyObsidianTheme,
  captureObsidianScreenshot,
  evalInObsidian,
  pollInObsidian,
  readPngDimensions
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  beforeAll,
  describe,
  expect,
  it
} from 'vitest';

/**
 * The README film shape: 1200x720 CSS pixels, shot at twice that and shown at width 600.
 */
const WIDTH_IN_PIXELS = 1200;
const HEIGHT_IN_PIXELS = 720;
/**
 * Twice the CSS pixels, so the film stays sharp on a high-density screen.
 */
const DEVICE_SCALE_FACTOR = 2;

const FILMS_DIRECTORY = join(process.cwd(), 'demo-films');
const FILM_NAME = 'page-through-table';

const NOTE_PATH = 'Orders 2026.md';
const ROW_COUNT = 5000;
/**
 * A page of 10 rows leaves the heading, the rows and the pager all in one frame.
 */
const PAGE_SIZE = 10;
const LAST_PAGE_FIRST_ROW = Math.floor((ROW_COUNT - 1) / PAGE_SIZE) * PAGE_SIZE + 1;

const CONTAINER_SELECTOR = '.markdown-reading-view';

/**
 * A render settle: a poll can say the state behind a frame has arrived, never that its pixels have.
 */
const SETTLE_DELAY_IN_MILLISECONDS = 900;

const WAIT_TIMEOUT_IN_MILLISECONDS = 60_000;

beforeAll(async () => {
  const vault = getTemporaryVault();
  vault.populate({ [NOTE_PATH]: buildNote() });
  await vault.syncToDevice();

  await applyObsidianTheme({ theme: 'dark', vaultPath: vaultPath() });

  await pollInObsidian({
    input: { notePath: NOTE_PATH },
    poll({ app, notePath }): boolean {
      return app.vault.getFileByPath(notePath) !== null;
    },
    start({ app }): void {
      // The note and its pager are the subject, so both sidebars give the frame to them.
      app.workspace.leftSplit.collapse();
      app.workspace.rightSplit.collapse();
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the staged note never became readable',
    until: (isPresent: boolean): boolean => isPresent,
    vaultPath: vaultPath()
  });

  await evalInObsidian({
    async callback({ lib: { useVaultConfig } }): Promise<void> {
      // The frontmatter is not what the frame is about. Set through the harness rather than `vault.setConfig`,
      // So a late `vault.reloadConfig` cannot undo it before the shots.
      await useVaultConfig({ values: { propertiesInDocument: 'hidden' } });
    },
    vaultPath: vaultPath()
  });
});

describe('desktop demo film', () => {
  it('page-through-table - page a 5,000-row table in Reading view', async () => {
    await openNote();
    await waitForFirstRow(1);

    const film = await startFilm({ filmsFolder: FILMS_DIRECTORY, name: FILM_NAME, scale: DEVICE_SCALE_FACTOR, theme: 'dark' });

    await film.shot(await shoot(), { caption: 'A 5,000-row table opens at once, one page at a time', hold: 2 });

    await clickPagerButton('Next page', 1 + PAGE_SIZE);
    await film.shot(await shoot(), { caption: 'Next page', hold: 1 });

    await clickPagerButton('Next page', 1 + 2 * PAGE_SIZE);
    await film.shot(await shoot(), { caption: 'Next page', hold: 1 });

    await clickPagerButton('Last page', LAST_PAGE_FIRST_ROW);
    await film.shot(await shoot(), { caption: 'Last page', hold: 1.5 });

    await clickPagerButton('Previous page', LAST_PAGE_FIRST_ROW - PAGE_SIZE);
    await film.shot(await shoot(), { caption: 'Previous page', hold: 1 });

    await clickPagerButton('First page', 1);
    await film.shot(await shoot(), { caption: 'A 5,000-row table opens at once, one page at a time', hold: 0.5 });

    const manifest = await film.finish();
    expect(manifest.frames).toHaveLength(6);
  });
});

function buildNote(): string {
  const CUSTOMERS = ['Blue Fern Bakery', 'Harbour Books', 'North Lane Cycles', 'Olive & Thyme', 'Pine Street Studio'];
  const STATUSES = ['Shipped', 'Packed', 'Paid', '**Overdue**'];
  const lines = [
    '---',
    'tablePagination:',
    `  pageSize: ${String(PAGE_SIZE)}`,
    '---',
    '',
    `${ROW_COUNT.toLocaleString('en-US')} orders in one Markdown table.`,
    '',
    '| Order | Customer | Total | Status |',
    '| ---: | --- | ---: | --- |'
  ];
  for (let row = 1; row <= ROW_COUNT; row++) {
    const customer = CUSTOMERS[row % CUSTOMERS.length] ?? '';
    const status = STATUSES[row * 3 % STATUSES.length] ?? '';
    lines.push(`| ${String(row)} | ${customer} | $${String(row * 37 % 900 + 20)}.00 | ${status} |`);
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Clicks a pager button, and waits until the table's first row is the expected one.
 *
 * @param label - The button's `aria-label`.
 * @param expectedFirstRow - The order number the page must then start with.
 */
async function clickPagerButton(label: string, expectedFirstRow: number): Promise<void> {
  await evalInObsidian({
    async callback({ app, buttonLabel, containerSelector, lib: { clickElement } }): Promise<void> {
      const buttonEl = app.workspace.getMostRecentLeaf()?.view.containerEl.querySelector<HTMLElement>(
        `${containerSelector} button[aria-label="${CSS.escape(buttonLabel)}"]`
      );
      if (!buttonEl) {
        throw new Error(`No ${buttonLabel} button.`);
      }
      await clickElement({ element: buttonEl });
    },
    input: { buttonLabel: label, containerSelector: CONTAINER_SELECTOR },
    vaultPath: vaultPath()
  });
  await waitForFirstRow(expectedFirstRow);
}

async function openNote(): Promise<void> {
  await evalInObsidian({
    async callback({ app, notePath }): Promise<void> {
      const file = app.vault.getFileByPath(notePath);
      if (!file) {
        throw new Error(`No ${notePath}.`);
      }
      await app.workspace.getLeaf(false).openFile(file, { active: true, state: { mode: 'preview' } });
    },
    input: { notePath: NOTE_PATH },
    vaultPath: vaultPath()
  });
}

async function settle(): Promise<void> {
  await evalInObsidian({
    async callback({ settleDelayInMilliseconds }): Promise<void> {
      await sleep(settleDelayInMilliseconds);
    },
    input: { settleDelayInMilliseconds: SETTLE_DELAY_IN_MILLISECONDS },
    vaultPath: vaultPath()
  });
}

async function shoot(): Promise<Uint8Array> {
  const bytes = await captureObsidianScreenshot({
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    heightInPixels: DEVICE_SCALE_FACTOR * HEIGHT_IN_PIXELS,
    vaultPath: vaultPath(),
    widthInPixels: DEVICE_SCALE_FACTOR * WIDTH_IN_PIXELS
  });

  expect(readPngDimensions(bytes)).toStrictEqual({
    heightInPixels: DEVICE_SCALE_FACTOR * HEIGHT_IN_PIXELS,
    widthInPixels: DEVICE_SCALE_FACTOR * WIDTH_IN_PIXELS
  });

  return bytes;
}

function vaultPath(): string {
  return getTemporaryVault().path;
}

async function waitForFirstRow(expectedFirstRow: number): Promise<void> {
  const expectedText = String(expectedFirstRow);
  await pollInObsidian({
    input: { containerSelector: CONTAINER_SELECTOR },
    poll: ({ app, containerSelector }): string => app.workspace.getMostRecentLeaf()?.view.containerEl.querySelector(`${containerSelector} tbody tr td`)?.textContent ?? '',
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: `the page starting at row ${expectedText}`,
    until: (text: string): boolean => text === expectedText,
    vaultPath: vaultPath()
  });
  await settle();
}
