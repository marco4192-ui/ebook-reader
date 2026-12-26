// Bücher-Kern: Bestand, Fortschritt, Bewertung, Einstellungen.
import type { StateCreator } from 'zustand';
import type {
  Book,
  Bookmark,
  ReaderSettings,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId, defaultSettings } from '../helpers';
import { deleteFile, putFile } from '../../file-storage';

export interface BooksSlice {
  books: Book[];
  currentBook: Book | null;
  settings: ReaderSettings;
  addBook: (book: Omit<Book, 'id' | 'addedAt' | 'progress' | 'tags'>) => string;
  removeBook: (id: string) => void;
  updateBook: (id: string, updates: Partial<Book>) => void;
  setCurrentBook: (book: Book | null) => void;
  updateProgress: (bookId: string, progress: number, location?: string, page?: number) => void;
  addTagToBook: (bookId: string, tag: string) => void;
  removeTagFromBook: (bookId: string, tag: string) => void;
  setCategory: (bookId: string, category: string) => void;
  setSeries: (bookId: string, series: string, index: number) => void;
  rateBook: (bookId: string, rating: number) => void;
  togglePin: (bookId: string) => void;
  
  // Bookmark actions
  updateSettings: (settings: Partial<ReaderSettings>) => void;
  
  // Filter actions
}

export const createBooksSlice: StateCreator<BookStore, [], [], BooksSlice> = (set, get) => ({
      books: [],
      currentBook: null,
      settings: defaultSettings,
      addBook: (book) => {
        const id = generateId();
        const newBook: Book = {
          ...book,
          id,
          addedAt: Date.now(),
          progress: 0,
          tags: [],
        };
        set((state) => ({ books: [...state.books, newBook] }));
        // Buchdatei (Data-URL) in IndexedDB speichern, damit das ~5-MB-Limit
        // von localStorage nicht gesprengt wird. Bei Fehlern greift der
        // In-Memory-Fallback von file-storage.ts.
        if (book.file) {
          putFile(id, book.file).catch(() => {
            console.warn('IndexedDB nicht verfügbar – Datei nur im Speicher gehalten');
          });
        }
        return id;
      },
      removeBook: (id) => {
        // Zugehörige Datei aus IndexedDB entfernen (Best-Effort)
        deleteFile(id).catch(() => {});
        set((state) => ({
          books: state.books.filter((b) => b.id !== id),
          bookmarks: state.bookmarks.filter((b) => b.bookId !== id),
          highlights: state.highlights.filter((h) => h.bookId !== id),
          notes: state.notes.filter((n) => n.bookId !== id),
          crossReferences: state.crossReferences.filter((r) => r.sourceBookId !== id && r.targetBookId !== id),
          readingSessions: state.readingSessions.filter((s) => s.bookId !== id),
          currentBook: state.currentBook?.id === id ? null : state.currentBook,
        }));
      },
      updateBook: (id, updates) => {
        set((state) => ({
          books: state.books.map((b) => (b.id === id ? { ...b, ...updates } : b)),
          currentBook: state.currentBook?.id === id ? { ...state.currentBook, ...updates } : state.currentBook,
        }));
      },
      setCurrentBook: (book) => {
        set({ currentBook: book });
        if (book) {
          get().updateBook(book.id, { lastRead: Date.now() });
        }
      },
      updateProgress: (bookId, progress, location, page) => {
        set((state) => ({
          books: state.books.map((b) =>
            b.id === bookId
              ? { ...b, progress, currentLocation: location, currentPage: page, lastRead: Date.now() }
              : b
          ),
          currentBook:
            state.currentBook?.id === bookId
              ? { ...state.currentBook, progress, currentLocation: location, currentPage: page }
              : state.currentBook,
        }));
        
        // Check achievements
        if (progress >= 100) {
          get().unlockAchievement('first_book');
        }
      },
      addTagToBook: (bookId, tag) => {
        set((state) => ({
          books: state.books.map((b) =>
            b.id === bookId && !b.tags.includes(tag) ? { ...b, tags: [...b.tags, tag] } : b
          ),
        }));
      },
      removeTagFromBook: (bookId, tag) => {
        set((state) => ({
          books: state.books.map((b) =>
            b.id === bookId ? { ...b, tags: b.tags.filter((t) => t !== tag) } : b
          ),
        }));
      },
      setCategory: (bookId, category) => {
        get().updateBook(bookId, { category });
      },
      setSeries: (bookId, series, index) => {
        get().updateBook(bookId, { series, seriesIndex: index });
      },
      rateBook: (bookId, rating) => {
        get().updateBook(bookId, { rating });
      },
      togglePin: (bookId) => {
        set((state) => ({
          books: state.books.map((b) =>
            b.id === bookId ? { ...b, isPinned: !b.isPinned } : b
          ),
        }));
      },
      updateSettings: (newSettings) => {
        set((state) => ({ settings: { ...state.settings, ...newSettings } }));
      },
});
