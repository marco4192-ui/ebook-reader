// Buch-Welt: Charaktere, Orte, Zeitstrahl, eigene Themes.
import type { StateCreator } from 'zustand';
import type {
  Book,
  BookLocation,
  Character,
  CustomTheme,
  TimelineEvent,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';

export interface BookworldSlice {
  characters: Character[];
  locations: BookLocation[];
  timelineEvents: TimelineEvent[];
  customThemes: CustomTheme[];
  
  // Content Discovery
  addCharacter: (character: Omit<Character, 'id'>) => string;
  updateCharacter: (id: string, updates: Partial<Character>) => void;
  removeCharacter: (id: string) => void;
  getCharacters: (bookId: string) => Character[];
  addCharacterRelationship: (characterId: string, targetId: string, type: Character['relationships'][0]['type']) => void;
  
  // Social features - Book Clubs
  addLocation: (location: Omit<BookLocation, 'id' | 'createdAt' | 'mentions'>) => string;
  updateLocation: (id: string, updates: Partial<BookLocation>) => void;
  removeLocation: (id: string) => void;
  getLocations: (bookId: string) => BookLocation[];

  // Timeline actions
  addTimelineEvent: (event: Omit<TimelineEvent, 'id' | 'createdAt'>) => string;
  updateTimelineEvent: (id: string, updates: Partial<TimelineEvent>) => void;
  removeTimelineEvent: (id: string) => void;
  getTimelineEvents: (bookId: string) => TimelineEvent[];

  // Custom Theme actions
  addCustomTheme: (theme: Omit<CustomTheme, 'id' | 'createdAt'>) => string;
  removeCustomTheme: (id: string) => void;
  applyCustomTheme: (id: string) => void;

  // RSS actions
}

export const createBookworldSlice: StateCreator<BookStore, [], [], BookworldSlice> = (set, get) => ({
      // Interactive Features
      characters: [],
      locations: [],
      timelineEvents: [],
      customThemes: [],
      // Character actions
      addCharacter: (character) => {
        const id = generateId();
        set((state) => ({ characters: [...state.characters, { ...character, id }] }));
        return id;
      },
      updateCharacter: (id, updates) => {
        set((state) => ({
          characters: state.characters.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        }));
      },
      removeCharacter: (id) => {
        set((state) => ({ characters: state.characters.filter((c) => c.id !== id) }));
      },
      getCharacters: (bookId) => get().characters.filter((c) => c.bookId === bookId),
      addCharacterRelationship: (characterId, targetId, type) => {
        set((state) => ({
          characters: state.characters.map((c) =>
            c.id === characterId
              ? {
                  ...c,
                  relationships: [
                    ...c.relationships.filter((r) => r.characterId !== targetId),
                    { characterId: targetId, type },
                  ],
                }
              : c
          ),
        }));
      },
      // Location actions
      addLocation: (location) => {
        const id = generateId();
        set((state) => ({
          locations: [...state.locations, { ...location, id, createdAt: Date.now(), mentions: 1 }],
        }));
        return id;
      },
      updateLocation: (id, updates) => {
        set((state) => ({
          locations: state.locations.map((l) => (l.id === id ? { ...l, ...updates } : l)),
        }));
      },
      removeLocation: (id) => {
        set((state) => ({ locations: state.locations.filter((l) => l.id !== id) }));
      },
      getLocations: (bookId) => get().locations.filter((l) => l.bookId === bookId),
      // Timeline actions
      addTimelineEvent: (event) => {
        const id = generateId();
        set((state) => ({
          timelineEvents: [...state.timelineEvents, { ...event, id, createdAt: Date.now() }],
        }));
        return id;
      },
      updateTimelineEvent: (id, updates) => {
        set((state) => ({
          timelineEvents: state.timelineEvents.map((e) => (e.id === id ? { ...e, ...updates } : e)),
        }));
      },
      removeTimelineEvent: (id) => {
        set((state) => ({ timelineEvents: state.timelineEvents.filter((e) => e.id !== id) }));
      },
      getTimelineEvents: (bookId) => get().timelineEvents.filter((e) => e.bookId === bookId),
      // Custom Theme actions
      addCustomTheme: (theme) => {
        const id = generateId();
        set((state) => ({
          customThemes: [...state.customThemes, { ...theme, id, createdAt: Date.now() }],
        }));
        return id;
      },
      removeCustomTheme: (id) => {
        set((state) => ({ customThemes: state.customThemes.filter((t) => t.id !== id) }));
      },
      applyCustomTheme: (id) => {
        const theme = get().customThemes.find((t) => t.id === id);
        if (theme) {
          set((state) => ({
            settings: {
              ...state.settings,
              theme: 'custom',
              customBackgroundColor: theme.backgroundColor,
              customTextColor: theme.textColor,
              customAccentColor: theme.accentColor,
            },
          }));
        }
      },
});
