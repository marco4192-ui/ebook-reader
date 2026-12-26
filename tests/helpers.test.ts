import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { calculateReadingTime, defaultSettings, defaultStats, generateId, getAllCategories, getAllTags } from '../src/lib/book-store';
import { bookWith } from './test-utils';

describe('Helpers: Rechenzeit, Tags/Kategorien, IDs, Standardwerte', () => {
  it('calculateReadingTime rundet auf volle Minuten auf', () => {
    assert.equal(calculateReadingTime(1000, 200), 5);
    assert.equal(calculateReadingTime(401), 3);
    assert.equal(calculateReadingTime(0), 0);
  });

  it('getAllTags sammelt ohne Duplikate, getAllCategories überspringt fehlende', () => {
    assert.deepEqual(
      getAllTags([bookWith(['Roman', 'Klassiker']), bookWith(['Klassiker', 'Abenteuer']), bookWith([])]),
      ['Roman', 'Klassiker', 'Abenteuer'],
    );
    assert.deepEqual(
      getAllCategories([bookWith([], 'Roman'), bookWith([], 'Fantasy'), bookWith([])]),
      ['Roman', 'Fantasy'],
    );
  });

  it('generateId erzeugt eindeutige, nicht leere Strings', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 500; i += 1) {
      const id = generateId();
      assert.equal(typeof id, 'string');
      assert.ok(id.length > 0);
      ids.add(id);
    }
    assert.equal(ids.size, 500);
  });

  it('Standardwerte: sepia-Theme und Null-Statistik', () => {
    assert.equal(defaultSettings.theme, 'sepia');
    assert.equal(defaultSettings.fontSize, 18);
    assert.equal(defaultStats.totalBooksRead, 0);
    assert.deepEqual(defaultStats.dailyStats, {});
  });
});
