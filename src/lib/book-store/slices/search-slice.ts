// Suche & Filter: Suchbegriff, Tags, Kategorien, globale Suche + Historie.
import type { StateCreator } from 'zustand';
import type {
  Book,
  GlobalSearchResult,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';

export interface SearchSlice {
  searchQuery: string;
  selectedTags: string[];
  selectedCategory: string | null;

  // Cloud sync state
  globalSearchResults: GlobalSearchResult[];
  searchHistory: string[];
  
  // Book actions
  setSearchQuery: (query: string) => void;
  setSelectedTags: (tags: string[]) => void;
  setSelectedCategory: (category: string | null) => void;
  
  // Export/Import
  searchAllBooks: (query: string, type?: 'all' | 'characters' | 'locations' | 'quotes' | 'text') => Promise<GlobalSearchResult[]>;
  addSearchToHistory: (query: string) => void;
  clearSearchHistory: () => void;
  getSearchHistory: () => string[];
}

export const createSearchSlice: StateCreator<BookStore, [], [], SearchSlice> = (set, get) => ({
      searchQuery: '',
      selectedTags: [],
      selectedCategory: null,
      // Feature 16: Advanced Search
      globalSearchResults: [],
      searchHistory: [],
      setSearchQuery: (query) => set({ searchQuery: query }),
      setSelectedTags: (tags) => set({ selectedTags: tags }),
      setSelectedCategory: (category) => set({ selectedCategory: category }),
      // Feature 16: Advanced Search actions
      searchAllBooks: async (query, type = 'all') => {
        const books = get().books;
        const results: GlobalSearchResult[] = [];

        // For each book, we would need the content - for now we search in titles, authors, tags
        for (const book of books) {
          const searchFields = [
            book.title.toLowerCase(),
            (book.author || '').toLowerCase(),
            book.tags.join(' ').toLowerCase(),
          ];
          const searchText = searchFields.join(' ');
          const lowerQuery = query.toLowerCase();

          if (searchText.includes(lowerQuery)) {
            results.push({
              id: generateId(),
              bookId: book.id,
              bookTitle: book.title,
              author: book.author,
              type: 'text',
              text: query,
              context: `${book.title}${book.author ? ` von ${book.author}` : ''}`,
              relevance: 1,
            });
          }

          // Search in highlights
          const highlights = get().getHighlights(book.id);
          for (const highlight of highlights) {
            if (highlight.text.toLowerCase().includes(lowerQuery)) {
              results.push({
                id: generateId(),
                bookId: book.id,
                bookTitle: book.title,
                author: book.author,
                type: 'quote',
                text: highlight.text,
                context: highlight.note,
                location: highlight.location,
                relevance: 2,
              });
            }
          }

          // Search in notes
          const notes = get().getNotes(book.id);
          for (const note of notes) {
            if (
              note.title.toLowerCase().includes(lowerQuery) ||
              note.content.toLowerCase().includes(lowerQuery)
            ) {
              results.push({
                id: generateId(),
                bookId: book.id,
                bookTitle: book.title,
                author: book.author,
                type: 'text',
                text: note.title,
                context: note.content.substring(0, 200),
                relevance: 1.5,
              });
            }
          }

          // Search in characters
          const characters = get().getCharacters(book.id);
          for (const char of characters) {
            if (char.name.toLowerCase().includes(lowerQuery)) {
              results.push({
                id: generateId(),
                bookId: book.id,
                bookTitle: book.title,
                author: book.author,
                type: 'character',
                text: char.name,
                context: char.description,
                relevance: 2,
              });
            }
          }

          // Search in locations
          const locations = get().getLocations(book.id);
          for (const loc of locations) {
            if (loc.name.toLowerCase().includes(lowerQuery)) {
              results.push({
                id: generateId(),
                bookId: book.id,
                bookTitle: book.title,
                author: book.author,
                type: 'location',
                text: loc.name,
                context: loc.description,
                relevance: 1.5,
              });
            }
          }
        }

        // Sort by relevance
        results.sort((a, b) => b.relevance - a.relevance);
        
        set({ globalSearchResults: results });
        return results;
      },
      addSearchToHistory: (query) => {
        set((state) => {
          const newHistory = [query, ...state.searchHistory.filter((h) => h !== query)].slice(0, 20);
          return { searchHistory: newHistory };
        });
      },
      clearSearchHistory: () => {
        set({ searchHistory: [] });
      },
      getSearchHistory: () => get().searchHistory,
});
