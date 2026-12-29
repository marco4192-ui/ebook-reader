import { NextRequest, NextResponse } from 'next/server';

import { buildNotionBlocks, chunkNotionBlocks, validateNotionExportBody } from '@/lib/notion/notion-blocks';

// Notion-Export: erzeugt aus Notizen + Markierungen echte Notion-Seiten unter
// der konfigurierten Eltern-Seite. Läuft nur, wenn NOTION_TOKEN und
// NOTION_PAGE_ID gesetzt sind – sonst ehrliche 503-Antwort mit Konfigurations-
// hinweis (kein Schein-Erfolg). Block-Bau inkl. Notion-Limits ist pure Logik
// und in node:test abgedeckt.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NOTION_TOKEN = process.env.NOTION_TOKEN || '';
const NOTION_PAGE_ID = process.env.NOTION_PAGE_ID || '';
const NOTION_VERSION = '2022-06-28';

function notConfigured(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      configured: false,
      error: 'Notion-Export ist nicht konfiguriert: NOTION_TOKEN und NOTION_PAGE_ID auf dem Server setzen (Integration mit Schreibzugriff auf die Seite).',
    },
    { status: 503 }
  );
}

const notionHeaders = {
  authorization: `Bearer ${NOTION_TOKEN}`,
  'notion-version': NOTION_VERSION,
  'content-type': 'application/json',
};

// POST /api/notion-export {pageTitle, notes, highlights} → {ok, url, blocks}
export async function POST(request: NextRequest) {
  if (!NOTION_TOKEN || !NOTION_PAGE_ID) return notConfigured();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Ungültiger Request-Body.' }, { status: 400 });
  }

  const validation = validateNotionExportBody(body);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, error: validation.error }, { status: 400 });
  }

  const blocks = buildNotionBlocks(validation.input);
  const chunks = chunkNotionBlocks(blocks);

  try {
    // Erstes Paket: Seite anlegen (Titel + erste 100 Blöcke)
    const createRes = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: notionHeaders,
      body: JSON.stringify({
        parent: { page_id: NOTION_PAGE_ID },
        properties: {
          title: { title: [{ text: { content: validation.input.pageTitle } }] },
        },
        children: chunks[0],
      }),
    });
    const created = (await createRes.json()) as { url?: string; id?: string; message?: string };
    if (!createRes.ok || !created.id) {
      return NextResponse.json(
        { ok: false, error: `Notion lehnte ab: ${created.message ?? `Status ${createRes.status}`}` },
        { status: 502 }
      );
    }

    // Folge-Pakete: weitere Blöcke an die erstellte Seite anhängen
    for (const chunk of chunks.slice(1)) {
      const appendRes = await fetch(`https://api.notion.com/v1/blocks/${created.id}/children`, {
        method: 'PATCH',
        headers: notionHeaders,
        body: JSON.stringify({ children: chunk }),
      });
      if (!appendRes.ok) {
        return NextResponse.json(
          { ok: false, error: `Anhängen weiterer Blöcke fehlgeschlagen (Status ${appendRes.status}) – Seite wurde trotzdem angelegt.` },
          { status: 502 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      url: typeof created.url === 'string' ? created.url : null,
      blocks: blocks.length,
      parts: chunks.length,
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Notion nicht erreichbar (Netzwerkfehler).' }, { status: 502 });
  }
}
