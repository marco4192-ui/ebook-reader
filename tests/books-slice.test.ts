import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Books-Slice: Bestand, Fortschritt, Bewertung, Einstellungen', () => {
  beforeEach(() => resetStore());

  it('addBook ergänzt id, addedAt, progress 0 und leere Tags', () => {
    const id = store().addBook(makeBookInput('Der Alchimist'));
    const { books } = store();
    assert.equal(books.length, 1);
    assert.equal(books[0].id, id);
    assert.equal(books[0].title, 'Der Alchimist');
    assert.equal(books[0].progress, 0);
    assert.deepEqual(books[0].tags, []);
    assert.equal(typeof books[0].addedAt, 'number');
  });

  it('updateProgress schreibt Fortschritt, Ort, Seite und lastRead', () => {
    const id = store().addBook(makeBookInput('Sachroman'));
    store().updateProgress(id, 42, 'Kapitel 3', 84);
    const book = store().books.find((b) => b.id === id);
    assert.ok(book);
    assert.equal(book.progress, 42);
    assert.equal(book.currentLocation, 'Kapitel 3');
    assert.equal(book.currentPage, 84);
    assert.equal(typeof book.lastRead, 'number');
  });

  it('Fortschritt 100 schaltet das first_book-Achievement frei', () => {
    const id = store().addBook(makeBookInput('Wüstenreise'));
    store().updateProgress(id, 100);
    const firstBook = store().achievements.find((a) => a.type === 'first_book');
    assert.ok(firstBook);
    assert.equal(typeof firstBook.unlockedAt, 'number');
  });

  it('addTagToBook ist idempotent, removeTagFromBook entfernt gezielt', () => {
    const id = store().addBook(makeBookInput('Fantasy-Epos'));
    store().addTagToBook(id, 'Roman');
    store().addTagToBook(id, 'Roman');
    store().addTagToBook(id, 'Abenteuer');
    assert.deepEqual(store().books.find((b) => b.id === id)?.tags, ['Roman', 'Abenteuer']);
    store().removeTagFromBook(id, 'Roman');
    assert.deepEqual(store().books.find((b) => b.id === id)?.tags, ['Abenteuer']);
  });

  it('removeBook entfernt das Buch und kaskadiert zu Lesezeichen und Notizen', () => {
    const id = store().addBook(makeBookInput('Katalog'));
    store().addBookmark({ bookId: id, title: 'Anfang', location: 'cfi(/2)' });
    store().addNote({
      bookId: id,
      title: 'Aha-Erlebnis',
      content: 'Notiztext',
      linkedNoteIds: [],
      linkedBookIds: [],
      tags: [],
    });
    store().removeBook(id);
    assert.equal(store().books.length, 0);
    assert.equal(store().bookmarks.length, 0);
    assert.equal(store().notes.length, 0);
  });

  it('Bewertung, Pin, Kategorie und Serie aktualisieren das Buch', () => {
    const id = store().addBook(makeBookInput('Trilogie'));
    store().rateBook(id, 5);
    store().togglePin(id);
    store().setCategory(id, 'Fantasy');
    store().setSeries(id, 'Königslande', 2);
    const book = store().books.find((b) => b.id === id);
    assert.equal(book?.rating, 5);
    assert.equal(book?.isPinned, true);
    assert.equal(book?.category, 'Fantasy');
    assert.equal(book?.series, 'Königslande');
    assert.equal(book?.seriesIndex, 2);
  });

  it('updateSettings mischt als Teilaktualisierung; setCurrentBook setzt lastRead', () => {
    store().updateSettings({ fontSize: 24 });
    assert.equal(store().settings.fontSize, 24);
    assert.equal(store().settings.theme, 'sepia');

    const id = store().addBook(makeBookInput('Aktuelles Buch'));
    const book = store().books.find((b) => b.id === id);
    assert.ok(book);
    store().setCurrentBook(book);
    assert.equal(store().currentBook?.id, id);
    assert.equal(typeof store().books.find((b) => b.id === id)?.lastRead, 'number');
    store().setCurrentBook(null);
    assert.equal(store().currentBook, null);
  });
});
