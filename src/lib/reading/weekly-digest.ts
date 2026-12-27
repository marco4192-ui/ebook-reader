// Wochen-Digest: pure, seiteneffektfreie Berechnung der Lese-Woche.
// Grundlage für Panel-Anzeige und Markdown-Export; bewusst ohne React- oder
// Store-Abhängigkeit, damit die Logik in node:test abgedeckt werden kann.

import { type Book, type Highlight, type ReadingSession, type ReadingStats } from '@/lib/book-store';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export interface DigestHighlight {
  id: string;
  text: string;
  color: Highlight['color'];
  page?: number;
  bookTitle: string;
  createdAt: number;
}

export interface DailyDigestEntry {
  /** 0 = vor 6 Tagen … 6 = heute */
  dayIndex: number;
  /** Wochentag-Kurzlabel, z. B. „Mo“ */
  label: string;
  /** Kalendertag als ISO-String (YYYY-MM-DD, UTC) */
  date: string;
  minutes: number;
  pages: number;
  sessions: number;
}

export interface TopBookEntry {
  bookId: string;
  title: string;
  author?: string;
  minutes: number;
  pages: number;
}

export interface WeeklyDigestInput {
  sessions: ReadingSession[];
  highlights: Highlight[];
  books: Book[];
  readingStats: ReadingStats;
  now: number;
}

export interface WeeklyDigest {
  generatedAt: number;
  weekStart: number;
  minutes: number;
  pages: number;
  sessions: number;
  highlights: number;
  daysActive: number;
  avgSessionMinutes: number;
  longestSessionMinutes: number;
  streak: number;
  favoriteCategory?: string;
  daily: DailyDigestEntry[];
  topBooks: TopBookEntry[];
  recentHighlights: DigestHighlight[];
  previousWeek: { minutes: number; pages: number };
  /** Prozent-Änderung gegenüber der Vorwoche; null = keine Vergleichsbasis (Vorwoche = 0). */
  deltaMinutes: number | null;
  deltaPages: number | null;
}

const WEEKDAY_LABELS_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function isoDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function dayLabel(timestamp: number): string {
  return WEEKDAY_LABELS_DE[new Date(timestamp).getUTCDay()];
}

function bucketOf(startTime: number, now: number): number {
  // Alter in vollen Tagen; Clamp auf 6, damit genau die 7-Tage-Grenze noch in
  // den ältesten Bucket fällt (konsistent mit startTime >= weekStart).
  const ageInDays = Math.min(Math.floor((now - startTime) / DAY_MS), 6);
  return 6 - ageInDays;
}

function percentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function computeWeeklyDigest(input: WeeklyDigestInput): WeeklyDigest {
  const { sessions, highlights, books, readingStats, now } = input;
  const weekStart = now - WEEK_MS;
  const prevStart = weekStart - WEEK_MS;

  const thisWeek = sessions.filter((s) => s.startTime >= weekStart && s.startTime <= now);
  const prevWeek = sessions.filter((s) => s.startTime >= prevStart && s.startTime < weekStart);

  const minutes = thisWeek.reduce((sum, s) => sum + s.duration, 0) / 60;
  const pages = thisWeek.reduce((sum, s) => sum + s.pagesRead, 0);
  const longestSessionMinutes =
    thisWeek.length > 0 ? Math.max(...thisWeek.map((s) => s.duration)) / 60 : 0;

  // 7 Tages-Buckets: Index 0 = vor 6 Tagen, 6 = heute.
  const buckets: DailyDigestEntry[] = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const dayStart = now - (6 - dayIndex) * DAY_MS;
    buckets.push({
      dayIndex,
      label: dayLabel(dayStart),
      date: isoDate(dayStart),
      minutes: 0,
      pages: 0,
      sessions: 0,
    });
  }
  for (const s of thisWeek) {
    const bucket = buckets[bucketOf(s.startTime, now)];
    bucket.minutes += s.duration / 60;
    bucket.pages += s.pagesRead;
    bucket.sessions += 1;
  }

  const bookById = new Map(books.map((b) => [b.id, b]));
  const perBook = new Map<string, { minutes: number; pages: number }>();
  for (const s of thisWeek) {
    const entry = perBook.get(s.bookId) ?? { minutes: 0, pages: 0 };
    entry.minutes += s.duration / 60;
    entry.pages += s.pagesRead;
    perBook.set(s.bookId, entry);
  }
  const topBooks: TopBookEntry[] = [...perBook.entries()]
    .sort((a, b) => b[1].minutes - a[1].minutes)
    .slice(0, 3)
    .map(([bookId, agg]) => {
      const book = bookById.get(bookId);
      return {
        bookId,
        title: book?.title ?? 'Unbekanntes Buch',
        author: book?.author,
        minutes: agg.minutes,
        pages: agg.pages,
      };
    });

  // Lieblings-Kategorie = nach Lesezeit führende Kategorie dieser Woche.
  const perCategory = new Map<string, number>();
  for (const [bookId, agg] of perBook) {
    const category = bookById.get(bookId)?.category;
    if (category) perCategory.set(category, (perCategory.get(category) ?? 0) + agg.minutes);
  }
  let favoriteCategory: string | undefined;
  let bestCategoryMinutes = 0;
  for (const [category, categoryMinutes] of perCategory) {
    if (categoryMinutes > bestCategoryMinutes) {
      favoriteCategory = category;
      bestCategoryMinutes = categoryMinutes;
    }
  }

  const weekHighlights = highlights
    .filter((h) => h.createdAt >= weekStart && h.createdAt <= now)
    .sort((a, b) => b.createdAt - a.createdAt);
  const recentHighlights: DigestHighlight[] = weekHighlights.slice(0, 5).map((h) => ({
    id: h.id,
    text: h.text,
    color: h.color,
    page: h.page,
    bookTitle: bookById.get(h.bookId)?.title ?? 'Unbekanntes Buch',
    createdAt: h.createdAt,
  }));

  const prevMinutes = prevWeek.reduce((sum, s) => sum + s.duration, 0) / 60;
  const prevPages = prevWeek.reduce((sum, s) => sum + s.pagesRead, 0);

  return {
    generatedAt: now,
    weekStart,
    minutes,
    pages,
    sessions: thisWeek.length,
    highlights: weekHighlights.length,
    daysActive: buckets.filter((b) => b.sessions > 0).length,
    avgSessionMinutes: thisWeek.length > 0 ? minutes / thisWeek.length : 0,
    longestSessionMinutes,
    streak: readingStats.currentStreak,
    favoriteCategory,
    daily: buckets,
    topBooks,
    recentHighlights,
    previousWeek: { minutes: prevMinutes, pages: prevPages },
    deltaMinutes: percentDelta(minutes, prevMinutes),
    deltaPages: percentDelta(pages, prevPages),
  };
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} Min.`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest > 0 ? `${hours} h ${rest} Min.` : `${hours} h`;
}

function deltaLabel(delta: number | null): string {
  if (delta === null) return 'neu';
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta} %`;
}

export function generateDigestMarkdown(digest: WeeklyDigest): string {
  const from = isoDate(digest.weekStart + DAY_MS);
  const to = isoDate(digest.generatedAt);
  const lines: string[] = [
    '# Wochen-Digest',
    '',
    `Zeitraum: ${from} bis ${to}`,
    '',
    '## Zahlen der Woche',
    '',
    `- Gelesen: ${formatMinutes(digest.minutes)} (Vorwoche: ${formatMinutes(digest.previousWeek.minutes)}, ${deltaLabel(digest.deltaMinutes)})`,
    `- Seiten: ${digest.pages} (Vorwoche: ${digest.previousWeek.pages}, ${deltaLabel(digest.deltaPages)})`,
    `- Lese-Sitzungen: ${digest.sessions} · aktive Tage: ${digest.daysActive}`,
    `- Längste Sitzung: ${formatMinutes(digest.longestSessionMinutes)}`,
    `- Aktuelle Lesestreak: ${digest.streak} ${digest.streak === 1 ? 'Tag' : 'Tage'}`,
  ];
  if (digest.favoriteCategory) lines.push(`- Lieblings-Kategorie: ${digest.favoriteCategory}`);

  lines.push('', '## Tagesverlauf', '', '| Tag | Minuten | Seiten |', '| --- | --- | --- |');
  for (const day of digest.daily) {
    lines.push(`| ${day.date} (${day.label}) | ${Math.round(day.minutes)} | ${day.pages} |`);
  }

  if (digest.topBooks.length > 0) {
    lines.push('', '## Bücher dieser Woche', '');
    for (const book of digest.topBooks) {
      const author = book.author ? ` – ${book.author}` : '';
      lines.push(`- ${book.title}${author}: ${formatMinutes(book.minutes)}, ${book.pages} Seiten`);
    }
  }

  if (digest.recentHighlights.length > 0) {
    lines.push('', '## Neueste Markierungen', '');
    for (const h of digest.recentHighlights) {
      const page = h.page ? ` (S. ${h.page})` : '';
      lines.push(`> „${h.text}“ – ${h.bookTitle}${page}`, '');
    }
  }

  lines.push('', '---', '', `Erstellt am ${new Date(digest.generatedAt).toISOString().slice(0, 10)} aus den lokalen Lese-Spuren des E-Book-Readers.`);
  return `${lines.join('\n')}\n`;
}
