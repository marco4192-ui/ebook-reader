import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  directionHint,
  getSyncDeviceName,
  getSyncToken,
  saveSyncDeviceName,
  saveSyncToken,
  sanitizeDeviceName,
  validateSnapshot,
} from '../src/lib/sync/sync-protocol';

const makeSnapshot = (bookCount = 2) => ({
  books: Array.from({ length: bookCount }, (_, i) => ({ id: `b${i}`, title: `Buch ${i + 1}` })),
  bookmarks: [{ id: 'bm1' }],
  highlights: [{ id: 'h1' }, { id: 'h2' }, { id: 'h3' }],
  notes: [],
  settings: { theme: 'dark' },
});

describe('Sync-Protokoll: Snapshot-Validierung (Server- und Client-seitig identisch)', () => {
  it('akzeptiert einen vollständigen Snapshot und zählt mit', () => {
    const result = validateSnapshot(makeSnapshot(3));
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.counts, { books: 3, bookmarks: 1, highlights: 3, notes: 0 });
    }
  });

  it('lehnt Nicht-Objekte und fehlende books-Arrays ab', () => {
    assert.equal(validateSnapshot(null).ok, false);
    assert.equal(validateSnapshot('json-zeichenkette').ok, false);
    const noBooks = validateSnapshot({ bookmarks: [] });
    assert.equal(noBooks.ok, false);
    if (!noBooks.ok) assert.match(noBooks.error, /books-Array/);
  });

  it('lehnt Buch-Einträge ohne Titel ab', () => {
    const result = validateSnapshot({ books: [{ id: 'b1' }, { id: 'b2', title: '' }] });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /Titel/);
  });

  it('lehnt übergroße Snapshots ab (Größenlimit als Parameter)', () => {
    const big = { ...makeSnapshot(1), angehaengt: 'x'.repeat(5000) };
    const result = validateSnapshot(big, 1024);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /zu groß/);
  });
});

describe('Sync-Protokoll: Gerätename', () => {
  it('säubert, kürzt und fällt auf einen Standard zurück', () => {
    assert.equal(sanitizeDeviceName('  Wohnzimmer-Laptop  '), 'Wohnzimmer-Laptop');
    assert.equal(sanitizeDeviceName(`x`.repeat(80)), 'x'.repeat(40));
    assert.equal(sanitizeDeviceName('   '), 'Unbekanntes Gerät');
    assert.equal(sanitizeDeviceName(42), 'Unbekanntes Gerät');
  });
});

describe('Sync-Protokoll: Richtungs-Empfehlung (ehrlich, ohne Merge)', () => {
  it('empfiehlt Push, wenn der Server noch leer ist', () => {
    const hint = directionHint({ hasRemote: false });
    assert.equal(hint.hint, 'push');
    assert.match(hint.reason, /kein Backup/);
  });

  it('empfiehlt Pull für ein Gerät, das noch nie abgeglichen hat', () => {
    const hint = directionHint({ hasRemote: true, remoteUpdatedAt: 1000 });
    assert.equal(hint.hint, 'pull');
    assert.match(hint.reason, /noch nie abgeglichen/);
  });

  it('empfiehlt Pull, wenn der Server neuer ist als der letzte Abgleich', () => {
    const hint = directionHint({ hasRemote: true, remoteUpdatedAt: 2000, lastSyncAt: 1000 });
    assert.equal(hint.hint, 'pull');
    assert.match(hint.reason, /neuere Daten/);
  });

  it('empfiehlt Push, wenn der Server seit dem Abgleich unverändert ist', () => {
    const hint = directionHint({ hasRemote: true, remoteUpdatedAt: 1000, lastSyncAt: 1000 });
    assert.equal(hint.hint, 'push');
    assert.match(hint.reason, /unverändert/);
  });
});

describe('Sync-Protokoll: Geräte-Einstellungen im localStorage', () => {
  it('speichert und liest Token und Gerätename', () => {
    saveSyncToken('geheim');
    saveSyncDeviceName('Küchen-Tablet');
    assert.equal(getSyncToken(), 'geheim');
    assert.equal(getSyncDeviceName(), 'Küchen-Tablet');
  });

  it('liefert einen sauberen Fallback, wenn nichts gespeichert ist', () => {
    saveSyncToken('');
    saveSyncDeviceName('');
    assert.equal(getSyncToken(), '');
    assert.equal(getSyncDeviceName(), 'Unbekanntes Gerät');
  });
});
