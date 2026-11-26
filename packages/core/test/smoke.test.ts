import { describe, it, expect } from 'vitest';
import { CORE_VERSION, placeholder } from '../src/index.js';

describe('core scaffold', () => {
  it('exports version and placeholder', () => {
    expect(CORE_VERSION).toBe('0.1.0');
    expect(placeholder()).toBe('core');
  });
});
