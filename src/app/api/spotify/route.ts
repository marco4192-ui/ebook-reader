import { NextRequest, NextResponse } from 'next/server';

import { clampMood, mapSpotifyPlaylists, moodToQuery } from '@/lib/spotify/spotify-mood';

// Spotify-Integration: ehrlich auf die öffentliche Playlist-Suche über den
// Client-Credentials-Flow begrenzt. KEINE Wiedergabe-Steuerung – dafür bräuchte
// es OAuth und das Web Playback SDK (bleibt bewusst geplant). Läuft nur mit
// SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET, sonst ehrliche 503-Antwort.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID || '';
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';

function notConfigured(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      configured: false,
      error: 'Spotify-Suche ist nicht konfiguriert: SPOTIFY_CLIENT_ID und SPOTIFY_CLIENT_SECRET auf dem Server setzen (App aus dem Spotify-Dashboard).',
    },
    { status: 503 }
  );
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

// GET /api/spotify?mood=calm → {ok, mood, query, playlists}
export async function GET(request: NextRequest) {
  if (!CLIENT_ID || !CLIENT_SECRET) return notConfigured();

  const moodParam = new URL(request.url).searchParams.get('mood');
  const mood = clampMood(moodParam);
  const query = moodToQuery(mood);

  try {
    // Client-Credentials-Token (öffentlich, kein User-Kontext)
    const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
    const tokenRes = await fetchWithTimeout('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    const token = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenRes.ok || !token.access_token) {
      return NextResponse.json(
        { ok: false, error: `Spotify-Token fehlgeschlagen: ${token.error ?? `Status ${tokenRes.status}`}` },
        { status: 502 }
      );
    }

    const searchRes = await fetchWithTimeout(
      `https://api.spotify.com/v1/search?type=playlist&limit=6&q=${encodeURIComponent(query)}`,
      { headers: { authorization: `Bearer ${token.access_token}` } }
    );
    const search = (await searchRes.json()) as { playlists?: unknown; error?: { message?: string } };
    if (!searchRes.ok) {
      return NextResponse.json(
        { ok: false, error: `Spotify-Suche fehlgeschlagen: ${search.error?.message ?? `Status ${searchRes.status}`}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, mood, query, playlists: mapSpotifyPlaylists(search.playlists) });
  } catch {
    return NextResponse.json({ ok: false, error: 'Spotify nicht erreichbar (Netzwerkfehler).' }, { status: 502 });
  }
}
