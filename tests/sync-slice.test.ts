import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Sync-Slice: Export/Import, QR-Sync, Cloud-Status', () => {
  beforeEach(() => resetStore());

  it('exportData/importData führt einen vollständigen Rundflug durch', () => {
    const bookId = store().addBook(makeBookInput('Reisebuch'));
    store().addBookmark({ bookId, title: 'Start', location: 'cfi(/2)' });
    store().updateProgress(bookId, 30);

    const exported = store().exportData();
    const parsed = JSON.parse(exported) as { books: unknown[]; bookmarks: unknown[]; exportedAt: number };
    assert.ok(Array.isArray(parsed.books));
    assert.equal(parsed.books.length, 1);
    assert.equal(typeof parsed.exportedAt, 'number');

    resetStore();
    assert.equal(store().books.length, 0);
    assert.equal(store().importData(exported), true);
    assert.equal(store().books.length, 1);
    assert.equal(store().books[0].title, 'Reisebuch');
    assert.equal(store().bookmarks.length, 1);
  });

  it('importData lehnt ungültige Daten höflich ab', () => {
    assert.equal(store().importData('kein JSON'), false);
    assert.equal(store().importData('{"foo": 1}'), false);
  });

  it('Auto-Sync schaltet um; Push/Pull laufen echt gegen den Sync-Server', async () => {
    const originalFetch = globalThis.fetch;
    const requests: Array<{ url: string; action?: string }> = [];

    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { action?: string };
      requests.push({ url: String(url), action: body.action });
      if (body.action === 'push') {
        return { ok: true, json: async () => ({ ok: true, updatedAt: 1_700_000_000_000, updatedBy: 'Test-Gerät' }) } as unknown as Response;
      }
      return {
        ok: true,
        json: async () => ({
          ok: true,
          snapshot: { books: [{ id: 'b1', title: 'Fernbuch' }] },
          updatedAt: 1_700_000_000_000,
          updatedBy: 'Test-Gerät',
        }),
      } as unknown as Response;
    }) as typeof fetch;

    try {
      // Ohne Verbindung tut der Sync nichts.
      assert.equal(store().autoSyncEnabled, false);
      assert.equal(await store().syncWithCloud(), false);
      assert.equal(await store().pullFromCloud(), false);

      store().toggleAutoSync();
      assert.equal(store().autoSyncEnabled, true);

      // Push: Snapshot geht als action=push an /api/sync, lastSync = Server-Zeit.
      store().setCloudSyncStatus({ provider: 'self_hosted', connected: true });
      assert.equal(await store().syncWithCloud(), true);
      assert.equal(store().cloudSyncStatus.provider, 'self_hosted');
      assert.equal(store().cloudSyncStatus.lastSync, 1_700_000_000_000);
      assert.equal(requests[requests.length - 1].url, '/api/sync');
      assert.equal(requests[requests.length - 1].action, 'push');

      // Pull: Server-Snapshot ersetzt die lokale Bibliothek.
      assert.equal(store().books.length, 0);
      assert.equal(await store().pullFromCloud(), true);
      assert.equal(store().books.length, 1);
      assert.equal(store().books[0].title, 'Fernbuch');
      assert.equal(store().cloudSyncStatus.lastSync, 1_700_000_000_000);
      assert.equal(requests[requests.length - 1].action, 'pull');

      // Fehlerhafte Server-Antwort: false, lastSync bleibt unverändert.
      globalThis.fetch = (async () => ({ ok: false } as unknown as Response)) as typeof fetch;
      const lastSyncBefore = store().cloudSyncStatus.lastSync;
      assert.equal(await store().syncWithCloud(), false);
      assert.equal(store().cloudSyncStatus.lastSync, lastSyncBefore);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('QR-Daten erzeugen, einlesen und gegen Unbekannt absichern', () => {
    assert.equal(store().generateQRData('unbekanntes-buch'), '');

    const bookId = store().addBook(makeBookInput('QR-Buch'));
    const qr = store().generateQRData(bookId);
    const parsed = JSON.parse(qr) as { type: string; book: { title: string } };
    assert.equal(parsed.type, 'ebook-sync');
    assert.equal(parsed.book.title, 'QR-Buch');

    assert.equal(store().importFromQRData('unsinn'), false);
    assert.equal(store().importFromQRData(qr), true);
    assert.equal(typeof store().qrSyncData?.deviceId, 'string');

    store().setQRSyncData(null);
    assert.equal(store().qrSyncData, null);
  });
});
