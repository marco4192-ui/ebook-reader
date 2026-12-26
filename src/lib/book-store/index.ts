// Barrel für den Buch-Store: Pfad @/lib/book-store bleibt identisch,
// intern in 11 domänen-Slices fragmentiert (ehem. Monolith: 2.426 Zeilen).
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { BookStore } from './book-store';
import { createBooksSlice } from './slices/books-slice';
import { createAnnotationsSlice } from './slices/annotations-slice';
import { createStatsSlice } from './slices/stats-slice';
import { createChallengesSlice } from './slices/challenges-slice';
import { createSyncSlice } from './slices/sync-slice';
import { createSocialSlice } from './slices/social-slice';
import { createOrganizationSlice } from './slices/organization-slice';
import { createBookworldSlice } from './slices/bookworld-slice';
import { createContentSlice } from './slices/content-slice';
import { createFocusSlice } from './slices/focus-slice';
import { createSearchSlice } from './slices/search-slice';

export const useBookStore = create<BookStore>()(
  persist(
    (...a): BookStore => ({
      ...createBooksSlice(...a),
      ...createAnnotationsSlice(...a),
      ...createStatsSlice(...a),
      ...createChallengesSlice(...a),
      ...createSyncSlice(...a),
      ...createSocialSlice(...a),
      ...createOrganizationSlice(...a),
      ...createBookworldSlice(...a),
      ...createContentSlice(...a),
      ...createFocusSlice(...a),
      ...createSearchSlice(...a),
    }),
    { 
      name: 'ebook-reader-storage-v3',
      // Große Datenfelder (Buchdateien) NICHT in localStorage persistieren –
      // sie leben in IndexedDB (siehe file-storage.ts) und werden beim
      // erneuten Öffnen eines Buches über getFile() nachgeladen.
      partialize: (state) => ({
        ...state,
        books: state.books.map((b) => {
          if (!b.file) return b;
          const { file, ...rest } = b;
          return rest as typeof b;
        }),
        currentBook: state.currentBook
          ? (() => { const { file, ...rest } = state.currentBook!; return rest as typeof state.currentBook; })()
          : null,
      }),
    }
  )
);

export * from './types';
export * from './helpers';
export type { BookStore } from './book-store';
