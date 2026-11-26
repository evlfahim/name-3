import type { Snippet } from './storage.js';

export interface SearchResult {
  snippet: Snippet;
  score: number;
}

function subsequenceScore(query: string, text: string): number {
  // 0 = no match; higher = better
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (q.length === 0) return 0;
  if (t.includes(q)) return 100 + (1000 - Math.min(t.length, 1000)) / 10;
  let qi = 0;
  let score = 0;
  let lastIdx = -2;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      score += 10;
      if (lastIdx === i - 1) score += 5; // consecutive bonus
      if (i === 0 || t[i - 1] === ' ' || t[i - 1] === '-' || t[i - 1] === '_' || t[i - 1] === '.') score += 8; // word-start bonus
      lastIdx = i;
      qi++;
    }
  }
  if (qi < q.length) return 0;
  return score;
}

export function searchSnippets(snippets: Snippet[], query: string, opts: { limit?: number } = {}): SearchResult[] {
  const q = query.trim();
  if (!q) return snippets.map(s => ({ snippet: s, score: 0 })).sort((a, b) => b.snippet.insertCount - a.snippet.insertCount);
  const results: SearchResult[] = [];
  for (const s of snippets) {
    const titleScore = subsequenceScore(q, s.title) * 3;
    const tagScore = Math.max(0, ...s.tags.map(t => subsequenceScore(q, t) * 2));
    const bodyScore = subsequenceScore(q, s.body);
    const score = titleScore + tagScore + bodyScore;
    if (score > 0) results.push({ snippet: s, score });
  }
  results.sort((a, b) => b.score - a.score || b.snippet.insertCount - a.snippet.insertCount || a.snippet.title.localeCompare(b.snippet.title));
  return opts.limit !== undefined ? results.slice(0, opts.limit) : results;
}

export function filterByTags(snippets: Snippet[], tags: string[]): Snippet[] {
  if (tags.length === 0) return snippets;
  const wanted = new Set(tags.map(t => t.toLowerCase()));
  return snippets.filter(s => s.tags.some(t => wanted.has(t.toLowerCase())));
}

export function filterByFolder(snippets: Snippet[], folder: string): Snippet[] {
  if (!folder) return snippets;
  return snippets.filter(s => s.folder === folder);
}

export type ResolveResult =
  | { kind: 'exact'; snippet: Snippet }
  | { kind: 'unique'; snippet: Snippet }
  | { kind: 'ambiguous'; matches: Snippet[] }
  | { kind: 'none' };

/** Resolve a query (id, exact title, or fuzzy) to a snippet, flagging ambiguity. */
export function resolveSnippet(snippets: Snippet[], query: string): ResolveResult {
  const q = query.trim();
  if (!q) return { kind: 'none' };
  const byId = snippets.find(s => s.id === q);
  if (byId) return { kind: 'exact', snippet: byId };
  const byTitle = snippets.filter(s => s.title.toLowerCase() === q.toLowerCase());
  if (byTitle.length === 1) return { kind: 'exact', snippet: byTitle[0] };
  if (byTitle.length > 1) return { kind: 'ambiguous', matches: byTitle };
  const results = searchSnippets(snippets, q, { limit: 5 });
  if (results.length === 0) return { kind: 'none' };
  const top = results[0];
  const tied = results.filter(r => Math.abs(r.score - top.score) < 1e-9);
  if (tied.length > 1) return { kind: 'ambiguous', matches: tied.map(r => r.snippet) };
  return { kind: 'unique', snippet: top.snippet };
}
