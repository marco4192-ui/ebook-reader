import { NextRequest, NextResponse } from 'next/server';
import { gutenbergFileUrl, type GutenbergFileFormat } from '@/lib/gutenberg';

/**
 * Download-Proxy für Buchdateien von gutenberg.org.
 *
 * gutenberg.org sendet keine CORS-Header – ein fetch() aus dem Browser
 * scheitert deshalb an der Same-Origin-Policy. Diese Route holt die Datei
 * serverseitig (kein CORS-Problem) und reicht sie an die App durch; das
 * Gutenberg-Panel kann Bücher so direkt in die Bibliothek laden.
 *
 * Nur im Server-Build vorhanden (build-static.sh entfernt /api komplett);
 * die statische PWA fällt im Panel auf window.open zurück.
 *
 * GET /api/gutenberg/download?id=1342&format=epub
 */

/** Maximale Dateigröße, die der Proxy durchreicht (Schutz vor Missbrauch). */
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB
/** Timeout für den Upstream-Fetch. */
const UPSTREAM_TIMEOUT_MS = 30_000;

// Vercel: 30 s erlauben (Hobby-Default sind 10 s) – ein großeres EPUB über
// einen langsamen Upstream braucht sonst mehr, als das Function-Limit hergibt.
export const maxDuration = 30;

const MIME_BY_FORMAT: Record<GutenbergFileFormat, string> = {
  epub: 'application/epub+zip',
  txt: 'text/plain; charset=utf-8',
};

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get('id'));
  const format = searchParams.get('format') as GutenbergFileFormat | null;

  // Strenge Validierung: nur bekannte Formate, nur positive Integer-IDs.
  // gutenbergFileUrl baut daraus die URL – der Proxy ist damit kein
  // offener URL-Relay für beliebige Ziele.
  if (format !== 'epub' && format !== 'txt') {
    return NextResponse.json({ error: 'format muss "epub" oder "txt" sein' }, { status: 400 });
  }
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'id muss eine positive Zahl sein' }, { status: 400 });
  }
  const upstreamUrl = gutenbergFileUrl(id, format);
  if (!upstreamUrl) {
    return NextResponse.json({ error: 'Ungültige Anfrage' }, { status: 400 });
  }

  try {
    const upstream = await fetchWithTimeout(upstreamUrl, UPSTREAM_TIMEOUT_MS);
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `gutenberg.org antwortete mit ${upstream.status}` },
        { status: 502 },
      );
    }

    // Größe prüfen (Header-Wert; fehlt er, greift die Puffer-Grenze unten).
    const declaredLength = Number(upstream.headers.get('content-length') || '0');
    if (declaredLength > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'Datei zu groß (> 20 MB)' }, { status: 413 });
    }

    // Besser: Bytes einlesen – EPUBs von Gutenberg liegen meist unter 5 MB; das
    // Limit schützt gleichzeitig vor ungemessenen Streaming-Antworten.
    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'Datei zu groß (> 20 MB)' }, { status: 413 });
    }

    const contentType = MIME_BY_FORMAT[format];
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(buffer.byteLength),
        // Attachment-Name ist nur ein Vorschlag für den Browser; die App
        // liest die Bytes direkt und speichert sie als Data-URL.
        'Content-Disposition': `attachment; filename="gutenberg-${id}.${format}"`,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (error) {
    const message = error instanceof Error && error.name === 'AbortError'
      ? 'Zeitüberschreitung beim Abruf von gutenberg.org'
      : 'Download von gutenberg.org fehlgeschlagen';
    console.error('Gutenberg download proxy error:', error);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
