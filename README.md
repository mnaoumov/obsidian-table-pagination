# Table Pagination

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/mnaoumov) [![GitHub release](https://img.shields.io/github/v/release/mnaoumov/obsidian-table-pagination)](https://github.com/mnaoumov/obsidian-table-pagination/releases) [![Obsidian downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json&query=%24%5B%27table-pagination%27%5D.downloads&label=Obsidian%20downloads)](https://community.obsidian.md/plugins/table-pagination) [![Minimum Obsidian version](https://img.shields.io/github/manifest-json/minAppVersion/mnaoumov/obsidian-table-pagination?label=Obsidian)](https://github.com/mnaoumov/obsidian-table-pagination/blob/main/manifest.json) [![CI](https://img.shields.io/github/actions/workflow/status/mnaoumov/obsidian-table-pagination/ci.yml?branch=main&label=CI)](https://github.com/mnaoumov/obsidian-table-pagination/actions/workflows/ci.yml) [![Coverage: 100%](https://img.shields.io/badge/coverage-100%25-brightgreen)](https://github.com/mnaoumov/obsidian-table-pagination)

Pages big Markdown tables in Reading view and Live Preview, so notes holding them open fast.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-table-pagination/blob/HEAD/images/films/page-through-table.mp4"><picture><source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/mnaoumov/obsidian-table-pagination/HEAD/images/films/page-through-table.png"><img src="images/films/page-through-table.gif" alt="A note with a 5,000-row table opens in Reading view one page at a time, and the pager steps to the next pages, the last page and back to the first" width="600"></picture></a>

<!-- markdownlint-enable MD033 -->

- A note with a 5,000-row table opens in under 2 seconds instead of 13 to 17.
- Every table over 200 rows is shown 50 rows at a time, with no setup, in Reading view and in Live Preview.
- First, previous, next and last buttons, a page number box and **Show all**.
- The note itself is never changed: the extra rows are cut before Obsidian renders them.
- Any note can override every setting in its own properties (the YAML frontmatter at the top of the note).

## Quick start

1. Install the plugin from [the official Community Plugins repository](https://community.obsidian.md/plugins/table-pagination) and enable it.
2. Open a note holding a table of more than 200 rows: it opens at once, showing the first 50 rows and a pager under them.
3. Page through it with the pager, or press **Show all** to see every row.

The documentation is an interactive demo vault, with buttons that open big tables for real. You can open it by:

1. [Browsing it online](https://mnaoumov.dev/obsidian-table-pagination/), with nothing installed.
2. Running the `Table Pagination: Open demo vault` command, on desktop.
3. Downloading `table-pagination-demo-vault.zip` from the [Releases](https://github.com/mnaoumov/obsidian-table-pagination/releases).

## Feature tour

### Reading view

Obsidian turns a Markdown table into HTML in one step whose cost grows with the square of its rows, so a table of a few thousand rows takes seconds to open. `Table Pagination` shows any table over the row threshold one page at a time, and cuts the other rows before Obsidian renders them. Links to a heading below the table, and the outline, still land on the right line.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-table-pagination/blob/HEAD/images/screenshots/screenshot-desktop-1.png"><img src="images/screenshots/screenshot-desktop-1.png" alt="A table of 5,000 rows shown one page at a time in Reading view" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Big tables](https://mnaoumov.dev/obsidian-table-pagination/guides/big-tables/)

### Live Preview

In Live Preview the pager stands in for Obsidian's table editor, which is just as slow to build for a big table. **Edit table** hands the table back to Obsidian's editor until you open the note again, and Source mode always shows the raw text.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-table-pagination/blob/HEAD/images/screenshots/screenshot-desktop-2.png"><img src="images/screenshots/screenshot-desktop-2.png" alt="The same table paged in Live Preview, with the Edit table button" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Big tables](https://mnaoumov.dev/obsidian-table-pagination/guides/big-tables/)

### Per-note settings

A note can override any setting for itself under the `tablePagination` key in its properties: a different page size, a different threshold, or no paging at all in one mode.

More: [Per-note settings](https://mnaoumov.dev/obsidian-table-pagination/guides/per-note-settings/)

## Documentation

- [Documentation](https://mnaoumov.dev/obsidian-table-pagination/): the demo vault as a website.
- [Big tables](https://mnaoumov.dev/obsidian-table-pagination/guides/big-tables/): the pager, both modes, and how much faster a note opens.
- [Per-note settings](https://mnaoumov.dev/obsidian-table-pagination/guides/per-note-settings/): overriding a setting in one note's properties.
- [Settings](https://mnaoumov.dev/obsidian-table-pagination/guides/settings/): every setting and its default.
- [Debugging](https://mnaoumov.dev/obsidian-lib/guides/debugging/): debug messages for this plugin (id: `table-pagination`) are hidden by default.
- [Changelog](https://github.com/mnaoumov/obsidian-table-pagination/blob/HEAD/CHANGELOG.md)
- [Contributing](https://github.com/mnaoumov/obsidian-table-pagination/blob/HEAD/CONTRIBUTING.md)
- [Beta versions](https://github.com/mnaoumov/obsidian-table-pagination/releases): install the latest beta with [BRAT](https://community.obsidian.md/plugins/obsidian42-brat), by clicking [Install via BRAT](https://intradeus.github.io/http-protocol-redirector?r=obsidian://brat?plugin=https://github.com/mnaoumov/obsidian-table-pagination).

## See also

[My other Obsidian resources](https://mnaoumov.dev/obsidian/)

| Plugin | Features | How `Table Pagination` differs |
| --- | --- | --- |
| [`Dataview Pagination`](https://github.com/mnaoumov/obsidian-dataview-pagination) (my plugin) | Pages the tables and lists of `Dataview` queries | Same idea for a different source; pages native Markdown tables instead of query results |
| [`Better Markdown Tables`](https://community.obsidian.md/plugins/selectable-tables) | Takes over drawing tables in Live Preview: draws only the rows near the screen, and adds spreadsheet-style cell selection, frozen rows and columns, and its own table editing | Works in Reading view too, where `Better Markdown Tables` leaves Obsidian's own tables, and keeps Obsidian's table editor; shows a big table a page at a time instead of drawing the rows as you scroll |
| [`Enhanced tables`](https://community.obsidian.md/plugins/enhanced-tables) | Sorting, filtering and pagination for tables configured one by one, applied in Reading view after Obsidian renders the table | Narrower in features; pages every big table with no setup, in Live Preview too, and cuts the rows before Obsidian renders them, which is where the time goes |
| [`Qing Shan Workbench`](https://community.obsidian.md/plugins/qing-shan-workbench) | Adds a filter bar to big tables in Reading view and opens a table in a full-screen grid that draws only the rows in view, with sorting, filtering and export | Narrower in features; speeds up the note itself rather than a separate view, by cutting the rows before Obsidian renders them, in Live Preview too |

Last searched for similar plugins on 2026-12-06.

## Support

<!-- markdownlint-disable MD033 -->

<a href="https://www.buymeacoffee.com/mnaoumov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

<!-- markdownlint-enable MD033 -->

### Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/obsidian-table-pagination/issues/new/choose), not as blank issues.

To report a bug from inside Obsidian, run the `Table Pagination: Report a bug` command. It opens the bug form with the plugin version, the Obsidian version and your operating system already filled in. `Table Pagination: Request a feature` opens the feature request form with the plugin version filled in, and `Table Pagination: Start a discussion` opens a new question in the repository's Discussions.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/obsidian-table-pagination/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the plugin version, the Obsidian version and your operating system.

## License

© [Michael Naumov](https://github.com/mnaoumov/)
