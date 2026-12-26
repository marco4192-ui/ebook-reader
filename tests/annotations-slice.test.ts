import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Annotations-Slice: Lesezeichen, Markierungen, Notizen, Querverweise', () => {
  let bookId: string;
  let otherBookId: string;

  beforeEach(() => {
    resetStore();
    bookId = store().addBook(makeBookInput('Erster Band'));
    otherBookId = store().addBook(makeBookInput('Zweiter Band'));
  });

  it('Lesezeichen hinzufügen, je Buch filtern und entfernen', () => {
    const bookmarkId = store().addBookmark({ bookId, title: 'Spannendste Stelle', location: 'cfi(/4/12)' });
    store().addBookmark({ bookId: otherBookId, title: 'Anderes Buch', location: 'cfi(/2)' });
    assert.equal(store().bookmarks.length, 2);

    const own = store().getBookmarks(bookId);
    assert.equal(own.length, 1);
    assert.equal(own[0].id, bookmarkId);
    assert.equal(typeof own[0].createdAt, 'number');

    store().removeBookmark(bookmarkId);
    assert.equal(store().getBookmarks(bookId).length, 0);
  });

  it('Markierungen anlegen, aktualisieren und entfernen', () => {
    const highlightId = store().addHighlight({
      bookId,
      text: 'Wichtige Passage',
      color: 'yellow',
      location: 'cfi(/4/12)',
    });
    store().addHighlight({ bookId: otherBookId, text: 'Andere Passage', color: 'green', location: 'cfi(/2)' });
    store().updateHighlight(highlightId, { color: 'blue', note: 'Für später' });

    const own = store().getHighlights(bookId);
    assert.equal(own.length, 1);
    assert.equal(own[0].color, 'blue');
    assert.equal(own[0].note, 'Für später');

    store().removeHighlight(highlightId);
    assert.equal(store().getHighlights(bookId).length, 0);
  });

  it('Notizen verlinken untereinander und mit Büchern (idempotent)', () => {
    const noteId = store().addNote({
      bookId,
      title: 'These',
      content: 'Erste Beobachtung',
      linkedNoteIds: [],
      linkedBookIds: [],
      tags: ['Theorie'],
    });
    const secondNoteId = store().addNote({
      bookId,
      title: 'Gegenthese',
      content: 'Widerspruch',
      linkedNoteIds: [],
      linkedBookIds: [],
      tags: [],
    });
    store().linkNotes(noteId, secondNoteId);
    store().linkNotes(noteId, secondNoteId);
    store().linkNoteToBook(noteId, otherBookId);
    store().linkNoteToBook(noteId, otherBookId);

    const note = store().getNotes(bookId).find((n) => n.id === noteId);
    assert.deepEqual(note?.linkedNoteIds, [secondNoteId]);
    assert.deepEqual(note?.linkedBookIds, [otherBookId]);

    store().updateNote(noteId, { title: 'These (überarbeitet)' });
    const updated = store().notes.find((n) => n.id === noteId);
    assert.equal(updated?.title, 'These (überarbeitet)');
    assert.ok((updated?.updatedAt ?? 0) >= (updated?.createdAt ?? 0));

    store().removeNote(noteId);
    assert.equal(store().notes.length, 1);
  });

  it('Querverweise finden Ziel- und Quell-Buch', () => {
    const refId = store().addCrossReference({
      sourceBookId: bookId,
      sourceLocation: 'Kapitel 1',
      targetBookId: otherBookId,
      targetLocation: 'Kapitel 2',
    });
    assert.equal(store().getCrossReferences(bookId).length, 1);
    assert.equal(store().getCrossReferences(otherBookId).length, 1);

    store().removeCrossReference(refId);
    assert.equal(store().crossReferences.length, 0);
  });
});
