// Browser-safe entry: pure modules only (no node:fs / node:path / node:crypto).
export {
  normalizeTag,
  normalizeTags,
  allTags,
  tagCounts,
} from './tags.js';

export {
  type SearchResult,
  searchSnippets,
  resolveSnippet,
  type ResolveResult,
  filterByTags,
  filterByFolder,
} from './search.js';

export {
  type UsageStats,
  computeStats,
  recordInsertInStore,
} from './stats.js';

export {
  type Placeholder,
  type Segment,
  parsePlaceholders,
  parseSegments,
  uniquePlaceholders,
  renderSnippet,
  previewSnippet,
  PlaceholderError,
} from './placeholders.js';

export type { Snippet, Store } from './storage.js';
