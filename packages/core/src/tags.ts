export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, '-');
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const n = normalizeTag(t);
    if (n && !seen.has(n)) { seen.add(n); out.push(n); }
  }
  return out;
}

export function allTags(snippets: { tags: string[] }[]): string[] {
  const counts = new Map<string, number>();
  for (const s of snippets) {
    for (const t of s.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

export function tagCounts(snippets: { tags: string[] }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const s of snippets) for (const t of s.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return counts;
}
