export interface Placeholder {
  name: string;
  defaultValue: string | null;
  /** raw token, e.g. "<name=default>" */
  raw: string;
  /** index of the token in the body */
  index: number;
}

export type Segment =
  | { type: 'text'; text: string }
  | { type: 'placeholder'; placeholder: Placeholder };

const PLACEHOLDER_RE = /<([A-Za-z_][A-Za-z0-9_.-]*)(?:=([^>]*))?>/g;

export function parsePlaceholders(body: string): Placeholder[] {
  const out: Placeholder[] = [];
  for (const m of body.matchAll(PLACEHOLDER_RE)) {
    out.push({
      name: m[1],
      defaultValue: m[2] !== undefined ? m[2] : null,
      raw: m[0],
      index: m.index,
    });
  }
  return out;
}

export function parseSegments(body: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const m of body.matchAll(PLACEHOLDER_RE)) {
    if (m.index > last) segments.push({ type: 'text', text: body.slice(last, m.index) });
    segments.push({
      type: 'placeholder',
      placeholder: {
        name: m[1],
        defaultValue: m[2] !== undefined ? m[2] : null,
        raw: m[0],
        index: m.index,
      },
    });
    last = m.index + m[0].length;
  }
  if (last < body.length) segments.push({ type: 'text', text: body.slice(last) });
  return segments;
}

export function uniquePlaceholders(body: string): Placeholder[] {
  const seen = new Map<string, Placeholder>();
  for (const p of parsePlaceholders(body)) {
    if (!seen.has(p.name)) seen.set(p.name, p);
  }
  return [...seen.values()];
}

export class PlaceholderError extends Error {
  constructor(message: string, public readonly missing: string[] = []) {
    super(message);
    this.name = 'PlaceholderError';
  }
}

export function renderSnippet(body: string, values: Record<string, string> = {}): string {
  const missing: string[] = [];
  const rendered = parseSegments(body).map(seg => {
    if (seg.type === 'text') return seg.text;
    const p = seg.placeholder;
    const v = values[p.name];
    if (v !== undefined) return v;
    if (p.defaultValue !== null) return p.defaultValue;
    if (!missing.includes(p.name)) missing.push(p.name);
    return p.raw;
  }).join('');
  if (missing.length > 0) {
    throw new PlaceholderError(`Missing values for placeholders: ${missing.join(', ')}`, missing);
  }
  return rendered;
}

export function previewSnippet(body: string): string {
  // Render with defaults only; required placeholders left as-is.
  return parseSegments(body).map(seg => {
    if (seg.type === 'text') return seg.text;
    const p = seg.placeholder;
    return p.defaultValue !== null ? p.defaultValue : p.raw;
  }).join('');
}
