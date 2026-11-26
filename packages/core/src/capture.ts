import { normalizeTags } from './tags.js';
import { loadStore, saveStore, createSnippet, type Snippet } from './storage.js';

export interface CaptureInput {
  /** raw selected text */
  selection: string;
  title?: string;
  tags?: string[];
  folder?: string;
}

export interface CapturedSnippet {
  title: string;
  body: string;
  tags: string[];
  folder: string;
}

export class CaptureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CaptureError';
  }
}

/** Derive a short title from the first non-empty line of a selection. */
export function suggestTitle(selection: string, maxLen = 60): string {
  const lines = selection.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length === 0) return '';
  const first = lines[0];
  return first.length > maxLen ? first.slice(0, maxLen - 1).trimEnd() + '…' : first;
}

/**
 * Turn a raw selection into a snippet draft. The body is preserved verbatim
 * (placeholders like <name> are kept as-is); the title falls back to a
 * suggestion derived from the first line.
 */
export function captureSelection(input: CaptureInput): CapturedSnippet {
  const body = input.selection.replace(/\r\n/g, '\n');
  if (body.trim().length === 0) {
    throw new CaptureError('Cannot capture an empty selection');
  }
  const title = (input.title ?? '').trim() || suggestTitle(body);
  if (!title) throw new CaptureError('Cannot capture an empty selection');
  return {
    title,
    body,
    tags: normalizeTags(input.tags ?? []),
    folder: (input.folder ?? '').trim(),
  };
}

/** Capture a selection and persist it as a new snippet. Returns the created snippet. */
export async function captureSnippet(path: string, input: CaptureInput): Promise<Snippet> {
  const draft = captureSelection(input);
  const store = await loadStore(path);
  const snippet = createSnippet(draft);
  store.snippets.push(snippet);
  await saveStore(path, store);
  return snippet;
}
