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
} from './storage.js';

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
