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
