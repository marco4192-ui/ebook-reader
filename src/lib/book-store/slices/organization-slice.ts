// Bibliotheks-Organisation: Smart Shelves, Lesezeichen-Ordner.
import type { StateCreator } from 'zustand';
import type {
  Book,
  Bookmark,
  BookmarkFolder,
  SmartShelf,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';

export interface OrganizationSlice {
  smartShelves: SmartShelf[];
  bookmarkFolders: BookmarkFolder[];
  addSmartShelf: (shelf: Omit<SmartShelf, 'id' | 'createdAt' | 'bookIds'>) => string;
  updateSmartShelf: (id: string, updates: Partial<SmartShelf>) => void;
  removeSmartShelf: (id: string) => void;
  refreshSmartShelves: () => void;

  // Bookmark Folder actions
  addBookmarkFolder: (folder: Omit<BookmarkFolder, 'id' | 'createdAt' | 'bookmarkIds'>) => string;
  updateBookmarkFolder: (id: string, updates: Partial<BookmarkFolder>) => void;
  removeBookmarkFolder: (id: string) => void;
  moveBookmarkToFolder: (bookmarkId: string, folderId: string | null) => void;

  // Reading Goal actions
}

export const createOrganizationSlice: StateCreator<BookStore, [], [], OrganizationSlice> = (set, get) => ({
      // Feature 8: Organisation & Verwaltung
      smartShelves: [],
      bookmarkFolders: [],
      // Smart Shelf actions
      addSmartShelf: (shelf) => {
        const id = generateId();
        const newShelf: SmartShelf = {
          ...shelf,
          id,
          createdAt: Date.now(),
          bookIds: [],
        };
        set((state) => ({ smartShelves: [...state.smartShelves, newShelf] }));
        get().refreshSmartShelves();
        return id;
      },
      updateSmartShelf: (id, updates) => {
        set((state) => ({
          smartShelves: state.smartShelves.map((s) =>
            s.id === id ? { ...s, ...updates } : s
          ),
        }));
        get().refreshSmartShelves();
      },
      removeSmartShelf: (id) => {
        set((state) => ({ smartShelves: state.smartShelves.filter((s) => s.id !== id) }));
      },
      refreshSmartShelves: () => {
        const books = get().books;
        set((state) => ({
          smartShelves: state.smartShelves.map((shelf) => {
            let matchingBookIds: string[] = [];

            switch (shelf.rule) {
              case 'unread':
                matchingBookIds = books.filter((b) => b.progress === 0).map((b) => b.id);
                break;
              case 'in_progress':
                matchingBookIds = books.filter((b) => b.progress > 0 && b.progress < 100).map((b) => b.id);
                break;
              case 'completed':
                matchingBookIds = books.filter((b) => b.progress >= 100).map((b) => b.id);
                break;
              case 'favorites':
                matchingBookIds = books.filter((b) => b.rating && b.rating >= 4).map((b) => b.id);
                break;
              case 'recently_added':
                const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
                matchingBookIds = books.filter((b) => b.addedAt >= oneWeekAgo).map((b) => b.id);
                break;
              case 'long_books':
                matchingBookIds = books.filter((b) => (b.wordCount || 0) > 100000).map((b) => b.id);
                break;
              case 'short_books':
                matchingBookIds = books.filter((b) => (b.wordCount || 0) < 30000 && (b.wordCount || 0) > 0).map((b) => b.id);
                break;
              case 'genre':
                if (shelf.genreFilter) {
                  matchingBookIds = books.filter((b) => b.tags.includes(shelf.genreFilter!)).map((b) => b.id);
                }
                break;
              case 'custom':
                if (shelf.customRule) {
                  matchingBookIds = books.filter((b) => {
                    const field = shelf.customRule!.field;
                    const operator = shelf.customRule!.operator;
                    const value = shelf.customRule!.value;
                    const bookValue = b[field as keyof Book];

                    if (bookValue === undefined) return false;

                    switch (operator) {
                      case 'equals':
                        return bookValue === value;
                      case 'greater':
                        return (bookValue as number) > value;
                      case 'less':
                        return (bookValue as number) < value;
                      case 'between':
                        return (bookValue as number) >= value[0] && (bookValue as number) <= value[1];
                      default:
                        return false;
                    }
                  }).map((b) => b.id);
                }
                break;
            }

            return { ...shelf, bookIds: matchingBookIds };
          }),
        }));
      },
      // Bookmark Folder actions
      addBookmarkFolder: (folder) => {
        const id = generateId();
        const newFolder: BookmarkFolder = {
          ...folder,
          id,
          createdAt: Date.now(),
          bookmarkIds: [],
        };
        set((state) => ({ bookmarkFolders: [...state.bookmarkFolders, newFolder] }));
        return id;
      },
      updateBookmarkFolder: (id, updates) => {
        set((state) => ({
          bookmarkFolders: state.bookmarkFolders.map((f) =>
            f.id === id ? { ...f, ...updates } : f
          ),
        }));
      },
      removeBookmarkFolder: (id) => {
        set((state) => ({ bookmarkFolders: state.bookmarkFolders.filter((f) => f.id !== id) }));
      },
      moveBookmarkToFolder: (bookmarkId, folderId) => {
        set((state) => ({
          bookmarkFolders: state.bookmarkFolders.map((f) => ({
            ...f,
            bookmarkIds: f.bookmarkIds.filter((id) => id !== bookmarkId),
          })),
        }));
        if (folderId) {
          set((state) => ({
            bookmarkFolders: state.bookmarkFolders.map((f) =>
              f.id === folderId && !f.bookmarkIds.includes(bookmarkId)
                ? { ...f, bookmarkIds: [...f.bookmarkIds, bookmarkId] }
                : f
            ),
          }));
        }
      },
});
