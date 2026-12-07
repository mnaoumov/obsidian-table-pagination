import {
  describe,
  expect,
  it
} from 'vitest';

import {
  buildPageMarkdown,
  cutTables,
  findTables,
  readFrontmatterYaml,
  splitCells
} from './markdown-tables.ts';

function tableLines(rowCount: number): string[] {
  const lines = ['| # | Name |', '| --- | --- |'];
  for (let row = 1; row <= rowCount; row++) {
    lines.push(`| ${String(row)} | Item ${String(row)} |`);
  }
  return lines;
}

describe('splitCells', () => {
  it('splits on pipes and drops the outer ones', () => {
    expect(splitCells('| a | b |')).toStrictEqual(['a', 'b']);
    expect(splitCells('a | b')).toStrictEqual(['a', 'b']);
  });

  it('keeps an escaped pipe inside its cell', () => {
    expect(splitCells('| a \\| b | c |')).toStrictEqual(['a \\| b', 'c']);
    expect(splitCells('a | b \\|')).toStrictEqual(['a', 'b \\|']);
  });
});

describe('readFrontmatterYaml', () => {
  it('returns the YAML between the fences', () => {
    const lines = ['---', 'a: 1', 'b: 2', '---', 'text'];
    expect(readFrontmatterYaml((index) => lines[index] ?? null)).toBe('a: 1\nb: 2');
  });

  it('accepts the YAML document end marker and an empty frontmatter', () => {
    expect(readFrontmatterYaml((index) => ['---', 'a: 1', '...'][index] ?? null)).toBe('a: 1');
    expect(readFrontmatterYaml((index) => ['---', '---'][index] ?? null)).toBe('');
  });

  it('returns null without an opening or a closing fence', () => {
    expect(readFrontmatterYaml((index) => ['text', '---'][index] ?? null)).toBeNull();
    expect(readFrontmatterYaml((index) => ['---', 'a: 1'][index] ?? null)).toBeNull();
  });
});

describe('findTables', () => {
  it('finds a table with its body rows', () => {
    const lines = ['Intro', '', ...tableLines(3), '', 'Outro'];
    expect(findTables(lines)).toStrictEqual([{ delimiterLine: 3, headerLine: 2, lastLine: 6, rowCount: 3 }]);
  });

  it('finds a table with no body rows, and one at the end of the note', () => {
    expect(findTables(tableLines(0))).toStrictEqual([{ delimiterLine: 1, headerLine: 0, lastLine: 1, rowCount: 0 }]);
  });

  it('ends the body at a blank line, a line without a pipe or a line that starts another block', () => {
    for (const breaker of ['', 'plain text', '# Heading | x', '> quote | x', '- item | x', '1. item | x', '```', '<div> | x', '***']) {
      const lines = [...tableLines(2), breaker, '| 9 | Nine |'];
      expect(findTables(lines)[0]?.rowCount).toBe(2);
    }
  });

  it('needs a delimiter row with as many cells as the header', () => {
    expect(findTables(['| a | b |', '| --- |', '| 1 | 2 |'])).toStrictEqual([]);
    expect(findTables(['| a | b |', '| --- | x |', '| 1 | 2 |'])).toStrictEqual([]);
    expect(findTables(['| a | b |', 'text'])).toStrictEqual([]);
    expect(findTables(['| a | b |'])).toStrictEqual([]);
    expect(findTables(['| a |', '- --'])).toStrictEqual([]);
  });

  it('accepts aligned delimiter cells and rows without outer pipes', () => {
    expect(findTables(['a | b', ':--- | ---:', '1 | 2'])).toStrictEqual([{ delimiterLine: 1, headerLine: 0, lastLine: 2, rowCount: 1 }]);
  });

  it('skips the frontmatter, fenced code, indented code, quotes and lists', () => {
    const lines = [
      '---',
      '| a | b |',
      '| - | - |',
      '---',
      '```md',
      '| a | b |',
      '| - | - |',
      '````',
      '~~~',
      '```',
      '| a | b |',
      '| - | - |',
      '~~~',
      '    | a | b |',
      '    | - | - |',
      '> | a | b |',
      '> | - | - |',
      '- | a | b |',
      '',
      ...tableLines(1)
    ];
    expect(findTables(lines)).toStrictEqual([{ delimiterLine: 20, headerLine: 19, lastLine: 21, rowCount: 1 }]);
  });

  it('finds every table in a note', () => {
    const lines = [...tableLines(2), '', ...tableLines(3)];
    expect(findTables(lines).map((table) => table.rowCount)).toStrictEqual([2, 3]);
  });
});

describe('cutTables', () => {
  it('blanks the rows past the first page of a table over the threshold, keeping the line count', () => {
    const text = ['Intro', ...tableLines(10), 'Outro'].join('\n');
    const result = cutTables(text, { pageSize: 3, rowThreshold: 5 });
    const cutLines = result.text.split('\n');
    expect(cutLines).toHaveLength(text.split('\n').length);
    expect(cutLines.slice(0, 6)).toStrictEqual(['Intro', '| # | Name |', '| --- | --- |', '| 1 | Item 1 |', '| 2 | Item 2 |', '| 3 | Item 3 |']);
    expect(cutLines.slice(6, 13).every((line) => line === '')).toBe(true);
    expect(cutLines[13]).toBe('Outro');
    expect(result.cutTables).toStrictEqual([{ delimiterLine: 2, headerLine: 1, lastLine: 12, rowCount: 10 }]);
    expect(result.lines).toStrictEqual(text.split('\n'));
  });

  it('leaves the text alone when no table passes the threshold or the page size', () => {
    const text = tableLines(10).join('\n');
    expect(cutTables(text, { pageSize: 3, rowThreshold: 10 })).toMatchObject({ cutTables: [], text });
    expect(cutTables(text, { pageSize: 10, rowThreshold: 5 })).toMatchObject({ cutTables: [], text });
  });
});

describe('buildPageMarkdown', () => {
  it('builds a page from the header, the delimiter and a slice of the rows', () => {
    const lines = tableLines(5);
    const [table] = findTables(lines);
    expect(table).toBeDefined();
    if (!table) {
      return;
    }
    expect(buildPageMarkdown(lines, table, 1, 3)).toBe('| # | Name |\n| --- | --- |\n| 2 | Item 2 |\n| 3 | Item 3 |');
    expect(buildPageMarkdown(lines, table, -5, 99).split('\n')).toHaveLength(7);
    expect(buildPageMarkdown(lines, table, 4, 2)).toBe('| # | Name |\n| --- | --- |');
    expect(buildPageMarkdown([], table, 0, 1)).toBe('\n');
  });
});
