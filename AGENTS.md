# Table Pagination

Follow the shared Obsidian workspace conventions.

## Architecture

- `src/table/markdown-tables.ts` is pure: `findTables` locates the top-level native tables in a note's lines (skipping frontmatter, fences, indented code, quotes and lists), and `cutTables` blanks every body row past the first page of each table over the threshold, keeping the line count so section line numbers after the table stay right.
- `src/table/note-settings.ts` applies the per-note `tablePagination` frontmatter override, the fleet convention for a per-note override: each member mirrors a `PluginSettings` field, and a member of the wrong shape is ignored.
- `src/table/table-rows-renderer.ts` renders a range of rows through `MarkdownRenderer.render` in chunks of 100 rows, because Obsidian's Markdown-to-HTML step is quadratic in one table's rows. `renderMarkdownUncut` flags its renders so the Reading view patch passes them through.
- `src/table/table-pager.ts` is the pager UI shared by both modes. A later page request wins over an earlier one that finishes after it.
- `src/reading-view/reading-view-pagination-component.ts` patches `MarkdownPreviewRenderer.prototype.set` to cut the text before Obsidian parses it, remembers the last 16 cuts by their cut text, and a post-processor finds a cut table through `getSectionInfo` (its `text` is the cut text, `lineStart` the header line) and adds the pager.
- `src/live-preview/live-preview-pagination.ts` is a `Prec.highest` `StateField` of block replace decorations over the big tables, which keeps Obsidian's own table widget from being built. **Edit table** adds the table's start to a list mapped through later changes, so that table goes back to Obsidian until the note is reopened.

## Documentation site

`https://mnaoumov.dev/obsidian-table-pagination/` is built from `demo-vault/` by `npm run docs:build` (`buildPluginDocsSite` from `@mnaoumov/obsidian-dev-toolkit/docs-site/plugin-docs-site`, configured in `scripts/docs-site-config.ts`), and deployed by `.github/workflows/build-pages.yml` on a dispatch on `main`. A CI release starts that dispatch itself: the `obsidian-plugin-release.yml` 16.3.0 caller in `release.yml` needs `actions: write` for it, because a release published with the workflow token fires no `release` event. The `release` trigger stays for a tag pushed by a local `npm run release`. A numbered vault-root note becomes `guides/<slug>/` with its number dropped (`01 Big tables.md` is `guides/big-tables/`), `00 Start.md` is the home page, and other notes are pages under `vault/`. Renaming a numbered note therefore moves its URL, which the README links to. The generated pages under `docs/src/content/docs/` are gitignored.

## Measurements

Measured on Obsidian 1.15.1 before the plugin was built: opening one 5,000-row table took 13.4 s in Reading view and 16.7 s in Live Preview, and the two hooks above, tried alone, cut that to 0.05 s and 0.57 s. With the whole plugin, `npm run test:integration:desktop:performance` measured 1.6 s and 1.5 s on a busy machine. Typing latency in a note with a big table is NOT fixed by either hook (Source mode has it too).

## Validation

The standard gate and the no-app demo-vault coverage suite. The cross-platform integration suite (desktop and Android), the desktop-performance suite and the demo-vault button suite drive a real Obsidian; the demo-vault suite also needs `CodeScript Toolkit` in `demo-vault/.obsidian/plugins/`, which opening `demo-vault/` in Obsidian once installs.

A release is cut by `.github/workflows/release.yml`, a `workflow_dispatch` caller of `@mnaoumov/obsidian-dev-toolkit`'s `obsidian-plugin-release.yml` in bump mode: `gh workflow run release.yml -f bump=<major|minor|patch|x.y.z>`, with `-f dry-run=true` to stop after the release script's dry run. It runs the gate and the desktop integration suite on a Linux runner, then the Android integration suite on an emulator on the head of `main`, pushes the tag, publishes and attests the release, and only then fast-forwards `main`. The local entry is `npm run release` (the script was `version` until 2026-12-10); it publishes by itself, and `.github/workflows/attest-release-assets.yml` attests its assets on `release: published` (dispatch it with `-f tag=<x.y.z>` for a release whose attest run never happened). `release.yml` has no tag-push trigger, because on a push the boolean `dry-run` input gets `''` and the run fails at startup. The bump answers for every commit since the last tag: the release script refuses a `patch` when a `feat` is unreleased.

A local release runs the no-app and demo-vault suites but not `test:integration:desktop` or `test:integration:android`, so run those by hand. `npm run capture:screenshots` rewrites `images/screenshots/`, which the README shows. The frames carry no burned-in caption, so the caption is the README alt text. `npm run capture:films` records the README hero film from `src/captures/page-through-table.desktop-capture.integration.test.ts` and encodes it into `images/films/` (GIF, MP4 and poster, committed); its PNG frames go to the gitignored `demo-films/`.
