import { describe, it, expect } from 'vitest';
import { exportJson, importJson, exportMarkdown, importMarkdown } from '../src/importExport.js';
import { createSnippet, emptyStore } from '../src/storage.js';
import { StorageError } from '../src/storage.js';

function sampleStore() {
  const s1 = createSnippet({ title: 'Hello', body: 'Hi <name>', tags: ['Greet'], folder: 'greet' }, new Date('2026-01-01T00:00:00Z'));
  const s2 = createSnippet({ title: 'Bye', body: 'Bye <name=world>', tags: ['farewell'], folder: '' }, new Date('2026-01-02T00:00:00Z'));
  s1.insertCount = 3; s1.lastUsedAt = '2026-01-05T00:00:00.000Z';
  return { version: 1 as const, snippets: [s1, s2] };
}

describe('JSON import/export', () => {
  it('round-trips a store', () => {
    const store = sampleStore();
    const json = exportJson(store);
    const back = importJson(json);
    expect(back).toEqual(store);
  });
  it('rejects invalid JSON', () => {
    expect(() => importJson('{nope')).toThrow(StorageError);
  });
  it('rejects invalid schema', () => {
    expect(() => importJson(JSON.stringify({ version: 2, snippets: [] }))).toThrow(StorageError);
  });
});

describe('Markdown import/export', () => {
  it('round-trips snippets', () => {
    const store = sampleStore();
    const md = exportMarkdown(store);
    const back = importMarkdown(md);
    expect(back.snippets).toHaveLength(2);
    expect(back.snippets[0].title).toBe('Hello');
    expect(back.snippets[0].body).toBe('Hi <name>');
    expect(back.snippets[0].tags).toEqual(['greet']);
    expect(back.snippets[0].insertCount).toBe(3);
    expect(back.snippets[0].lastUsedAt).toBe('2026-01-05T00:00:00.000Z');
    expect(back.snippets[1].body).toBe('Bye <name=world>');
  });
  it('throws on empty/invalid markdown', () => {
    expect(() => importMarkdown('no sections here')).toThrow(StorageError);
  });
  it('handles body containing markdown-ish lines', () => {
    const store = sampleStore();
    store.snippets[0].body = 'line1\n## not a heading\nline3';
    const md = exportMarkdown(store);
    const back = importMarkdown(md);
    expect(back.snippets[0].body).toBe('line1\n## not a heading\nline3');
  });
});
