import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { normalizeTags } from './tags.js';

export interface Snippet {
  id: string;
  title: string;
  body: string;
  tags: string[];
  folder: string;
  createdAt: string;
  updatedAt: string;
  insertCount: number;
  lastUsedAt: string | null;
}

export interface Store {
  version: 1;
  snippets: Snippet[];
}

export class StorageError extends Error {
  constructor(message: string, public readonly issues: string[] = []) {
    super(message);
    this.name = 'StorageError';
  }
}

export function emptyStore(): Store {
  return { version: 1, snippets: [] };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validateSnippet(v: unknown, index: number, issues: string[]): v is Snippet {
  const where = `snippets[${index}]`;
  if (!isRecord(v)) { issues.push(`${where}: must be an object`); return false; }
  let ok = true;
  if (typeof v.id !== 'string' || v.id.length === 0) { issues.push(`${where}.id: must be a non-empty string`); ok = false; }
  if (typeof v.title !== 'string') { issues.push(`${where}.title: must be a string`); ok = false; }
  if (typeof v.body !== 'string') { issues.push(`${where}.body: must be a string`); ok = false; }
  if (!Array.isArray(v.tags) || v.tags.some(t => typeof t !== 'string')) { issues.push(`${where}.tags: must be an array of strings`); ok = false; }
  if (typeof v.folder !== 'string') { issues.push(`${where}.folder: must be a string`); ok = false; }
  if (typeof v.createdAt !== 'string' || Number.isNaN(Date.parse(v.createdAt))) { issues.push(`${where}.createdAt: must be an ISO date string`); ok = false; }
  if (typeof v.updatedAt !== 'string' || Number.isNaN(Date.parse(v.updatedAt))) { issues.push(`${where}.updatedAt: must be an ISO date string`); ok = false; }
  if (typeof v.insertCount !== 'number' || !Number.isInteger(v.insertCount) || v.insertCount < 0) { issues.push(`${where}.insertCount: must be a non-negative integer`); ok = false; }
  if (v.lastUsedAt !== null && (typeof v.lastUsedAt !== 'string' || Number.isNaN(Date.parse(v.lastUsedAt)))) { issues.push(`${where}.lastUsedAt: must be an ISO date string or null`); ok = false; }
  return ok;
}

export function validateStore(data: unknown): Store {
  const issues: string[] = [];
  if (!isRecord(data)) throw new StorageError('Store must be an object', ['root: must be an object']);
  if (data.version !== 1) issues.push('version: must be 1');
  if (!Array.isArray(data.snippets)) {
    issues.push('snippets: must be an array');
  } else {
    data.snippets.forEach((s, i) => validateSnippet(s, i, issues));
    const ids = new Set<string>();
    for (const s of data.snippets) {
      if (isRecord(s) && typeof s.id === 'string') {
        if (ids.has(s.id)) issues.push(`snippets: duplicate id "${s.id}"`);
        ids.add(s.id);
      }
    }
  }
  if (issues.length > 0) throw new StorageError(`Invalid store: ${issues.join('; ')}`, issues);
  return data as unknown as Store;
}

export async function loadStore(path: string): Promise<Store> {
  let raw: string;
  try {
    raw = await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return emptyStore();
    throw err;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new StorageError(`Failed to parse store at ${path}: ${(err as Error).message}`);
  }
  return validateStore(parsed);
}

export async function saveStore(path: string, store: Store): Promise<void> {
  const validated = validateStore(store);
  await mkdir(dirname(path), { recursive: true });
  const tmp = join(dirname(path), `.${Date.now()}-${randomUUID()}.tmp`);
  await writeFile(tmp, JSON.stringify(validated, null, 2), 'utf8');
  await rename(tmp, path);
}

export function createSnippet(input: { title: string; body: string; tags?: string[]; folder?: string }, now = new Date()): Snippet {
  const ts = now.toISOString();
  return {
    id: randomUUID(),
    title: input.title,
    body: input.body,
    tags: normalizeTags(input.tags ?? []),
    folder: input.folder ?? '',
    createdAt: ts,
    updatedAt: ts,
    insertCount: 0,
    lastUsedAt: null,
  };
}

export async function addSnippet(path: string, input: { title: string; body: string; tags?: string[]; folder?: string }): Promise<Snippet> {
  const store = await loadStore(path);
  const snippet = createSnippet(input);
  store.snippets.push(snippet);
  await saveStore(path, store);
  return snippet;
}

export async function updateSnippet(path: string, id: string, patch: Partial<Pick<Snippet, 'title' | 'body' | 'tags' | 'folder'>>): Promise<Snippet> {
  const store = await loadStore(path);
  const idx = store.snippets.findIndex(s => s.id === id);
  if (idx === -1) throw new StorageError(`Snippet not found: ${id}`);
  const current = store.snippets[idx];
  const updated: Snippet = {
    ...current,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.body !== undefined ? { body: patch.body } : {}),
    ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
    ...(patch.folder !== undefined ? { folder: patch.folder } : {}),
    updatedAt: new Date().toISOString(),
  };
  store.snippets[idx] = updated;
  await saveStore(path, store);
  return updated;
}

export async function deleteSnippet(path: string, id: string): Promise<boolean> {
  const store = await loadStore(path);
  const before = store.snippets.length;
  store.snippets = store.snippets.filter(s => s.id !== id);
  if (store.snippets.length === before) return false;
  await saveStore(path, store);
  return true;
}

export async function recordInsert(path: string, id: string, when = new Date()): Promise<Snippet> {
  const store = await loadStore(path);
  const idx = store.snippets.findIndex(s => s.id === id);
  if (idx === -1) throw new StorageError(`Snippet not found: ${id}`);
  const current = store.snippets[idx];
  const updated: Snippet = {
    ...current,
    insertCount: current.insertCount + 1,
    lastUsedAt: when.toISOString(),
  };
  store.snippets[idx] = updated;
  await saveStore(path, store);
  return updated;
}

export function defaultStorePath(): string {
  return join(homedir(), '.snippetshelf', 'store.json');
}
