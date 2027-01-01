import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  buildGutendexUrl,
  mapGutendexResponse,
  searchOfflineCatalog,
  type GutendexResponse,
  type OfflineCatalogEntry,
  type OfflineCatalogFile,
} from '@/lib/gutenberg';

/**
 * Proxy für den Gutenberg-Katalog.
 *
 * 1. Versuch: gutendex.com (Live-Katalog mit Popularitätssortierung).
 *    Die API ist zeitweise von Cloudflare blockiert (HTTP 403) – deshalb:
 * 2. Fallback: gebündelter Offline-Katalog aus public/gutenberg-catalog.json
 *    (echte Daten der offiziellen Gutenberg-Katalog-CSV), lokal gefiltert.
 *
 * Die Antwort enthält `source: 'gutendex' | 'offline'`, damit das Panel einen
 * Hinweis anzeigen kann.
 */

// Modul-Cache: die Datei wird pro Server-Prozess einmal gelesen.
let offlineEntriesCache: OfflineCatalogEntry[] | null = null;

async function loadOfflineEntries(): Promise<OfflineCatalogEntry[]> {
  if (offlineEntriesCache) return offlineEntriesCache;
  const raw = await readFile(
    path.join(process.cwd(), 'public', 'gutenberg-catalog.json'),
    'utf8',
  );
  const file = JSON.parse(raw) as OfflineCatalogFile;
  offlineEntriesCache = file.books;
  return offlineEntriesCache;
}

/** fetch mit Timeout, damit ein hängender Drittanbieter nicht die Route blockiert. */
async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const languages = searchParams.get('languages') || 'de,en';
  const params = { page, languages, search };

  try {
    try {
      const response = await fetchWithTimeout(
        buildGutendexUrl('https://gutendex.com/books', params),
        8000,
      );
      if (!response.ok) {
        throw new Error(`gutendex.com antwortete mit ${response.status}`);
      }
      const data = (await response.json()) as GutendexResponse;
      return NextResponse.json(mapGutendexResponse(data));
    } catch {
      // gutendex blockiert oder nicht erreichbar -> Offline-Katalog
      const entries = await loadOfflineEntries();
      return NextResponse.json(searchOfflineCatalog(entries, params));
    }
  } catch (error) {
    console.error('Gutenberg API error:', error);
    return NextResponse.json({
      books: [],
      count: 0,
      source: 'offline',
      error: 'Fehler beim Laden der Bücher',
    });
  }
}
