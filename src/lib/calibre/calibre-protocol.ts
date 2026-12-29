// Protokoll-Logik für die Calibre-Anbindung (/api/calibre + Panel).
//
// Basis ist das dokumentierte AJAX-Endpunkt-Format des Calibre Content
// Servers: GET <server>/ajax/books liefert { "<book_id>": { title, authors,
// formats (kleingeschrieben), cover, thumbnail, tags, ... }, ... }.
// Bewusst defensiv gemappt und in node:test abgedeckt.

export interface CalibreBook {
  id: string;
  title: string;
  author: string;
  formats: string[];
  coverPath: string | null;
  tags: string[];
}

/** Erlaubte Reader-Formate (lowercase), Priorität beim Import-Format-Wahl. */
const IMPORTABLE_FORMATS = ['epub', 'pdf', 'txt', 'md', 'fb2', 'cbz', 'cbr', 'cb7', 'cbt', 'mobi', 'azw3'] as const;

export type ImportableFormat = (typeof IMPORTABLE_FORMATS)[number];

/** Server-URL säubern: nur http/https, keine Leerzeichen, ohne End-Slash. */
export function sanitizeCalibreServerUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^https?:\/\/.+\..+|^https?:\/\/localhost(:\d+)?$/i.test(trimmed)) return null;
  if (/\s/.test(trimmed)) return null;
  if (trimmed.length > 300) return null;
  return trimmed.replace(/\/+$/, '');
}

/** Calibre-Format (beliebige Schreibweise) auf ein lesbares Reader-Format heben. */
export function normalizeCalibreFormat(format: unknown): ImportableFormat | null {
  if (typeof format !== 'string') return null;
  const normalized = format.trim().toLowerCase();
  return (IMPORTABLE_FORMATS as readonly string[]).includes(normalized) ? (normalized as ImportableFormat) : null;
}

/** Wähle das beste importierbare Format (epub > pdf > txt > …), sonst null. */
export function pickImportFormat(formats: readonly string[]): ImportableFormat | null {
  for (const candidate of IMPORTABLE_FORMATS) {
    if (formats.some((format) => format.trim().toLowerCase() === candidate)) {
      return candidate;
    }
  }
  return null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0);
}

/**
 * Mappt die Antwort von <server>/ajax/books auf eine saubere, sortierte Liste.
 * Bücher ohne Titel werden ehrlich übersprungen und gezählt.
 */
export function mapCalibreBooks(raw: unknown): { books: CalibreBook[]; skipped: number } {
  let skipped = 0;
  if (typeof raw !== 'object' || raw === null) return { books: [], skipped: 0 };
  const entries = Object.entries(raw as Record<string, unknown>);

  const books: CalibreBook[] = [];
  for (const [id, value] of entries) {
    if (typeof value !== 'object' || value === null) {
      skipped += 1;
      continue;
    }
    const entry = value as Record<string, unknown>;
    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    if (!title) {
      skipped += 1;
      continue;
    }
    const authors = asStringArray(entry.authors);
    const formats = asStringArray(entry.formats);
    const coverPath = typeof entry.cover === 'string' && entry.cover.startsWith('/') ? entry.cover : null;
    const tags = asStringArray(entry.tags);
    books.push({
      id,
      title,
      author: authors.join(', '),
      formats,
      coverPath,
      tags,
    });
  }

  books.sort((a, b) => a.title.localeCompare(b.title, 'de'));
  return { books, skipped };
}

/** Einfache, ehrliche Suche über Titel und Autor (Groß-/Kleinschreibung egal). */
export function calibreSearchFilter(books: CalibreBook[], query: string): CalibreBook[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return books;
  return books.filter(
    (book) => book.title.toLowerCase().includes(needle) || book.author.toLowerCase().includes(needle)
  );
}

/**
 * Sicherheitsgrenze für den Datei-Proxy: nur relative Pfade, die mit "/"
 * beginnen, ohne "..", ohne Backslash, ohne Protokoll – kein SSRF über
 * manipulierte Pfadangaben.
 */
export function safeCalibrePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const path = raw.trim();
  if (!path.startsWith('/')) return null;
  if (path.includes('..')) return null;
  if (path.includes('\\')) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(path.slice(1))) return null; // schema:// nach dem führenden /
  if (path.length > 500) return null;
  return path;
}
