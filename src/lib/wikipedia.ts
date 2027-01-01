/**
 * Echte Wikipedia-Recherche für das Begriffs-Popup im Reader.
 *
 * Die MediaWiki-API erlaubt CORS über den Parameter origin=* – der Lookup
 * läuft daher direkt aus dem Browser, im Server- wie im statischen Build
 * (GitHub Pages, Capacitor). Früher erzeugte eine KI-Route lediglich eine
 * "Wikipedia-ähnliche" Antwort; jetzt kommt echte Wikipedia-Antwort mit
 * Quellen-Link.
 */

export interface WikipediaInfo {
  title: string;
  summary: string;
  details?: string;
  relatedTerms?: string[];
  source: string;
}

/** Suchanfrage: bester Treffer mit Einleitungs-Extrakt und Kurzbeschreibung. */
export function buildWikipediaQueryUrl(lang: string, term: string): string {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrsearch: term,
    gsrlimit: '1',
    prop: 'extracts|description',
    exintro: '1',
    explaintext: '1',
    redirects: '1',
  });
  return `https://${lang}.wikipedia.org/w/api.php?${params.toString()}`;
}

/** OpenSearch: verwandte Seitentitel für die "Verwandte Begriffe"-Badges. */
export function buildWikipediaRelatedUrl(lang: string, term: string, limit = 6): string {
  const params = new URLSearchParams({
    action: 'opensearch',
    format: 'json',
    origin: '*',
    search: term,
    limit: String(limit),
  });
  return `https://${lang}.wikipedia.org/w/api.php?${params.toString()}`;
}

interface WikiQueryPage {
  title: string;
  extract?: string;
  description?: string;
  fullurl?: string;
}

export interface WikiQueryResponse {
  query?: { pages?: Record<string, WikiQueryPage> };
}

export type OpenSearchResponse = [string, string[], string[], string[]];

/**
 * Mappt die Action-API-Antwort auf das Popup-Format.
 * Rückgabe null, wenn kein Treffer mit Extrakt vorhanden ist.
 */
export function mapWikipediaInfo(
  queryJson: WikiQueryResponse,
  related: string[],
  lang: string,
): WikipediaInfo | null {
  const pages = queryJson.query?.pages ? Object.values(queryJson.query.pages) : [];
  const page = pages.find((p) => Boolean(p.extract));
  if (!page || !page.extract) return null;

  const relatedTerms = related
    .filter((t) => t.toLowerCase() !== page.title.toLowerCase())
    .slice(0, 5);

  const source =
    page.fullurl ||
    `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;

  return {
    title: page.title,
    summary: page.extract,
    details: page.description,
    relatedTerms,
    source,
  };
}

/**
 * Holt die Wikipedia-Info zu einem Begriff. Beide Teilrequests laufen
 * parallel; scheitert die Suche, ist das Ergebnis null (Popup zeigt
 * "Keine Information gefunden").
 */
export async function fetchWikipediaInfo(
  term: string,
  lang = 'de',
): Promise<WikipediaInfo | null> {
  const [queryResult, relatedResult] = await Promise.allSettled([
    fetch(buildWikipediaQueryUrl(lang, term)).then((r) =>
      r.ok ? (r.json() as Promise<WikiQueryResponse>) : null,
    ),
    fetch(buildWikipediaRelatedUrl(lang, term)).then((r) =>
      r.ok ? (r.json() as Promise<OpenSearchResponse>) : null,
    ),
  ]);

  const queryJson = queryResult.status === 'fulfilled' ? queryResult.value : null;
  if (!queryJson) return null;

  const relatedJson =
    relatedResult.status === 'fulfilled' ? relatedResult.value : null;
  const related =
    relatedJson && Array.isArray(relatedJson[1]) ? relatedJson[1] : [];

  return mapWikipediaInfo(queryJson, related, lang);
}
