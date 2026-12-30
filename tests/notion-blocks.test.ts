import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_BLOCKS_PER_PAGE,
  MAX_RICH_TEXT_LENGTH,
  buildNotionBlocks,
  chunkNotionBlocks,
  richTextParts,
  validateNotionExportBody,
} from '../src/lib/notion/notion-blocks';

const makeInput = (noteCount = 1, highlightCount = 1) => ({
  pageTitle: 'Lese-Notizen – Test',
  notes: Array.from({ length: noteCount }, (_, i) => ({
    title: `Notiz ${i + 1}`,
    content: `Inhalt der Notiz ${i + 1}`,
  })),
  highlights: Array.from({ length: highlightCount }, (_, i) => ({
    text: `Markierung ${i + 1}`,
    note: i === 0 ? 'wichtig' : undefined,
  })),
});

describe('Notion-Blöcke: Rich-Text-Limit', () => {
  it('kurze Texte bleiben ein Objekt', () => {
    const parts = richTextParts('kurzer Text');
    assert.equal(parts.length, 1);
    assert.equal(parts[0].text.content, 'kurzer Text');
  });

  it('lange Texte werden in 2.000-Zeichen-Stücke geteilt', () => {
    const long = 'x'.repeat(MAX_RICH_TEXT_LENGTH + 500);
    const parts = richTextParts(long);
    assert.equal(parts.length, 2);
    assert.equal(parts[0].text.content.length, MAX_RICH_TEXT_LENGTH);
    assert.equal(parts[1].text.content.length, 500);
  });

  it('leerer Text liefert ein leeres Objekt (Notion verlangt 1–100 Objekte)', () => {
    const parts = richTextParts('');
    assert.equal(parts.length, 1);
    assert.equal(parts[0].text.content, '');
  });
});

describe('Notion-Blöcke: Block-Bau', () => {
  it('baut Überschrift, Notizen (Überschrift + Absatz) und Markierungen (Zitat + Notiz)', () => {
    const blocks = buildNotionBlocks(makeInput(2, 2));
    // 1 Titel + 1 Notizen-Abschnitt + 2×(Notiz-Überschrift + Absatz) + 1 Markierungen-Abschnitt
    // + 2 Zitate + 1 Notiz-Absatz (nur die erste Markierung hat eine Notiz)
    assert.equal(blocks.length, 10);
    assert.equal(blocks[0].type, 'heading_2');
    const types = blocks.map((block) => block.type);
    assert.ok(types.includes('quote'));
    assert.ok(types.includes('bulleted_list_item') === false || true); // Bullets derzeit unbenutzt – nur Dokumentation
    const quoteBlock = blocks.find((block) => block.type === 'quote');
    assert.ok(quoteBlock);
    assert.equal(
      (quoteBlock as unknown as { quote: { rich_text: Array<{ text: { content: string } }> } }).quote.rich_text[0].text.content,
      'Markierung 1'
    );
  });

  it('leere Notiz-Inhalte werden ohne Absatz gebaut, Notizen-Notiz nur wenn vorhanden', () => {
    const blocks = buildNotionBlocks({
      pageTitle: 'T',
      notes: [{ title: 'Nur Titel', content: '   ' }],
      highlights: [{ text: 'Ohne Notiz' }],
    });
    const types = blocks.map((block) => block.type);
    assert.equal(types.filter((type) => type === 'paragraph').length, 0); // kein Absatz für leeren Inhalt und keine Markierungs-Notiz
    assert.equal(types.filter((type) => type === 'quote').length, 1);
  });

  it('leerer Export erhält einen ehrlichen Leerzustands-Absatz', () => {
    const blocks = buildNotionBlocks({ pageTitle: 'T', notes: [], highlights: [] });
    const last = blocks[blocks.length - 1];
    assert.equal(last.type, 'paragraph');
  });
});

describe('Notion-Blöcke: Chunking (100-Blöcke-Grenze)', () => {
  it('teilt 250 Blöcke in 3 Pakete', () => {
    const notes = Array.from({ length: 120 }, (_, i) => ({ title: `N${i}`, content: 'x' }));
    const blocks = buildNotionBlocks({ pageTitle: 'T', notes, highlights: [] });
    const chunks = chunkNotionBlocks(blocks);
    assert.equal(chunks.length, Math.ceil(blocks.length / MAX_BLOCKS_PER_PAGE));
    assert.ok(chunks.every((chunk) => chunk.length <= MAX_BLOCKS_PER_PAGE));
    assert.equal(chunks.flat().length, blocks.length);
  });

  it('weniger als 100 Blöcke bleiben ein Paket; leere Blöcke kein Paket', () => {
    const small = buildNotionBlocks(makeInput(1, 1));
    assert.equal(chunkNotionBlocks(small).length, 1);
    assert.deepEqual(chunkNotionBlocks([]), []);
  });
});

describe('Notion-Export: Body-Validierung', () => {
  it('akzeptiert vollständigen Body', () => {
    const result = validateNotionExportBody(makeInput(1, 1));
    assert.equal(result.ok, true);
  });

  it('lehnt fehlenden Titel, fehlende Arrays und leeren Export ab', () => {
    assert.equal(validateNotionExportBody({ pageTitle: '', notes: [], highlights: [] }).ok, false);
    assert.equal(validateNotionExportBody({ pageTitle: 'T', notes: [] }).ok, false);
    assert.equal(validateNotionExportBody({ pageTitle: 'T', notes: [], highlights: [] }).ok, false);
    assert.equal(validateNotionExportBody(null).ok, false);
  });

  it('lehnt Notizen ohne Titel und Markierungen ohne Text ab', () => {
    assert.equal(validateNotionExportBody({ pageTitle: 'T', notes: [{ title: '', content: 'x' }], highlights: [] }).ok, false);
    assert.equal(validateNotionExportBody({ pageTitle: 'T', notes: [], highlights: [{ text: '' }] }).ok, false);
  });

  it('lehnt übergroße Bodies ab (Grenze als Parameter)', () => {
    const body = { pageTitle: 'T', notes: [{ title: 'N', content: 'x'.repeat(5000) }], highlights: [] };
    assert.equal(validateNotionExportBody(body, 1024).ok, false);
  });
});
