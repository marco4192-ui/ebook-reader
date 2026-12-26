// Fokus & Tempo: Reading-Flow-Analyse, Smart Reminders, Fokusmodus, Pomodoro.
import type { StateCreator } from 'zustand';
import type {
  FocusModeSession,
  PomodoroSession,
  ReadingFlowData,
  SmartReminder,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';

export interface FocusSlice {
  readingFlowData: ReadingFlowData[];
  smartReminders: SmartReminder[];
  focusModeSessions: FocusModeSession[];
  pomodoroSessions: PomodoroSession[];
  currentPomodoro: PomodoroSession | null;

  // Feature 16: Advanced Search
  startReadingFlowSession: (bookId: string) => string;
  recordPause: (sessionId: string, position: number, duration: number) => void;
  recordSpeedVariation: (sessionId: string, position: number, wpm: number) => void;
  endReadingFlowSession: (sessionId: string) => void;
  getReadingFlowData: (bookId: string) => ReadingFlowData[];
  
  addSmartReminder: (reminder: Omit<SmartReminder, 'id'>) => string;
  updateSmartReminder: (id: string, updates: Partial<SmartReminder>) => void;
  removeSmartReminder: (id: string) => void;
  
  startFocusModeSession: (bookId: string, blurIntensity: number, highlightIntensity: number) => string;
  endFocusModeSession: (sessionId: string) => void;
  
  startPomodoroSession: (bookId: string, workDuration: number, breakDuration: number) => string;
  updatePomodoroStatus: (sessionId: string, status: PomodoroSession['status']) => void;
  completePomodoro: (sessionId: string) => void;
  getPomodoroSessions: (bookId: string) => PomodoroSession[];

  // Feature 16: Advanced Search actions
}

export const createFocusSlice: StateCreator<BookStore, [], [], FocusSlice> = (set, get) => ({
      // Feature 14: Smart Reading Assistant
      readingFlowData: [],
      smartReminders: [],
      focusModeSessions: [],
      pomodoroSessions: [],
      currentPomodoro: null,
      // Feature 14: Smart Reading Assistant actions
      startReadingFlowSession: (bookId) => {
        const id = generateId();
        const session: ReadingFlowData = {
          sessionId: id,
          bookId,
          startTime: Date.now(),
          pauses: [],
          speedVariations: [],
          scrollPattern: 'steady',
          averageWPM: 0,
          totalPauseTime: 0,
          focusScore: 100,
        };
        set((state) => ({
          readingFlowData: [...state.readingFlowData, session],
        }));
        return id;
      },
      recordPause: (sessionId, position, duration) => {
        set((state) => ({
          readingFlowData: state.readingFlowData.map((s) =>
            s.sessionId === sessionId
              ? {
                  ...s,
                  pauses: [...s.pauses, { time: Date.now(), position, duration }],
                  totalPauseTime: s.totalPauseTime + duration,
                  focusScore: Math.max(0, s.focusScore - (duration > 30 ? 5 : 2)),
                }
              : s
          ),
        }));
      },
      recordSpeedVariation: (sessionId, position, wpm) => {
        set((state) => ({
          readingFlowData: state.readingFlowData.map((s) =>
            s.sessionId === sessionId
              ? {
                  ...s,
                  speedVariations: [...s.speedVariations, { time: Date.now(), wpm, position }],
                  averageWPM: Math.round(
                    (s.averageWPM * s.speedVariations.length + wpm) / (s.speedVariations.length + 1)
                  ),
                }
              : s
          ),
        }));
      },
      endReadingFlowSession: (sessionId) => {
        // Session is complete, just keep it in history
      },
      getReadingFlowData: (bookId) => get().readingFlowData.filter((d) => d.bookId === bookId),
      addSmartReminder: (reminder) => {
        const id = generateId();
        set((state) => ({
          smartReminders: [...state.smartReminders, { ...reminder, id }],
        }));
        return id;
      },
      updateSmartReminder: (id, updates) => {
        set((state) => ({
          smartReminders: state.smartReminders.map((r) =>
            r.id === id ? { ...r, ...updates } : r
          ),
        }));
      },
      removeSmartReminder: (id) => {
        set((state) => ({ smartReminders: state.smartReminders.filter((r) => r.id !== id) }));
      },
      startFocusModeSession: (bookId, blurIntensity, highlightIntensity) => {
        const id = generateId();
        const session: FocusModeSession = {
          id,
          bookId,
          startTime: Date.now(),
          blurIntensity,
          highlightIntensity,
        };
        set((state) => ({
          focusModeSessions: [...state.focusModeSessions, session],
        }));
        return id;
      },
      endFocusModeSession: (sessionId) => {
        set((state) => ({
          focusModeSessions: state.focusModeSessions.map((s) =>
            s.id === sessionId ? { ...s, endTime: Date.now() } : s
          ),
        }));
      },
      startPomodoroSession: (bookId, workDuration, breakDuration) => {
        const id = generateId();
        const session: PomodoroSession = {
          id,
          bookId,
          startTime: Date.now(),
          workDuration,
          breakDuration,
          completedPomodoros: 0,
          status: 'work',
          totalReadingTime: 0,
        };
        set((state) => ({
          pomodoroSessions: [...state.pomodoroSessions, session],
          currentPomodoro: session,
        }));
        return id;
      },
      updatePomodoroStatus: (sessionId, status) => {
        set((state) => ({
          pomodoroSessions: state.pomodoroSessions.map((s) =>
            s.id === sessionId ? { ...s, status } : s
          ),
          currentPomodoro:
            state.currentPomodoro?.id === sessionId
              ? { ...state.currentPomodoro, status }
              : state.currentPomodoro,
        }));
      },
      completePomodoro: (sessionId) => {
        set((state) => ({
          pomodoroSessions: state.pomodoroSessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  completedPomodoros: s.completedPomodoros + 1,
                  totalReadingTime: s.totalReadingTime + s.workDuration,
                  status: 'break' as const,
                }
              : s
          ),
          currentPomodoro: state.currentPomodoro?.id === sessionId
            ? {
                ...state.currentPomodoro,
                completedPomodoros: state.currentPomodoro.completedPomodoros + 1,
                totalReadingTime: state.currentPomodoro.totalReadingTime + state.currentPomodoro.workDuration,
                status: 'break' as const,
              }
            : state.currentPomodoro,
        }));
      },
      getPomodoroSessions: (bookId) => get().pomodoroSessions.filter((s) => s.bookId === bookId),
});
