import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parseCsv, parseGoodreadsLibrary } from '../src/lib/goodreads/goodreads-csv';

// Goodreads-Export-Spalten (Auszug): Book Id, Title, Author l-f, Additional
// Authors, My Rating, Number of Pages, Bookshelves, Exclusive Shelf, Date Read
const sampleCsv = [
  'Book Id,Title,Author l-f,Additional Authors,My Rating,Number of Pages,Bookshelves,Exclusive Shelf,Date Read',
  '1,Der Schwarm,"Schätzing, Frank",,4,900,science-fiction favorites,read,2024/05/01',
  '2,Ready Player One,"Cline, Ernest","Zusatzautor",5,500,,currently-reading,',
  '3,"Die Kunst, es anders zu machen","Irving, John",,0,,classic to-read,to-read,',
  '4,Ohne Titel-Nähe,,,3,,fiction,read,2023/01/15',
  '5,Nur Titel',
].join('\n');

const quotedCsv = [
  'Book Id,Title,Author l-f,My Rating,Number of Pages,Exclusive Shelf',
  '1,"Komm, die ""Anführungszeichen"" testen","Mustermann, Max",4,120,read',
].join('\r\n');

const bomCsv = '\uFEFFBook Id,Title,Author l-f\n1,Buch mit BOM,"Name, Vor"';

describe('Goodreads-CSV: RFC-4180-Parsing', () => {
  it('parst einfache Zeilen, Kommas und Zeilenumbrüche', () => {
    const rows = parseCsv('a,b,c\n1,"2",3\n');
    assert.deepEqual(rows, [
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('behandelt Kommas in Anführungszeichen und doppelte Quotes (RFC 4180)', () => {
    const rows = parseCsv('"a,b","x""y",c\n"1,5",,2');
    assert.deepEqual(rows[0], ['a,b', 'x"y', 'c']);
    assert.deepEqual(rows[1], ['1,5', '', '2']);
  });

  it('verarbeitet CRLF, isoliertes CR und ein Feld ohne Zeilenende', () => {
    assert.deepEqual(parseCsv('a,b\r\n1,2'), [
      ['a', 'b'],
      ['1', '2'],
    ]);
    assert.deepEqual(parseCsv('a,b\r1,2'), [
      ['a', 'b'],
      ['1', '2'],
    ]);
    assert.deepEqual(parseCsv('einziges,feld'), [['einziges', 'feld']]);
  });

  it('entfernt ein UTF-8-BOM (Goodreads-Exporte beginnen damit)', () => {
    const rows = parseCsv(bomCsv);
    assert.equal(rows[0][0], 'Book Id');
    assert.equal(rows[1][1], 'Buch mit BOM');
  });
});

describe('Goodreads-CSV: Bibliotheks-Mapping', () => {
  it('liest Titel, gedrehte Autoren-Namen, Rating, Seiten, Regale und Lesestatus', () => {
    const { books, skipped } = parseGoodreadsLibrary(sampleCsv);
    assert.equal(books.length, 5);
    assert.equal(skipped, 0);

    const schwarm = books[0];
    assert.equal(schwarm.title, 'Der Schwarm');
    assert.equal(schwarm.author, 'Frank Schätzing'); // „Nachname, Vorname“ gedreht
    assert.equal(schwarm.rating, 4);
    assert.equal(schwarm.pages, 900);
    assert.deepEqual(schwarm.shelves, ['science-fiction favorites']);
    assert.equal(schwarm.readStatus, 'read');

    const ready = books[1];
    assert.equal(ready.author, 'Ernest Cline, Zusatzautor'); // zusätzliche Autoren angehängt
    assert.equal(ready.rating, 5);
    assert.equal(ready.readStatus, 'currently-reading');

    const kunst = books[2];
    assert.equal(kunst.title, 'Die Kunst, es anders zu machen'); // Komma im Titel in Quotes
    assert.equal(kunst.rating, undefined); // Rating 0 → unbewertet
    assert.equal(kunst.readStatus, 'to-read');
    assert.deepEqual(kunst.shelves, ['classic to-read']);

    const ohneAutor = books[3];
    assert.equal(ohneAutor.author, '');

    const nurTitel = books[4];
    assert.equal(nurTitel.title, 'Nur Titel');
    assert.equal(nurTitel.readStatus, 'unknown');
  });

  it('parst CRLF-Exporte mit Quotes korrekt', () => {
    const { books } = parseGoodreadsLibrary(quotedCsv);
    assert.equal(books.length, 1);
    assert.equal(books[0].title, 'Komm, die "Anführungszeichen" testen');
    assert.equal(books[0].author, 'Max Mustermann');
    assert.equal(books[0].rating, 4);
    assert.equal(books[0].pages, 120);
    assert.equal(books[0].readStatus, 'read');
  });

  it('lehnt CSVs ohne Title-Spalte ehrlich ab', () => {
    const result = parseGoodreadsLibrary('Id,Author\n1,Name\n');
    assert.deepEqual(result.books, []);
    assert.equal(result.skipped, 1);
  });

  it('ignoriert N/A-Werte als „nicht gesetzt“', () => {
    const csv = 'Book Id,Title,Author l-f,Number of Pages\n1,Titel,N/A,N/A';
    const { books } = parseGoodreadsLibrary(csv);
    assert.equal(books[0].author, '');
    assert.equal(books[0].pages, undefined);
  });

  it('steht leerem Input gegenüber', () => {
    assert.deepEqual(parseGoodreadsLibrary('').books, []);
  });
});
