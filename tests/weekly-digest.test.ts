import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { Book, Highlight, ReadingSession, ReadingStats } from '../src/lib/book-store';
import { computeWeeklyDigest, generateDigestMarkdown, type WeeklyDigestInput } from '../src/lib/reading/weekly-digest';

const DAY = 86_400_000;
// Fixierter „Jetzt“-Zeitpunkt für deterministische Tests: 2026-12-28T12:00:00Z.
const NOW = Date.UTC(2026, 11, 28, 12, 0, 0);

function makeBook(overrides: Partial<Book> & { id: string; title: string }): Book {
  return {
    format: 'epub',
    file: '',
    fileSize: 0,
    addedAt: 0,
    progress: 0,
    tags: [],
    ...overrides,
  };
}

function makeSession(overrides: Partial<ReadingSession> & { bookId: string; startTime: number }): ReadingSession {
  return {
    id: `session-${overrides.bookId}-${overrides.startTime}`,
    pagesRead: 0,
    duration: 0,
    ...overrides,
  };
}

function makeHighlight(overrides: Partial<Highlight> & { bookId: string; createdAt: number }): Highlight {
  return {
    id: `highlight-${overrides.bookId}-${overrides.createdAt}`,
    text: 'Zitat',
    color: 'yellow',
    location: '',
    ...overrides,
  };
}

const STATS: ReadingStats = {
  totalBooksRead: 0,
  totalPagesRead: 0,
  totalReadingTime: 0,
  currentStreak: 5,
  longestStreak: 5,
  dailyStats: {},
};

function buildInput(overrides: Partial<WeeklyDigestInput> = {}): WeeklyDigestInput {
  return {
    sessions: [],
    highlights: [],
    books: [],
    readingStats: STATS,
    now: NOW,
    ...overrides,
  };
}

describe('Wochen-Digest: Berechnung aus Lese-Spuren', () => {
  it('aggregiert Minuten, Seiten, Sitzungen und Tages-Buckets korrekt', () => {
    const digest = computeWeeklyDigest(
      buildInput({
        sessions: [
          makeSession({ bookId: 'a', startTime: NOW - 2 * 60 * 60 * 1000, duration: 3600, pagesRead: 30 }), // heute
          makeSession({ bookId: 'a', startTime: NOW - 3 * DAY, duration: 1800, pagesRead: 15 }), // vor 3 Tagen
          makeSession({ bookId: 'b', startTime: NOW - 6 * DAY, duration: 7200, pagesRead: 80 }), // vor 6 Tagen
          makeSession({ bookId: 'a', startTime: NOW - 9 * DAY, duration: 2400, pagesRead: 20 }), // Vorwoche
          makeSession({ bookId: 'a', startTime: NOW - 16 * DAY, duration: 600, pagesRead: 5 }), // außerhalb
        ],
      }),
    );

    assert.equal(digest.minutes, 210); // 60 + 30 + 120
    assert.equal(digest.pages, 125); // 30 + 15 + 80
    assert.equal(digest.sessions, 3);
    assert.equal(digest.daysActive, 3); // heute, vor 3 Tagen, vor 6 Tagen
    assert.equal(digest.longestSessionMinutes, 120);
    assert.equal(digest.avgSessionMinutes, 70);
    assert.equal(digest.streak, 5);

    assert.equal(digest.daily.length, 7);
    assert.equal(digest.daily[6].date, '2026-12-28'); // heute = letzter Bucket
    assert.equal(digest.daily[6].minutes, 60);
    assert.equal(digest.daily[6].pages, 30);
    assert.equal(digest.daily[3].date, '2026-12-25');
    assert.equal(digest.daily[3].minutes, 30);
    assert.equal(digest.daily[0].date, '2026-12-22'); // vor 6 Tagen = erster Bucket
    assert.equal(digest.daily[0].minutes, 120);
    assert.equal(digest.daily[0].sessions, 1);
    // Alle 7 Labels sind Zweibuchstaben-Wochentage.
    assert.ok(digest.daily.every((d) => d.label.length === 2));
  });

  it('sortiert Top-Bücher nach Lesezeit, erbt Titel/Autor und fällt auf „Unbekanntes Buch“ zurück', () => {
    const digest = computeWeeklyDigest(
      buildInput({
        books: [
          makeBook({ id: 'a', title: 'Sturmvogel', author: 'A. Autorin', category: 'Roman' }),
          makeBook({ id: 'b', title: 'Nebelwelt', author: 'B. Buch', category: 'Fantasy' }),
        ],
        sessions: [
          makeSession({ bookId: 'a', startTime: NOW - DAY, duration: 3600, pagesRead: 30 }),
          makeSession({ bookId: 'a', startTime: NOW - 2 * DAY, duration: 1800, pagesRead: 15 }),
          makeSession({ bookId: 'b', startTime: NOW - 3 * DAY, duration: 7200, pagesRead: 80 }),
          makeSession({ bookId: 'unbekannt', startTime: NOW - DAY, duration: 600, pagesRead: 4 }),
        ],
      }),
    );

    assert.equal(digest.topBooks.length, 3); // a, b, unbekannt – nur 3 Bücher mit Sessions
    assert.equal(digest.topBooks[0].bookId, 'b'); // 120 Minuten vor 90 Minuten
    assert.equal(digest.topBooks[0].title, 'Nebelwelt');
    assert.equal(digest.topBooks[0].author, 'B. Buch');
    assert.equal(digest.topBooks[1].bookId, 'a');
    assert.equal(digest.topBooks[1].minutes, 90);
    assert.equal(digest.topBooks[2].title, 'Unbekanntes Buch');
    assert.equal(digest.topBooks[2].author, undefined);
  });

  it('bestimmt die Lieblings-Kategorie nach Lesezeit dieser Woche', () => {
    const digest = computeWeeklyDigest(
      buildInput({
        books: [
          makeBook({ id: 'a', title: 'Sturmvogel', category: 'Roman' }),
          makeBook({ id: 'b', title: 'Nebelwelt', category: 'Fantasy' }),
        ],
        sessions: [
          makeSession({ bookId: 'a', startTime: NOW - DAY, duration: 3600, pagesRead: 30 }), // Roman: 60 Min
          makeSession({ bookId: 'b', startTime: NOW - 2 * DAY, duration: 7200, pagesRead: 80 }), // Fantasy: 120 Min
        ],
      }),
    );
    assert.equal(digest.favoriteCategory, 'Fantasy');
  });

  it('filtert Markierungen auf die Woche, sortiert absteigend und ergänzt Buchtitel', () => {
    const digest = computeWeeklyDigest(
      buildInput({
        books: [makeBook({ id: 'a', title: 'Sturmvogel', author: 'A. Autorin' })],
        highlights: [
          makeHighlight({ bookId: 'a', text: 'tolle Stelle', createdAt: NOW - 1 * DAY, page: 12, color: 'blue' }),
          makeHighlight({ bookId: 'a', text: 'anderes Zitat', createdAt: NOW - 5 * DAY }),
          makeHighlight({ bookId: 'a', text: 'altes Zitat', createdAt: NOW - 9 * DAY }), // Vorwoche
        ],
      }),
    );
    assert.equal(digest.highlights, 2);
    assert.equal(digest.recentHighlights.length, 2);
    assert.equal(digest.recentHighlights[0].text, 'tolle Stelle'); // jüngste zuerst
    assert.equal(digest.recentHighlights[0].bookTitle, 'Sturmvogel');
    assert.equal(digest.recentHighlights[0].page, 12);
    assert.equal(digest.recentHighlights[1].text, 'anderes Zitat');
  });

  it('vergleicht mit der Vorwoche prozentual; ohne Vergleichsbasis ist das Delta null', () => {
    const withPrev = computeWeeklyDigest(
      buildInput({
        sessions: [
          makeSession({ bookId: 'a', startTime: NOW - DAY, duration: 7200, pagesRead: 50 }),
          makeSession({ bookId: 'a', startTime: NOW - 9 * DAY, duration: 3600, pagesRead: 25 }),
        ],
      }),
    );
    assert.deepEqual(withPrev.previousWeek, { minutes: 60, pages: 25 });
    assert.equal(withPrev.deltaMinutes, 100); // 120 Min vs. 60 Min
    assert.equal(withPrev.deltaPages, 100); // 50 Seiten vs. 25

    const withoutPrev = computeWeeklyDigest(
      buildInput({ sessions: [makeSession({ bookId: 'a', startTime: NOW - DAY, duration: 3600, pagesRead: 10 })] }),
    );
    assert.deepEqual(withoutPrev.previousWeek, { minutes: 0, pages: 0 });
    assert.equal(withoutPrev.deltaMinutes, null);
    assert.equal(withoutPrev.deltaPages, null);
  });

  it('nimmt eine Sitzung genau an der 7-Tage-Grenze noch in den ältesten Bucket auf', () => {
    const digest = computeWeeklyDigest(
      buildInput({
        sessions: [makeSession({ bookId: 'a', startTime: NOW - 7 * DAY, duration: 600, pagesRead: 2 })],
      }),
    );
    assert.equal(digest.sessions, 1);
    assert.equal(digest.daily[0].minutes, 10); // ältester Bucket statt Verlust
    assert.equal(digest.daily[0].sessions, 1);
  });

  it('liefert bei einer leeren Woche wohldefinierte Nullwerte', () => {
    const digest = computeWeeklyDigest(buildInput());
    assert.equal(digest.minutes, 0);
    assert.equal(digest.pages, 0);
    assert.equal(digest.sessions, 0);
    assert.equal(digest.daysActive, 0);
    assert.equal(digest.longestSessionMinutes, 0);
    assert.deepEqual(digest.topBooks, []);
    assert.deepEqual(digest.recentHighlights, []);
    assert.equal(digest.favoriteCategory, undefined);
    assert.equal(digest.deltaMinutes, null);
  });
});

describe('Wochen-Digest: Markdown-Export', () => {
  it('erzeugt einen vollständigen deutschen Markdown-Digest', () => {
    const digest = computeWeeklyDigest(
      buildInput({
        books: [
          makeBook({ id: 'a', title: 'Sturmvogel', author: 'A. Autorin', category: 'Roman' }),
          makeBook({ id: 'b', title: 'Nebelwelt', author: 'B. Buch', category: 'Fantasy' }),
        ],
        sessions: [
          makeSession({ bookId: 'a', startTime: NOW - 2 * 60 * 60 * 1000, duration: 3600, pagesRead: 30 }),
          makeSession({ bookId: 'a', startTime: NOW - 3 * DAY, duration: 1800, pagesRead: 15 }),
          makeSession({ bookId: 'b', startTime: NOW - 6 * DAY, duration: 7200, pagesRead: 80 }),
          makeSession({ bookId: 'a', startTime: NOW - 9 * DAY, duration: 2400, pagesRead: 20 }),
        ],
        highlights: [
          makeHighlight({ bookId: 'a', text: 'tolle Stelle', createdAt: NOW - 1 * DAY, page: 12 }),
        ],
      }),
    );
    const markdown = generateDigestMarkdown(digest);

    assert.match(markdown, /^# Wochen-Digest/);
    assert.match(markdown, /Zeitraum: 2026-12-22 bis 2026-12-28/);
    assert.match(markdown, /Gelesen: 3 h 30 Min\. \(Vorwoche: 40 Min\., \+425 %\)/);
    assert.match(markdown, /Seiten: 125 \(Vorwoche: 20, \+525 %\)/);
    assert.match(markdown, /Lese-Sitzungen: 3 · aktive Tage: 3/);
    assert.match(markdown, /Lieblings-Kategorie: Fantasy/);
    assert.match(markdown, /\| 2026-12-28 \(/); // Tageszeile heute
    assert.match(markdown, /Nebelwelt – B\. Buch: 2 h, 80 Seiten/);
    assert.match(markdown, /Sturmvogel – A\. Autorin: 1 h 30 Min\., 45 Seiten/);
    assert.match(markdown, /„tolle Stelle“ – Sturmvogel \(S\. 12\)/);
    assert.match(markdown, /Erstellt am 2026-12-28/);
  });

  it('erzeugt für eine leere Woche ein ehrliches Markdown ohne Bücher- und Zitat-Abschnitte', () => {
    const markdown = generateDigestMarkdown(computeWeeklyDigest(buildInput()));
    assert.match(markdown, /Gelesen: 0 Min\. \(Vorwoche: 0 Min\., neu\)/);
    assert.match(markdown, /Seiten: 0 \(Vorwoche: 0, neu\)/);
    assert.doesNotMatch(markdown, /## Bücher dieser Woche/);
    assert.doesNotMatch(markdown, /## Neueste Markierungen/);
    assert.match(markdown, /Erstellt am 2026-12-28/);
  });
});
