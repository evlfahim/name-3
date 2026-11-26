# Changelog

## 0.1.0

Initial release.

- Local-first JSON storage (`~/.snippetshelf/store.json`) with schema validation
- Placeholders (`<name>`, `<name=default>`) with parsing, rendering and live preview
- Tags, folders and fuzzy search ranked by usage
- Usage stats: insert count, last-used date, most-used dashboard
- CLI: `list` / `search` / `insert` / `stats` (with `--store` / `SNIPPETSHELF_STORE`)
- Local web UI (Vite/React): browse, search, tag, insert, stats dashboard; shared-store bridge via `/api/store` with localStorage fallback
- Import/export (JSON + Markdown)
- Auto-capture: save current selection as a snippet
- VS Code extension: sidebar tree view + insert/capture/stats commands
- Obsidian plugin: command-palette insert/capture/stats
- Usage stats recorded end-to-end across CLI, web UI, VS Code and Obsidian
