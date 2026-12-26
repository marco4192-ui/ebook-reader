// Lesestatistik: Sessions, Ziele, Geschwindigkeits- und Stunden-Aufzeichnungen.
import type { StateCreator } from 'zustand';
import type {
  Character,
  ReadingGoal,
  ReadingHourRecord,
  ReadingSession,
  ReadingSpeedRecord,
  ReadingStats,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId, defaultStats } from '../helpers';

export interface StatsSlice {
  readingSessions: ReadingSession[];
  readingStats: ReadingStats;
  readingGoals: ReadingGoal[];
  readingSpeedRecords: ReadingSpeedRecord[];
  readingHourRecords: ReadingHourRecord[];
  
  // Interactive Features
  startReadingSession: (bookId: string) => string;
  endReadingSession: (sessionId: string, pagesRead: number) => void;
  
  // Stats actions
  updateReadingStats: (pages: number, time: number) => void;
  
  // Challenge actions
  addReadingGoal: (goal: Omit<ReadingGoal, 'id' | 'current'>) => string;
  updateReadingGoal: (id: string, updates: Partial<ReadingGoal>) => void;
  removeReadingGoal: (id: string) => void;
  updateGoalProgress: (goalId: string, progress: number) => void;

  // Reading Speed Record actions
  addReadingSpeedRecord: (record: ReadingSpeedRecord) => void;

  // Reading Hour Record actions (for heatmap)
  addReadingHourRecord: (hour: number, day: number, minutes: number) => void;

  // Character actions
}

export const createStatsSlice: StateCreator<BookStore, [], [], StatsSlice> = (set, get) => ({
      readingSessions: [],
      readingStats: defaultStats,
      readingGoals: [],
      readingSpeedRecords: [],
      readingHourRecords: [],
      startReadingSession: (bookId) => {
        const id = generateId();
        const session: ReadingSession = {
          id,
          bookId,
          startTime: Date.now(),
          pagesRead: 0,
          duration: 0,
        };
        set((state) => ({ readingSessions: [...state.readingSessions, session] }));
        
        // Check time-based achievements
        const hour = new Date().getHours();
        if (hour >= 22 || hour < 5) {
          get().unlockAchievement('night_owl');
        } else if (hour >= 5 && hour < 7) {
          get().unlockAchievement('early_bird');
        }
        
        return id;
      },
      endReadingSession: (sessionId, pagesRead) => {
        const session = get().readingSessions.find((s) => s.id === sessionId);
        if (session) {
          const duration = Math.floor((Date.now() - session.startTime) / 1000);
          set((state) => ({
            readingSessions: state.readingSessions.map((s) =>
              s.id === sessionId ? { ...s, endTime: Date.now(), pagesRead, duration } : s
            ),
          }));
          get().updateReadingStats(pagesRead, duration);
        }
      },
      updateReadingStats: (pages, time) => {
        const today = new Date().toISOString().split('T')[0];
        const lastReadDate = get().readingStats.lastReadDate;
        
        let newStreak = get().readingStats.currentStreak;
        if (lastReadDate) {
          const lastDate = new Date(lastReadDate);
          const todayDate = new Date(today);
          const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
          
          if (diffDays === 1) newStreak += 1;
          else if (diffDays > 1) newStreak = 1;
        } else {
          newStreak = 1;
        }

        set((state) => ({
          readingStats: {
            ...state.readingStats,
            totalPagesRead: state.readingStats.totalPagesRead + pages,
            totalReadingTime: state.readingStats.totalReadingTime + time,
            currentStreak: newStreak,
            longestStreak: Math.max(state.readingStats.longestStreak, newStreak),
            lastReadDate: today,
            dailyStats: {
              ...state.readingStats.dailyStats,
              [today]: {
                pages: (state.readingStats.dailyStats[today]?.pages || 0) + pages,
                time: (state.readingStats.dailyStats[today]?.time || 0) + time,
              },
            },
          },
        }));

        // Check achievements
        const stats = get().readingStats;
        if (newStreak >= 7) get().unlockAchievement('streak_7');
        if (newStreak >= 30) get().unlockAchievement('streak_30');
        if (stats.totalPagesRead >= 100) get().unlockAchievement('pages_100');
        if (stats.totalPagesRead >= 1000) get().unlockAchievement('pages_1000');
        if (get().books.filter(b => b.progress >= 100).length >= 10) {
          get().unlockAchievement('books_10');
        }
      },
      // Reading Goal actions
      addReadingGoal: (goal) => {
        const id = generateId();
        const newGoal: ReadingGoal = {
          ...goal,
          id,
          current: 0,
        };
        set((state) => ({ readingGoals: [...state.readingGoals, newGoal] }));
        return id;
      },
      updateReadingGoal: (id, updates) => {
        set((state) => ({
          readingGoals: state.readingGoals.map((g) =>
            g.id === id ? { ...g, ...updates } : g
          ),
        }));
      },
      removeReadingGoal: (id) => {
        set((state) => ({ readingGoals: state.readingGoals.filter((g) => g.id !== id) }));
      },
      updateGoalProgress: (goalId, progress) => {
        set((state) => ({
          readingGoals: state.readingGoals.map((g) =>
            g.id === goalId ? { ...g, current: Math.min(progress, g.target) } : g
          ),
        }));
      },
      // Reading Speed Record actions
      addReadingSpeedRecord: (record) => {
        set((state) => {
          const existing = state.readingSpeedRecords.find((r) => r.date === record.date);
          if (existing) {
            return {
              readingSpeedRecords: state.readingSpeedRecords.map((r) =>
                r.date === record.date
                  ? {
                      ...r,
                      wpm: Math.round((r.wpm + record.wpm) / 2),
                      pagesRead: r.pagesRead + record.pagesRead,
                      timeSpent: r.timeSpent + record.timeSpent,
                    }
                  : r
              ),
            };
          }
          return { readingSpeedRecords: [...state.readingSpeedRecords, record] };
        });
      },
      // Reading Hour Record actions (for heatmap)
      addReadingHourRecord: (hour, day, minutes) => {
        set((state) => {
          const existing = state.readingHourRecords.find(
            (r) => r.hour === hour && r.day === day
          );
          if (existing) {
            return {
              readingHourRecords: state.readingHourRecords.map((r) =>
                r.hour === hour && r.day === day
                  ? { ...r, minutes: r.minutes + minutes }
                  : r
              ),
            };
          }
          return {
            readingHourRecords: [...state.readingHourRecords, { hour, day, minutes }],
          };
        });
      },
});
