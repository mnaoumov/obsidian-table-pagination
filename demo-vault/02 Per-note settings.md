# Per-note settings

A note can override any setting for itself, under the `tablePagination` key in its properties (the YAML frontmatter at the top of the note). Each key is named like the setting it replaces, as listed in [03 Settings](<./03 Settings.md>):

```yaml
---
tablePagination:
  pageSize: 10
  shouldPageInReadingView: false
---
```

A value of the wrong type is ignored, and the plugin setting applies.

## Try it

This note has 1,000 rows, pages of 10, and is never paged in Reading view.

```codescript-toolkit-button
---
caption: Open a table with its own settings in Live Preview
---
await require('/demoSetup.ts').openTableNote(app, 1000, 'live-preview', { pageSize: 10, shouldPageInReadingView: false });
```

Manual equivalent: add the properties above to a note with a big table and open it.

Switch it to Reading view and the whole table renders, slowly, as Obsidian does without the plugin. That is the way to opt one note out entirely: set both `shouldPageInReadingView` and `shouldPageInLivePreview` to `false`.
