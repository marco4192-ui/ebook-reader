import { NextResponse } from 'next/server';

import { mapPocketArticles } from '@/lib/pocket/pocket-mapping';

// Pocket-Import: lädt die gespeicherten Artikel des eigenen Pocket-Kontos über
// die Pocket-API v3. Läuft nur mit POCKET_CONSUMER_KEY + POCKET_ACCESS_TOKEN,
// sonst ehrliche 503-Antwort. Ehrliche Grenze: die API liefert Titel, URL und
// Auszug – keinen Volltext (im Panel ausgewiesen). Instapaper bietet keine
// öffentliche API und bleibt geplant.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CONSUMER_KEY = process.env.POCKET_CONSUMER_KEY || '';
const ACCESS_TOKEN = process.env.POCKET_ACCESS_TOKEN || '';

function notConfigured(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      configured: false,
      error: 'Pocket-Import ist nicht konfiguriert: POCKET_CONSUMER_KEY und POCKET_ACCESS_TOKEN auf dem Server setzen.',
    },
    { status: 503 }
  );
}

// GET /api/pocket-import → {ok, total, skipped, articles}
export async function GET() {
  if (!CONSUMER_KEY || !ACCESS_TOKEN) return notConfigured();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch('https://getpocket.com/v3/get', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          consumer_key: CONSUMER_KEY,
          access_token: ACCESS_TOKEN,
          state: 'unread',
          sort: 'newest',
          count: 30,
          detailType: 'simple',
        }),
      });
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `Pocket antwortet mit ${res.status} – Token oder Key geprüft?` },
          { status: 502 }
        );
      }
      const raw = (await res.json()) as { list?: unknown };
      const { articles, skipped } = mapPocketArticles(raw.list);
      return NextResponse.json({ ok: true, total: articles.length, skipped, articles });
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json({ ok: false, error: 'Pocket nicht erreichbar (Netzwerkfehler).' }, { status: 502 });
  }
}
