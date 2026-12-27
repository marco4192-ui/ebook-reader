import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Social-Slice: Clubs, Kommentare, Freunde, Empfehlungen, Social-Challenges', () => {
  let bookId: string;

  beforeEach(() => {
    resetStore();
    bookId = store().addBook(makeBookInput('Buch der Leserunde'));
  });

  it('Club-Beitritt idempotent, Austritt sauber, Club-Löschung räumt Nachrichten', () => {
    const clubId = store().addBookClub({ name: 'Leserunde', memberIds: [], bookIds: [], createdBy: 'u0' });

    store().joinBookClub(clubId, 'u1');
    store().joinBookClub(clubId, 'u1');
    store().joinBookClub(clubId, 'u2');
    assert.deepEqual(store().bookClubs[0].memberIds, ['u1', 'u2']);

    store().leaveBookClub(clubId, 'u1');
    assert.deepEqual(store().bookClubs[0].memberIds, ['u2']);

    store().addClubMessage({ clubId, userId: 'u2', userName: 'Uli', content: 'Runde startet!' });
    assert.equal(store().getClubMessages(clubId).length, 1);

    store().removeBookClub(clubId);
    assert.equal(store().bookClubs.length, 0);
    assert.equal(store().clubMessages.length, 0);
  });

  it('Kommentare: Likes zählen, Antworten hängen an', () => {
    const commentId = store().addBookComment({
      bookId,
      userId: 'u1',
      userName: 'Anna',
      content: 'Gelungen!',
      location: 'Kapitel 2',
    });

    const comment = store().getBookComments(bookId)[0];
    assert.equal(comment.likes, 0);
    assert.deepEqual(comment.replies, []);

    store().likeBookComment(commentId);
    store().likeBookComment(commentId);
    assert.equal(store().bookComments[0].likes, 2);

    store().addCommentReply(commentId, { userId: 'u2', userName: 'Ben', content: 'Stimme zu' });
    const replies = store().bookComments[0].replies;
    assert.equal(replies.length, 1);
    assert.equal(replies[0].userName, 'Ben');
    assert.equal(typeof replies[0].createdAt, 'number');
  });

  it('Freunde und Empfehlungen verwalten; unbekannte KI-Anfrage startet nicht', async () => {
    const friendId = store().addFriend({ name: 'Clara', booksRead: 12, streak: 4 });
    assert.equal(store().getFriends().length, 1);
    store().removeFriend(friendId);
    assert.equal(store().getFriends().length, 0);

    const recId = store().addRecommendation({
      bookId: '',
      title: 'Passende Lektüre',
      reason: 'Gleiche Stimmung',
      score: 4.5,
      source: 'ai',
    });
    assert.equal(store().getRecommendations().length, 1);
    store().removeRecommendation(recId);
    assert.equal(store().getRecommendations().length, 0);

    await store().generateAIRecommendations('unbekanntes-buch');
    assert.equal(store().getRecommendations().length, 0);
  });

  it('Social-Challenge schaltet completed und Freigabe um', () => {
    const challengeId = store().addSocialChallenge({
      title: 'Seiten-Marathon',
      type: 'pages',
      target: 500,
      startDate: Date.now(),
      friendIds: ['u1'],
      isShared: false,
    });
    assert.equal(store().socialChallenges[0].current, 0);
    assert.deepEqual(store().socialChallenges[0].leaderboard, []);

    store().updateSocialChallengeProgress(challengeId, 500);
    assert.equal(store().socialChallenges[0].completed, true);

    store().shareChallenge(challengeId);
    assert.equal(store().socialChallenges[0].isShared, true);
  });
});
