# Table Pagination

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/mnaoumov) [![GitHub release](https://img.shields.io/github/v/release/mnaoumov/obsidian-table-pagination)](https://github.com/mnaoumov/obsidian-table-pagination/releases) [![GitHub downloads](https://img.shields.io/github/downloads/mnaoumov/obsidian-table-pagination/total)](https://github.com/mnaoumov/obsidian-table-pagination/releases) [![Minimum Obsidian version](https://img.shields.io/github/manifest-json/minAppVersion/mnaoumov/obsidian-table-pagination?label=Obsidian)](https://github.com/mnaoumov/obsidian-table-pagination/blob/main/manifest.json) [![CI](https://img.shields.io/github/actions/workflow/status/mnaoumov/obsidian-table-pagination/ci.yml?branch=main&label=CI)](https://github.com/mnaoumov/obsidian-table-pagination/actions/workflows/ci.yml) [![Coverage: 100%](https://img.shields.io/badge/coverage-100%25-brightgreen)](https://github.com/mnaoumov/obsidian-table-pagination)

Pages big Markdown tables in Reading view and Live Preview, so notes holding them open fast.

Obsidian turns a Markdown table into HTML in one step whose cost grows with the square of its rows, so a note holding a table of a few thousand rows takes seconds to open, in Reading view and in Live Preview alike. `Table Pagination` shows any table over a row threshold (200 rows by default) one page at a time (50 rows by default), with first, previous, next and last buttons, a page number box and **Show all**. It cuts the extra rows before Obsidian renders them, so a note with a 5,000-row table opens in under 2 seconds instead of 13 to 17. The note itself is never changed. In Live Preview, **Edit table** hands the table back to Obsidian's table editor. A note can override every setting in its frontmatter, under `tablePagination`.

## Demo vault

**The documentation is a demo vault.** Every feature has a note that explains what it does and why you would want it, with a button you can press to watch it happen.

**[Start reading here](<./demo-vault/00 Start.md>)** — it is plain markdown, so it works on `GitHub` with nothing installed.

A copy of the vault ships with every release. You can access it via any of the following:

1. Running the `Table Pagination: Open demo vault` command, on desktop. The command is not available on mobile, so use the next option there.
2. Downloading `table-pagination-demo-vault.zip` from the [Releases](https://github.com/mnaoumov/obsidian-table-pagination/releases). It unzips into a single `table-pagination-demo-vault-<version>` folder.
3. Browsing its source in [`demo-vault/`](./demo-vault/README.md) in this repository.

## See also

[My other Obsidian resources](https://github.com/mnaoumov/obsidian-resources)

<!-- Before publishing, search the community plugin directory (https://community.obsidian.md/plugins) and GitHub for similar plugins. Replace the null form below with a table when candidates exist. Sort rows alphabetically by plugin display name; link listed plugins to the store and unlisted ones to their repository. Add (my plugin) or (maintained by me) after the link where applicable. -->
<!-- Use these columns: Plugin | Features | How `Table Pagination` differs. Keep cells short, with semicolon-separated fragments. Start each difference with the relationship to the other plugin, then what this one adds or omits. Use Supersedes for a retired or fully covered plugin, Extends for an active plugin it builds on, or a concrete relation such as Same goal as or Narrower than. -->
<!-- Close a populated table with "Last searched for similar plugins on YYYY-MM-DD." When the search finds nothing, keep the sentence below and replace its date. The resources link stays first in either case. -->

| Plugin | Features | How `Table Pagination` differs |
| --- | --- | --- |
| [`Dataview Pagination`](https://github.com/mnaoumov/obsidian-dataview-pagination) (my plugin) | Pages the tables and lists of `Dataview` queries | Same idea for a different source; pages native Markdown tables instead of query results |
| [`Enhanced tables`](https://community.obsidian.md/plugins/enhanced-tables) | Sorting, filtering and pagination for tables configured one by one, applied in Reading view after Obsidian renders the table | Narrower in features; pages every big table with no setup, in Live Preview too, and cuts the rows before Obsidian renders them, which is where the time goes |

Last searched for similar plugins on 2026-11-14.

## Installation

The plugin is not available in [the official Community Plugins repository](https://community.obsidian.md) yet.

### Beta versions

To install the latest beta release of this plugin (regardless if it is available in [the official Community Plugins repository](https://community.obsidian.md) or not), follow these steps:

1. Ensure you have the [BRAT plugin](https://community.obsidian.md/plugins/obsidian42-brat) installed and enabled.
2. Click [Install via BRAT](https://intradeus.github.io/http-protocol-redirector?r=obsidian://brat?plugin=https://github.com/mnaoumov/obsidian-table-pagination).
3. An Obsidian pop-up window should appear. In the window, click the `Add plugin` button once and wait a few seconds for the plugin to install.

## Debugging

By default, debug messages for this plugin (id: `table-pagination`) are hidden.

If you need to enable them, refer to the [documentation](https://mnaoumov.dev/obsidian-lib/guides/debugging/).

## Contributing

Contributions are welcome — see [CONTRIBUTING](./CONTRIBUTING.md) to get set up.

## Support

<!-- markdownlint-disable MD033 -->

<a href="https://www.buymeacoffee.com/mnaoumov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

<!-- markdownlint-enable MD033 -->

### Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/obsidian-table-pagination/issues/new/choose), not as blank issues.

To report a bug from inside Obsidian, run the `Table Pagination: Report a bug` command. It opens the bug form with the plugin version, the Obsidian version and your operating system already filled in.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/obsidian-table-pagination/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the plugin version, the Obsidian version and your operating system.

## License

© [Michael Naumov](https://github.com/mnaoumov/)
