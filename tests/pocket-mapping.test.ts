import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { mapPocketArticles } from '../src/lib/pocket/pocket-mapping';

// Antwortform von Pocket API v3 /get: { list: { <id>: { resolved_title,
// given_title, resolved_url, given_url, excerpt, item_id, … } } }
const pocketResponse = {
  list: {
    '111': {
      item_id: '111',
      resolved_title: 'The Future of AI',
      given_title: '',
      resolved_url: 'https://example.com/ai',
      given_url: 'https://alt.example.com/ai',
      excerpt: 'Ein Auszug über KI.',
    },
    '222': {
      item_id: '222',
      resolved_title: '',
      given_title: 'Fallback-Titel',
      resolved_url: '',
      given_url: 'https://example.com/fallback',
      excerpt: '',
    },
    '333': {
      item_id: '333',
      resolved_title: 'Ohne URL',
      given_title: 'Ohne URL',
      resolved_url: '',
      given_url: '',
      excerpt: 'wird übersprungen',
    },
    '444': 'kein objekt',
    '555': {
      resolved_title: 'Nur long_title-frei',
      resolved_url: 'https://example.com/nur-item-id',
      excerpt: 'id fällt auf Listen-Schlüssel zurück',
    },
  },
};

describe('Pocket-Mapping: Artikel aus /v3/get', () => {
  it('mappt Titel (resolved vor given), URL (resolved vor given), Auszug und zählt Übersprungene', () => {
    const { articles, skipped } = mapPocketArticles(pocketResponse);
    assert.equal(articles.length, 3);
    assert.equal(skipped, 2);

    const first = articles[0];
    assert.equal(first.id, '111');
    assert.equal(first.title, 'The Future of AI');
    assert.equal(first.url, 'https://example.com/ai');
    assert.equal(first.excerpt, 'Ein Auszug über KI.');

    const second = articles[1];
    assert.equal(second.title, 'Fallback-Titel');
    assert.equal(second.url, 'https://example.com/fallback');

    const third = articles[2];
    assert.equal(third.title, 'Nur long_title-frei');
    assert.equal(third.id, '555'); // item_id fehlt → Listen-Schlüssel
  });

  it('kürzt lange Titel, URLs und Auszüge auf ehrliche Grenzen', () => {
    const longResponse = {
      list: {
        '1': {
          resolved_title: `T`.repeat(500),
          resolved_url: `https://example.com/${'x'.repeat(2000)}`,
          excerpt: `E`.repeat(600),
        },
      },
    };
    const { articles } = mapPocketArticles(longResponse);
    assert.equal(articles[0].title.length, 300);
    assert.equal(articles[0].url.length, 1000);
    assert.equal(articles[0].excerpt.length, 500);
  });

  it('steht kaputten Antworten gegenüber', () => {
    assert.deepEqual(mapPocketArticles(null).articles, []);
    assert.deepEqual(mapPocketArticles('json').articles, []);
    assert.deepEqual(mapPocketArticles({}).articles, []);
    assert.deepEqual(mapPocketArticles({ list: 'kein objekt' }).articles, []);
  });
});
