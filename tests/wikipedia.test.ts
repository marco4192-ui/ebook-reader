import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWikipediaQueryUrl,
  buildWikipediaRelatedUrl,
  mapWikipediaInfo,
  type WikiQueryResponse,
} from '../src/lib/wikipedia';

function faustResponse(): WikiQueryResponse {
  return {
    query: {
      pages: {
        '12345': {
          title: 'Faust I',
          extract: 'Faust I ist ein Drama von Johann Wolfgang von Goethe.',
          description: 'Drama von Johann Wolfgang von Goethe (1808)',
          fullurl: 'https://de.wikipedia.org/wiki/Faust_I',
        },
      },
    },
  };
}

test('mapWikipediaInfo: mappt Titel, Extrakt, Beschreibung und Quelle', () => {
  const info = mapWikipediaInfo(faustResponse(), [], 'de');
  assert.ok(info);
  assert.equal(info.title, 'Faust I');
  assert.equal(info.summary, 'Faust I ist ein Drama von Johann Wolfgang von Goethe.');
  assert.equal(info.details, 'Drama von Johann Wolfgang von Goethe (1808)');
  assert.equal(info.source, 'https://de.wikipedia.org/wiki/Faust_I');
  assert.deepEqual(info.relatedTerms, []);
});

test('mapWikipediaInfo: verwandte Begriffe ohne den Haupttitel, max. 5', () => {
  const related = ['Faust II', 'faust i', 'Urfaust', 'Fauststoff', 'Mephisto', 'Gretchen', 'Wallensteins Lager'];
  const info = mapWikipediaInfo(faustResponse(), related, 'de');
  assert.ok(info);
  assert.deepEqual(info.relatedTerms, ['Faust II', 'Urfaust', 'Fauststoff', 'Mephisto', 'Gretchen']);
});

test('mapWikipediaInfo: null bei leerem/fehlendem Extrakt', () => {
  assert.equal(mapWikipediaInfo({ query: { pages: {} } }, [], 'de'), null);
  assert.equal(
    mapWikipediaInfo(
      { query: { pages: { '1': { title: 'X', extract: undefined } } } },
      [],
      'de',
    ),
    null,
  );
  assert.equal(mapWikipediaInfo({}, [], 'de'), null);
});

test('mapWikipediaInfo: Quelle aus Titeln gebaut, wenn fullurl fehlt', () => {
  const response: WikiQueryResponse = {
    query: { pages: { '9': { title: 'Weimarer Klassik', extract: 'Epoche.' } } },
  };
  const info = mapWikipediaInfo(response, [], 'de');
  assert.ok(info);
  assert.equal(info.source, 'https://de.wikipedia.org/wiki/Weimarer_Klassik');
});

test('buildWikipediaQueryUrl: origin=*, Suche als Generator, Extrait-Parameter', () => {
  const url = new URL(buildWikipediaQueryUrl('de', 'Schiller'));
  assert.equal(url.hostname, 'de.wikipedia.org');
  assert.equal(url.pathname, '/w/api.php');
  assert.equal(url.searchParams.get('format'), 'json');
  assert.equal(url.searchParams.get('origin'), '*');
  assert.equal(url.searchParams.get('generator'), 'search');
  assert.equal(url.searchParams.get('gsrsearch'), 'Schiller');
  assert.equal(url.searchParams.get('gsrlimit'), '1');
  assert.equal(url.searchParams.get('exintro'), '1');
  assert.equal(url.searchParams.get('explaintext'), '1');
  assert.equal(url.searchParams.get('redirects'), '1');
  assert.equal(url.searchParams.get('prop'), 'extracts|description');
});

test('buildWikipediaRelatedUrl: opensearch mit origin=* und Limit', () => {
  const url = new URL(buildWikipediaRelatedUrl('en', 'goethe', 6));
  assert.equal(url.hostname, 'en.wikipedia.org');
  assert.equal(url.searchParams.get('action'), 'opensearch');
  assert.equal(url.searchParams.get('origin'), '*');
  assert.equal(url.searchParams.get('search'), 'goethe');
  assert.equal(url.searchParams.get('limit'), '6');
});
