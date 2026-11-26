import type { Snippet, Store } from '@snippetshelf/core/browser';
import { normalizeTags, recordInsertInStore } from '@snippetshelf/core/browser';

const KEY = 'snippetshelf.store.v1';

export function emptyStore(): Store {
  return { version: 1, snippets: [] };
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.snippets)) return emptyStore();
    return { version: 1, snippets: parsed.snippets };
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: Store): void {
  localStorage.setItem(KEY, JSON.stringify(store));
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createSnippet(input: { title: string; body: string; tags?: string[]; folder?: string }): Snippet {
  const ts = new Date().toISOString();
  return {
    id: newId(),
    title: input.title.trim(),
    body: input.body,
    tags: normalizeTags(input.tags ?? []),
    folder: (input.folder ?? '').trim(),
    createdAt: ts,
    updatedAt: ts,
    insertCount: 0,
    lastUsedAt: null,
  };
}

export function updateSnippet(store: Store, id: string, patch: Partial<Pick<Snippet, 'title' | 'body' | 'tags' | 'folder'>>): Store {
  return {
    ...store,
    snippets: store.snippets.map(s => {
      if (s.id !== id) return s;
      return {
        ...s,
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.body !== undefined ? { body: patch.body } : {}),
        ...(patch.tags !== undefined ? { tags: normalizeTags(patch.tags) } : {}),
        ...(patch.folder !== undefined ? { folder: patch.folder.trim() } : {}),
        updatedAt: new Date().toISOString(),
      };
    }),
  };
}

export function deleteSnippet(store: Store, id: string): Store {
  return { ...store, snippets: store.snippets.filter(s => s.id !== id) };
}

export function recordInsert(store: Store, id: string): Store {
  return { ...store, snippets: recordInsertInStore(store.snippets, id) };
}

export function parseTagInput(raw: string): string[] {
  return raw.split(/[,\s]+/).map(t => t.trim()).filter(Boolean);
}
