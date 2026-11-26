import { describe, it, expect } from 'vitest';
import { computeStats, recordInsertInStore } from '../src/stats.js';
import type { Snippet } from '../src/storage.js';

function snip(id: string, insertCount: number, lastUsedAt: string | null, tags: string[] = []): Snippet {
  return { id, title: id, body: '', tags, folder: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', insertCount, lastUsedAt };
}

describe('computeStats', () => {
  it('aggregates totals and rankings', () => {
    const s = [
      snip('a', 5, '2026-11-01T00:00:00.000Z', ['x']),
      snip('b', 3, '2026-11-05T00:00:00.000Z', ['x', 'y']),
      snip('c', 0, null),
    ];
    const stats = computeStats(s);
    expect(stats.totalSnippets).toBe(3);
    expect(stats.totalInserts).toBe(8);
    expect(stats.mostUsed[0].id).toBe('a');
    expect(stats.recentlyUsed[0].id).toBe('b');
    expect(stats.unusedCount).toBe(1);
    expect(stats.tagFrequency.get('x')).toBe(2);
  });
});

describe('recordInsertInStore', () => {
  it('increments count and sets lastUsedAt', () => {
    const s = [snip('a', 1, null)];
    const out = recordInsertInStore(s, 'a', new Date('2026-11-26T00:00:00.000Z'));
    expect(out[0].insertCount).toBe(2);
    expect(out[0].lastUsedAt).toBe('2026-11-26T00:00:00.000Z');
  });
});
