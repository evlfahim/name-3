import { describe, it, expect } from 'vitest';
import { parsePlaceholders, parseSegments, uniquePlaceholders, renderSnippet, previewSnippet, PlaceholderError } from '../src/placeholders.js';

describe('parsePlaceholders', () => {
  it('finds simple placeholders', () => {
    const ps = parsePlaceholders('Hello <name>, welcome to <place>');
    expect(ps.map(p => p.name)).toEqual(['name', 'place']);
    expect(ps[0].defaultValue).toBeNull();
  });
  it('parses default values', () => {
    const ps = parsePlaceholders('<lang=typescript>');
    expect(ps[0].defaultValue).toBe('typescript');
  });
  it('ignores invalid tokens', () => {
    expect(parsePlaceholders('a < 1 and <not valid>')).toEqual([]);
  });
  it('records index and raw', () => {
    const ps = parsePlaceholders('x <a> y');
    expect(ps[0].index).toBe(2);
    expect(ps[0].raw).toBe('<a>');
  });
});

describe('parseSegments', () => {
  it('splits text and placeholders', () => {
    const segs = parseSegments('a <x> b');
    expect(segs.map(s => s.type)).toEqual(['text', 'placeholder', 'text']);
    expect(segs[0]).toMatchObject({ text: 'a ' });
    expect(segs[2]).toMatchObject({ text: ' b' });
  });
});

describe('uniquePlaceholders', () => {
  it('dedupes by name keeping first', () => {
    const ps = uniquePlaceholders('<a> <b> <a>');
    expect(ps.map(p => p.name)).toEqual(['a', 'b']);
  });
});

describe('renderSnippet', () => {
  it('substitutes values', () => {
    expect(renderSnippet('Hi <name>!', { name: 'Ada' })).toBe('Hi Ada!');
  });
  it('uses defaults when value missing', () => {
    expect(renderSnippet('<lang=ts>', {})).toBe('ts');
  });
  it('throws on missing required placeholders', () => {
    expect(() => renderSnippet('<a> and <b>', { a: '1' })).toThrow(PlaceholderError);
    try { renderSnippet('<a> and <b>', { a: '1' }); } catch (e) {
      expect((e as PlaceholderError).missing).toEqual(['b']);
    }
  });
  it('explicit value overrides default', () => {
    expect(renderSnippet('<lang=ts>', { lang: 'py' })).toBe('py');
  });
});

describe('previewSnippet', () => {
  it('renders defaults and leaves required raw', () => {
    expect(previewSnippet('<a=x> <b>')).toBe('x <b>');
  });
});
