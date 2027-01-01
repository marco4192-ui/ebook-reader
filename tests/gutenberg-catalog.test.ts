import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGutendexUrl,
  mapGutendexResponse,
  type GutendexResponse,
} from '../src/lib/gutenberg';

function gutendexFixture(): GutendexResponse {
  return {
    count: 76_543,
    next: 'https://gutendex.com/books?page=2',
    previous: null,
    results: [
      {
        id: 1234,
        title: 'Faust. Der Tragödie erster Teil',
        authors: [{ name: 'Goethe, Johann Wolfgang' }],
        formats: {
          'text/html': 'https://www.gutenberg.org/ebooks/2229.html.images',
          'application/epub+zip': 'https://www.gutenberg.org/ebooks/2229.epub.images',
          'text/plain; charset=utf-8': 'https://www.gutenberg.org/files/2229/2229-0.txt',
          'image/jpeg': 'https://www.gutenberg.org/cache/epub/2229/pg2229.cover.medium.jpg',
        },
        subjects: ['Tragedies'],
        languages: ['de'],
        download_count: 5321,
      },
      {
        id: 84,
        title: 'Frankenstein; Or, The Modern Prometheus',
        authors: [],
        formats: {
          'text/plain': 'https://www.gutenberg.org/files/84/84-0.txt',
        },
        subjects: ['Science fiction'],
        languages: ['en'],
        download_count: 99_877,
      },
    ],
  };
}

test('mapGutendexResponse: mappt alle Felder eines vollständigen Buchs', () => {
  const catalog = mapGutendexResponse(gutendexFixture());
  assert.equal(catalog.books.length, 2);
  const faust = catalog.books[0];
  assert.equal(faust.id, 1234);
  assert.equal(faust.title, 'Faust. Der Tragödie erster Teil');
  assert.equal(faust.author, 'Goethe, Johann Wolfgang');
  assert.equal(faust.cover, 'https://www.gutenberg.org/cache/epub/2229/pg2229.cover.medium.jpg');
  assert.equal(faust.formats.epub, 'https://www.gutenberg.org/ebooks/2229.epub.images');
  assert.equal(faust.formats.html, 'https://www.gutenberg.org/ebooks/2229.html.images');
  assert.equal(faust.formats.txt, 'https://www.gutenberg.org/files/2229/2229-0.txt');
  assert.deepEqual(faust.subjects, ['Tragedies']);
  assert.deepEqual(faust.languages, ['de']);
  assert.equal(faust.popularity, 5321);
});

test('mapGutendexResponse: Fallbacks für fehlende Felder', () => {
  const catalog = mapGutendexResponse(gutendexFixture());
  const frankenstein = catalog.books[1];
  // Kein Autor -> 'Unbekannt'; kein Cover -> null;
  // txt nur als 'text/plain' (ohne charset) -> wird übernommen.
  assert.equal(frankenstein.author, 'Unbekannt');
  assert.equal(frankenstein.cover, null);
  assert.equal(frankenstein.formats.txt, 'https://www.gutenberg.org/files/84/84-0.txt');
  assert.equal(frankenstein.formats.epub, undefined);
  assert.equal(frankenstein.formats.html, undefined);
});

test('mapGutendexResponse: count/next/previous bleiben erhalten', () => {
  const catalog = mapGutendexResponse(gutendexFixture());
  assert.equal(catalog.count, 76_543);
  assert.equal(catalog.next, 'https://gutendex.com/books?page=2');
  assert.equal(catalog.previous, null);
});

test('mapGutendexResponse: leere Ergebnisliste ist erlaubt', () => {
  const catalog = mapGutendexResponse({ count: 0, next: null, previous: null, results: [] });
  assert.deepEqual(catalog.books, []);
  assert.equal(catalog.count, 0);
});

test('buildGutendexUrl: Seite, Sprachen und mime_type immer gesetzt', () => {
  const url = new URL(
    buildGutendexUrl('https://gutendex.com/books', { page: 3, languages: 'de,en' }),
  );
  assert.equal(url.searchParams.get('page'), '3');
  assert.equal(url.searchParams.get('languages'), 'de,en');
  assert.equal(url.searchParams.get('mime_type'), 'text/html');
  assert.equal(url.searchParams.has('search'), false);
});

test('buildGutendexUrl: Suche nur wenn nicht leer', () => {
  const withSearch = new URL(
    buildGutendexUrl('https://gutendex.com/books', {
      page: 1,
      languages: 'de',
      search: 'kafka',
    }),
  );
  assert.equal(withSearch.searchParams.get('search'), 'kafka');

  const emptySearch = new URL(
    buildGutendexUrl('https://gutendex.com/books', { page: 1, languages: 'de', search: '' }),
  );
  assert.equal(emptySearch.searchParams.has('search'), false);
});
