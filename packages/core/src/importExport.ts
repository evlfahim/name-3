import type { Snippet, Store } from './storage.js';
import { emptyStore, validateStore, StorageError } from './storage.js';
import { normalizeTags } from './tags.js';

// ---------- JSON ----------

export function exportJson(store: Store): string {
  return JSON.stringify(validateStore(store), null, 2);
}

export function importJson(text: string): Store {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new StorageError(`Invalid JSON: ${(err as Error).message}`);
  }
  return validateStore(parsed);
}

// ---------- Markdown ----------

const FENCE = '````';

export function exportMarkdown(store: Store): string {
  const validated = validateStore(store);
  const lines: string[] = [
    '# SnippetShelf Export',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Snippets: ${validated.snippets.length}`,
    '',
  ];
  for (const s of validated.snippets) {
    lines.push(`## ${s.title}`);
    lines.push('');
    lines.push(`- Tags: ${s.tags.join(', ')}`);
    lines.push(`- Folder: ${s.folder}`);
    lines.push(`- Inserts: ${s.insertCount}`);
    lines.push(`- Last used: ${s.lastUsedAt ?? 'never'}`);
    lines.push(`- Created: ${s.createdAt}`);
    lines.push(`- Updated: ${s.updatedAt}`);
    lines.push(`- Id: ${s.id}`);
    lines.push('');
    lines.push(FENCE);
    lines.push(s.body);
    lines.push(FENCE);
    lines.push('');
  }
  return lines.join('\n');
}

export function importMarkdown(text: string): Store {
  const issues: string[] = [];
  const snippets: Snippet[] = [];
  // Split into sections at "## " headings that are followed by meta lines.
  const lines = text.split('\n');
  const sections: string[] = [];
  let current: string[] | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isHeading = /^## /.test(line);
    if (isHeading) {
      // look ahead: next non-empty line should be a meta line
      let j = i + 1;
      while (j < lines.length && lines[j].trim() === '') j++;
      if (j < lines.length && /^-\s*[^:]+:/.test(lines[j])) {
        if (current) sections.push(current.join('\n'));
        current = [line.slice(3)];
        continue;
      }
    }
    if (current === null) {
      // skip preamble
      continue;
    }
    current.push(line);
  }
  if (current) sections.push(current.join('\n'));
  if (sections.length === 0) {
    if (text.trim().length === 0) return emptyStore();
    issues.push('no "## " sections found');
    throw new StorageError(`Invalid markdown: ${issues.join('; ')}`, issues);
  }
  for (const [i, section] of sections.entries()) {
    const where = `section[${i}]`;
    const lines = section.split('\n');
    const title = (lines[0] ?? '').trim();
    if (!title) { issues.push(`${where}: missing title`); continue; }
    const meta = new Map<string, string>();
    let bodyStart = 0;
    for (let j = 1; j < lines.length; j++) {
      const m = lines[j].match(/^-\s*([^:]+):\s*(.*)$/);
      if (m) { meta.set(m[1].trim().toLowerCase(), m[2].trim()); continue; }
      if (lines[j].trim() === FENCE) { bodyStart = j + 1; break; }
    }
    if (bodyStart === 0) { issues.push(`${where}: missing body fence`); continue; }
    const bodyLines: string[] = [];
    for (let j = bodyStart; j < lines.length; j++) {
      if (lines[j].trim() === FENCE) break;
      bodyLines.push(lines[j]);
    }
    const body = bodyLines.join('\n').replace(/\n$/, '');
    const now = new Date().toISOString();
    const created = meta.get('created');
    const updated = meta.get('updated');
    const lastUsed = meta.get('last used');
    const insertsRaw = meta.get('inserts');
    const insertCount = insertsRaw !== undefined && /^\d+$/.test(insertsRaw) ? parseInt(insertsRaw, 10) : 0;
    const tagsRaw = meta.get('tags') ?? '';
    const idRaw = meta.get('id');
    snippets.push({
      id: idRaw && idRaw.length > 0 ? idRaw : `md-${Date.now()}-${i}`,
      title,
      body,
      tags: normalizeTags(tagsRaw.split(',').map(t => t.trim()).filter(Boolean)),
      folder: meta.get('folder') ?? '',
      createdAt: created && !Number.isNaN(Date.parse(created)) ? created : now,
      updatedAt: updated && !Number.isNaN(Date.parse(updated)) ? updated : now,
      insertCount,
      lastUsedAt: lastUsed && lastUsed !== 'never' && !Number.isNaN(Date.parse(lastUsed)) ? lastUsed : null,
    });
  }
  if (snippets.length === 0 && issues.length > 0) {
    throw new StorageError(`Invalid markdown: ${issues.join('; ')}`, issues);
  }
  return validateStore({ version: 1, snippets });
}
