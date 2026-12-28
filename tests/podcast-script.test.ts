import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildPodcastScript, countWords, stripToPlain } from '../src/lib/reading/podcast-script';

const SAMPLE = `# Der Sturmvogel

Ein *wildes* Buch über das **Segeln** auf hoher See.

## Kapitel 1

Die Gischt schlug über die Reling, und Jonas hielt den Kurs.

[Kapitel 2](https://beispiel.de) folgt.

\`\`\`
const code = 'nicht vorlesen';
\`\`\`

> Eine Randnotiz.

Wir segeln weiter [nach Westen](https://beispiel.de).`;

describe('Podcast-Modus: Markdown-Entfernung', () => {
  it('streicht Überschriften-Marker, Hervorhebungen, Links, Code und Blockzitate', () => {
    const plain = stripToPlain(SAMPLE);
    assert.ok(plain.startsWith('Der Sturmvogel'));
    assert.match(plain, /wildes Buch über das Segeln/);
    assert.match(plain, /Kapitel 1/);
    assert.doesNotMatch(plain, /[#*`>]|\(/);
    assert.doesNotMatch(plain, /nicht vorlesen/);
    // Linktext bleibt, URL verschwindet.
    assert.match(plain, /Kapitel 2 folgt/);
    assert.doesNotMatch(plain, /https:\/\/beispiel\.de/);
    // Zeilenumbrüche kollabieren zu einem Fließtext.
    assert.doesNotMatch(plain, /\n/);
  });

  it('fasst Leerzeichen zusammen und lässt reinen Text unverändert', () => {
    assert.equal(stripToPlain('Hallo   Welt'), 'Hallo Welt');
    assert.equal(stripToPlain('  Hallo Welt  '), 'Hallo Welt');
    assert.equal(stripToPlain('Schlichtes Fließtext-Satzzeichen, bleibt.'), 'Schlichtes Fließtext-Satzzeichen, bleibt.');
  });
});

describe('Podcast-Modus: Skript-Bau', () => {
  it('baut Intro, Auszug und Outro ohne Kürzung', () => {
    const result = buildPodcastScript({
      title: 'Der Sturmvogel',
      author: 'A. Autorin',
      text: 'Ein kurzer Satz über das Segeln.',
    });
    assert.match(result.script, /^Willkommen zur Hör-Fassung von „Der Sturmvogel“ von A\. Autorin\./);
    assert.match(result.script, /Ein kurzer Satz über das Segeln\./);
    assert.match(result.script, /– vollständig vorgelesen\.$/);
    assert.equal(result.truncated, false);
    assert.equal(result.words, countWords(result.script));
    assert.ok(result.estimatedMinutes >= 1);
  });

  it('kürzt lange Texte am Limit und sagt es im Outro', () => {
    const longText = 'Wort '.repeat(5000); // 25.000 Zeichen
    const result = buildPodcastScript({ title: 'Dickes Buch', text: longText, limit: 300 });
    assert.equal(result.truncated, true);
    assert.match(result.script, /Du hast den Anfang von „Dickes Buch“ gehört/);
    assert.doesNotMatch(result.script, /vollständig vorgelesen/);
    // Der Auszug ist ggf. kürzer als das Limit, nie länger.
    assert.ok(result.script.length < 300 + 400); // Intro + Outro zählen mit
    assert.ok(result.words < 5000);
  });

  it('nimmt das Standard-Limit von 6000 Zeichen und schätzt Hörzeit über Wortzahl', () => {
    const longText = 'Wort '.repeat(4000); // 20.000 Zeichen
    const result = buildPodcastScript({ title: 'Buch', text: longText });
    assert.equal(result.truncated, true);
    const expectedWords = countWords(result.script);
    assert.equal(result.words, expectedWords);
    assert.equal(result.estimatedMinutes, Math.max(1, Math.round(expectedWords / 150)));
  });

  it('arbeitet auch ohne Autor mit sauberem Intro', () => {
    const result = buildPodcastScript({ title: 'Nur Titel', text: 'Text.' });
    assert.match(result.script, /von „Nur Titel“\. Wir lesen/);
    assert.doesNotMatch(result.script, /undefined/);
  });

  it('entfernt Markdown vor dem Vorlesen', () => {
    const result = buildPodcastScript({ title: 'MD-Buch', text: '# Titel\n\n**Fett** und `Code`.' });
    assert.doesNotMatch(result.script, /#|\*\*|`/);
    assert.match(result.script, /Fett und Code\./);
  });
});

describe('Podcast-Modus: Wortzählung', () => {
  it('zählt Wörter und ignoriert reine Leerzeichen', () => {
    assert.equal(countWords(''), 0);
    assert.equal(countWords('   '), 0);
    assert.equal(countWords('eins zwei  drei'), 3);
  });
});
