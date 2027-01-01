/**
 * Gemeinsame Gutenberg/gutendex-Logik für die API-Route (/api/gutenberg)
 * und das Gutenberg-Panel.
 *
 * - Server-Build: Das Panel fragt die eigene Route als Proxy an (gleicher
 *   Ursprung, kein CORS-Problem).
 * - Statischer Build (GitHub Pages, Capacitor): Die Route existiert nicht –
 *   das Panel fragt gutendex.com direkt aus dem Browser ab. Die öffentliche
 *   API erlaubt CORS; das Format-Mapping ist identisch zur Route, weil beide
 *   dieselben Funktionen hier nutzen.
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
}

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

/**
 * Lädt den Katalog: im Server-Build über die eigene Proxy-Route, im
 * statischen Build direkt von gutendex.com.
 */
export async function fetchGutenbergCatalog(params: {
  page: number;
  languages: string;
  search?: string;
}): Promise<GutenbergCatalog> {
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  if (isStaticBuild) {
    const response = await fetch(
      buildGutendexUrl('https://gutendex.com/books', params),
    );
    if (!response.ok) {
      throw new Error(`gutendex.com antwortete mit ${response.status}`);
    }
    return mapGutendexResponse((await response.json()) as GutendexResponse);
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
  };
}
