import { describe, it, expect } from 'vitest';
import { normalizeTag, normalizeTags, allTags, tagCounts } from '../src/tags.js';

describe('normalizeTag', () => {
  it('lowercases, trims and hyphenates spaces', () => {
    expect(normalizeTag('  Hello World ')).toBe('hello-world');
    expect(normalizeTag('TypeScript')).toBe('typescript');
  });
});

describe('normalizeTags', () => {
  it('dedupes and drops empties', () => {
    expect(normalizeTags(['A', 'a', ' ', 'B', 'b'])).toEqual(['a', 'b']);
  });
});

describe('allTags / tagCounts', () => {
  const snippets = [{ tags: ['a', 'b'] }, { tags: ['a'] }, { tags: [] }];
  it('sorts by frequency desc', () => {
    expect(allTags(snippets)).toEqual(['a', 'b']);
  });
  it('counts occurrences', () => {
    expect(tagCounts(snippets).get('a')).toBe(2);
    expect(tagCounts(snippets).get('b')).toBe(1);
  });
});
