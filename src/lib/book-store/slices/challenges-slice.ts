// Lesemotivation: Challenges, Leselisten, Erfolge.
import type { StateCreator } from 'zustand';
import type {
  Achievement,
  ReadingChallenge,
  ReadingList,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId, defaultAchievements } from '../helpers';

export interface ChallengesSlice {
  challenges: ReadingChallenge[];
  readingLists: ReadingList[];
  achievements: Achievement[];
  addChallenge: (challenge: Omit<ReadingChallenge, 'id' | 'current' | 'completed'>) => string;
  updateChallenge: (id: string, progress: number) => void;
  removeChallenge: (id: string) => void;
  
  // Reading list actions
  addReadingList: (list: Omit<ReadingList, 'id' | 'createdAt'>) => string;
  updateReadingList: (id: string, updates: Partial<ReadingList>) => void;
  removeReadingList: (id: string) => void;
  addBookToList: (listId: string, bookId: string) => void;
  removeBookFromList: (listId: string, bookId: string) => void;
  
  // Achievement actions
  checkAchievements: () => void;
  unlockAchievement: (type: Achievement['type']) => void;
  
  // Settings actions
}

export const createChallengesSlice: StateCreator<BookStore, [], [], ChallengesSlice> = (set, get) => ({
      challenges: [],
      readingLists: [],
      achievements: defaultAchievements,
      addChallenge: (challenge) => {
        const id = generateId();
        const newChallenge: ReadingChallenge = { ...challenge, id, current: 0, completed: false };
        set((state) => ({ challenges: [...state.challenges, newChallenge] }));
        return id;
      },
      updateChallenge: (id, progress) => {
        set((state) => ({
          challenges: state.challenges.map((c) =>
            c.id === id ? { ...c, current: progress, completed: progress >= c.target } : c
          ),
        }));
      },
      removeChallenge: (id) => {
        set((state) => ({ challenges: state.challenges.filter((c) => c.id !== id) }));
      },
      addReadingList: (list) => {
        const id = generateId();
        const newList: ReadingList = { ...list, id, createdAt: Date.now() };
        set((state) => ({ readingLists: [...state.readingLists, newList] }));
        return id;
      },
      updateReadingList: (id, updates) => {
        set((state) => ({
          readingLists: state.readingLists.map((l) => (l.id === id ? { ...l, ...updates } : l)),
        }));
      },
      removeReadingList: (id) => {
        set((state) => ({ readingLists: state.readingLists.filter((l) => l.id !== id) }));
      },
      addBookToList: (listId, bookId) => {
        set((state) => ({
          readingLists: state.readingLists.map((l) =>
            l.id === listId && !l.bookIds.includes(bookId)
              ? { ...l, bookIds: [...l.bookIds, bookId] }
              : l
          ),
        }));
      },
      removeBookFromList: (listId, bookId) => {
        set((state) => ({
          readingLists: state.readingLists.map((l) =>
            l.id === listId ? { ...l, bookIds: l.bookIds.filter((id) => id !== bookId) } : l
          ),
        }));
      },
      checkAchievements: () => {
        const state = get();
        // Auto-check all achievement conditions
      },
      unlockAchievement: (type) => {
        set((state) => ({
          achievements: state.achievements.map((a) =>
            a.type === type && !a.unlockedAt ? { ...a, unlockedAt: Date.now() } : a
          ),
        }));
      },
});
