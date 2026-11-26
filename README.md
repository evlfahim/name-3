# SnippetShelf

Local-first snippet manager with placeholders, tags and usage stats, with one-click insert into VS Code and Obsidian.

## Layout
- `packages/core` — shared TypeScript core (storage, placeholders, stats, search)
- `packages/web` — local web UI (Vite/React)
- `packages/cli` — `snippetshelf` CLI
- `packages/vscode-ext` — VS Code extension (thin wrapper over core)
- `packages/obsidian-plugin` — Obsidian plugin (thin wrapper over core)

## Develop
```sh
npm install
npm test
npm run build
npm run dev   # web UI
```

## CLI

```sh
npm run build --workspace=@snippetshelf/core
npm run build --workspace=@snippetshelf/cli
node packages/cli/dist/cli.js --help
```

Commands: `list`, `search <query>`, `insert <id|title> [--set name=value]...`, `stats`.
Store defaults to `~/.snippetshelf/store.json` (override with `--store <path>` or `SNIPPETSHELF_STORE`).
`insert` renders placeholders (`<name>`, `<name=default>`), prints the result, and records usage.

## Web UI

```sh
npm run dev   # http://localhost:5173
```

The web UI is local-first: snippets live in the browser's `localStorage` (no server). It supports:
- Browse/search snippets (fuzzy, ranked by usage), filter by tag and folder
- Create/edit/delete snippets with tags, folder and `<name>` / `<name=default>` placeholders
- Insert: fills placeholders, copies the rendered snippet to the clipboard and records usage
- Stats dashboard: totals, most-used, recently-used and tag frequency

Note: the web UI stores data in the browser, separate from the CLI's `~/.snippetshelf/store.json`. Import/export (step 7) will bridge the two.

## VS Code extension

`packages/vscode-ext` — thin wrapper over `@snippetshelf/core`.

- Sidebar tree view ("Snippets") listing snippets sorted by usage; click a snippet to insert it.
- Commands: `SnippetShelf: Insert Snippet` (quick-pick + placeholder prompts), `SnippetShelf: Capture Selection` (save current selection), `SnippetShelf: Show Stats`, `SnippetShelf: Refresh`.
- Store lives at `~/.snippetshelf/store.json` (same JSON format as CLI/web); override with `SNIPPETSHELF_STORE`. Inserts record usage via core `recordInsert`, so `snippetshelf stats` reflects plugin inserts.

Build: `cd packages/vscode-ext && npm run build` (esbuild bundle).
Run: `code --extensionDevelopmentPath ./packages/vscode-ext` (requires VS Code installed; not available in this sandbox).

## Obsidian plugin

`packages/obsidian-plugin` — thin wrapper over `@snippetshelf/core`.

- Command palette: `Insert snippet` (fuzzy search + placeholder prompts, inserts at cursor, records usage), `Capture selection as snippet` (title + tags prompts), `Show snippet stats`.
- Store lives at `~/.snippetshelf/store.json` (same JSON format as CLI/VS Code); override with `SNIPPETSHELF_STORE`. Inserts record usage via core `recordInsert`, so `snippetshelf stats` reflects plugin inserts.
- Desktop only (uses the local filesystem via core's `defaultStorePath`).

Build: `cd packages/obsidian-plugin && npm run build` (esbuild bundle → `dist/main.js`).
Install: copy `dist/main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/snippetshelf/`, then enable the plugin in Obsidian settings.
