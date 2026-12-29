// Antwort-Mapping für /api/pocket-import (Pocket API v3 /get).
//
// Pocket liefert gespeicherte Artikel inkl. Titel, URL und Auszug – der
// Volltext-Abruf ist in der API nicht verfügbar (ehrlich im Panel ausgewiesen:
// gespeicherte Artikel bleiben Links mit Auszug).

export interface PocketArticle {
  id: string;
  title: string;
  url: string;
  excerpt: string;
}

interface RawPocketEntry {
  resolved_title?: unknown;
  given_title?: unknown;
  resolved_url?: unknown;
  given_url?: unknown;
  excerpt?: unknown;
  item_id?: unknown;
}

/**
 * Mappt die {list: {id: entry}}-Antwort von Pocket auf Artikel; Einträge
 * ohne URL werden ehrlich übersprungen und gezählt.
 */
export function mapPocketArticles(raw: unknown): { articles: PocketArticle[]; skipped: number } {
  let skipped = 0;
  if (typeof raw !== 'object' || raw === null) return { articles: [], skipped: 0 };
  const list = (raw as { list?: unknown }).list;
  if (typeof list !== 'object' || list === null) return { articles: [], skipped: 0 };

  const articles: PocketArticle[] = [];
  for (const [id, value] of Object.entries(list as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) {
      skipped += 1;
      continue;
    }
    const entry = value as RawPocketEntry;
    const url =
      typeof entry.resolved_url === 'string' && entry.resolved_url.length > 0
        ? entry.resolved_url
        : typeof entry.given_url === 'string' && entry.given_url.length > 0
          ? entry.given_url
          : null;
    if (!url) {
      skipped += 1;
      continue;
    }
    const title =
      typeof entry.resolved_title === 'string' && entry.resolved_title.length > 0
        ? entry.resolved_title
        : typeof entry.given_title === 'string' && entry.given_title.length > 0
          ? entry.given_title
          : url;
    const excerpt = typeof entry.excerpt === 'string' ? entry.excerpt : '';
    articles.push({
      id: typeof entry.item_id === 'string' || typeof entry.item_id === 'number' ? String(entry.item_id) : id,
      title: title.slice(0, 300),
      url: url.slice(0, 1000),
      excerpt: excerpt.slice(0, 500),
    });
  }
  return { articles, skipped };
}
