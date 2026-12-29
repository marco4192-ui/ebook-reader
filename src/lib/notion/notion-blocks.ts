// Notion-Block-Bau für den Notion-Export (/api/notion-export).
//
// Bewusst reine Logik ohne Netzwerk: der Block-Aufbau (inkl. Notions harter
// Limits – 2.000 Zeichen pro Rich-Text-Objekt, 100 Blöcke pro Seite) ist in
// node:test abgedeckt; die Route macht nur den API-Call.

export const MAX_RICH_TEXT_LENGTH = 2000; // Notion-Limit je Rich-Text-Objekt
export const MAX_BLOCKS_PER_PAGE = 100; // Notion-Limit: Kinder je Seiten-Create

export interface NotionExportNote {
  title: string;
  content: string;
}

export interface NotionExportHighlight {
  text: string;
  note?: string;
}

export interface NotionExportInput {
  pageTitle: string;
  notes: NotionExportNote[];
  highlights: NotionExportHighlight[];
}

type RichText = { type: 'text'; text: { content: string } };

export interface NotionBlock {
  object: 'block';
  type: 'heading_2' | 'heading_3' | 'paragraph' | 'quote' | 'bulleted_list_item';
  [key: string]: unknown;
}

/** Teilt Text in Notion-konforme Rich-Text-Objekte (≤ 2.000 Zeichen je Objekt). */
export function richTextParts(text: string): RichText[] {
  const parts: RichText[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    parts.push({ type: 'text', text: { content: remaining.slice(0, MAX_RICH_TEXT_LENGTH) } });
    remaining = remaining.slice(MAX_RICH_TEXT_LENGTH);
  }
  return parts.length > 0 ? parts : [{ type: 'text', text: { content: '' } }];
}

function paragraph(text: string): NotionBlock {
  return { object: 'block', type: 'paragraph', paragraph: { rich_text: richTextParts(text) } };
}

function heading2(text: string): NotionBlock {
  return { object: 'block', type: 'heading_2', heading_2: { rich_text: richTextParts(text) } };
}

function heading3(text: string): NotionBlock {
  return { object: 'block', type: 'heading_3', heading_3: { rich_text: richTextParts(text) } };
}

function bullet(text: string): NotionBlock {
  return { object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: richTextParts(text) } };
}

function quote(text: string): NotionBlock {
  return { object: 'block', type: 'quote', quote: { rich_text: richTextParts(text) } };
}

/**
 * Baut die Notion-Blöcke: Überschriften, Notizen (Überschrift + Inhalt als
 * Fließtext, ohne Markdown-Parsing – ehrlich als Text) und Markierungen
 * (Zitat-Block + optionale Notiz). Bei mehr als 100 Blöcken liefert
 * chunkNotionBlocks die Folge-Pakete fürs Anhängen.
 */
export function buildNotionBlocks(input: NotionExportInput): NotionBlock[] {
  const blocks: NotionBlock[] = [];
  const title = input.pageTitle.trim();

  blocks.push(heading2(title.length > 0 ? title : 'Lese-Notizen'));

  if (input.notes.length > 0) {
    blocks.push(heading3(`Notizen (${input.notes.length})`));
    for (const note of input.notes) {
      blocks.push(heading3(note.title));
      if (note.content.trim().length > 0) {
        blocks.push(paragraph(note.content));
      }
    }
  }

  if (input.highlights.length > 0) {
    blocks.push(heading3(`Markierungen (${input.highlights.length})`));
    for (const highlight of input.highlights) {
      blocks.push(quote(highlight.text));
      if (highlight.note && highlight.note.trim().length > 0) {
        blocks.push(paragraph(`Notiz: ${highlight.note}`));
      }
    }
  }

  if (input.notes.length === 0 && input.highlights.length === 0) {
    blocks.push(paragraph('Keine Notizen oder Markierungen im Export.'));
  }

  return blocks;
}

/** Teilt Blöcke in Notion-konforme Pakete (≤ 100 Blöcke je Create/Append). */
export function chunkNotionBlocks(blocks: NotionBlock[], maxSize: number = MAX_BLOCKS_PER_PAGE): NotionBlock[][] {
  if (blocks.length === 0) return [];
  const chunks: NotionBlock[][] = [];
  for (let i = 0; i < blocks.length; i += maxSize) {
    chunks.push(blocks.slice(i, i + maxSize));
  }
  return chunks;
}

/** Validiert den Export-Body für die Route (Grenze als Parameter für Tests). */
export function validateNotionExportBody(
  body: unknown,
  maxBytes: number = 512 * 1024
): { ok: true; input: NotionExportInput } | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'Body ist kein Objekt' };
  const raw = body as { pageTitle?: unknown; notes?: unknown; highlights?: unknown };
  const pageTitle = typeof raw.pageTitle === 'string' ? raw.pageTitle.trim() : '';
  if (pageTitle.length === 0 || pageTitle.length > 100) {
    return { ok: false, error: 'pageTitle fehlt oder ist länger als 100 Zeichen' };
  }
  if (!Array.isArray(raw.notes) || !Array.isArray(raw.highlights)) {
    return { ok: false, error: 'notes und highlights müssen Arrays sein' };
  }
  const notes: NotionExportNote[] = [];
  for (const note of raw.notes) {
    if (typeof note !== 'object' || note === null) return { ok: false, error: 'Notiz ist kein Objekt' };
    const title = (note as { title?: unknown }).title;
    const content = (note as { content?: unknown }).content;
    if (typeof title !== 'string' || title.length === 0) return { ok: false, error: 'Notiz ohne Titel' };
    if (typeof content !== 'string') return { ok: false, error: 'Notiz ohne Inhalt' };
    notes.push({ title: title.slice(0, 2000), content });
  }
  const highlights: NotionExportHighlight[] = [];
  for (const highlight of raw.highlights) {
    if (typeof highlight !== 'object' || highlight === null) return { ok: false, error: 'Markierung ist kein Objekt' };
    const text = (highlight as { text?: unknown }).text;
    if (typeof text !== 'string' || text.length === 0) return { ok: false, error: 'Markierung ohne Text' };
    const note = (highlight as { note?: unknown }).note;
    highlights.push({ text, note: typeof note === 'string' && note.length > 0 ? note : undefined });
  }
  if (notes.length === 0 && highlights.length === 0) {
    return { ok: false, error: 'Nichts zu exportieren – Notizen oder Markierungen wählen' };
  }
  const serialized = JSON.stringify({ pageTitle, notes, highlights });
  if (serialized.length > maxBytes) {
    return { ok: false, error: `Export zu groß (${Math.round(serialized.length / 1024)} KB > ${Math.round(maxBytes / 1024)} KB)` };
  }
  return { ok: true, input: { pageTitle, notes, highlights } };
}
