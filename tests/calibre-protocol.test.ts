import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  calibreSearchFilter,
  mapCalibreBooks,
  normalizeCalibreFormat,
  pickImportFormat,
  safeCalibrePath,
  sanitizeCalibreServerUrl,
} from '../src/lib/calibre/calibre-protocol';

// Antwortform von <server>/ajax/books: Objekt-Map book_id → Eintrag
// (title, authors, formats klein, cover/thumbnail als relative Pfade, tags).
const ajaxBooksResponse = {
  4711: {
    title: '  Der Schwarm  ',
    authors: ['Frank Schätzing'],
    formats: ['epub', 'pdf'],
    cover: '/get/cover/4711',
    thumbnail: '/get/thumb/4711',
    tags: ['Science Fiction'],
    rating: 2.5,
  },
  4712: {
    title: 'Steppenwolf',
    authors: ['Hermann', 'Hesse'],
    formats: ['pdf'],
    cover: null,
    tags: [],
  },
  4713: {
    title: '',
    authors: ['Ohne Titel'],
    formats: ['epub'],
  },
  4714: 'kein objekt',
  4715: {
    title: 'Die Verwandlung',
    formats: ['azw3', 'docx'],
  },
};

describe('Calibre-Protokoll: Server-URL', () => {
  it('akzeptiert http/https-URLs und säubert End-Slashes', () => {
    assert.equal(sanitizeCalibreServerUrl('http://192.168.1.20:8080///'), 'http://192.168.1.20:8080');
    assert.equal(sanitizeCalibreServerUrl('  https://calibre.example.com  '), 'https://calibre.example.com');
    assert.equal(sanitizeCalibreServerUrl('http://localhost:8080'), 'http://localhost:8080');
  });

  it('lehnt ungültige URLs ab', () => {
    assert.equal(sanitizeCalibreServerUrl('ftp://server'), null);
    assert.equal(sanitizeCalibreServerUrl('http:// mit leerzeichen'), null);
    assert.equal(sanitizeCalibreServerUrl(''), null);
    assert.equal(sanitizeCalibreServerUrl(null), null);
    assert.equal(sanitizeCalibreServerUrl(42), null);
    assert.equal(sanitizeCalibreServerUrl('javascript:alert(1)'), null);
  });
});

describe('Calibre-Protokoll: Formate', () => {
  it('normalisiert Calibre-Formate auf Reader-Formate', () => {
    assert.equal(normalizeCalibreFormat('EPUB'), 'epub');
    assert.equal(normalizeCalibreFormat('Pdf'), 'pdf');
    assert.equal(normalizeCalibreFormat('TXT'), 'txt');
    assert.equal(normalizeCalibreFormat('azw3'), 'azw3');
  });

  it('lehnt nicht lesbare Formate ab', () => {
    assert.equal(normalizeCalibreFormat('docx'), null);
    assert.equal(normalizeCalibreFormat('lit'), null);
    assert.equal(normalizeCalibreFormat(null), null);
  });

  it('wählt das beste Import-Format nach Priorität', () => {
    assert.equal(pickImportFormat(['pdf', 'epub']), 'epub');
    assert.equal(pickImportFormat(['pdf', 'mobi']), 'pdf');
    assert.equal(pickImportFormat(['docx', 'lit']), null);
    assert.equal(pickImportFormat([]), null);
  });
});

describe('Calibre-Protokoll: /ajax/books-Mapping', () => {
  it('mappt Titel, Autoren, Formate, Cover-Pfad und sortiert nach Titel', () => {
    const { books, skipped } = mapCalibreBooks(ajaxBooksResponse);
    assert.equal(books.length, 3); // Eintrag ohne Titel und Nicht-Objekt fallen ehrlich raus
    assert.equal(skipped, 2);
    assert.deepEqual(
      books.map((book) => book.title),
      ['Der Schwarm', 'Die Verwandlung', 'Steppenwolf']
    );
    const schwarm = books[0];
    assert.equal(schwarm.id, '4711');
    assert.equal(schwarm.title, 'Der Schwarm');
    assert.equal(schwarm.author, 'Frank Schätzing');
    assert.deepEqual(schwarm.formats, ['epub', 'pdf']);
    assert.equal(schwarm.coverPath, '/get/cover/4711');
    assert.deepEqual(schwarm.tags, ['Science Fiction']);
    const steppenwolf = books[2];
    assert.equal(steppenwolf.author, 'Hermann, Hesse');
    assert.equal(steppenwolf.coverPath, null);
    assert.equal(books[1].author, ''); // fehlende authors-Felder → leer, nicht „undefined“
  });

  it('steht Nicht-Objekt-Antworten ehrlich gegenüber', () => {
    assert.deepEqual(mapCalibreBooks(null).books, []);
    assert.deepEqual(mapCalibreBooks('json').books, []);
    assert.deepEqual(mapCalibreBooks({}).books, []);
  });

  it('filtert Titel und Autor unabhängig von Groß-/Kleinschreibung', () => {
    const { books } = mapCalibreBooks(ajaxBooksResponse);
    assert.equal(calibreSearchFilter(books, 'schwarm').length, 1);
    assert.equal(calibreSearchFilter(books, 'hesse').length, 1);
    assert.equal(calibreSearchFilter(books, '').length, 3);
    assert.equal(calibreSearchFilter(books, 'nichtvorhanden').length, 0);
  });
});

describe('Calibre-Protokoll: Pfad-Sicherheit (Datei-Proxy)', () => {
  it('lässt nur relative Pfade ab „/“ zu', () => {
    assert.equal(safeCalibrePath('/get/epub/4711'), '/get/epub/4711');
    assert.equal(safeCalibrePath('/get/cover/4711'), '/get/cover/4711');
  });

  it('blockt Pfad-Flucht, Backslashes, Protokolle und absolute URLs', () => {
    assert.equal(safeCalibrePath('../../etc/passwd'), null);
    assert.equal(safeCalibrePath('/get/../../etc/passwd'), null);
    assert.equal(safeCalibrePath('/get\\epub'), null);
    assert.equal(safeCalibrePath('http://evil.example.com/file'), null);
    assert.equal(safeCalibrePath('/http://evil.example.com'), null);
    assert.equal(safeCalibrePath('get/epub/1'), null);
    assert.equal(safeCalibrePath(null), null);
  });
});
