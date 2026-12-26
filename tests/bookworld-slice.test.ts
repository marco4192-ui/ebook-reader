import './setup';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useBookStore } from '../src/lib/book-store';
import { makeBookInput } from './test-utils';
import { resetStore } from './reset';

const store = () => useBookStore.getState();

describe('Bookworld-Slice: Charaktere, Orte, Zeitstrahl, eigene Themes', () => {
  let bookId: string;

  beforeEach(() => {
    resetStore();
    bookId = store().addBook(makeBookInput('Roman mit Welt'));
  });

  it('Charaktere samt Beziehungen pflegen (Zielwechsel ersetzt)', () => {
    const lenaId = store().addCharacter({ bookId, name: 'Lena', relationships: [] });
    const jonasId = store().addCharacter({ bookId, name: 'Jonas', relationships: [] });

    store().addCharacterRelationship(lenaId, jonasId, 'friend');
    store().addCharacterRelationship(lenaId, jonasId, 'enemy');

    const lena = store().getCharacters(bookId).find((c) => c.name === 'Lena');
    assert.equal(lena?.relationships.length, 1);
    assert.equal(lena?.relationships[0].type, 'enemy');

    store().updateCharacter(jonasId, { description: 'Der Widersacher' });
    assert.equal(store().getCharacters(bookId).find((c) => c.name === 'Jonas')?.description, 'Der Widersacher');

    store().removeCharacter(jonasId);
    assert.equal(store().getCharacters(bookId).length, 1);
  });

  it('Orte starten mit einer Erwähnung', () => {
    const locationId = store().addLocation({ bookId, name: 'Wien' });
    const location = store().getLocations(bookId)[0];
    assert.equal(location.id, locationId);
    assert.equal(location.mentions, 1);

    store().updateLocation(locationId, { description: 'Handlungsort' });
    assert.equal(store().getLocations(bookId)[0].description, 'Handlungsort');
  });

  it('Zeitstrahl-Ereignisse werden je Buch gefiltert', () => {
    const otherBookId = store().addBook(makeBookInput('Anderes Buch'));
    store().addTimelineEvent({ bookId, title: 'Auftakt', order: 1 });
    store().addTimelineEvent({ bookId: otherBookId, title: 'Fremdes Ereignis', order: 1 });

    assert.equal(store().timelineEvents.length, 2);
    assert.equal(store().getTimelineEvents(bookId).length, 1);
  });

  it('Eigenes Theme übernimmt Farbwerte in die Leseeinstellungen', () => {
    const themeId = store().addCustomTheme({
      name: 'Nachtlicht',
      backgroundColor: '#0b0b0b',
      textColor: '#f5f5f5',
      accentColor: '#8b7355',
    });
    store().applyCustomTheme(themeId);

    const { settings } = store();
    assert.equal(settings.theme, 'custom');
    assert.equal(settings.customBackgroundColor, '#0b0b0b');
    assert.equal(settings.customTextColor, '#f5f5f5');
    assert.equal(settings.customAccentColor, '#8b7355');

    store().removeCustomTheme(themeId);
    assert.equal(store().customThemes.length, 0);
  });
});
