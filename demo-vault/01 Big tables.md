# Big tables

`Table Pagination` pages any Markdown table with more body rows than the **row threshold** (200 by default). Smaller tables are left exactly as Obsidian renders them.

A paged table shows one page of rows (50 by default) and a pager under it:

1. `«` and `»` go to the first and the last page, `‹` and `›` to the previous and the next one.
2. The page box jumps to the page you type.
3. **Show all** shows every row, and **Show pages** goes back to one page at a time. Showing all rows renders them a chunk at a time, which keeps even a long table far faster than Obsidian's own single step.

The note itself is never changed: the rows are only hidden from the renderer.

## Reading view

```codescript-toolkit-button
---
caption: Open a table of 2,000 rows in Reading view
---
await require('/demoSetup.ts').openTableNote(app, 2000, 'reading-view');
```

Manual equivalent: open any note with a big table and switch to Reading view (`Ctrl+E` / `Cmd+E`).

Everything after the table keeps its place: links to a heading below the table, and the outline, still land on the right line.

## Live Preview

```codescript-toolkit-button
---
caption: Open a table of 2,000 rows in Live Preview
---
await require('/demoSetup.ts').openTableNote(app, 2000, 'live-preview');
```

Manual equivalent: open the note in Live Preview, the default editing mode.

In Live Preview the pager replaces Obsidian's table editor, so the table is not editable while it is paged. Press **Edit table** to hand it back to Obsidian's table editor; it stays editable until you open the note again. Source mode always shows the raw text.

## How much faster

Measured on Obsidian 1.15.1 on a busy desktop machine, opening a note with one table of 5,000 rows:

| Mode | Without the plugin | With it |
| --- | ---: | ---: |
| Reading view | 13.4 s | 1.6 s |
| Live Preview | 16.7 s | 1.5 s |

Typing in a note that holds a big table stays slow in every mode, Source mode included. That cost is inside Obsidian's editor, and no plugin can remove it.
