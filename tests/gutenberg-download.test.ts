import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  gutenbergFileUrl,
  mapOfflineEntry,
  type GutenbergFileFormat,
} from '../src/lib/gutenberg';
import { arrayBufferToBase64 } from '../src/lib/utils';

// gutenbergFileUrl ist die einzige Stelle, die Download-URLs baut – Route
// (/api/gutenberg/download) und Panel verlassen sich auf ihre Validierung.
describe('gutenbergFileUrl: Download-URLs mit strenger Validierung', () => {
  it('baut die kanonischen EPUB- und TXT-Pfade', () => {
    assert.equal(
      gutenbergFileUrl(1342, 'epub'),
      'https://www.gutenberg.org/ebooks/1342.epub.noimages',
    );
    assert.equal(
      gutenbergFileUrl(1342, 'txt'),
      'https://www.gutenberg.org/cache/epub/1342/pg1342.txt',
    );
  });

  it('lehnt ungültige IDs ab (null statt URL)', () => {
    assert.equal(gutenbergFileUrl(0, 'epub'), null);
    assert.equal(gutenbergFileUrl(-5, 'txt'), null);
    assert.equal(gutenbergFileUrl(1.5, 'epub'), null);
    assert.equal(gutenbergFileUrl(NaN, 'epub'), null);
    assert.equal(gutenbergFileUrl(Infinity, 'txt'), null);
  });

  it('lehnt unbekannte Formate ab', () => {
    assert.equal(gutenbergFileUrl(1342, 'pdf' as GutenbergFileFormat), null);
    assert.equal(gutenbergFileUrl(1342, 'html' as GutenbergFileFormat), null);
  });

  it('akzeptiert große, realistische IDs', () => {
    const url = gutenbergFileUrl(72005, 'epub');
    assert.ok(url && url.includes('72005.epub.noimages'));
  });
});

// Der Direkt-Download wandelt die EPUB-Bytes in einen Base64-Data-URL um –
// die Konvertierung muss chunked und damit auch für große Dateien stabil sein.
describe('arrayBufferToBase64: Binärdaten nach Base64', () => {
  it('kodiert bekannte Bytefolgen korrekt (Roundtrip mit atob)', () => {
    const bytes = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
    const base64 = arrayBufferToBase64(bytes.buffer);
    assert.equal(atob(base64), 'Hello');
  });

  it('liefert für leere Puffer einen leeren Base64-String', () => {
    assert.equal(arrayBufferToBase64(new ArrayBuffer(0)), '');
  });

  it('verkraftet Puffer größer als ein Chunk (Stack-Sicherheit)', () => {
    // 200 KB – deutlich über der Chunk-Größe von 32 KB im Helper
    const big = new Uint8Array(200 * 1024).fill(65); // 'A'
    const base64 = arrayBufferToBase64(big.buffer);
    assert.equal(base64.length, Math.ceil((big.length / 3)) * 4);
    assert.equal(atob(base64).length, big.length);
  });
});

// Der Offline-Katalog liefert genau die Formatschlüssel, die der Direkt-
// Download als Kandidaten nutzt – das Zusammenspiel hier absichern.
describe('mapOfflineEntry: Formatschlüssel für den Direkt-Download', () => {
  it('liefert epub- und txt-URLs mit der Buch-ID', () => {
    const book = mapOfflineEntry([1342, 'Pride and Prejudice', 'Austen, Jane', 'en']);
    assert.ok(book.formats.epub?.includes('1342.epub.noimages'));
    assert.ok(book.formats.txt?.includes('pg1342.txt'));
  });
});
