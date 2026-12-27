import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Challenges-Slice: Challenges, Leselisten, Erfolge', () => {
  beforeEach(() => resetStore());

  it('Challenge schaltet bei Zielerreichung auf completed', () => {
    const challengeId = store().addChallenge({
      title: '12 Bücher 2027',
      type: 'books',
      target: 12,
      startDate: Date.now(),
    });
    assert.equal(store().challenges[0].current, 0);
    assert.equal(store().challenges[0].completed, false);

    store().updateChallenge(challengeId, 12);
    assert.equal(store().challenges[0].completed, true);

    store().removeChallenge(challengeId);
    assert.equal(store().challenges.length, 0);
  });

  it('Leseliste: Bucheinträge idempotent hinzufügen und gezielt entfernen', () => {
    const listId = store().addReadingList({ name: 'Klassiker', bookIds: [] });
    const bookId = store().addBook(makeBookInput('Klassiker 1'));

    store().addBookToList(listId, bookId);
    store().addBookToList(listId, bookId);
    assert.deepEqual(store().readingLists[0].bookIds, [bookId]);

    store().removeBookFromList(listId, bookId);
    assert.deepEqual(store().readingLists[0].bookIds, []);
  });

  it('Erfolge starten gesperrt und werden genau einmal freigeschaltet', () => {
    assert.equal(store().achievements.length, 10);
    assert.equal(store().achievements.find((a) => a.type === 'streak_7')?.unlockedAt, undefined);

    store().unlockAchievement('streak_7');
    const unlockedAt = store().achievements.find((a) => a.type === 'streak_7')?.unlockedAt;
    assert.equal(typeof unlockedAt, 'number');

    store().unlockAchievement('streak_7');
    assert.equal(store().achievements.find((a) => a.type === 'streak_7')?.unlockedAt, unlockedAt);
  });
});
