/**
 * @file
 *
 * Finds native Markdown tables in a note's text and cuts the rows past the first page, without parsing the
 * whole note as Markdown.
 */

/**
 * The text a renderer gets in place of the note's text, and the tables that lost rows to it.
 */
import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';

export interface CutResult {
  /**
   * The tables whose rows past the first page were blanked.
   */
  readonly cutTables: readonly MarkdownTable[];

  /**
   * The note's original lines.
   */
  readonly lines: readonly string[];

  /**
   * The text with every cut row blanked. It has exactly as many lines as the original, so every line number
   * after a cut table stays right.
   */
  readonly text: string;
}

/**
 * When a table is paged.
 */
export interface CutTablesOptions {
  /**
   * How many body rows a page shows.
   */
  readonly pageSize: number;

  /**
   * A table is paged only when it has more body rows than this.
   */
  readonly rowThreshold: number;
}

/**
 * A native Markdown table, located by its line numbers (0-based) in the note's text.
 */
export interface MarkdownTable {
  /**
   * The line of the delimiter row (`| --- | --- |`), right under the header.
   */
  readonly delimiterLine: number;

  /**
   * The line of the header row.
   */
  readonly headerLine: number;

  /**
   * The last body row's line. Equal to {@link MarkdownTable.delimiterLine} for a table with no body rows.
   */
  readonly lastLine: number;

  /**
   * The number of body rows.
   */
  readonly rowCount: number;
}

const ATX_HEADING_REGEXP = /^ {0,3}#{1,6}(?:\s|$)/u;
const BLOCKQUOTE_REGEXP = /^ {0,3}>/u;
const DELIMITER_CELL_REGEXP = /^:?-+:?$/u;
const FENCE_REGEXP = /^ {0,3}(?<fence>`{3,}|~{3,})/u;
const HTML_BLOCK_REGEXP = /^ {0,3}</u;
const INDENTED_CODE_REGEXP = /^(?: {4}|\t)/u;
const LIST_ITEM_REGEXP = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:\s|$)/u;
const THEMATIC_BREAK_REGEXP = /^ {0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/u;

/**
 * Builds the Markdown of one page of a table: its header, its delimiter row, and the body rows from `start`
 * (inclusive) to `end` (exclusive), both counted from the first body row.
 *
 * @param lines - The note's lines.
 * @param table - The table.
 * @param start - The first body row of the page.
 * @param end - The body row after the page's last.
 * @returns The page as a Markdown table.
 */
export function buildPageMarkdown(lines: readonly string[], table: MarkdownTable, start: number, end: number): string {
  const firstRowLine = table.delimiterLine + 1;
  const from = firstRowLine + Math.max(0, start);
  const to = firstRowLine + Math.min(table.rowCount, end);
  return [
    lines[table.headerLine] ?? '',
    lines[table.delimiterLine] ?? '',
    ...lines.slice(from, Math.max(from, to))
  ].join('\n');
}

/**
 * Creates a line getter over a note's lines, for {@link readFrontmatterYaml}.
 *
 * @param lines - The note's lines.
 * @returns A function that returns the line at a 0-based index, or `null` past the end.
 */
export function createLineGetter(lines: readonly string[]): (lineIndex: number) => null | string {
  return (lineIndex) => lines[lineIndex] ?? null;
}

/**
 * Blanks every body row past the first page of each table that is longer than the threshold, keeping the line
 * count, so a renderer builds only the first page.
 *
 * @param text - The note's text.
 * @param options - When a table is paged.
 * @returns The cut text and the tables that were cut.
 */
export function cutTables(text: string, options: CutTablesOptions): CutResult {
  const lines = text.split('\n');
  const tablesToCut = findTables(lines).filter((table) => shouldPage(table, options));
  if (tablesToCut.length === 0) {
    return { cutTables: tablesToCut, lines, text };
  }

  const cutLines = [...lines];
  for (const table of tablesToCut) {
    for (let line = table.delimiterLine + 1 + options.pageSize; line <= table.lastLine; line++) {
      cutLines[line] = '';
    }
  }
  return { cutTables: tablesToCut, lines, text: cutLines.join('\n') };
}

/**
 * Finds the native Markdown tables at the top level of a note: not inside the frontmatter, a code block, a
 * blockquote or a list item.
 *
 * A table is a header row and a delimiter row with the same number of cells, then body rows. The body ends at
 * the first blank line, the first line with no `|`, or the first line that starts another block (a heading, a
 * blockquote, a list item, a code fence, an HTML block or a thematic break), so a row is never mistaken for
 * text that is not part of the table.
 *
 * @param lines - The note's lines.
 * @returns The tables, in order.
 */
export function findTables(lines: readonly string[]): MarkdownTable[] {
  const tables: MarkdownTable[] = [];
  let lineIndex = getFrontmatterEnd(lines);
  let openFence: null | string = null;

  while (lineIndex < lines.length) {
    const line = ensureNonNullable(lines[lineIndex]);

    if (openFence !== null) {
      if (isFenceClose(line, openFence)) {
        openFence = null;
      }
      lineIndex++;
      continue;
    }

    const fence = FENCE_REGEXP.exec(line)?.groups?.['fence'];
    if (fence !== undefined) {
      openFence = fence;
      lineIndex++;
      continue;
    }

    const table = readTable(lines, lineIndex);
    if (table) {
      tables.push(table);
      lineIndex = table.lastLine + 1;
      continue;
    }

    lineIndex++;
  }

  return tables;
}

/**
 * Reads the YAML of a note's frontmatter, line by line, so a caller holding a long document reads only the
 * frontmatter's lines.
 *
 * @param getLine - Returns the line at a 0-based index, or `null` past the end.
 * @returns The frontmatter's YAML, or `null` when the note has no closed frontmatter.
 */
export function readFrontmatterYaml(getLine: (lineIndex: number) => null | string): null | string {
  const closingLine = findFrontmatterClosingLine(getLine);
  if (closingLine === null) {
    return null;
  }
  const yamlLines: string[] = [];
  for (let lineIndex = 1; lineIndex < closingLine; lineIndex++) {
    yamlLines.push(ensureNonNullable(getLine(lineIndex)));
  }
  return yamlLines.join('\n');
}

/**
 * Splits a table row into its cells, on every `|` that is not escaped. A leading and a trailing `|` are
 * dropped.
 *
 * @param line - The row.
 * @returns The trimmed cells.
 */
export function splitCells(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let isEscaped = false;
  for (const char of line.trim()) {
    if (isEscaped) {
      cell += char;
      isEscaped = false;
    } else if (char === '\\') {
      cell += char;
      isEscaped = true;
    } else if (char === '|') {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);

  const trimmed = line.trim();
  if (trimmed.startsWith('|')) {
    cells.shift();
  }
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|') && cells.length > 0) {
    cells.pop();
  }
  return cells.map((value) => value.trim());
}

function findFrontmatterClosingLine(getLine: (lineIndex: number) => null | string): null | number {
  if (getLine(0)?.trimEnd() !== '---') {
    return null;
  }
  for (let lineIndex = 1;; lineIndex++) {
    const line = getLine(lineIndex)?.trimEnd() ?? null;
    if (line === null) {
      return null;
    }
    if (line === '---' || line === '...') {
      return lineIndex;
    }
  }
}

function getFrontmatterEnd(lines: readonly string[]): number {
  const closingLine = findFrontmatterClosingLine(createLineGetter(lines));
  return closingLine === null ? 0 : closingLine + 1;
}

function hasUnescapedPipe(line: string): boolean {
  return /(?:^|[^\\])\|/u.test(line);
}

function isBlockStart(line: string): boolean {
  return ATX_HEADING_REGEXP.test(line)
    || BLOCKQUOTE_REGEXP.test(line)
    || FENCE_REGEXP.test(line)
    || HTML_BLOCK_REGEXP.test(line)
    || LIST_ITEM_REGEXP.test(line)
    || THEMATIC_BREAK_REGEXP.test(line);
}

function isBodyRow(line: string): boolean {
  return line.trim() !== '' && hasUnescapedPipe(line) && !isBlockStart(line);
}

function isDelimiterRow(line: string): boolean {
  if (!line.includes('-') || (isBlockStart(line) && !line.includes('|'))) {
    return false;
  }
  const cells = splitCells(line);
  return cells.length > 0 && cells.every((cell) => DELIMITER_CELL_REGEXP.test(cell));
}

function isFenceClose(line: string, openFence: string): boolean {
  const fenceChar = openFence.charAt(0);
  const trimmed = line.trim();
  return /^ {0,3}(?:`{3,}|~{3,})\s*$/u.test(line) && trimmed.startsWith(fenceChar) && trimmed.length >= openFence.length;
}

function isHeaderRow(line: string): boolean {
  return line.trim() !== '' && hasUnescapedPipe(line) && !INDENTED_CODE_REGEXP.test(line) && !isBlockStart(line);
}

function readTable(lines: readonly string[], headerLine: number): MarkdownTable | null {
  const header = ensureNonNullable(lines[headerLine]);
  const delimiter = lines[headerLine + 1];
  if (delimiter === undefined || !isHeaderRow(header) || !isDelimiterRow(delimiter) || (splitCells(header).length !== splitCells(delimiter).length)) {
    return null;
  }

  const delimiterLine = headerLine + 1;
  let lastLine = delimiterLine;
  while (lastLine + 1 < lines.length && isBodyRow(ensureNonNullable(lines[lastLine + 1]))) {
    lastLine++;
  }
  return { delimiterLine, headerLine, lastLine, rowCount: lastLine - delimiterLine };
}

function shouldPage(table: MarkdownTable, options: CutTablesOptions): boolean {
  return table.rowCount > options.rowThreshold && table.rowCount > options.pageSize;
}
