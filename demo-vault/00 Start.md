# Start here

This is an [Obsidian](https://obsidian.md/) vault that documents the [Table Pagination](https://github.com/mnaoumov/obsidian-table-pagination/) plugin by demonstrating it. Every feature has a note that says what it does and why you would want it, and a button you can press to watch it happen.

A note holding one big Markdown table opens slowly in Obsidian: a table of 5,000 rows can take many seconds in Reading view and in Live Preview, because Obsidian turns the whole table into HTML in one step whose cost grows with the square of its rows. `Table Pagination` shows such a table one page at a time, and cuts the rows before Obsidian renders them, so the note opens as fast as a short one.

## Your first minute

Below this paragraph is a **code button** — a captioned rectangle. It is not a picture of a button: **clicking it runs the code**, and the result appears underneath it. The `</>` toggle beside the caption reveals the code it runs, so nothing here is a black box.

```codescript-toolkit-button
---
caption: Open a note with a table of 5,000 rows in Reading view
---
await require('/demoSetup.ts').openTableNote(app, 5000, 'reading-view');
```

The note opens at once, and its table shows rows 1 to 50 with a pager under it. Press **›** for the next page, type a page number, or press **Show all**.

Every button in this vault also states its **manual equivalent**, so you learn the real steps rather than depending on the buttons.

## Features

| Note | What it covers |
| --- | --- |
| [01 Big tables](<./01 Big tables.md>) | Paging in Reading view and Live Preview, the pager, and Edit table. |
| [02 Per-note settings](<./02 Per-note settings.md>) | Overriding any setting for one note through its properties (the YAML frontmatter at the top of the note). |
| [03 Settings](<./03 Settings.md>) | Every setting, by the key it is stored under in `data.json`. |

## Materials

The buttons write the notes they open into `Materials/Generated/`, so you can try a table of any size without building one. That folder is not part of the repository.
