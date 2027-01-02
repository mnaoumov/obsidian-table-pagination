import type {
  App,
  TFile
} from 'obsidian';

import { configureCommunityPlugin } from '@mnaoumov/obsidian-lib/community-plugins';
import { Notice } from 'obsidian';

// Shared code for every `codescript-toolkit-button` in this vault, so each note's button stays a one-liner instead of a
// Block copy-pasted across notes.
//
// The plugin id has to match `manifest.json` exactly: `data.json` is keyed by it.
const PLUGIN_ID = 'table-pagination';

const GENERATED_FOLDER = 'Materials/Generated';
const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_ROW_THRESHOLD = 200;

// A prime step over a round modulus, so the generated populations look shuffled but stay the same every run.
const POPULATION_STEP = 7919;
const POPULATION_LIMIT = 1_000_000;

/**
 * Where a button opens a note.
 */
export type DemoMode = 'live-preview' | 'reading-view';

/**
 * The settings a button can change.
 */
export interface DemoSettings {
  readonly pageSize?: number;
  readonly rowThreshold?: number;
  readonly shouldPageInLivePreview?: boolean;
  readonly shouldPageInReadingView?: boolean;
}

const DEFAULT_SETTINGS: Required<DemoSettings> = {
  pageSize: DEFAULT_PAGE_SIZE,
  rowThreshold: DEFAULT_ROW_THRESHOLD,
  shouldPageInLivePreview: true,
  shouldPageInReadingView: true
};

/**
 * Writes a note holding one table of `rowCount` rows into `Materials/Generated/`, then opens it.
 *
 * The notes are generated rather than committed, so the repository stays small and you can try any size. The
 * folder is gitignored.
 *
 * Manual equivalent: paste a big Markdown table into any note and open it.
 */
export async function openTableNote(app: App, rowCount: number, mode: DemoMode, noteSettings?: DemoSettings): Promise<void> {
  const name = noteSettings ? `Table of ${String(rowCount)} rows, own settings` : `Table of ${String(rowCount)} rows`;
  const file = await writeNote(app, `${GENERATED_FOLDER}/${name}.md`, buildNote(rowCount, noteSettings));
  await app.workspace.getLeaf(false).openFile(file, {
    active: true,
    state: mode === 'reading-view' ? { mode: 'preview' } : { mode: 'source', source: false }
  });
}

/**
 * Puts every setting back to the value a fresh install starts with.
 *
 * Manual equivalent: set each value back in **Settings -> Community plugins** -> `Table Pagination`.
 */
export async function resetSettings(app: App): Promise<void> {
  await setSettings(app, DEFAULT_SETTINGS);
}

/**
 * Changes the plugin's settings.
 *
 * `configureCommunityPlugin` routes through the plugin's own settings component while it is loaded, so the
 * change applies live -- no window reload, and no writing `data.json` behind a running plugin's back, which
 * it would overwrite from memory as it unloads.
 *
 * Manual equivalent: change the same fields in **Settings -> Community plugins** -> `Table Pagination`.
 */
export async function setSettings(app: App, settings: DemoSettings): Promise<void> {
  await configureCommunityPlugin({ app, pluginId: PLUGIN_ID, settings });
  new Notice(`Settings changed: ${JSON.stringify(settings)}. They are live -- no reload needed.`);
}

function buildNote(rowCount: number, noteSettings?: DemoSettings): string {
  const lines: string[] = [];
  if (noteSettings) {
    lines.push('---', 'tablePagination:');
    for (const [key, value] of Object.entries(noteSettings)) {
      lines.push(`  ${key}: ${String(value)}`);
    }
    lines.push('---');
  }
  lines.push(`# Table of ${String(rowCount)} rows`, '', 'A generated note with one big table.', '', '| # | City | Population | Note |', '| ---: | --- | ---: | --- |');
  for (let row = 1; row <= rowCount; row++) {
    lines.push(`| ${String(row)} | City ${String(row)} | ${String((row * POPULATION_STEP) % POPULATION_LIMIT)} | Row **${String(row)}** with *formatting* |`);
  }
  lines.push('', 'The end of the note.', '');
  return lines.join('\n');
}

async function writeNote(app: App, path: string, content: string): Promise<TFile> {
  const existing = app.vault.getFileByPath(path);
  if (existing) {
    await app.vault.modify(existing, content);
    return existing;
  }
  if (!app.vault.getFolderByPath(GENERATED_FOLDER)) {
    await app.vault.createFolder(GENERATED_FOLDER);
  }
  return await app.vault.create(path, content);
}
