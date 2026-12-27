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

  it('Auto-Sync schaltet um; Cloud-Sync setzt lastSync nur bei Verbindung', async () => {
    assert.equal(store().autoSyncEnabled, false);
    assert.equal(await store().syncWithCloud(), false);

    store().toggleAutoSync();
    assert.equal(store().autoSyncEnabled, true);

    store().setCloudSyncStatus({ provider: 'google_drive', connected: true });
    assert.equal(store().cloudSyncStatus.provider, 'google_drive');
    assert.equal(await store().syncWithCloud(), true);
    assert.equal(typeof store().cloudSyncStatus.lastSync, 'number');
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
