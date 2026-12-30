import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { clampMood, mapSpotifyPlaylists, moodToQuery, SPOTIFY_MOODS } from '../src/lib/spotify/spotify-mood';

describe('Spotify-Stimmungen', () => {
  it('kennt die Stimmungen aus dem Store (mood-chart-Kompatibilität)', () => {
    assert.deepEqual([...SPOTIFY_MOODS], ['happy', 'sad', 'exciting', 'calm', 'tense', 'romantic', 'mysterious']);
  });

  it('clampt Unbekanntes und Unpassendes ehrlich auf „calm“', () => {
    assert.equal(clampMood('happy'), 'happy');
    assert.equal(clampMood('mysterious'), 'mysterious');
    assert.equal(clampMood('wut'), 'calm');
    assert.equal(clampMood(null), 'calm');
    assert.equal(clampMood(42), 'calm');
  });

  it('übersetzt jede Stimmung in eine echte Suchanfrage', () => {
    for (const mood of SPOTIFY_MOODS) {
      const query = moodToQuery(mood);
      assert.ok(typeof query === 'string' && query.length > 0);
    }
    assert.equal(moodToQuery('calm'), 'calm focus reading');
    assert.equal(moodToQuery('unbekannt'), 'calm focus reading');
  });
});

describe('Spotify-Playlists: Antwort-Mapping', () => {
  const searchResponse = {
    playlists: {
      items: [
        {
          name: 'Lese-Fokus Ambient',
          external_urls: { spotify: 'https://open.spotify.com/playlist/abc' },
          images: [{ url: 'https://i.scdn.co/image/1' }],
          tracks: { total: 120 },
        },
        {
          name: 'Ohne Bild',
          external_urls: { spotify: 'https://open.spotify.com/playlist/def' },
          images: [],
          tracks: { total: 0 },
        },
        {
          name: 'Ohne Link (überspringen)',
          external_urls: {},
          images: [{ url: 'https://i.scdn.co/image/3' }],
          tracks: { total: 10 },
        },
        'kein objekt',
      ],
    },
  };

  it('mappt Name, URL, Titelzahl und Cover; Einträge ohne Link fliegen raus', () => {
    const playlists = mapSpotifyPlaylists(searchResponse);
    assert.equal(playlists.length, 2);
    assert.equal(playlists[0].name, 'Lese-Fokus Ambient');
    assert.equal(playlists[0].url, 'https://open.spotify.com/playlist/abc');
    assert.equal(playlists[0].tracks, 120);
    assert.equal(playlists[0].image, 'https://i.scdn.co/image/1');
    assert.equal(playlists[1].image, null);
    assert.equal(playlists[1].tracks, 0);
  });

  it('steht kaputten Antworten gegenüber', () => {
    assert.deepEqual(mapSpotifyPlaylists(null), []);
    assert.deepEqual(mapSpotifyPlaylists('json'), []);
    assert.deepEqual(mapSpotifyPlaylists({ playlists: { items: 'kein array' } }), []);
    assert.deepEqual(mapSpotifyPlaylists({}), []);
  });
});
