import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  emptyStore, validateStore, loadStore, saveStore,
  createSnippet, addSnippet, updateSnippet, deleteSnippet, recordInsert,
  StorageError, type Store,
} from '../src/index.js';

let dir: string;
let path: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'snippetshelf-'));
  path = join(dir, 'store.json');
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('validateStore', () => {
  it('accepts a valid store', () => {
    const store = emptyStore();
    expect(validateStore(store)).toEqual(store);
  });

  it('rejects non-object root', () => {
    expect(() => validateStore([])).toThrow(StorageError);
  });

  it('rejects wrong version', () => {
    expect(() => validateStore({ version: 2, snippets: [] })).toThrow(/version/);
  });

  it('rejects invalid snippet fields with issues', () => {
    const bad = { version: 1, snippets: [{ id: '', title: 1, body: null, tags: 'x', folder: 2, createdAt: 'nope', updatedAt: '2024-01-01', insertCount: -1, lastUsedAt: 'bad' }] };
    try {
      validateStore(bad);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(StorageError);
      expect((err as StorageError).issues.length).toBeGreaterThan(3);
    }
  });

  it('rejects duplicate ids', () => {
    const s = createSnippet({ title: 'a', body: 'b' });
    const store: Store = { version: 1, snippets: [s, { ...s }] };
    expect(() => validateStore(store)).toThrow(/duplicate/);
  });
});

describe('loadStore/saveStore', () => {
  it('returns empty store when file missing', async () => {
    expect(await loadStore(path)).toEqual(emptyStore());
  });

  it('round-trips a store', async () => {
    const store = emptyStore();
    store.snippets.push(createSnippet({ title: 't', body: 'b', tags: ['x'] }));
    await saveStore(path, store);
    expect(await loadStore(path)).toEqual(store);
  });

  it('throws StorageError on malformed JSON', async () => {
    await writeFile(path, '{not json', 'utf8');
    await expect(loadStore(path)).rejects.toThrow(StorageError);
  });

  it('throws StorageError on invalid schema', async () => {
    await writeFile(path, JSON.stringify({ version: 1, snippets: [{ id: 1 }] }), 'utf8');
    await expect(loadStore(path)).rejects.toThrow(StorageError);
  });

  it('creates parent directories', async () => {
    const nested = join(dir, 'a', 'b', 'store.json');
    await saveStore(nested, emptyStore());
    const raw = JSON.parse(await readFile(nested, 'utf8'));
    expect(raw.version).toBe(1);
  });
});

describe('snippet operations', () => {
  it('adds, updates, records inserts and deletes', async () => {
    const s = await addSnippet(path, { title: 'hello', body: 'world', tags: ['greet'] });
    expect(s.id).toBeTruthy();
    expect(s.insertCount).toBe(0);

    const updated = await updateSnippet(path, s.id, { title: 'hi', tags: ['greet', 'x'] });
    expect(updated.title).toBe('hi');
    expect(updated.tags).toEqual(['greet', 'x']);
    expect(updated.body).toBe('world');

    const inserted = await recordInsert(path, s.id, new Date('2026-01-01T00:00:00Z'));
    expect(inserted.insertCount).toBe(1);
    expect(inserted.lastUsedAt).toBe('2026-01-01T00:00:00.000Z');

    expect(await deleteSnippet(path, s.id)).toBe(true);
    expect(await deleteSnippet(path, s.id)).toBe(false);
    expect((await loadStore(path)).snippets).toHaveLength(0);
  });

  it('throws when updating or inserting unknown id', async () => {
    await expect(updateSnippet(path, 'nope', { title: 'x' })).rejects.toThrow(StorageError);
    await expect(recordInsert(path, 'nope')).rejects.toThrow(StorageError);
  });
});

describe('defaultStorePath', () => {
  it('returns a path under the user home .snippetshelf dir', async () => {
    const { defaultStorePath } = await import('../src/storage.js');
    const p = defaultStorePath();
    expect(p.endsWith('.snippetshelf/store.json') || p.endsWith('.snippetshelf\\store.json')).toBe(true);
    expect(p).toContain('.snippetshelf');
  });
});
