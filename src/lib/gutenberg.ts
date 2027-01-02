/**
 * Gemeinsame Gutenberg-Logik für die API-Route (/api/gutenberg) und das
 * Gutenberg-Panel.
 *
 * Zwei Datenquellen mit automatischischem Fallback:
 *
 *  1. gutendex.com (Live-Katalog, Sortierung nach Popularität). Die öffentliche
 *     API erlaubt CORS, ist aber zeitweise von Cloudflare blockiert
 *     („Just a moment…“-Challenge / HTTP 403) – für Browser und Server-Proxy.
 *  2. Gebündelter Offline-Katalog (public/gutenberg-catalog.json, erzeugt von
 *     scripts/generate-gutenberg-catalog.py aus der offiziellen
 *     Project-Gutenberg-Katalog-CSV plus den echten Top-100-Listen). Suche,
 *     Sprachfilter und Pagination laufen dann lokal – der Katalog funktioniert
 *     damit auch dann, wenn gar kein Drittanbieter erreichbar ist.
 *
 * Beide Quellen werden auf dasselbe kompakte Format abgebildet; das Panel
 * unterscheidet nur über `source`, um einen Hinweis anzuzeigen.
 */

export interface GutendexBook {
  id: number;
  title: string;
  authors: { name: string }[];
  formats: { [key: string]: string };
  subjects: string[];
  languages: string[];
  download_count: number;
}

export interface GutendexResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: GutendexBook[];
}

export interface GutenbergCatalogBook {
  id: number;
  title: string;
  author: string;
  cover: string | null;
  formats: {
    html?: string;
    epub?: string;
    txt?: string;
  };
  subjects: string[];
  languages: string[];
  popularity: number;
}

export interface GutenbergCatalog {
  books: GutenbergCatalogBook[];
  count: number;
  next: string | null;
  previous: string | null;
  /** Herkunft der Daten: Live-Katalog oder gebündelter Offline-Katalog. */
  source: 'gutendex' | 'offline';
}

// ---------------------------------------------------------------------------
// Quelle 1: gutendex.com
// ---------------------------------------------------------------------------

/** Mappt eine gutendex.com-Antwort auf das kompakte Format der App. */
export function mapGutendexResponse(data: GutendexResponse): GutenbergCatalog {
  return {
    books: data.results.map((book) => ({
      id: book.id,
      title: book.title,
      author: book.authors[0]?.name || 'Unbekannt',
      cover: book.formats['image/jpeg'] || null,
      formats: {
        html: book.formats['text/html'],
        epub: book.formats['application/epub+zip'],
        txt:
          book.formats['text/plain; charset=utf-8'] ||
          book.formats['text/plain'],
      },
      subjects: book.subjects,
      languages: book.languages,
      popularity: book.download_count,
    })),
    count: data.count,
    next: data.next,
    previous: data.previous,
    source: 'gutendex',
  };
}

/** Baut die gutendex-URL mit den Parametern, die Route und Panel gemeinsam nutzen. */
export function buildGutendexUrl(
  baseUrl: string,
  params: { page: number; languages: string; search?: string },
): string {
  const query = new URLSearchParams({
    page: String(params.page),
    languages: params.languages,
    mime_type: 'text/html',
  });
  if (params.search) query.set('search', params.search);
  return `${baseUrl}?${query.toString()}`;
}

// ---------------------------------------------------------------------------
// Download-URLs (Buchdateien von gutenberg.org)
// ---------------------------------------------------------------------------

/** Unterstützte Download-Formate der Buchdateien. */
export type GutenbergFileFormat = 'epub' | 'txt';

/**
 * Baut die direkte Download-URL einer Buchdatei auf gutenberg.org – mit
 * strenger Validierung (nur positive Integer-IDs, nur bekannte Formate),
 * damit die Route/der Client keine beliebigen URLs anfordern kann.
 * Rückgabe: null bei ungültigen Eingaben.
 *
 * epub: offizielle Weiterleitung (302) auf /cache/epub/<id>/pg<id>.epub
 * txt:  kanonischer Text-Pfad /cache/epub/<id>/pg<id>.txt
 */
export function gutenbergFileUrl(id: number, format: GutenbergFileFormat): string | null {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (format === 'epub') return `https://www.gutenberg.org/ebooks/${id}.epub.noimages`;
  if (format === 'txt') return `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`;
  return null;
}

// ---------------------------------------------------------------------------
// Gebündelte Buchdateien (public/books/, erzeugt vom CI-Deploy über
// scripts/bundle-gutenberg-books.py)
// ---------------------------------------------------------------------------

/** Format von public/books/index.json – Liste der eingebetteten Buch-IDs. */
export interface BundledBooksIndex {
  v: number;
  generated: string;
  count: number;
  books: number[];
}

/** URL des Bundled-Index; berücksichtigt den Base-Pfad (GitHub Pages). */
export function bundledBooksIndexUrl(): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  return `${basePath}/books/index.json`;
}

/** URL einer gebündelten Buchdatei (EPUB) – same-origin, kein CORS nötig. */
export function bundledBookUrl(id: number): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  return `${basePath}/books/${id}.epub`;
}

let bundledIdsCache: Promise<Set<number>> | null = null;

/**
 * Lädt die Liste der gebündelten Buch-IDs (public/books/index.json).
 *
 * gutenberg.org sendet keine CORS-Header – direkte Downloads aus der statischen
 * PWA sind daher nicht zuverlässig. Das CI-Deploy bündelt deshalb die
 * beliebtesten Bücher als EPUBs ins eigene Bundle (same-origin). Schlägt der
 * Fetch fehl (Datei fehlt, z. B. im Server-Build ohne CI-Step oder im APK),
 * wird stillschweigend eine leere Menge zurückgegeben – der Aufrufer nutzt
 * dann die regulären Download-Wege.
 */
export function loadBundledBookIds(): Promise<Set<number>> {
  if (!bundledIdsCache) {
    bundledIdsCache = (async () => {
      try {
        const response = await fetch(bundledBooksIndexUrl(), { cache: 'force-cache' });
        if (!response.ok) return new Set<number>();
        const index = (await response.json()) as Partial<BundledBooksIndex>;
        const ids = Array.isArray(index?.books) ? index.books : [];
        return new Set(ids.filter((id) => Number.isInteger(id) && id > 0));
      } catch {
        return new Set<number>();
      }
    })();
  }
  return bundledIdsCache;
}

/** Nur für Tests: setzt den Modul-Cache der gebündelten IDs zurück. */
export function __resetBundledBooksCacheForTests(): void {
  bundledIdsCache = null;
}

// ---------------------------------------------------------------------------
// Quelle 2: gebündelter Offline-Katalog (public/gutenberg-catalog.json)
// ---------------------------------------------------------------------------

/** [id, titel, autor, sprache] – kompakte Speicherform im JSON. */
export type OfflineCatalogEntry = [number, string, string, string];

export interface OfflineCatalogFile {
  v: number;
  generated: string;
  count: number;
  books: OfflineCatalogEntry[];
}

/** Seitengröße der Offline-Suche – identisch zur gutendex-Seitenlänge. */
export const OFFLINE_PAGE_SIZE = 32;

/** URL des gebündelten Katalogs; berücksichtigt den Base-Pfad (GitHub Pages). */
export function offlineCatalogUrl(): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  return `${basePath}/gutenberg-catalog.json`;
}

/** Baut aus einem Offline-Eintrag ein Buch im Panel-Format.
 *  Die URL-Muster sind die offiziellen, stabilen Gutenberg-Pfade:
 *  Text, generiertes EPUB (Weiterleitung) und Cover-Vorschau. */
export function mapOfflineEntry(entry: OfflineCatalogEntry): GutenbergCatalogBook {
  const [id, title, author, language] = entry;
  return {
    id,
    title,
    author,
    cover: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`,
    formats: {
      epub: `https://www.gutenberg.org/ebooks/${id}.epub.noimages`,
      txt: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
    },
    subjects: [],
    languages: [language],
    popularity: 0,
  };
}

/** Filtert den Offline-Katalog nach Sprachen und Suchbegriff und paginiert. */
export function searchOfflineCatalog(
  entries: OfflineCatalogEntry[],
  params: { page: number; languages: string; search?: string },
): GutenbergCatalog {
  const langs = params.languages
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);
  const term = (params.search || '').trim().toLowerCase();

  const filtered = entries.filter(([, title, author, lang]) => {
    if (langs.length && !langs.includes(lang)) return false;
    if (term && !`${title} ${author}`.toLowerCase().includes(term)) return false;
    return true;
  });

  const page = Math.max(1, params.page);
  const start = (page - 1) * OFFLINE_PAGE_SIZE;
  const pageBooks = filtered
    .slice(start, start + OFFLINE_PAGE_SIZE)
    .map(mapOfflineEntry);

  return {
    books: pageBooks,
    count: filtered.length,
    next: null,
    previous: null,
    source: 'offline',
  };
}

// ---------------------------------------------------------------------------
// Fetched den Offline-Katalog im Browser (statischer Build) – die API-Route
// liest die Datei im Server-Build direkt vom Dateisystem.
// ---------------------------------------------------------------------------

export async function fetchOfflineCatalog(params: {
  page: number;
  languages: string;
  search?: string;
}): Promise<GutenbergCatalog> {
  const response = await fetch(offlineCatalogUrl(), { cache: 'force-cache' });
  if (!response.ok) {
    throw new Error(`Offline-Katalog nicht ladbar (HTTP ${response.status})`);
  }
  const file = (await response.json()) as OfflineCatalogFile;
  return searchOfflineCatalog(file.books, params);
}

// ---------------------------------------------------------------------------
// Kombiniert beide Quellen
// ---------------------------------------------------------------------------

/** fetch mit Timeout, damit ein hängender Drittanbieter nicht die UI blockiert. */
async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lädt den Katalog: im Server-Build über die eigene Proxy-Route, im
 * statischen Build direkt von gutendex.com. Schlägt die Live-Quelle fehl
 * (Cloudflare-Block, Timeout, offline), wird automatisch der gebündelte
 * Offline-Katalog durchsucht.
 */
export async function fetchGutenbergCatalog(params: {
  page: number;
  languages: string;
  search?: string;
}): Promise<GutenbergCatalog> {
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  if (isStaticBuild) {
    try {
      const response = await fetchWithTimeout(
        buildGutendexUrl('https://gutendex.com/books', params),
        8000,
      );
      if (!response.ok) {
        throw new Error(`gutendex.com antwortete mit ${response.status}`);
      }
      return mapGutendexResponse((await response.json()) as GutendexResponse);
    } catch {
      return fetchOfflineCatalog(params);
    }
  }

  const query = new URLSearchParams({
    page: String(params.page),
    languages: params.languages,
  });
  if (params.search) query.set('search', params.search);
  const response = await fetch(`/api/gutenberg?${query.toString()}`);
  const data = (await response.json()) as Partial<GutenbergCatalog> & {
    error?: string;
  };
  return {
    books: data.books || [],
    count: data.count || 0,
    next: data.next ?? null,
    previous: data.previous ?? null,
    source: data.source === 'offline' ? 'offline' : 'gutendex',
  };
}
