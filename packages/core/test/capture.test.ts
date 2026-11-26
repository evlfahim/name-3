import { describe, it, expect } from 'vitest';
import { captureSelection, suggestTitle, CaptureError } from '../src/capture.js';

describe('suggestTitle', () => {
  it('uses first non-empty line', () => {
    expect(suggestTitle('\n\n  const x = 1;\nmore')).toBe('const x = 1;');
  });
  it('truncates long lines', () => {
    const t = suggestTitle('a'.repeat(100));
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t.endsWith('…')).toBe(true);
  });
  it('returns empty string for blank input', () => {
    expect(suggestTitle('  \n\n ')).toBe('');
  });
});

describe('captureSelection', () => {
  it('preserves body verbatim (with placeholders)', () => {
    const r = captureSelection({ selection: 'hello <name>\nworld' });
    expect(r.body).toBe('hello <name>\nworld');
    expect(r.title).toBe('hello <name>');
  });
  it('normalizes CRLF to LF', () => {
    const r = captureSelection({ selection: 'a\r\nb' });
    expect(r.body).toBe('a\nb');
  });
  it('uses provided title and normalizes tags/folder', () => {
    const r = captureSelection({ selection: 'x', title: '  My Snippet ', tags: [' A ', 'b', 'a'], folder: '  work ' });
    expect(r.title).toBe('My Snippet');
    expect(r.tags).toEqual(['a', 'b']);
    expect(r.folder).toBe('work');
  });
  it('throws on empty selection', () => {
    expect(() => captureSelection({ selection: '   \n ' })).toThrow(CaptureError);
  });
});

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureSnippet } from '../src/capture.js';
import { loadStore } from '../src/storage.js';

describe('captureSnippet', () => {
  it('persists a captured snippet', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'snippetshelf-capture-'));
    try {
      const path = join(dir, 'store.json');
      const s = await captureSnippet(path, { selection: 'line1\nline2', tags: ['x'] });
      expect(s.title).toBe('line1');
      const store = await loadStore(path);
      expect(store.snippets).toHaveLength(1);
      expect(store.snippets[0].body).toBe('line1\nline2');
      expect(store.snippets[0].tags).toEqual(['x']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
