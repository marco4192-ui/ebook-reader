import { NextRequest, NextResponse } from 'next/server';

import {
  calibreSearchFilter,
  mapCalibreBooks,
  safeCalibrePath,
  sanitizeCalibreServerUrl,
} from '@/lib/calibre/calibre-protocol';

// Calibre-Anbindung als echter Server-Proxy: der Browser darf Calibre-Content-
// Server im LAN meist wegen CORS nicht direkt abrufen – deshalb läuft der
// Abruf hier server-seitig. Zwei Aktionen:
// - action=list  : <server>/ajax/books abrufen, säubern, optional durchsuchen
// - action=file  : Buchdatei/Cover von <server><path> durchreichen (Binär)
//
// Die Goodreads-API existiert seit 2020 nicht mehr für neue Schlüssel – der
// ehrliche Weg dorthin ist der lokale CSV-Import (siehe goodreads-panel).

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_BOOKS_IN_RESPONSE = 500;
const FETCH_TIMEOUT_MS = 10_000;

function badRequest(message: string): NextResponse {
  return NextResponse.json({ ok: false, error: message }, { status: 400 });
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timeout);
  }
}

// GET /api/calibre?action=list&url=<server>&search=<optional>
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');
  const server = sanitizeCalibreServerUrl(searchParams.get('url'));

  if (!server) {
    return badRequest('Ungültige oder fehlende Calibre-Server-URL (erwartet: http:// oder https://…).');
  }

  if (action === 'list') {
    try {
      const res = await fetchWithTimeout(`${server}/ajax/books`);
      if (res.status === 401) {
        return NextResponse.json(
          { ok: false, error: 'Calibre-Server verlangt Anmeldedaten – ungeschützten Server oder Reverse-Proxy verwenden.' },
          { status: 502 }
        );
      }
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `Calibre-Server antwortet mit ${res.status} – läuft der Content Server?` },
          { status: 502 }
        );
      }
      const raw = (await res.json()) as unknown;
      const { books, skipped } = mapCalibreBooks(raw);
      const search = searchParams.get('search') || '';
      const filtered = calibreSearchFilter(books, search);
      const truncated = filtered.length > MAX_BOOKS_IN_RESPONSE;
      return NextResponse.json({
        ok: true,
        server,
        total: books.length,
        skipped,
        truncated,
        books: truncated ? filtered.slice(0, MAX_BOOKS_IN_RESPONSE) : filtered,
        ...(truncated ? { note: `Liste auf ${MAX_BOOKS_IN_RESPONSE} Bücher gekürzt – Suche benutzen.` } : {}),
      });
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Calibre-Server nicht erreichbar (Timeout oder Netzwerkfehler).' },
        { status: 502 }
      );
    }
  }

  if (action === 'file') {
    const path = safeCalibrePath(searchParams.get('path'));
    if (!path) {
      return badRequest('Ungültiger Datei-Pfad – nur relative Pfade ab „/“ erlaubt.');
    }
    try {
      const res = await fetchWithTimeout(`${server}${path}`);
      if (res.status === 401) {
        return NextResponse.json(
          { ok: false, error: 'Calibre-Server verlangt Anmeldedaten – ungeschützten Server oder Reverse-Proxy verwenden.' },
          { status: 502 }
        );
      }
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `Calibre-Server antwortet mit ${res.status} für ${path}.` },
          { status: 502 }
        );
      }
      if (!res.body) {
        return NextResponse.json({ ok: false, error: 'Leere Antwort des Calibre-Servers.' }, { status: 502 });
      }
      // Binärdaten durchreichen (Buchdatei oder Cover) – Inhaltstyp vom Calibre-Server übernehmen.
      return new NextResponse(res.body, {
        status: res.status,
        headers: {
          'content-type': res.headers.get('content-type') || 'application/octet-stream',
          'cache-control': 'no-store',
        },
      });
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Abruf der Datei fehlgeschlagen (Timeout oder Netzwerkfehler).' },
        { status: 502 }
      );
    }
  }

  return badRequest('Unbekannte action – erwartet: list oder file.');
}
