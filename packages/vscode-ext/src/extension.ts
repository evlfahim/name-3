import * as vscode from 'vscode';
import * as path from 'node:path';
import {
  loadStore, saveStore, recordInsert, createSnippet,
  uniquePlaceholders, renderSnippet,
  computeStats, suggestTitle, captureSelection as coreCaptureSelection,
  type Snippet, type Store,
} from '@snippetshelf/core';

let storePath = '';

function getStorePath(context: vscode.ExtensionContext): string {
  if (!storePath) {
    storePath = path.join(context.globalStorageUri.fsPath, 'store.json');
  }
  return storePath;
}

async function load(): Promise<Store> {
  return loadStore(storePath);
}

class SnippetTreeItem extends vscode.TreeItem {
  constructor(public readonly snippet: Snippet) {
    super(snippet.title, vscode.TreeItemCollapsibleState.None);
    this.description = snippet.tags.length ? snippet.tags.map(t => `#${t}`).join(' ') : '';
    this.tooltip = `${snippet.body.split('\n')[0]}\n\nUsed ${snippet.insertCount}x${snippet.lastUsedAt ? ` (last ${snippet.lastUsedAt.slice(0, 10)})` : ''}`;
    this.contextValue = 'snippet';
    this.iconPath = new vscode.ThemeIcon('symbol-snippet');
    this.command = { command: 'snippetshelf.insert', title: 'Insert', arguments: [snippet.id] };
  }
}

class SnippetTreeProvider implements vscode.TreeDataProvider<SnippetTreeItem> {
  private _onDidChange = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this._onDidChange.event;
  refresh() { this._onDidChange.fire(); }
  getTreeItem(item: SnippetTreeItem): vscode.TreeItem { return item; }
  async getChildren(): Promise<SnippetTreeItem[]> {
    const store = await load();
    const sorted = [...store.snippets].sort((a, b) => b.insertCount - a.insertCount || b.updatedAt.localeCompare(a.updatedAt));
    return sorted.map(s => new SnippetTreeItem(s));
  }
}

async function insertSnippet(snippet: Snippet): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) { vscode.window.showErrorMessage('SnippetShelf: no active editor'); return; }
  const placeholders = uniquePlaceholders(snippet.body);
  const values: Record<string, string> = {};
  for (const p of placeholders) {
    const required = p.defaultValue === null;
    const input = await vscode.window.showInputBox({
      title: `SnippetShelf: ${snippet.title}`,
      prompt: `Value for <${p.name}>${p.defaultValue !== null ? ` (default: ${p.defaultValue})` : ' (required)'}`,
      value: p.defaultValue ?? '',
      placeHolder: p.defaultValue ?? '',
      validateInput: v => (required && v.trim() === '') ? 'Required' : null,
    });
    if (input === undefined) return; // cancelled
    if (required && input.trim() === '') {
      vscode.window.showErrorMessage(`SnippetShelf: <${p.name}> is required`);
      return;
    }
    values[p.name] = input;
  }
  let rendered: string;
  try {
    rendered = renderSnippet(snippet.body, values);
  } catch (err) {
    vscode.window.showErrorMessage(`SnippetShelf: ${(err as Error).message}`);
    return;
  }
  const pos = editor.selection.active;
  await editor.edit(eb => eb.insert(pos, rendered));
  try {
    await recordInsert(storePath, snippet.id);
  } catch (err) {
    console.error('SnippetShelf: failed to record insert', err);
  }
  vscode.window.showInformationMessage(`SnippetShelf: inserted "${snippet.title}"`);
}

async function pickAndInsert(tree: SnippetTreeProvider, preselectedId?: string): Promise<void> {
  const store = await load();
  if (store.snippets.length === 0) {
    vscode.window.showInformationMessage('SnippetShelf: no snippets yet — use "SnippetShelf: Capture Selection" to add one');
    return;
  }
  const items = [...store.snippets].sort((a, b) => b.insertCount - a.insertCount || b.updatedAt.localeCompare(a.updatedAt));
  const pick = await vscode.window.showQuickPick(
    items.map(s => ({ label: s.title, description: s.tags.map(t => `#${t}`).join(' '), detail: `${s.insertCount} inserts`, snippet: s })),
    { placeHolder: 'Select a snippet to insert', matchOnDescription: true }
  );
  if (!pick) return;
  await insertSnippet(pick.snippet);
  tree.refresh();
}

async function captureSelectionCommand(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) { vscode.window.showErrorMessage('SnippetShelf: no active editor'); return; }
  const selection = editor.document.getText(editor.selection);
  if (!selection.trim()) { vscode.window.showErrorMessage('SnippetShelf: select some text first'); return; }
  const title = await vscode.window.showInputBox({
    title: 'SnippetShelf: Capture Selection',
    prompt: 'Snippet title',
    value: suggestTitle(selection),
    validateInput: v => (v.trim() ? null : 'Title required'),
  });
  if (title === undefined) return;
  const tagsInput = await vscode.window.showInputBox({
    title: 'SnippetShelf: Tags',
    prompt: 'Comma-separated tags (optional)',
    placeHolder: 'e.g. react, utils',
  });
  if (tagsInput === undefined) return;
  try {
    const draft = coreCaptureSelection({ selection, title: title.trim(), tags: tagsInput.split(',').map(t => t.trim()).filter(Boolean) });
    const snippet = createSnippet(draft);
    const store = await load();
    store.snippets.push(snippet);
    await saveStore(storePath, store);
    vscode.window.showInformationMessage(`SnippetShelf: captured "${snippet.title}"`);
  } catch (err) {
    vscode.window.showErrorMessage(`SnippetShelf: ${(err as Error).message}`);
  }
}

async function showStats(): Promise<void> {
  const store = await load();
  const stats = computeStats(store.snippets, { top: 5 });
  const lines = [
    `Snippets: ${stats.totalSnippets}`,
    `Total inserts: ${stats.totalInserts}`,
    `Unused: ${stats.unusedCount}`,
    '',
    'Most used:',
    ...stats.mostUsed.map(s => `  ${s.title} — ${s.insertCount}x`),
  ];
  vscode.window.showInformationMessage(lines.join('  |  '));
}

export function activate(context: vscode.ExtensionContext) {
  storePath = getStorePath(context);
  const tree = new SnippetTreeProvider();
  const treeView = vscode.window.createTreeView('snippetshelf.snippets', { treeDataProvider: tree });
  context.subscriptions.push(treeView);

  context.subscriptions.push(
    vscode.commands.registerCommand('snippetshelf.insert', async (id?: string) => {
      if (id) {
        const store = await load();
        const snippet = store.snippets.find(s => s.id === id);
        if (snippet) await insertSnippet(snippet);
        tree.refresh();
      } else {
        await pickAndInsert(tree);
      }
    }),
    vscode.commands.registerCommand('snippetshelf.capture', () => captureSelectionCommand()),
    vscode.commands.registerCommand('snippetshelf.stats', () => showStats()),
    vscode.commands.registerCommand('snippetshelf.refresh', () => tree.refresh()),
  );
}

export function deactivate() {}
