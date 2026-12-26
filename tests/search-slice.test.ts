import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Search-Slice: Filter, globale Suche, Suchverlauf', () => {
  beforeEach(() => {
    resetStore();
    const bookId = store().addBook(makeBookInput('Sternenlied'));
    store().addBook(makeBookInput('Kafka am Strand'));
    store().addHighlight({ bookId, text: 'Der Sternenhimmel öffnete sich', color: 'yellow', location: 'Kapitel 1' });
    store().addCharacter({ bookId, name: 'Sternenwächterin', relationships: [] });
    store().addNote({
      bookId,
      title: 'Sternendeutung',
      content: 'Notizen zur Konstellation',
      linkedNoteIds: [],
      linkedBookIds: [],
      tags: [],
    });
  });

  it('Filter setzen Suchbegriff, Tags und Kategorie', () => {
    store().setSearchQuery('Sternen');
    store().setSelectedTags(['Roman']);
    store().setSelectedCategory('Fantasy');
    const state = store();
    assert.equal(state.searchQuery, 'Sternen');
    assert.deepEqual(state.selectedTags, ['Roman']);
    assert.equal(state.selectedCategory, 'Fantasy');
  });

  it('Globale Suche durchsucht Titel, Markierungen, Notizen und Charaktere', async () => {
    const results = await store().searchAllBooks('stern');
    assert.ok(results.length >= 3);

    const types = results.map((r) => r.type);
    assert.ok(types.includes('text'));
    assert.ok(types.includes('quote'));
    assert.ok(types.includes('character'));

    for (let i = 1; i < results.length; i += 1) {
      assert.ok(results[i - 1].relevance >= results[i].relevance);
    }
    assert.equal(store().globalSearchResults.length, results.length);
  });

  it('Suchverlauf dedupliziert, behält Reihenfolge und lässt sich leeren', () => {
    store().addSearchToHistory('alpha');
    store().addSearchToHistory('beta');
    store().addSearchToHistory('alpha');
    assert.deepEqual(store().getSearchHistory(), ['alpha', 'beta']);

    store().clearSearchHistory();
    assert.deepEqual(store().getSearchHistory(), []);
  });
});
