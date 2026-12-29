// Lokaler CSV-Import für Goodreads-Bibliotheks-Exporte.
//
// Die Goodreads-API ist seit 2020 für neue Schlüssel geschlossen – der ehrliche
// Weg ist der Export, den Goodreads weiterhin anbietet (Bibliothek → Import/
// Export → „Export library“), als CSV. Das Parsen läuft bewusst lokal im
// Browser (funktioniert auch im statischen Build) und ist in node:test
// abgedeckt: RFC-4180-Quotes, BOM, CRLF, „N/A“-Werte.

export interface GoodreadsBook {
  title: string;
  author: string;
  rating?: number; // 0–5, fehlt/null wenn unbewertet
  pages?: number;
  shelves: string[];
  readStatus: 'read' | 'currently-reading' | 'to-read' | 'unknown';
}

export interface GoodreadsParseResult {
  books: GoodreadsBook[];
  skipped: number;
}

/** RFC-4180-CSV in Zellen-Matrix parsen (Quotes, doppelte Quotes, CRLF/LF, BOM). */
export function parseCsv(text: string): string[][] {
  const withoutBom = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < withoutBom.length; i += 1) {
    const char = withoutBom[i];

    if (inQuotes) {
      if (char === '"') {
        if (withoutBom[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char === '\r') {
      // CR ignorieren – Zeilenende folgt als LF oder steht allein
      if (withoutBom[i + 1] !== '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      }
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Leere Zeilen (mehrere Zeilenumbrüche) weglassen
  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
}

function cleanValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'n/a' || trimmed.toLowerCase() === 'null') return '';
  return trimmed;
}

function parseIntSafe(value: string | undefined): number | undefined {
  const cleaned = cleanValue(value);
  if (!cleaned) return undefined;
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const READ_STATUS_BY_SHELF: Record<string, GoodreadsBook['readStatus']> = {
  read: 'read',
  'currently-reading': 'currently-reading',
  'to-read': 'to-read',
};

/**
 * Parst den Goodreads-Bibliotheks-Export (CSV) in saubere Buch-Einträge.
 * Zeilen ohne Titel werden ehrlich übersprungen und gezählt.
 */
export function parseGoodreadsLibrary(csvText: string): GoodreadsParseResult {
  const rows = parseCsv(csvText);
  if (rows.length === 0) return { books: [], skipped: 0 };

  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const column = (name: string): number => header.indexOf(name.toLowerCase());

  const titleIdx = column('title');
  if (titleIdx === -1) {
    return { books: [], skipped: rows.length - 1 };
  }

  const authorIdx = column('author l-f');
  const additionalAuthorIdx = column('additional authors');
  const ratingIdx = column('my rating');
  const pagesIdx = column('number of pages');
  const shelvesIdx = column('bookshelves');
  const exclusiveShelfIdx = column('exclusive shelf');

  const books: GoodreadsBook[] = [];
  let skipped = 0;

  for (const row of rows.slice(1)) {
    const title = cleanValue(row[titleIdx]);
    if (!title) {
      skipped += 1;
      continue;
    }

    const authorParts = [cleanValue(row[authorIdx]), cleanValue(row[additionalAuthorIdx])].filter((part) => part.length > 0);
    // Goodreads speichert Autoren als „Nachname, Vorname“ – für die Anzeige drehen.
    const author = authorParts
      .map((part) => (part.includes(', ') ? part.split(', ').reverse().join(' ') : part))
      .join(', ');

    const rating = ratingIdx >= 0 ? parseIntSafe(row[ratingIdx]) : undefined;
    const pages = pagesIdx >= 0 ? parseIntSafe(row[pagesIdx]) : undefined;

    const shelfRaw = shelvesIdx >= 0 ? cleanValue(row[shelvesIdx]) : '';
    const shelves = shelfRaw ? shelfRaw.split(',').map((shelf) => shelf.trim()).filter((shelf) => shelf.length > 0) : [];

    const exclusiveShelf = exclusiveShelfIdx >= 0 ? cleanValue(row[exclusiveShelfIdx]).toLowerCase() : '';
    const readStatus = READ_STATUS_BY_SHELF[exclusiveShelf] ?? 'unknown';

    books.push({
      title,
      author,
      rating: rating === 0 ? undefined : rating,
      pages,
      shelves,
      readStatus,
    });
  }

  return { books, skipped };
}
