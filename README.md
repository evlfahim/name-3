# SnippetShelf

**Local-first snippet manager that tracks what you actually reuse — with placeholders, tags and one-click insert into VS Code and Obsidian.**

No accounts, no servers: snippets live as plain JSON in `~/.snippetshelf/store.json`, shared by the CLI, web UI, VS Code extension and Obsidian plugin.

![Desktop](docs/screenshots/desktop.png)
![Mobile](docs/screenshots/mobile.png)

## Why SnippetShelf?

| Tool | Local-first | Usage stats | Editor integration | Placeholders |
| --- | --- | --- | --- | --- |
| **SnippetShelf** | ✅ plain JSON, no servers | ✅ insert count, last-used, most-used | ✅ VS Code + Obsidian | ✅ `<name>` / `<name=default>` |
| pet | ✅ | ❌ | ❌ CLI-only | ❌ |
| snibox | ❌ self-hosted/server | ❌ | ❌ | ❌ |
| snippy | ✅ | ❌ | ❌ | ❌ |
| dropcode / sman | ✅ | ❌ | ❌ | ❌ |
| Plain snippet files | ✅ | ❌ | ❌ | ⚠️ partial |

## Features

- **Local-first storage** — plain JSON in your home directory, no accounts or servers
- **Placeholders** — `<name>` and `<name=default>` with live preview and rendering
- **Tags, folders and fuzzy search** — ranked by usage
- **Usage stats** — insert count, last-used date, most-used dashboard
- **One-click insert** — VS Code extension (sidebar + commands) and Obsidian plugin (command palette), both wrapping the shared core
- **CLI** — `list` / `search` / `insert` / `stats`
- **Import/export** — JSON and Markdown
- **Auto-capture** — save the current selection as a snippet

## Install

Requires Node.js 18+.

```sh
npm install
npm run build   # builds core, cli, web, vscode-ext, obsidian-plugin
```

## Run

### CLI

```sh
npm run build --workspace=@snippetshelf/core
npm run build --workspace=@snippetshelf/cli
node packages/cli/dist/cli.js --help
```

Or link it globally: `npm link --workspace=@snippetshelf/cli` (then `snippetshelf ...`).

```sh
snippetshelf list [--folder <f>] [--tag <t>]   # list snippets, sorted by usage
snippetshelf search <query> [--limit <n>]      # fuzzy search, ranked by usage
snippetshelf insert <id|title> [--set name=value]...  # render + print, records usage
snippetshelf stats                             # totals, most-used, tag frequency
```

Store defaults to `~/.snippetshelf/store.json` (override with `--store <path>` or `SNIPPETSHELF_STORE`). `insert` renders placeholders, prints the result and records usage.

### Web UI

```sh
npm run dev   # http://localhost:5173
```

In dev mode the web UI talks to a small Vite middleware (`/api/store`) that reads/writes the same shared JSON store as the CLI, VS Code extension and Obsidian plugin, so inserts and stats are consistent across surfaces. If the API is unreachable (e.g. static build), it falls back to browser `localStorage` (badge shows "local only"). It supports browse/search (fuzzy, ranked by usage), tag/folder filters, create/edit/delete, placeholder-filling insert with clipboard copy, and a stats dashboard.

### VS Code extension

`packages/vscode-ext` — thin wrapper over `@snippetshelf/core`.

- Sidebar tree view ("Snippets") sorted by usage; click to insert
- Commands: `SnippetShelf: Insert Snippet`, `SnippetShelf: Capture Selection`, `SnippetShelf: Show Stats`, `SnippetShelf: Refresh`
- Store: `~/.snippetshelf/store.json` (override with `SNIPPETSHELF_STORE`); inserts record usage via core `recordInsert`

Build: `cd packages/vscode-ext && npm run build`. Run: `code --extensionDevelopmentPath ./packages/vscode-ext`.

### Obsidian plugin

`packages/obsidian-plugin` — thin wrapper over `@snippetshelf/core`.

- Command palette: `Insert snippet`, `Capture selection as snippet`, `Show snippet stats`
- Store: `~/.snippetshelf/store.json` (override with `SNIPPETSHELF_STORE`); inserts record usage via core `recordInsert`
- Desktop only

Build: `cd packages/obsidian-plugin && npm run build`. Install: copy `dist/main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/snippetshelf/`, then enable the plugin in Obsidian settings.

## Tests

```sh
npm test            # all tests (vitest)
npm test -- core    # core only
```

Tests live in `packages/core/test/`.

## How to turn core into a plugin

`@snippetshelf/core` is UI-free: it knows nothing about VS Code, Obsidian or the DOM. Any host can wrap it.

1. **Install the core**: `npm install @snippetshelf/core` (or reference the workspace package).
2. **Pick the entry point**:
   - Node hosts (CLI, VS Code extension, Obsidian plugin): import from `@snippetshelf/core` — includes storage, capture, import/export.
   - Browser hosts (web UI): import from `@snippetshelf/core/browser` — excludes the `node:fs`-dependent import/export.
3. **Use the API**:
   - Storage: `loadStore`, `saveStore`, `createSnippet`, `updateSnippet`, `deleteSnippet`, `recordInsert`, `defaultStorePath`
   - Placeholders: `parsePlaceholders`, `uniquePlaceholders`, `renderSnippet`, `previewSnippet`
   - Search/stats: `searchSnippets`, `filterByTags`, `filterByFolder`, `computeStats`, `tagCounts`
   - Capture: `suggestTitle(selection, maxLen?)`, `captureSelection({ selection, title?, tags?, folder? })`, `captureSnippet(path, { selection, title?, tags?, folder? })`
   - Import/export: `exportJson`, `importJson`, `exportMarkdown`, `importMarkdown`
4. **Keep the host thin**: the host owns UI (tree view, command palette, web page) and calls core for data. On insert, call `recordInsert` (or `recordInsertInStore`) and save the store so usage stats flow to every tool.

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

## Layout

- `packages/core` — shared TypeScript core (storage, placeholders, stats, search, tags, capture, import/export). UI-free.
- `packages/web` — local web UI (Vite/React)
- `packages/cli` — `snippetshelf` CLI
- `packages/vscode-ext` — VS Code extension (thin wrapper over core)
- `packages/obsidian-plugin` — Obsidian plugin (thin wrapper over core)
