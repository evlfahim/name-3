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
