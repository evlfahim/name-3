import { App, FileSystemAdapter, Modal, Notice, Plugin, SuggestModal, TextComponent, MarkdownView } from 'obsidian';
import * as path from 'node:path';
import {
  loadStore, saveStore, recordInsert, createSnippet,
  uniquePlaceholders, renderSnippet,
  computeStats, suggestTitle, captureSelection as coreCaptureSelection,
  type Snippet, type Store,
} from '@snippetshelf/core';

function storePath(app: App): string {
  const adapter = app.vault.adapter;
  if (!(adapter instanceof FileSystemAdapter)) {
    throw new Error('SnippetShelf: vault adapter is not a FileSystemAdapter (mobile/web?)');
  }
  const base = adapter.getBasePath();
  return path.join(base, app.vault.configDir, 'snippetshelf', 'store.json');
}

async function load(app: App): Promise<Store> {
  return loadStore(storePath(app));
}

class PlaceholderModal extends Modal {
  private inputs: TextComponent[] = [];
  constructor(
    app: App,
    private snippet: Snippet,
    private placeholders: { name: string; defaultValue: string | null }[],
    private onSubmit: (values: Record<string, string>) => void,
  ) {
    super(app);
  }
  onOpen() {
    this.titleEl.setText(`Insert: ${this.snippet.title}`);
    const { contentEl } = this;
    for (const p of this.placeholders) {
      const label = contentEl.createEl('label', { text: `<${p.name}>${p.defaultValue !== null ? ` (default: ${p.defaultValue})` : ' (required)'}` });
      label.style.display = 'block';
      label.style.marginTop = '8px';
      const input = new TextComponent(contentEl);
      input.setValue(p.defaultValue ?? '');
      input.inputEl.style.width = '100%';
      this.inputs.push(input);
    }
    const btn = contentEl.createEl('button', { text: 'Insert', cls: 'mod-cta' });
    btn.style.marginTop = '16px';
    btn.addEventListener('click', () => {
      const values: Record<string, string> = {};
      for (let i = 0; i < this.placeholders.length; i++) {
        const p = this.placeholders[i];
        const v = this.inputs[i].getValue();
        if (p.defaultValue === null && v.trim() === '') {
          new Notice(`<${p.name}> is required`);
          return;
        }
        values[p.name] = v;
      }
      this.close();
      this.onSubmit(values);
    });
  }
  onClose() {
    this.contentEl.empty();
  }
}

export default class SnippetShelfPlugin extends Plugin {
  async onload() {
    this.addCommand({
      id: 'insert-snippet',
      name: 'Insert snippet',
      callback: () => this.insertCommand(),
    });
    this.addCommand({
      id: 'capture-selection',
      name: 'Capture selection as snippet',
      callback: () => this.captureCommand(),
    });
    this.addCommand({
      id: 'show-stats',
      name: 'Show snippet stats',
      callback: () => this.statsCommand(),
    });
  }

  onunload() {}

  private getEditor() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    return view?.editor ?? null;
  }

  private async insertCommand() {
    const store = await load(this.app);
    if (store.snippets.length === 0) {
      new Notice('SnippetShelf: no snippets yet — use "Capture selection as snippet"');
      return;
    }
    const sorted = [...store.snippets].sort((a, b) => b.insertCount - a.insertCount || b.updatedAt.localeCompare(a.updatedAt));
    const m = new (class extends SuggestModal<Snippet> {
      constructor(app: App, private plugin: SnippetShelfPlugin) {
        super(app);
        this.setPlaceholder('Search snippets…');
        this.emptyStateText = 'No snippets found';
      }
      getSuggestions(query: string): Snippet[] {
        const q = query.trim().toLowerCase();
        if (!q) return sorted;
        return sorted.filter(s =>
          s.title.toLowerCase().includes(q) ||
          s.tags.some(t => t.toLowerCase().includes(q)) ||
          s.body.toLowerCase().includes(q)
        );
      }
      renderSuggestion(s: Snippet, el: HTMLElement) {
        el.createEl('div', { text: s.title });
        if (s.tags.length) el.createEl('div', { text: s.tags.map(t => `#${t}`).join(' ') });
      }
      onChooseSuggestion(s: Snippet) {
        this.close();
        void this.plugin.doInsert(s);
      }
    })(this.app, this);
    m.open();
  }

  async doInsert(snippet: Snippet) {
    const editor = this.getEditor();
    if (!editor) { new Notice('SnippetShelf: no active editor'); return; }
    const placeholders = uniquePlaceholders(snippet.body);
    const finish = async (values: Record<string, string>) => {
      let rendered: string;
      try {
        rendered = renderSnippet(snippet.body, values);
      } catch (err) {
        new Notice(`SnippetShelf: ${(err as Error).message}`);
        return;
      }
      editor.replaceSelection(rendered);
      try {
        await recordInsert(storePath(this.app), snippet.id);
      } catch (err) {
        console.error('SnippetShelf: failed to record insert', err);
      }
      new Notice(`SnippetShelf: inserted "${snippet.title}"`);
    };
    if (placeholders.length === 0) {
      await finish({});
      return;
    }
    new PlaceholderModal(this.app, snippet, placeholders, (values) => void finish(values)).open();
  }

  private async captureCommand() {
    const editor = this.getEditor();
    if (!editor) { new Notice('SnippetShelf: no active editor'); return; }
    const selection = editor.getSelection();
    if (!selection.trim()) { new Notice('SnippetShelf: select some text first'); return; }
    const titleModal = new TitleModal(this.app, suggestTitle(selection), async (title) => {
      if (!title) return;
      const tagsModal = new TagsModal(this.app, async (tags) => {
        if (tags === null) return;
        try {
          const draft = coreCaptureSelection({ selection, title, tags });
          const snippet = createSnippet(draft);
          const store = await load(this.app);
          store.snippets.push(snippet);
          await saveStore(storePath(this.app), store);
          new Notice(`SnippetShelf: captured "${snippet.title}"`);
        } catch (err) {
          new Notice(`SnippetShelf: ${(err as Error).message}`);
        }
      });
      tagsModal.open();
    });
    titleModal.open();
  }

  private async statsCommand() {
    const store = await load(this.app);
    const stats = computeStats(store.snippets, { top: 5 });
    const lines = [
      `Snippets: ${stats.totalSnippets}`,
      `Total inserts: ${stats.totalInserts}`,
      `Unused: ${stats.unusedCount}`,
      '',
      'Most used:',
      ...stats.mostUsed.map(s => `  ${s.title} — ${s.insertCount}x`),
    ];
    new Notice(lines.join('\n'), 10000);
  }
}

class TitleModal extends Modal {
  constructor(app: App, private initial: string, private onSubmit: (title: string | null) => void) {
    super(app);
  }
  onOpen() {
    this.titleEl.setText('Capture selection');
    const input = new TextComponent(this.contentEl);
    input.setValue(this.initial);
    input.inputEl.style.width = '100%';
    const btn = this.contentEl.createEl('button', { text: 'Next', cls: 'mod-cta' });
    btn.style.marginTop = '12px';
    btn.addEventListener('click', () => {
      const v = input.getValue().trim();
      this.close();
      this.onSubmit(v || null);
    });
    input.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const v = input.getValue().trim();
        this.close();
        this.onSubmit(v || null);
      }
    });
    input.inputEl.focus();
  }
  onClose() { this.contentEl.empty(); }
}

class TagsModal extends Modal {
  constructor(app: App, private onSubmit: (tags: string[] | null) => void) {
    super(app);
  }
  onOpen() {
    this.titleEl.setText('Tags (comma-separated, optional)');
    const input = new TextComponent(this.contentEl);
    input.setPlaceholder('e.g. react, utils');
    input.inputEl.style.width = '100%';
    const btn = this.contentEl.createEl('button', { text: 'Capture', cls: 'mod-cta' });
    btn.style.marginTop = '12px';
    const submit = () => {
      const raw = input.getValue();
      const tags = raw.split(',').map(t => t.trim()).filter(Boolean);
      this.close();
      this.onSubmit(tags);
    };
    btn.addEventListener('click', submit);
    input.inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    input.inputEl.focus();
  }
  onClose() { this.contentEl.empty(); }
}
