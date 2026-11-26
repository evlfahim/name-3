export const CORE_VERSION = '0.1.0';

export interface Snippet {
  id: string;
  title: string;
  body: string;
  tags: string[];
  folder: string;
  createdAt: string;
  updatedAt: string;
  insertCount: number;
  lastUsedAt: string | null;
}

export function placeholder(): string {
  return 'core';
}
