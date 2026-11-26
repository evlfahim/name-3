export const CORE_VERSION = '0.1.0';

export {
  type Snippet,
  type Store,
  StorageError,
  emptyStore,
  validateStore,
  loadStore,
  saveStore,
  createSnippet,
  addSnippet,
  updateSnippet,
  deleteSnippet,
  recordInsert,
  defaultStorePath,
} from './storage.js';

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
  type CaptureInput,
  type CapturedSnippet,
  CaptureError,
  suggestTitle,
  captureSelection,
  captureSnippet,
} from './capture.js';

export {
  exportJson,
  importJson,
  exportMarkdown,
  importMarkdown,
} from './importExport.js';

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
