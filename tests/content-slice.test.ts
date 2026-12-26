import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Content-Slice: RSS-Feeds, Web-Artikel, Zitate, Quiz', () => {
  let bookId: string;

  beforeEach(() => {
    resetStore();
    bookId = store().addBook(makeBookInput('Quellenbuch'));
  });

  it('RSS-Feed-Löschung kaskadiert zu dessen Artikeln', () => {
    const feedId = store().addRSSFeed({ name: 'Literaturblog', url: 'https://example.com/feed' });
    store().addRSSArticle({
      feedId,
      title: 'Neuer Beitrag',
      content: 'Text des Beitrags',
      url: 'https://example.com/1',
      publishedAt: Date.now(),
    });
    assert.equal(store().rssArticles.length, 1);

    store().removeRSSFeed(feedId);
    assert.equal(store().rssFeeds.length, 0);
    assert.equal(store().rssArticles.length, 0);
  });

  it('Web-Artikel als Buch speichern erzeugt ein txt-Buch', () => {
    const articleId = store().addWebArticle({
      title: 'Lesenswerter Artikel',
      url: 'https://example.com/artikel',
      content: 'Voller Artikeltext',
    });

    const newBookId = store().saveWebArticleAsBook(articleId);
    assert.notEqual(newBookId, '');

    const book = store().books.find((b) => b.id === newBookId);
    assert.equal(book?.title, 'Lesenswerter Artikel');
    assert.equal(book?.format, 'txt');
    assert.equal(store().webArticles.length, 1);
  });

  it('Zitate favorisieren, filtern und entfernen', () => {
    const quoteId = store().addQuote({
      bookId,
      bookTitle: 'Quellenbuch',
      text: 'Der Weg ist das Ziel',
      tags: ['Philosophie'],
      isFavorite: false,
    });
    store().addQuote({ bookId: 'fremdes-buch', bookTitle: 'Anderes', text: 'Zweiter Satz', tags: [], isFavorite: false });

    assert.equal(store().getQuotes(bookId).length, 1);
    assert.equal(store().getQuotes().length, 2);

    store().toggleQuoteFavorite(quoteId);
    assert.equal(store().getQuotes(bookId)[0].isFavorite, true);

    store().removeQuote(quoteId);
    assert.equal(store().quotes.length, 1);
  });

  it('Quiz-Ergebnisse werden je Buch abgelegt', () => {
    store().addQuizResult({
      bookId,
      questions: [],
      answers: [0, 1],
      score: 1,
      totalQuestions: 2,
      completedAt: Date.now(),
    });

    const results = store().getQuizResults(bookId);
    assert.equal(results.length, 1);
    assert.equal(results[0].score, 1);
    assert.equal(results[0].totalQuestions, 2);
  });
});
