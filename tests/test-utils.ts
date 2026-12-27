// Gemeinsame Test-Helfer: Eingabe-Objekte für addBook & Co.

import type { Book } from '../src/lib/book-store';

/** Kompakte Buch-Eingabe für addBook (id/addedAt/progress/tags ergänzt der Store). */
export function makeBookInput(
  title: string,
  extra: Partial<Omit<Book, 'id' | 'addedAt' | 'progress' | 'tags'>> = {},
): Omit<Book, 'id' | 'addedAt' | 'progress' | 'tags'> {
  return {
    title,
    author: 'Testautorin',
    format: 'epub',
    file: '',
    fileSize: 1024,
    ...extra,
  };
}

/** Vollständiges, minimales Buch-Objekt für Helper-Tests. */
export function bookWith(tags: string[], category?: string): Book {
  return {
    id: 'buch',
    title: 'Testbuch',
    format: 'epub',
    file: '',
    fileSize: 0,
    addedAt: 0,
    progress: 0,
    tags,
    category,
  };
}
