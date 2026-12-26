import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Stats-Slice: Sessions, Ziele, Tempo- und Stunden-Aufzeichnungen', () => {
  beforeEach(() => resetStore());

  it('Lese-Session starten und beenden aktualisiert Statistik und Tagesdaten', () => {
    const bookId = store().addBook(makeBookInput('Statistikbuch'));
    const sessionId = store().startReadingSession(bookId);
    assert.equal(store().readingSessions.length, 1);
    assert.equal(store().readingSessions[0].pagesRead, 0);

    store().endReadingSession(sessionId, 12);
    const session = store().readingSessions[0];
    assert.equal(session.pagesRead, 12);
    assert.equal(typeof session.endTime, 'number');
    assert.equal(typeof session.duration, 'number');

    const stats = store().readingStats;
    assert.equal(stats.totalPagesRead, 12);
    assert.equal(stats.currentStreak, 1);
    assert.equal(stats.longestStreak, 1);
    const today = new Date().toISOString().split('T')[0];
    assert.equal(stats.dailyStats[today]?.pages, 12);
    assert.equal(stats.lastReadDate, today);
  });

  it('updateReadingStats summiert Seiten und Lesezeit', () => {
    store().updateReadingStats(10, 300);
    store().updateReadingStats(5, 120);
    const stats = store().readingStats;
    assert.equal(stats.totalPagesRead, 15);
    assert.equal(stats.totalReadingTime, 420);
  });

  it('Leseziel-Fortschritt wird auf das Ziel gekappt', () => {
    const goalId = store().addReadingGoal({ type: 'pages', target: 40, year: 2027, startDate: Date.now() });
    assert.equal(store().readingGoals[0].current, 0);

    store().updateGoalProgress(goalId, 50);
    assert.equal(store().readingGoals[0].current, 40);

    store().updateReadingGoal(goalId, { target: 60 });
    assert.equal(store().readingGoals[0].target, 60);

    store().removeReadingGoal(goalId);
    assert.equal(store().readingGoals.length, 0);
  });

  it('Tempo-Aufzeichnungen desselben Tages werden gemittelt und summiert', () => {
    const date = '2026-12-27';
    store().addReadingSpeedRecord({ date, wpm: 200, pagesRead: 5, timeSpent: 10 });
    store().addReadingSpeedRecord({ date, wpm: 300, pagesRead: 5, timeSpent: 20 });

    const record = store().readingSpeedRecords[0];
    assert.equal(record.wpm, 250);
    assert.equal(record.pagesRead, 10);
    assert.equal(record.timeSpent, 30);
  });

  it('Stunden-Aufzeichnungen für denselben Slot werden summiert', () => {
    store().addReadingHourRecord(9, 1, 20);
    store().addReadingHourRecord(9, 1, 30);
    store().addReadingHourRecord(10, 1, 15);

    assert.equal(store().readingHourRecords.length, 2);
    assert.equal(store().readingHourRecords[0].minutes, 50);
  });
});
