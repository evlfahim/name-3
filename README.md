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
