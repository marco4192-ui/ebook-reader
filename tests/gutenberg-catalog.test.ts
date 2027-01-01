import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGutendexUrl,
  mapGutendexResponse,
  mapOfflineEntry,
  offlineCatalogUrl,
  searchOfflineCatalog,
  OFFLINE_PAGE_SIZE,
  type GutendexResponse,
  type OfflineCatalogEntry,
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

// ---------------------------------------------------------------------------
// Offline-Katalog (Fallback, wenn gutendex.com blockiert ist)
// ---------------------------------------------------------------------------

function offlineFixture(): OfflineCatalogEntry[] {
  // Reale Einträge aus dem gebündelten Katalog
  return [
    [1342, 'Pride and Prejudice', 'Austen, Jane, 1775-1817', 'en'],
    [11, "Alice's Adventures in Wonderland", 'Carroll, Lewis, 1832-1898', 'en'],
    [2054, 'Iphigenie auf Tauris', 'Goethe, Johann Wolfgang von, 1749-1832', 'de'],
    [1982, '羅生門', 'Akutagawa, Ryūnosuke, 1892-1927', 'ja'],
  ];
}

test('mapGutendexResponse: Quelle ist gutendex', () => {
  const catalog = mapGutendexResponse(gutendexFixture());
  assert.equal(catalog.source, 'gutendex');
});

test('mapOfflineEntry: baut Download- und Cover-URLs aus der Gutenberg-ID', () => {
  const book = mapOfflineEntry(offlineFixture()[2]); // Iphigenie auf Tauris, id 2054
  assert.equal(book.id, 2054);
  assert.equal(book.title, 'Iphigenie auf Tauris');
  assert.equal(book.author, 'Goethe, Johann Wolfgang von, 1749-1832');
  assert.deepEqual(book.languages, ['de']);
  assert.equal(
    book.formats.txt,
    'https://www.gutenberg.org/cache/epub/2054/pg2054.txt',
  );
  assert.equal(
    book.formats.epub,
    'https://www.gutenberg.org/ebooks/2054.epub.noimages',
  );
  assert.equal(
    book.cover,
    'https://www.gutenberg.org/cache/epub/2054/pg2054.cover.medium.jpg',
  );
  assert.deepEqual(book.subjects, []);
  assert.equal(book.popularity, 0);
});

test('searchOfflineCatalog: filtert nach Sprache und Suchbegriff', () => {
  const onlyDe = searchOfflineCatalog(offlineFixture(), { page: 1, languages: 'de' });
  assert.equal(onlyDe.source, 'offline');
  assert.equal(onlyDe.count, 1);
  assert.equal(onlyDe.books[0].id, 2054);

  const kafkaSearch = searchOfflineCatalog(offlineFixture(), {
    page: 1,
    languages: 'de,en',
    search: 'alice',
  });
  assert.equal(kafkaSearch.count, 1);
  assert.equal(kafkaSearch.books[0].id, 11);

  // Suche matcht auch den Autor
  const authorSearch = searchOfflineCatalog(offlineFixture(), {
    page: 1,
    languages: 'de,en,ja',
    search: 'akutagawa',
  });
  assert.equal(authorSearch.count, 1);
  assert.equal(authorSearch.books[0].id, 1982);
});

test('searchOfflineCatalog: paginiert mit OFFLINE_PAGE_SIZE pro Seite', () => {
  const many: OfflineCatalogEntry[] = Array.from({ length: 70 }, (_, i) => [
    10_000 + i,
    `Buch ${i}`,
    `Autor ${i}`,
    'en',
  ]);
  const page1 = searchOfflineCatalog(many, { page: 1, languages: 'en' });
  const page2 = searchOfflineCatalog(many, { page: 2, languages: 'en' });
  const page3 = searchOfflineCatalog(many, { page: 3, languages: 'en' });
  assert.equal(OFFLINE_PAGE_SIZE, 32);
  assert.equal(page1.books.length, 32);
  assert.equal(page2.books.length, 32);
  assert.equal(page3.books.length, 6);
  assert.equal(page1.count, 70);
  assert.equal(page2.books[0].id, 10_032);
  assert.equal(page1.next, null);
  assert.equal(page1.previous, null);
});

test('searchOfflineCatalog: leere Sprachliste zeigt alles', () => {
  const all = searchOfflineCatalog(offlineFixture(), { page: 1, languages: '' });
  assert.equal(all.count, 4);
  assert.equal(all.books.length, 4);
});

test('offlineCatalogUrl: berücksichtigt NEXT_PUBLIC_BASE_PATH', () => {
  const previous = process.env.NEXT_PUBLIC_BASE_PATH;
  process.env.NEXT_PUBLIC_BASE_PATH = '/ebook-reader';
  assert.equal(offlineCatalogUrl(), '/ebook-reader/gutenberg-catalog.json');
  delete process.env.NEXT_PUBLIC_BASE_PATH;
  assert.equal(offlineCatalogUrl(), '/gutenberg-catalog.json');
  if (previous !== undefined) process.env.NEXT_PUBLIC_BASE_PATH = previous;
});
