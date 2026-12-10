/**
 * @file
 *
 * Produces the desktop frames of a paged table in Reading view and in Live Preview, driving a real Obsidian and
 * writing `images/screenshots/screenshot-desktop-N.png`. These frames are the README images and the community
 * directory listing shots.
 *
 * Excluded from `npm run test:integration` by its file name, see the `capture-screenshots:desktop` project in
 * `scripts/vitest-config.ts`. Capturing is an explicit operation (`npm run capture:screenshots`).
 */

import {
  mkdirSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as sleepInNode } from 'node:timers/promises';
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

const WIDTH_IN_PIXELS = 1200;
const HEIGHT_IN_PIXELS = 800;
const SETTLE_DELAY_IN_MILLISECONDS = 1500;
const POLL_TIMEOUT_IN_MILLISECONDS = 60_000;
const ROW_COUNT = 5000;
const NOTE_PATH = 'Orders 2026.md';
const IMAGES_DIRECTORY = join(process.cwd(), 'images', 'screenshots');

/**
 * The part of Electron's `BrowserWindow` the capture sizes the window with.
 */
interface ElectronBrowserWindow {
  readonly setContentSize: (width: number, height: number) => void;
}

/**
 * Electron's remote module, which reaches the main-process window from the renderer.
 */
interface ElectronRemote {
  readonly getCurrentWindow: () => ElectronBrowserWindow;
}

/**
 * The desktop renderer's window, which can load Electron's remote module.
 */
interface ElectronWindow extends Window {
  readonly require: (id: '@electron/remote') => ElectronRemote;
}

beforeAll(async () => {
  await applyObsidianTheme({ theme: 'dark', vaultPath: vaultPath() });
  await evalInObsidian({
    callback: async ({ app, content, heightInPixels, notePath, widthInPixels }): Promise<void> => {
      const RESIZE_SETTLE_DELAY_IN_MILLISECONDS = 500;
      const browserWindow = (activeWindow as ElectronWindow).require('@electron/remote').getCurrentWindow();
      browserWindow.setContentSize(widthInPixels, heightInPixels);
      await sleep(RESIZE_SETTLE_DELAY_IN_MILLISECONDS);
      // The window's viewport and its content size differ by a border, which the second call takes off.
      browserWindow.setContentSize(2 * widthInPixels - activeWindow.innerWidth, 2 * heightInPixels - activeWindow.innerHeight);
      await app.vault.create(notePath, content);
      app.workspace.leftSplit.collapse();
      app.workspace.rightSplit.collapse();
    },
    input: { content: buildNote(), heightInPixels: HEIGHT_IN_PIXELS, notePath: NOTE_PATH, widthInPixels: WIDTH_IN_PIXELS },
    vaultPath: vaultPath()
  });
});

describe('desktop store screenshots', () => {
  it('1 - a paged table and its pager in Reading view', async () => {
    await showThirdPage('preview', '.markdown-reading-view');
    await shoot(1);
  });

  it('2 - the same table paged in Live Preview', async () => {
    await showThirdPage('live-preview', '.markdown-source-view');
    await shoot(2);
  });
});

function buildNote(): string {
  const CUSTOMERS = ['Blue Fern Bakery', 'Harbour Books', 'North Lane Cycles', 'Olive & Thyme', 'Pine Street Studio'];
  const STATUSES = ['Shipped', 'Packed', 'Paid', '**Overdue**'];
  // A page of 12 rows leaves the heading, the rows and the pager all in one frame.
  const lines = ['---', 'tablePagination:', '  pageSize: 12', '---', '', `${String(ROW_COUNT)} orders in one Markdown table.`, '', '| Order | Customer | Total | Status |', '| ---: | --- | ---: | --- |'];
  for (let row = 1; row <= ROW_COUNT; row++) {
    const customer = CUSTOMERS[row % CUSTOMERS.length] ?? '';
    const status = STATUSES[row * 3 % STATUSES.length] ?? '';
    lines.push(`| ${String(row)} | ${customer} | $${String(row * 37 % 900 + 20)}.00 | ${status} |`);
  }
  return `${lines.join('\n')}\n`;
}

async function shoot(index: number): Promise<void> {
  await sleepInNode(SETTLE_DELAY_IN_MILLISECONDS);
  const bytes = await captureObsidianScreenshot({
    heightInPixels: HEIGHT_IN_PIXELS,
    vaultPath: vaultPath(),
    widthInPixels: WIDTH_IN_PIXELS
  });
  expect(readPngDimensions(bytes)).toStrictEqual({ heightInPixels: HEIGHT_IN_PIXELS, widthInPixels: WIDTH_IN_PIXELS });

  mkdirSync(IMAGES_DIRECTORY, { recursive: true });
  writeFileSync(join(IMAGES_DIRECTORY, `screenshot-desktop-${String(index)}.png`), bytes);
}

async function showThirdPage(mode: string, containerSelector: string): Promise<void> {
  await evalInObsidian({
    async callback({ app, lib: { useVaultConfig }, modeName, notePath }): Promise<void> {
      // The frontmatter is not what the frame is about. Set through the harness rather than `vault.setConfig`,
      // So a late `vault.reloadConfig` cannot undo it before the shots.
      await useVaultConfig({ values: { propertiesInDocument: 'hidden' } });
      const file = app.vault.getFileByPath(notePath);
      if (!file) {
        throw new Error(`No ${notePath}.`);
      }
      await app.workspace.getLeaf(false).openFile(file, { active: true, state: modeName === 'preview' ? { mode: 'preview' } : { mode: 'source', source: false } });
    },
    input: { modeName: mode, notePath: NOTE_PATH },
    vaultPath: vaultPath()
  });
  for (const firstCell of ['1', '13', '25']) {
    await pollInObsidian({
      input: { containerSelector },
      poll: ({ app, containerSelector: selector }) => app.workspace.getMostRecentLeaf()?.view.containerEl.querySelector(`${selector} tbody tr td`)?.textContent ?? '',
      timeoutInMilliseconds: POLL_TIMEOUT_IN_MILLISECONDS,
      timeoutMessage: `the page starting at row ${firstCell}`,
      until: (text) => text === firstCell,
      vaultPath: vaultPath()
    });
    if (firstCell !== '25') {
      await evalInObsidian({
        async callback({ app, containerSelector: selector, lib: { clickElement } }): Promise<void> {
          const buttonEl = app.workspace.getMostRecentLeaf()?.view.containerEl.querySelector<HTMLElement>(`${selector} button[aria-label="Next page"]`);
          if (!buttonEl) {
            throw new Error('No next page button.');
          }
          await clickElement({ element: buttonEl });
        },
        input: { containerSelector },
        vaultPath: vaultPath()
      });
    }
  }
}

function vaultPath(): string {
  return getTemporaryVault().path;
}
