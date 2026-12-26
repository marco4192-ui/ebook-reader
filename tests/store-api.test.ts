import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { calculateReadingTime, getAllCategories, getAllTags, useBookStore } from '../src/lib/book-store';
import type { Book, BookStore } from '../src/lib/book-store';
import { bookWith } from './test-utils';

// Komplette Aktions-Liste des kombinierten Stores – sie dokumentiert die
// öffentliche API, auf die sich alle Konsumenten von @/lib/book-store
// verlassen. Fehlt hier eine Aktion oder wurde sie beim Umbau umbenannt,
// schlägt dieser Test an.
const ACTIONS: (keyof BookStore)[] = [
  // Bücher
  'addBook', 'removeBook', 'updateBook', 'setCurrentBook', 'updateProgress',
  'addTagToBook', 'removeTagFromBook', 'setCategory', 'setSeries', 'rateBook', 'togglePin',
  // Lesezeichen & Markierungen
  'addBookmark', 'removeBookmark', 'getBookmarks',
  'addHighlight', 'updateHighlight', 'removeHighlight', 'getHighlights',
  // Notizen & Querverweise
  'addNote', 'updateNote', 'removeNote', 'getNotes', 'linkNotes', 'linkNoteToBook',
  'addCrossReference', 'removeCrossReference', 'getCrossReferences',
  // Sessions & Statistik
  'startReadingSession', 'endReadingSession', 'updateReadingStats',
  'addReadingGoal', 'updateReadingGoal', 'removeReadingGoal', 'updateGoalProgress',
  'addReadingSpeedRecord', 'addReadingHourRecord',
  // Challenges, Leselisten, Erfolge
  'addChallenge', 'updateChallenge', 'removeChallenge',
  'addReadingList', 'updateReadingList', 'removeReadingList', 'addBookToList', 'removeBookFromList',
  'checkAchievements', 'unlockAchievement',
  // Einstellungen & Filter
  'updateSettings', 'setSearchQuery', 'setSelectedTags', 'setSelectedCategory',
  // Export/Import & Cloud-Sync
  'exportData', 'importData', 'setQRSyncData', 'setCloudSyncStatus', 'toggleAutoSync',
  'syncWithCloud', 'generateQRData', 'importFromQRData',
  // Organisation
  'addSmartShelf', 'updateSmartShelf', 'removeSmartShelf', 'refreshSmartShelves',
  'addBookmarkFolder', 'updateBookmarkFolder', 'removeBookmarkFolder', 'moveBookmarkToFolder',
  // Buch-Welt
  'addCharacter', 'updateCharacter', 'removeCharacter', 'getCharacters', 'addCharacterRelationship',
  'addLocation', 'updateLocation', 'removeLocation', 'getLocations',
  'addTimelineEvent', 'updateTimelineEvent', 'removeTimelineEvent', 'getTimelineEvents',
  'addCustomTheme', 'removeCustomTheme', 'applyCustomTheme',
  // Social
  'addBookClub', 'updateBookClub', 'removeBookClub', 'joinBookClub', 'leaveBookClub', 'getBookClubs',
  'addClubMessage', 'getClubMessages',
  'addRecommendation', 'removeRecommendation', 'getRecommendations', 'generateAIRecommendations',
  'addFriend', 'removeFriend', 'getFriends',
  'addBookComment', 'removeBookComment', 'likeBookComment', 'addCommentReply', 'getBookComments',
  'addSocialChallenge', 'updateSocialChallengeProgress', 'removeSocialChallenge', 'shareChallenge', 'getSocialChallenges',
  // Inhalte
  'addRSSFeed', 'removeRSSFeed', 'updateRSSFeed', 'addRSSArticle', 'removeRSSArticle', 'saveRSSArticleAsBook',
  'addWebArticle', 'removeWebArticle', 'saveWebArticleAsBook',
  'addQuote', 'removeQuote', 'toggleQuoteFavorite', 'getQuotes',
  'addQuizResult', 'getQuizResults',
  // Fokus & Tempo
  'startReadingFlowSession', 'recordPause', 'recordSpeedVariation', 'endReadingFlowSession', 'getReadingFlowData',
  'addSmartReminder', 'updateSmartReminder', 'removeSmartReminder',
  'startFocusModeSession', 'endFocusModeSession',
  'startPomodoroSession', 'updatePomodoroStatus', 'completePomodoro', 'getPomodoroSessions',
  // Suche
  'searchAllBooks', 'addSearchToHistory', 'clearSearchHistory', 'getSearchHistory',
];

describe('Öffentliche Store-API @/lib/book-store (Konsumenten-Schnittstelle)', () => {
  it('useBookStore stellt getState/setState/subscribe bereit', () => {
    assert.equal(typeof useBookStore.getState, 'function');
    assert.equal(typeof useBookStore.setState, 'function');
    assert.equal(typeof useBookStore.subscribe, 'function');
  });

  it('alle Aktionen der 11 Slices sind als Funktionen vorhanden', () => {
    const state = useBookStore.getState();
    for (const action of ACTIONS) {
      assert.equal(typeof state[action], 'function', `Aktion fehlt: ${String(action)}`);
    }
  });

  it('Slice-Datenbestände starten leer bzw. mit Standardwerten', () => {
    const state = useBookStore.getState();
    assert.equal(state.books.length, 0);
    assert.equal(state.currentBook, null);
    assert.equal(state.settings.theme, 'sepia');
    assert.equal(state.readingStats.totalPagesRead, 0);
    assert.equal(state.achievements.length, 10);
    assert.deepEqual(state.searchHistory, []);
    assert.equal(state.autoSyncEnabled, false);
    assert.deepEqual(state.cloudSyncStatus, { provider: 'none', connected: false });
  });

  it('Helfer calculateReadingTime/getAllTags/getAllCategories bleiben exportiert', () => {
    const minimal: Book = bookWith(['x']);
    assert.equal(calculateReadingTime(600), 3);
    assert.deepEqual(getAllTags([minimal]), ['x']);
    assert.deepEqual(getAllCategories([]), []);
  });
});
