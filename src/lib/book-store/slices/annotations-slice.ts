// Lese-Annotationen: Lesezeichen, Markierungen, Notizen, Querverweise.
import type { StateCreator } from 'zustand';
import type {
  Bookmark,
  CrossReference,
  Highlight,
  Note,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';

export interface AnnotationsSlice {
  bookmarks: Bookmark[];
  highlights: Highlight[];
  notes: Note[];
  crossReferences: CrossReference[];
  addBookmark: (bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => string;
  removeBookmark: (id: string) => void;
  getBookmarks: (bookId: string) => Bookmark[];
  
  // Highlight actions
  addHighlight: (highlight: Omit<Highlight, 'id' | 'createdAt'>) => string;
  updateHighlight: (id: string, updates: Partial<Highlight>) => void;
  removeHighlight: (id: string) => void;
  getHighlights: (bookId: string) => Highlight[];
  
  // Note actions
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateNote: (id: string, updates: Partial<Note>) => void;
  removeNote: (id: string) => void;
  getNotes: (bookId: string) => Note[];
  linkNotes: (noteId: string, targetNoteId: string) => void;
  linkNoteToBook: (noteId: string, bookId: string) => void;
  
  // Cross-reference actions
  addCrossReference: (ref: Omit<CrossReference, 'id' | 'createdAt'>) => string;
  removeCrossReference: (id: string) => void;
  getCrossReferences: (bookId: string) => CrossReference[];
  
  // Reading session actions
}

export const createAnnotationsSlice: StateCreator<BookStore, [], [], AnnotationsSlice> = (set, get) => ({
      bookmarks: [],
      highlights: [],
      notes: [],
      crossReferences: [],
      addBookmark: (bookmark) => {
        const id = generateId();
        const newBookmark: Bookmark = { ...bookmark, id, createdAt: Date.now() };
        set((state) => ({ bookmarks: [...state.bookmarks, newBookmark] }));
        return id;
      },
      removeBookmark: (id) => {
        set((state) => ({ bookmarks: state.bookmarks.filter((b) => b.id !== id) }));
      },
      getBookmarks: (bookId) => get().bookmarks.filter((b) => b.bookId === bookId),
      addHighlight: (highlight) => {
        const id = generateId();
        const newHighlight: Highlight = { ...highlight, id, createdAt: Date.now() };
        set((state) => ({ highlights: [...state.highlights, newHighlight] }));
        
        // Check highlighter achievement
        if (get().highlights.length >= 50) {
          get().unlockAchievement('highlighter');
        }
        return id;
      },
      updateHighlight: (id, updates) => {
        set((state) => ({
          highlights: state.highlights.map((h) => (h.id === id ? { ...h, ...updates } : h)),
        }));
      },
      removeHighlight: (id) => {
        set((state) => ({ highlights: state.highlights.filter((h) => h.id !== id) }));
      },
      getHighlights: (bookId) => get().highlights.filter((h) => h.bookId === bookId),
      addNote: (note) => {
        const id = generateId();
        const now = Date.now();
        const newNote: Note = { ...note, id, createdAt: now, updatedAt: now };
        set((state) => ({ notes: [...state.notes, newNote] }));
        
        // Check note taker achievement
        if (get().notes.length >= 20) {
          get().unlockAchievement('note_taker');
        }
        return id;
      },
      updateNote: (id, updates) => {
        set((state) => ({
          notes: state.notes.map((n) =>
            n.id === id ? { ...n, ...updates, updatedAt: Date.now() } : n
          ),
        }));
      },
      removeNote: (id) => {
        set((state) => ({ notes: state.notes.filter((n) => n.id !== id) }));
      },
      getNotes: (bookId) => get().notes.filter((n) => n.bookId === bookId),
      linkNotes: (noteId, targetNoteId) => {
        set((state) => ({
          notes: state.notes.map((n) =>
            n.id === noteId && !n.linkedNoteIds.includes(targetNoteId)
              ? { ...n, linkedNoteIds: [...n.linkedNoteIds, targetNoteId] }
              : n
          ),
        }));
      },
      linkNoteToBook: (noteId, bookId) => {
        set((state) => ({
          notes: state.notes.map((n) =>
            n.id === noteId && !n.linkedBookIds.includes(bookId)
              ? { ...n, linkedBookIds: [...n.linkedBookIds, bookId] }
              : n
          ),
        }));
      },
      addCrossReference: (ref) => {
        const id = generateId();
        const newRef: CrossReference = { ...ref, id, createdAt: Date.now() };
        set((state) => ({ crossReferences: [...state.crossReferences, newRef] }));
        return id;
      },
      removeCrossReference: (id) => {
        set((state) => ({ crossReferences: state.crossReferences.filter((r) => r.id !== id) }));
      },
      getCrossReferences: (bookId) =>
        get().crossReferences.filter((r) => r.sourceBookId === bookId || r.targetBookId === bookId),
});
