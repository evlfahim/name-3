import { describe, it, expect } from 'vitest';
import { searchSnippets, filterByTags, filterByFolder } from '../src/search.js';
import type { Snippet } from '../src/storage.js';

function snip(id: string, title: string, body: string, tags: string[] = [], folder = '', insertCount = 0): Snippet {
  return { id, title, body, tags, folder, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', insertCount, lastUsedAt: null };
}

const snippets = [
  snip('1', 'React useEffect hook', 'useEffect(() => {}, [])', ['react', 'hooks'], 'frontend', 5),
  snip('2', 'SQL select all', 'SELECT * FROM users', ['sql'], 'db', 1),
  snip('3', 'Git commit message', 'git commit -m "<msg>"', ['git'], 'tools', 0),
];

describe('searchSnippets', () => {
  it('ranks title matches above body matches', () => {
    const r = searchSnippets(snippets, 'react');
    expect(r[0].snippet.id).toBe('1');
  });
  it('matches tags', () => {
    const r = searchSnippets(snippets, 'sql');
    expect(r.map(x => x.snippet.id)).toContain('2');
  });
  it('returns empty for no match', () => {
    expect(searchSnippets(snippets, 'zzz')).toEqual([]);
  });
  it('empty query returns all sorted by insertCount', () => {
    const r = searchSnippets(snippets, '');
    expect(r[0].snippet.id).toBe('1');
  });
  it('respects limit', () => {
    expect(searchSnippets(snippets, 'a', { limit: 1 })).toHaveLength(1);
  });
});

describe('filterByTags / filterByFolder', () => {
  it('filters by tag', () => {
    expect(filterByTags(snippets, ['git']).map(s => s.id)).toEqual(['3']);
  });
  it('filters by folder', () => {
    expect(filterByFolder(snippets, 'db').map(s => s.id)).toEqual(['2']);
  });
});
