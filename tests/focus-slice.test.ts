import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Focus-Slice: Reading-Flow, Smart Reminders, Fokusmodus, Pomodoro', () => {
  let bookId: string;

  beforeEach(() => {
    resetStore();
    bookId = store().addBook(makeBookInput('Fokusbuch'));
  });

  it('Reading-Flow: Pausen senken Fokusscore, Tempo wird gemittelt', () => {
    const sessionId = store().startReadingFlowSession(bookId);
    let flow = store().readingFlowData[0];
    assert.equal(flow.focusScore, 100);
    assert.equal(flow.averageWPM, 0);

    store().recordPause(sessionId, 100, 40);
    store().recordPause(sessionId, 150, 10);
    flow = store().readingFlowData[0];
    assert.equal(flow.pauses.length, 2);
    assert.equal(flow.totalPauseTime, 50);
    assert.equal(flow.focusScore, 93);

    store().recordSpeedVariation(sessionId, 200, 320);
    store().recordSpeedVariation(sessionId, 300, 400);
    flow = store().readingFlowData[0];
    assert.equal(flow.speedVariations.length, 2);
    assert.equal(flow.averageWPM, 360);

    assert.equal(store().getReadingFlowData(bookId).length, 1);
    store().endReadingFlowSession(sessionId);
    assert.equal(store().readingFlowData.length, 1);
  });

  it('Smart Reminders anlegen, aktualisieren, entfernen', () => {
    const reminderId = store().addSmartReminder({
      enabled: true,
      preferredTimes: ['08:00', '20:00'],
      reminderMessage: 'Zeit zum Lesen',
      streakDays: 3,
      adaptiveEnabled: false,
    });
    assert.equal(store().smartReminders[0].enabled, true);

    store().updateSmartReminder(reminderId, { enabled: false });
    assert.equal(store().smartReminders[0].enabled, false);

    store().removeSmartReminder(reminderId);
    assert.equal(store().smartReminders.length, 0);
  });

  it('Fokusmodus-Session startet und endet mit Zeitstempel', () => {
    const sessionId = store().startFocusModeSession(bookId, 40, 70);
    const session = store().focusModeSessions[0];
    assert.equal(session.id, sessionId);
    assert.equal(session.blurIntensity, 40);
    assert.equal(session.highlightIntensity, 70);
    assert.equal(session.endTime, undefined);

    store().endFocusModeSession(sessionId);
    assert.equal(typeof store().focusModeSessions[0].endTime, 'number');
  });

  it('Pomodoro: Status, Abschluss und Lesezeit akkumulieren', () => {
    const sessionId = store().startPomodoroSession(bookId, 25, 5);
    assert.ok(store().currentPomodoro);
    assert.equal(store().currentPomodoro?.status, 'work');
    assert.equal(store().getPomodoroSessions(bookId).length, 1);

    store().updatePomodoroStatus(sessionId, 'break');
    assert.equal(store().pomodoroSessions[0].status, 'break');
    assert.equal(store().currentPomodoro?.status, 'break');

    store().completePomodoro(sessionId);
    const session = store().pomodoroSessions[0];
    assert.equal(session.completedPomodoros, 1);
    assert.equal(session.totalReadingTime, 25);
    assert.equal(session.status, 'break');
  });
});
