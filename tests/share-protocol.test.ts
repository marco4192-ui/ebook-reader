import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ALLOWED_EXPIRY_HOURS,
  buildSharePayload,
  clampExpiryHours,
  computeExpiry,
  generateShareId,
  isExpired,
  sanitizeShareId,
  validateSharePayload,
} from '../src/lib/share/share-protocol';

const makePayload = (highlightCount = 1, noteCount = 1) => ({
  version: 1,
  book: { title: 'Der Schwarm', author: 'Frank Schätzing', format: 'epub', progress: 42 },
  highlights: Array.from({ length: highlightCount }, (_, i) => ({
    text: `Markierung ${i + 1}`,
    color: 'yellow',
    page: i + 10,
    createdAt: 1_700_000_000_000,
  })),
  notes: Array.from({ length: noteCount }, (_, i) => ({
    title: `Notiz ${i + 1}`,
    content: 'Inhalt der Notiz',
    createdAt: 1_700_000_000_000,
  })),
});

describe('Share-Protokoll: Payload-Validierung', () => {
  it('akzeptiert einen vollständigen Payload und zählt Markierungen/Notizen', () => {
    const result = validateSharePayload(makePayload(2, 3));
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.counts, { highlights: 2, notes: 3 });
    }
  });

  it('akzeptiert einen Payload ohne Markierungen und Notizen (nur Buchinfo)', () => {
    const result = validateSharePayload({ version: 1, book: { title: 'Titel' }, highlights: [], notes: [] });
    assert.equal(result.ok, true);
  });

  it('lehnt falsche Version, fehlendes Buch und leeren Titel ab', () => {
    assert.equal(validateSharePayload({ version: 2, book: { title: 'x' }, highlights: [], notes: [] }).ok, false);
    assert.equal(validateSharePayload({ version: 1, highlights: [], notes: [] }).ok, false);
    assert.equal(validateSharePayload({ version: 1, book: { title: '' }, highlights: [], notes: [] }).ok, false);
    assert.equal(validateSharePayload(null).ok, false);
  });

  it('lehnt Markierungen ohne Text und Notizen ohne Titel ab', () => {
    const noHighlightText = { version: 1, book: { title: 'T' }, highlights: [{ text: '' }], notes: [] };
    assert.equal(validateSharePayload(noHighlightText).ok, false);
    const noNoteTitle = { version: 1, book: { title: 'T' }, highlights: [], notes: [{ title: '', content: 'x' }] };
    assert.equal(validateSharePayload(noNoteTitle).ok, false);
  });

  it('lehnt übergroße Payloads ab (Grenze als Parameter)', () => {
    const big = { ...makePayload(1, 1), angehaengt: 'x'.repeat(5000) };
    const result = validateSharePayload(big, 1024);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /zu groß/);
  });
});

describe('Share-Protokoll: ID-Sicherheit', () => {
  it('akzeptiert nur IDs aus dem erlaubten Alphabet mit exakter Länge', () => {
    assert.equal(sanitizeShareId('abc123xyz0'), 'abc123xyz0');
    assert.equal(sanitizeShareId('ABC123XYZ0'), null);
    assert.equal(sanitizeShareId('abc123xyz'), null);
    assert.equal(sanitizeShareId('abc123xyz00'), null);
    assert.equal(sanitizeShareId('../../etc/passwd'), null);
    assert.equal(sanitizeShareId('abc%20def'), null);
    assert.equal(sanitizeShareId(null), null);
    assert.equal(sanitizeShareId(42), null);
  });

  it('erzeugt IDs im erlaubten Format', () => {
    for (let i = 0; i < 5; i += 1) {
      const id = generateShareId();
      assert.match(id, /^[a-z0-9]{10}$/);
    }
  });
});

describe('Share-Protokoll: Ablaufzeiten', () => {
  it('lässt nur die erlaubten Werte durch, sonst 24 Std.', () => {
    for (const hours of ALLOWED_EXPIRY_HOURS) {
      assert.equal(clampExpiryHours(hours), hours);
    }
    assert.equal(clampExpiryHours(999), 24);
    assert.equal(clampExpiryHours('unsinn'), 24);
    assert.equal(clampExpiryHours(null), 24);
  });

  it('berechnet Ablauf und prüft ihn an der Grenze', () => {
    const created = 1_000_000;
    const expires = computeExpiry(created, 1); // 1 Stunde = 3.600.000 ms
    assert.equal(expires, created + 3_600_000);
    assert.equal(isExpired(expires, expires - 1), false);
    assert.equal(isExpired(expires, expires), true);
    assert.equal(isExpired(expires, expires + 1), true);
  });
});

describe('Share-Protokoll: Payload-Bau aus dem Store', () => {
  it('übernimmt Buchinfo und wandelt Markierungen/Notizen in den ehrlichen Subset', () => {
    const book = {
      id: 'b1',
      title: 'Der Schwarm',
      author: 'Frank Schätzing',
      format: 'epub',
      file: 'data:application/epub',
      fileSize: 1000,
      addedAt: 1,
      progress: 41.6,
      tags: [],
    } as const;
    const highlights = [
      {
        id: 'h1',
        bookId: 'b1',
        text: 'Text der Markierung',
        color: 'green',
        note: 'wichtig',
        location: 'loc',
        page: 12,
        createdAt: 1_700_000_000_000,
      },
    ] as const;
    const notes = [
      {
        id: 'n1',
        bookId: 'b1',
        title: 'Meine Notiz',
        content: 'Notizinhalt',
        location: 'loc',
        page: 13,
        linkedNoteIds: [],
        linkedBookIds: [],
        tags: [],
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_000_000,
      },
    ] as const;

    const payload = buildSharePayload(book as never, highlights as never, notes as never);
    assert.equal(payload.version, 1);
    assert.equal(payload.book.title, 'Der Schwarm');
    assert.equal(payload.book.author, 'Frank Schätzing');
    assert.equal(payload.book.progress, 42); // gerundet
    assert.equal(payload.highlights.length, 1);
    assert.equal(payload.highlights[0].text, 'Text der Markierung');
    assert.equal(payload.highlights[0].color, 'green');
    assert.equal(payload.highlights[0].note, 'wichtig');
    assert.equal(payload.notes.length, 1);
    assert.equal(payload.notes[0].title, 'Meine Notiz');

    // Der erzeugte Payload ist valide – der Server prüft genau das.
    const validation = validateSharePayload(payload);
    assert.equal(validation.ok, true);
    if (validation.ok) {
      assert.deepEqual(validation.counts, { highlights: 1, notes: 1 });
    }
  });

  it('leere Auswahl baut einen validen Nur-Buch-Payload', () => {
    const book = { id: 'b2', title: 'Titel', format: 'pdf', file: '', fileSize: 0, addedAt: 1, progress: 0, tags: [] } as never;
    const payload = buildSharePayload(book, [], []);
    assert.equal(payload.highlights.length, 0);
    assert.equal(payload.notes.length, 0);
    assert.equal(validateSharePayload(payload).ok, true);
  });
});
