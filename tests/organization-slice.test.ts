import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Organization-Slice: Smart Shelves, Lesezeichen-Ordner', () => {
  let bookA: string;
  let bookB: string;
  let bookC: string;

  beforeEach(() => {
    resetStore();
    bookA = store().addBook(makeBookInput('Ungelesen'));
    bookB = store().addBook(makeBookInput('Halb gelesen'));
    bookC = store().addBook(makeBookInput('Fertig'));
    store().updateProgress(bookB, 50);
    store().updateProgress(bookC, 100);
  });

  it('Smart Shelf "unread" wird beim Anlegen sofort berechnet', () => {
    store().addSmartShelf({ name: 'Ungelesene', rule: 'unread', color: '#444444' });
    const shelf = store().smartShelves[0];
    assert.deepEqual(shelf.bookIds, [bookA]);
    assert.ok(shelf.createdAt > 0);
  });

  it('Regeln in_progress/completed/favorites filtern korrekt', () => {
    store().addSmartShelf({ name: 'Unterwegs', rule: 'in_progress', color: '#444444' });
    store().addSmartShelf({ name: 'Beendet', rule: 'completed', color: '#444444' });
    store().rateBook(bookB, 5);
    store().addSmartShelf({ name: 'Favoriten', rule: 'favorites', color: '#444444' });

    const shelves = store().smartShelves;
    assert.deepEqual(shelves.find((s) => s.name === 'Unterwegs')?.bookIds, [bookB]);
    assert.deepEqual(shelves.find((s) => s.name === 'Beendet')?.bookIds, [bookC]);
    assert.deepEqual(shelves.find((s) => s.name === 'Favoriten')?.bookIds, [bookB]);
  });

  it('refreshSmartShelves reagiert auf Fortschrittsänderungen', () => {
    const shelfId = store().addSmartShelf({ name: 'Ungelesene', rule: 'unread', color: '#444444' });

    store().updateProgress(bookA, 50);
    assert.deepEqual(store().smartShelves.find((s) => s.id === shelfId)?.bookIds, [bookA]);

    store().refreshSmartShelves();
    assert.deepEqual(store().smartShelves.find((s) => s.id === shelfId)?.bookIds, []);

    store().updateSmartShelf(shelfId, { name: 'Neu & Ungelesen' });
    assert.equal(store().smartShelves.find((s) => s.id === shelfId)?.name, 'Neu & Ungelesen');
    store().removeSmartShelf(shelfId);
    assert.equal(store().smartShelves.length, 0);
  });

  it('Lesezeichen-Ordner: Umzug entfernt aus dem alten Ordner', () => {
    const bookmarkId = store().addBookmark({ bookId: bookA, title: 'Marke', location: 'cfi(/3)' });
    const folder1 = store().addBookmarkFolder({ name: 'Recherche', color: '#ff0000' });
    const folder2 = store().addBookmarkFolder({ name: 'Endgültig', color: '#00ff00' });

    store().moveBookmarkToFolder(bookmarkId, folder1);
    assert.deepEqual(store().bookmarkFolders.find((f) => f.id === folder1)?.bookmarkIds, [bookmarkId]);

    store().moveBookmarkToFolder(bookmarkId, folder2);
    assert.deepEqual(store().bookmarkFolders.find((f) => f.id === folder1)?.bookmarkIds, []);
    assert.deepEqual(store().bookmarkFolders.find((f) => f.id === folder2)?.bookmarkIds, [bookmarkId]);

    store().moveBookmarkToFolder(bookmarkId, null);
    assert.deepEqual(store().bookmarkFolders.find((f) => f.id === folder2)?.bookmarkIds, []);
  });
});
