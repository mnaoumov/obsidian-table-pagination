import {
  describe,
  expect,
  it
} from 'vitest';

import type { TablePaginationSettings } from './note-settings.ts';

import {
  applyNoteSettings,
  getNoteSettings,
  normalizePageSize
} from './note-settings.ts';

const SETTINGS: TablePaginationSettings = {
  pageSize: 50,
  rowThreshold: 200,
  shouldPageInLivePreview: true,
  shouldPageInReadingView: true
};

describe('applyNoteSettings', () => {
  it('overrides each setting the note names', () => {
    expect(applyNoteSettings(SETTINGS, {
      tablePagination: { pageSize: 10, rowThreshold: 0, shouldPageInLivePreview: false, shouldPageInReadingView: false }
    })).toStrictEqual({ pageSize: 10, rowThreshold: 0, shouldPageInLivePreview: false, shouldPageInReadingView: false });
  });

  it('ignores members of the wrong shape', () => {
    expect(applyNoteSettings(SETTINGS, {
      tablePagination: { pageSize: 0, rowThreshold: 1.5, shouldPageInLivePreview: 'no', shouldPageInReadingView: null }
    })).toStrictEqual(SETTINGS);
  });

  it('returns the plugin settings without an override', () => {
    for (const frontmatter of [null, 'text', [], {}, { tablePagination: false }, { tablePagination: [] }]) {
      expect(applyNoteSettings(SETTINGS, frontmatter)).toBe(SETTINGS);
    }
  });
});

describe('getNoteSettings', () => {
  function lineGetter(text: string): (lineIndex: number) => null | string {
    const lines = text.split('\n');
    return (lineIndex) => lines[lineIndex] ?? null;
  }

  it('reads the override from the frontmatter', () => {
    expect(getNoteSettings(SETTINGS, lineGetter('---\ntablePagination:\n  pageSize: 5\n---\nText')).pageSize).toBe(5);
  });

  it('returns the plugin settings without frontmatter, or with invalid YAML', () => {
    expect(getNoteSettings(SETTINGS, lineGetter('Text'))).toBe(SETTINGS);
    expect(getNoteSettings(SETTINGS, lineGetter('---\na: [\n---'))).toBe(SETTINGS);
  });
});

describe('normalizePageSize', () => {
  it('clamps to a whole number from 1 to 10,000', () => {
    expect(normalizePageSize(25.7)).toBe(25);
    expect(normalizePageSize(0)).toBe(1);
    expect(normalizePageSize(1e9)).toBe(10_000);
    expect(normalizePageSize(NaN)).toBe(1);
  });
});
