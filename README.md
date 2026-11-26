# SnippetShelf

Local-first snippet manager with placeholders, tags and usage stats, with one-click insert into VS Code and Obsidian.

Snippets are stored as plain JSON in your home directory (`~/.snippetshelf/store.json`) — no accounts, no servers. The same store is shared by the CLI, the web UI's data model, the VS Code extension and the Obsidian plugin.

## Layout

- `packages/core` — shared TypeScript core (storage, placeholders, stats, search, tags, capture, import/export). UI-free.
- `packages/web` — local web UI (Vite/React)
- `packages/cli` — `snippetshelf` CLI
- `packages/vscode-ext` — VS Code extension (thin wrapper over core)
- `packages/obsidian-plugin` — Obsidian plugin (thin wrapper over core)

## Install

```sh
npm install
npm run build   # builds core, cli, web, vscode-ext, obsidian-plugin
```

Requires Node.js 18+.

## Run

### CLI

```sh
npm run build --workspace=@snippetshelf/core
npm run build --workspace=@snippetshelf/cli
node packages/cli/dist/cli.js --help
```

Or link it globally: `npm link --workspace=@snippetshelf/cli` (then `snippetshelf ...`).

Commands:

```sh
snippetshelf list [--folder <f>] [--tag <t>]   # list snippets, sorted by usage
snippetshelf search <query> [--limit <n>]      # fuzzy search, ranked by usage
snippetshelf insert <id|title> [--set name=value]...  # render + print, records usage
snippetshelf stats                             # totals, most-used, tag frequency
```

Store defaults to `~/.snippetshelf/store.json` (override with `--store <path>` or `SNIPPETSHELF_STORE`).
`insert` renders placeholders (`<name>`, `<name=default>`), prints the result and records usage.

### Web UI

```sh
npm run dev   # http://localhost:5173
```

The web UI is local-first. In dev mode (`npm run dev`) it talks to a small Vite middleware (`/api/store`) that reads/writes the same shared JSON store as the CLI, VS Code extension and Obsidian plugin (`~/.snippetshelf/store.json`, or `$SNIPPETSHELF_STORE`), so inserts and stats are consistent across surfaces. If the API is unreachable (e.g. static build), it falls back to browser `localStorage` (badge shows "local only"). It supports:
- Browse/search snippets (fuzzy, ranked by usage), filter by tag and folder
- Create/edit/delete snippets with tags, folder and `<name>` / `<name=default>` placeholders
- Insert: fills placeholders, copies the rendered snippet to the clipboard and records usage
- Stats dashboard: totals, most-used, recently-used and tag frequency

The dev server exposes the shared store at `/api/store` (GET/PUT). For static builds, use the core's import/export (`exportJson`/`importJson`, `exportMarkdown`/`importMarkdown`) to bridge the browser fallback store with the CLI store.

### VS Code extension

`packages/vscode-ext` — thin wrapper over `@snippetshelf/core`.

- Sidebar tree view ("Snippets") listing snippets sorted by usage; click a snippet to insert it.
- Commands: `SnippetShelf: Insert Snippet` (quick-pick + placeholder prompts), `SnippetShelf: Capture Selection` (save current selection), `SnippetShelf: Show Stats`, `SnippetShelf: Refresh`.
- Store lives at `~/.snippetshelf/store.json` (same JSON format as CLI); override with `SNIPPETSHELF_STORE`. Inserts record usage via core `recordInsert`, so `snippetshelf stats` reflects plugin inserts.

Build: `cd packages/vscode-ext && npm run build` (esbuild bundle → `dist/extension.js`).
Run: `code --extensionDevelopmentPath ./packages/vscode-ext` (requires VS Code installed).

### Obsidian plugin

`packages/obsidian-plugin` — thin wrapper over `@snippetshelf/core`.

- Command palette: `Insert snippet` (fuzzy search + placeholder prompts, inserts at cursor, records usage), `Capture selection as snippet` (title + tags prompts), `Show snippet stats`.
- Store lives at `~/.snippetshelf/store.json` (same JSON format as CLI/VS Code); override with `SNIPPETSHELF_STORE`. Inserts record usage via core `recordInsert`, so `snippetshelf stats` reflects plugin inserts.
- Desktop only (uses the local filesystem via core's `defaultStorePath`).

Build: `cd packages/obsidian-plugin && npm run build` (esbuild bundle → `dist/main.js`).
Install: copy `dist/main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/snippetshelf/`, then enable the plugin in Obsidian settings.

## How to turn core into a plugin

`@snippetshelf/core` is UI-free: it knows nothing about VS Code, Obsidian or the DOM. Any host can wrap it.

1. **Install the core**: `npm install @snippetshelf/core` (or reference the workspace package).
2. **Pick the entry point**:
   - Node hosts (CLI, VS Code extension, Obsidian plugin): import from `@snippetshelf/core` — includes storage (`loadStore`/`saveStore`/`defaultStorePath`), capture, import/export.
   - Browser hosts (web UI): import from `@snippetshelf/core/browser` — excludes the `node:fs`-dependent import/export.
3. **Use the API**:
   - Storage: `loadStore(path)`, `saveStore(path, store)`, `createSnippet`, `updateSnippet`, `deleteSnippet`, `recordInsert`, `defaultStorePath()`.
   - Placeholders: `parsePlaceholders`, `uniquePlaceholders`, `renderSnippet(body, values)`, `previewSnippet`.
   - Search/stats: `searchSnippets(snippets, query, { limit })`, `filterByTags`, `filterByFolder`, `computeStats(store)`, `tagCounts`.
   - Capture: `suggestTitle(selection, maxLen?)`, `captureSelection({ selection, title?, tags?, folder? })`, `captureSnippet(path, { selection, title?, tags?, folder? })`.
   - Import/export: `exportJson`, `importJson`, `exportMarkdown`, `importMarkdown`.
4. **Keep the host thin**: the host owns UI (tree view, command palette, web page) and calls core for data. On insert, call `recordInsert` (or `recordInsertInStore`) and save the store so usage stats flow to every tool.
5. **Example** (VS Code-style):

```ts
import { loadStore, saveStore, defaultStorePath, renderSnippet, uniquePlaceholders, recordInsert } from '@snippetshelf/core';

const path = process.env.SNIPPETSHELF_STORE ?? defaultStorePath();
const store = await loadStore(path);
const snippet = store.snippets.find(s => s.title === title);
const values = await promptForPlaceholders(uniquePlaceholders(snippet.body));
const rendered = renderSnippet(snippet.body, values);
// ... insert `rendered` into the editor ...
recordInsert(store, snippet.id);
await saveStore(path, store);
```

## Develop

```sh
npm install
npm test        # vitest
npm run build   # build all packages
npm run dev     # web UI
```

Tests live in `packages/core/test/` and run with vitest (`npm test -- core` for just the core).
