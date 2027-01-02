# Settings

Every setting `Table Pagination` stores, listed by the **key it is written under in `data.json`** rather than by its display label — that is what you see when you open the file, hit a sync conflict, or read a support thread. The same keys override a setting for one note, as [02 Per-note settings](<./02 Per-note settings.md>) shows.

Find them in Obsidian under **Settings → Community plugins → `Table Pagination`**.

## General

- `shouldPageInReadingView`
  - on or off, shown as **Reading view**. On by default: big tables are paged in Reading view.
- `shouldPageInLivePreview`
  - on or off, shown as **Live Preview**. On by default: big tables are paged in Live Preview.
- `rowThreshold`
  - a whole number, shown as **Row threshold**. 200 by default: a table is paged only when it has more body rows than this.
- `pageSize`
  - a whole number, shown as **Page size**. 50 by default: how many rows a page shows.

## Try it

The change applies live, with no reload.

```codescript-toolkit-button
---
caption: Page every table over 20 rows, 5 rows a page
---
await require('/demoSetup.ts').setSettings(app, { pageSize: 5, rowThreshold: 20 });
```

Manual equivalent: set **Row threshold** to 20 and **Page size** to 5 in the settings tab.

Open a button in [01 Big tables](<./01 Big tables.md>) now and the pages are 5 rows long. When you are done, put the settings back:

```codescript-toolkit-button
---
caption: Restore the default settings
---
await require('/demoSetup.ts').resetSettings(app);
```

Manual equivalent: set each setting back to the default listed above.
