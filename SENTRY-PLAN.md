# name

> A local-first snippet manager that tracks what you actually reuse, with placeholders, tags and one-click insert into VS Code and Obsidian.

Task: SnippetShelf: local snippet manager with placeholders, tags and usage stats, one-click insert into VS Code/Obsidian; better than plain snippet files by tracking what you actually reuse. #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- pet: CLI-only, no usage stats, no editor integration
- snibox: self-hosted/server-based, no local-first or editor plugins
- snippy: no usage tracking, no VS Code/Obsidian one-click insert
- dropcode/sman: no stats or editor integration
- plain snippet files: no search, no tags, no usage data

## Features
- Local-first storage (plain JSON/SQLite in user home dir, no accounts or servers)
- Snippets with placeholders (<name>, <name=default>) and live preview
- Tags, folders and fuzzy search with ranking by usage
- Usage stats: insert count, last-used date, most-used dashboard
- One-click insert into VS Code (extension) and Obsidian (plugin) via shared core
- CLI for terminal use (list/search/insert/stats)
- Import/export (JSON, Markdown, pet/snibox-compatible)
- Auto-capture: save current selection as snippet

## Stack
TypeScript/Node core library (storage, placeholders, stats, search) + local web UI (Vite/React) + CLI; VS Code extension and Obsidian plugin are thin wrappers over the core

## Becoming a plugin
VS Code extension and Obsidian plugin both import the shared core package (storage, placeholder rendering, stats); the extension registers an insert command and a sidebar tree, the Obsidian plugin registers an insert-on-command palette action; core stays UI-free so it can be wrapped or reused anywhere

## Steps
- [x] 1. Scaffold npm workspace (core, web, cli, vscode-ext, obsidian-plugin) and add vitest; run `npm test`
- [x] 2. Implement core storage layer (JSON file + schema validation) with tests; run `npm test -- core`
- [x] 3. Implement placeholder parsing/rendering (<name>, <name=default>) with tests; run `npm test -- core`
- [x] 4. Implement tagging, fuzzy search and usage-stats recording with tests; run `npm test -- core`
- [x] 5. Build CLI (list/search/insert/stats) on core; run `snippetshelf --help`
- [x] 6. Build local web UI (Vite/React): browse, search, tag, insert, stats dashboard; run `npm run dev`
- [x] 7. Add import/export (JSON + Markdown) with tests; run `npm test -- core`
- [x] 8. Add auto-capture: save current selection as snippet; run `npm test -- core`
- [x] 9. Implement VS Code extension (insert command + sidebar) wrapping core; run `code --extensionDevelopmentPath ./vscode-ext`
- [x] 10. Implement Obsidian plugin (command palette insert) wrapping core; run `npm run build` in obsidian-plugin
- [x] 11. Wire usage stats end-to-end (insert in VS Code/Obsidian updates stats); verify via CLI `snippetshelf stats`
- [x] 12. Write README: install, run web/CLI/plugins, how to turn core into a plugin
- [x] 13. Fix README captureSelection/captureSnippet signatures to match the actual core API (or update core to match docs)
- [x] 14. Make CLI accept --store/SNIPPETSHELF_STORE before the subcommand as documented
- [x] 15. Unify web UI storage with the shared store (or wire web inserts/stats into the shared JSON store) so usage stats are consistent across surfaces
- [x] 16. Disambiguate fuzzy-matched insert titles (prompt or error on ambiguous matches)
