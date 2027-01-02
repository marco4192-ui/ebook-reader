import './setup';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  __resetBundledBooksCacheForTests,
  bundledBookUrl,
  bundledBooksIndexUrl,
  loadBundledBookIds,
  mapOfflineEntry,
  searchOfflineCatalog,
} from '../src/lib/gutenberg';

// ----------------------------------------------------------------------------
// fetch-Stub: loadBundledBookIds nutzt das globale fetch – für die Tests wird
// es durch eine kontrollierte Implementierung ersetzt und danach restauriert.
// ----------------------------------------------------------------------------

type FetchCall = { url: unknown; init: unknown };

const realFetch = globalThis.fetch;
let fetchCalls: FetchCall[] = [];
let fetchImpl: ((url: unknown, init: unknown) => Promise<unknown>) | null = null;

function stubFetch(impl: (url: unknown, init: unknown) => Promise<unknown>) {
  fetchImpl = impl;
}

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_BASE_PATH;
  __resetBundledBooksCacheForTests();
  fetchCalls = [];
  (globalThis as Record<string, unknown>).fetch = (url: unknown, init: unknown) => {
    fetchCalls.push({ url, init });
    if (!fetchImpl) return realFetch(url as RequestInfo, init as RequestInit);
    return fetchImpl(url, init);
  };
});

afterEach(() => {
  (globalThis as Record<string, unknown>).fetch = realFetch;
});

// ----------------------------------------------------------------------------
// URL-Bau (Base-Pfad für GitHub Pages)
// ----------------------------------------------------------------------------

describe('Gutenberg-Bundling: URLs', () => {
  it('baut Index-/Buch-URLs ohne Base-Pfad', () => {
    assert.equal(bundledBooksIndexUrl(), '/books/index.json');
    assert.equal(bundledBookUrl(46), '/books/46.epub');
  });

  it('berücksichtigt den Base-Pfad (GitHub Pages)', () => {
    process.env.NEXT_PUBLIC_BASE_PATH = '/ebook-reader';
    assert.equal(bundledBooksIndexUrl(), '/ebook-reader/books/index.json');
    assert.equal(bundledBookUrl(1342), '/ebook-reader/books/1342.epub');
  });
});

// ----------------------------------------------------------------------------
// loadBundledBookIds: Fehlertoleranz und Caching
// ----------------------------------------------------------------------------

describe('Gutenberg-Bundling: loadBundledBookIds', () => {
  it('lädt gültige IDs und filtert ungültige Einträge heraus', async () => {
    stubFetch(async () => ({
      ok: true,
      json: async () => ({ v: 1, generated: '2027-01-02', count: 2, books: [46, 1342, 0, -7, 12.5] }),
    }));
    const ids = await loadBundledBookIds();
    assert.deepEqual([...ids].sort((a, b) => a - b), [46, 1342]);
  });

  it('liefert eine leere Menge, wenn der Index fehlt (HTTP 404)', async () => {
    stubFetch(async () => ({ ok: false, status: 404 }));
    const ids = await loadBundledBookIds();
    assert.equal(ids.size, 0);
  });

  it('liefert eine leere Menge bei Netzwerkfehlern (Datei fehlt im APK/Server-Build)', async () => {
    stubFetch(async () => {
      throw new Error('Failed to fetch');
    });
    const ids = await loadBundledBookIds();
    assert.equal(ids.size, 0);
  });

  it('behandelt ein fehlerhaftes Index-JSON ohne Absturz', async () => {
    stubFetch(async () => ({
      ok: true,
      json: async () => ({ v: 1, books: null }),
    }));
    const ids = await loadBundledBookIds();
    assert.equal(ids.size, 0);
  });

  it('cached das Ergebnis: zweiter Aufruf fetcht nicht erneut', async () => {
    stubFetch(async () => ({
      ok: true,
      json: async () => ({ v: 1, generated: '2027-01-02', count: 1, books: [46] }),
    }));
    await loadBundledBookIds();
    await loadBundledBookIds();
    assert.equal(fetchCalls.length, 1);

    // Nach dem Reset (Test-Hook) wird wieder gefetcht.
    __resetBundledBooksCacheForTests();
    await loadBundledBookIds();
    assert.equal(fetchCalls.length, 2);
  });
});

// ----------------------------------------------------------------------------
// Offline-Katalog: Mapping und Suche (Grundabdeckung für das Panel)
// ----------------------------------------------------------------------------

describe('Gutenberg-Offline-Katalog: mapOfflineEntry', () => {
  it('baut Panel-Format mit offiziellen Download- und Cover-URLs', () => {
    const book = mapOfflineEntry([46, 'A Christmas Carol', 'Dickens, Charles', 'en']);
    assert.equal(book.id, 46);
    assert.equal(book.title, 'A Christmas Carol');
    assert.equal(book.author, 'Dickens, Charles');
    assert.deepEqual(book.languages, ['en']);
    assert.ok(book.formats.epub?.includes('/ebooks/46.epub.noimages'));
    assert.ok(book.formats.txt?.includes('/cache/epub/46/pg46.txt'));
    assert.ok(book.cover?.includes('/cache/epub/46/pg46.cover.medium.jpg'));
  });
});

describe('Gutenberg-Offline-Katalog: searchOfflineCatalog', () => {
  const entries = [
    [1342, 'Pride and Prejudice', 'Austen, Jane', 'en'],
    [2229, 'Krambambuli', 'von Ebner-Eschenbach, Marie', 'de'],
    [46, 'A Christmas Carol', 'Dickens, Charles', 'en'],
    [6470, 'Der Untertan', 'Mann, Heinrich', 'de'],
  ] as Parameters<typeof searchOfflineCatalog>[0];

  it('filtert nach Sprachen', () => {
    const result = searchOfflineCatalog(entries, { page: 1, languages: 'de' });
    assert.equal(result.count, 2);
    assert.ok(result.books.every((book) => book.languages.includes('de')));
    assert.equal(result.source, 'offline');
  });

  it('sucht Titel und Autoren case-insensitiv', () => {
    const result = searchOfflineCatalog(entries, { page: 1, languages: 'de,en', search: 'dickens' });
    assert.equal(result.count, 1);
    assert.equal(result.books[0].id, 46);
  });

  it('leerer Sprachfilter zeigt alle Einträge', () => {
    const result = searchOfflineCatalog(entries, { page: 1, languages: '' });
    assert.equal(result.count, 4);
  });
});
