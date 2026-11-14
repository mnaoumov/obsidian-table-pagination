import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  describe,
  expect,
  it
} from 'vitest';

// Regression guard for the reason this plugin exists. Run: `npm run test:integration:desktop:performance`.
//
// Without the plugin, Obsidian 1.15.1 took 13.4 s to open one 5,000-row table in Reading view and 16.7 s in
// Live Preview (measured with the probe suite this was built from). With it, 0.05 s and 0.57 s. The bound below
// is far above those, so a busy machine does not fail it, and far below the unpaged cost, so losing either hook
// does.

interface OpenMeasurement {
  readonly mode: string;
  readonly readyInMilliseconds: number;
  readonly rowsInView: number;
}

const ROW_COUNT = 5000;
const MAX_OPEN_IN_MILLISECONDS = 6000;

describe('table pagination performance', () => {
  for (const mode of ['preview', 'live-preview'] as const) {
    it(`opens a note with one ${String(ROW_COUNT)}-row table quickly in ${mode}`, async () => {
      const result = await evalInObsidian({
        async callback({ app, lib: { waitUntil }, mode: modeName, rowCount }): Promise<OpenMeasurement> {
          const lines = ['# Big table', '', '| # | Name | Value | Note |', '| --- | --- | --- | --- |'];
          for (let row = 1; row <= rowCount; row++) {
            lines.push(`| ${String(row)} | Item ${String(row)} | ${String((row * 37) % 1000)} | Some note text for row ${String(row)} |`);
          }
          lines.push('', 'Last line.', '');
          const file = await app.vault.create(`Performance ${modeName}.md`, lines.join('\n'));
          const leaf = app.workspace.getLeaf('tab');
          const selector = modeName === 'preview' ? '.markdown-reading-view .table-pagination-pager' : '.markdown-source-view .table-pagination-pager';
          const start = performance.now();
          await leaf.openFile(file, { active: true, state: modeName === 'preview' ? { mode: 'preview' } : { mode: 'source', source: false } });
          await waitUntil({ predicate: () => leaf.view.containerEl.querySelector(selector) !== null, timeoutInMilliseconds: 120_000 });
          const readyInMilliseconds = Math.round(performance.now() - start);
          const rowsInView = leaf.view.containerEl.querySelectorAll(modeName === 'preview' ? '.markdown-reading-view tbody tr' : '.markdown-source-view tbody tr').length;
          leaf.detach();
          await app.vault.delete(file);
          return { mode: modeName, readyInMilliseconds, rowsInView };
        },
        input: { mode, rowCount: ROW_COUNT },
        vaultPath: getTemporaryVault().path
      });
      console.warn(`TABLE-PAGINATION-PERFORMANCE ${JSON.stringify(result)}`);
      expect(result.rowsInView).toBeLessThanOrEqual(50);
      expect(result.readyInMilliseconds).toBeLessThan(MAX_OPEN_IN_MILLISECONDS);
    });
  }
});
