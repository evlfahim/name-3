import type { Snippet } from './storage.js';

export interface UsageStats {
  totalSnippets: number;
  totalInserts: number;
  mostUsed: Snippet[];
  recentlyUsed: Snippet[];
  unusedCount: number;
  tagFrequency: Map<string, number>;
}

export function computeStats(snippets: Snippet[], opts: { top?: number } = {}): UsageStats {
  const top = opts.top ?? 10;
  const totalInserts = snippets.reduce((sum, s) => sum + s.insertCount, 0);
  const mostUsed = [...snippets].filter(s => s.insertCount > 0).sort((a, b) => b.insertCount - a.insertCount || (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '')).slice(0, top);
  const recentlyUsed = [...snippets].filter(s => s.lastUsedAt !== null).sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '')).slice(0, top);
  const unusedCount = snippets.filter(s => s.insertCount === 0).length;
  const tagFrequency = new Map<string, number>();
  for (const s of snippets) for (const t of s.tags) tagFrequency.set(t, (tagFrequency.get(t) ?? 0) + 1);
  return { totalSnippets: snippets.length, totalInserts, mostUsed, recentlyUsed, unusedCount, tagFrequency };
}

export function recordInsertInStore(snippets: Snippet[], id: string, when = new Date()): Snippet[] {
  const ts = when.toISOString();
  return snippets.map(s => s.id === id ? { ...s, insertCount: s.insertCount + 1, lastUsedAt: ts } : s);
}
