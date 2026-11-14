/**
 * @file
 *
 * The per-note override of the plugin settings, read from the note's `tablePagination` frontmatter key.
 */

import { parseYaml } from 'obsidian';

import type { PluginSettings } from '../plugin-settings.ts';

import { readFrontmatterYaml } from './markdown-tables.ts';

/**
 * The settings a paging decision reads.
 */
export type TablePaginationSettings = Readonly<Pick<PluginSettings, 'pageSize' | 'rowThreshold' | 'shouldPageInLivePreview' | 'shouldPageInReadingView'>>;

/**
 * The frontmatter key that holds a note's override.
 */
export const NOTE_SETTINGS_KEY = 'tablePagination';

const MAX_PAGE_SIZE = 10_000;

/**
 * Applies a note's `tablePagination` frontmatter override to the plugin settings. Each member of the override is
 * named like the setting it replaces; a member of the wrong shape is ignored, and the plugin setting applies.
 *
 * @param settings - The plugin settings.
 * @param frontmatter - The note's parsed frontmatter, as user-authored data.
 * @returns The settings for that note.
 */
export function applyNoteSettings(settings: TablePaginationSettings, frontmatter: unknown): TablePaginationSettings {
  if (!isRecord(frontmatter)) {
    return settings;
  }
  const override = frontmatter[NOTE_SETTINGS_KEY];
  if (!isRecord(override)) {
    return settings;
  }
  return {
    pageSize: readCount(override['pageSize'], 1) ?? settings.pageSize,
    rowThreshold: readCount(override['rowThreshold'], 0) ?? settings.rowThreshold,
    shouldPageInLivePreview: readBoolean(override['shouldPageInLivePreview']) ?? settings.shouldPageInLivePreview,
    shouldPageInReadingView: readBoolean(override['shouldPageInReadingView']) ?? settings.shouldPageInReadingView
  };
}

/**
 * Reads a note's settings from its text: the plugin settings with the note's frontmatter override applied.
 * Frontmatter that is not valid YAML overrides nothing.
 *
 * @param settings - The plugin settings.
 * @param getLine - Returns the note's line at a 0-based index, or `undefined` past the end.
 * @returns The settings for that note.
 */
export function getNoteSettings(settings: TablePaginationSettings, getLine: (lineIndex: number) => string | undefined): TablePaginationSettings {
  const yaml = readFrontmatterYaml(getLine);
  if (yaml === null) {
    return settings;
  }
  let frontmatter: unknown;
  try {
    frontmatter = parseYaml(yaml);
  } catch {
    return settings;
  }
  return applyNoteSettings(settings, frontmatter);
}

/**
 * Clamps a page size to a sane range.
 *
 * @param pageSize - The page size.
 * @returns A whole number from 1 to 10,000.
 */
export function normalizePageSize(pageSize: number): number {
  return Number.isFinite(pageSize) ? Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize))) : 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function readCount(value: unknown, min: number): null | number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null;
}
