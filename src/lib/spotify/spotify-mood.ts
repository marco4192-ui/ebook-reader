// Stimmungs-Mapping und Antwort-Mapping für /api/spotify.
//
// Ehrlich: nur die öffentliche Suche (Client-Credentials) – Wiedergabe-
// Steuerung bräuchte OAuth und das Web Playback SDK und bleibt geplant.

export const SPOTIFY_MOODS = ['happy', 'sad', 'exciting', 'calm', 'tense', 'romantic', 'mysterious'] as const;

export type SpotifyMood = (typeof SPOTIFY_MOODS)[number];

const MOOD_QUERIES: Record<SpotifyMood, string> = {
  happy: 'happy feel good',
  sad: 'melancholy instrumental',
  exciting: 'epic soundtrack',
  calm: 'calm focus reading',
  tense: 'suspense ambient',
  romantic: 'romantic love songs',
  mysterious: 'mystery dark ambient',
};

const FALLBACK_MOOD: SpotifyMood = 'calm';

/** Clampt eine unbekannte Stimmung ehrlich auf „calm“ (Lesen). */
export function clampMood(raw: unknown): SpotifyMood {
  if (typeof raw !== 'string') return FALLBACK_MOOD;
  return (SPOTIFY_MOODS as readonly string[]).includes(raw) ? (raw as SpotifyMood) : FALLBACK_MOOD;
}

export function moodToQuery(raw: unknown): string {
  return MOOD_QUERIES[clampMood(raw)];
}

export interface SpotifyPlaylist {
  name: string;
  url: string;
  tracks: number;
  image: string | null;
}

interface RawPlaylistItem {
  name?: unknown;
  external_urls?: { spotify?: unknown };
  images?: Array<{ url?: unknown }>;
  tracks?: { total?: unknown };
}

/** Mappt die Spotify-Suche (playlists.items) auf eine saubere Playlist-Liste. */
export function mapSpotifyPlaylists(raw: unknown): SpotifyPlaylist[] {
  if (typeof raw !== 'object' || raw === null) return [];
  const items = (raw as { playlists?: { items?: unknown } }).playlists?.items;
  if (!Array.isArray(items)) return [];

  const playlists: SpotifyPlaylist[] = [];
  for (const item of items) {
    if (typeof item !== 'object' || item === null) continue;
    const entry = item as RawPlaylistItem;
    const url = entry.external_urls?.spotify;
    if (typeof url !== 'string' || url.length === 0) continue; // ohne Link unbrauchbar
    const name = typeof entry.name === 'string' && entry.name.length > 0 ? entry.name : 'Unbenannte Playlist';
    const trackTotal = entry.tracks?.total;
    const firstImage = Array.isArray(entry.images) ? entry.images[0]?.url : undefined;
    playlists.push({
      name,
      url,
      tracks: typeof trackTotal === 'number' ? trackTotal : 0,
      image: typeof firstImage === 'string' ? firstImage : null,
    });
  }
  return playlists;
}
