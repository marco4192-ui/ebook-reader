import { NextRequest, NextResponse } from 'next/server';

import {
  clampExpiryHours,
  computeExpiry,
  generateShareId,
  validateSharePayload,
} from '@/lib/share/share-protocol';
import { deleteShare, readShare, writeShare } from '@/lib/share/share-store';

// Teilen-Link-Backend: erzeugt öffentlich abrufbare Lese-Einblicke unter
// /s/[id] – ein ehrlicher Subset (Buchinfo, Markierungen, Notizen), begrenzt
// auf 256 KB und eine Ablaufzeit. Kein Account, kein Tracking.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST: neuen Teilen-Link anlegen → { ok, id, path, expiresAt }
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ungültiger Request-Body.' }, { status: 400 });
  }
  const shareBody = body as { payload?: unknown; expiresInHours?: unknown };

  const validation = validateSharePayload(shareBody.payload);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, error: validation.error }, { status: 400 });
  }

  const id = generateShareId();
  const createdAt = Date.now();
  const expiresAt = computeExpiry(createdAt, clampExpiryHours(shareBody.expiresInHours));

  try {
    await writeShare({ id, payload: shareBody.payload, createdAt, expiresAt });
  } catch {
    return NextResponse.json({ ok: false, error: 'Link konnte nicht gespeichert werden.' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    id,
    path: `/s/${id}`,
    expiresAt,
    counts: validation.counts,
  });
}

// DELETE ?id=…: eigenen Teilen-Link löschen (404, wenn er nicht existiert).
export async function DELETE(request: NextRequest) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!(await readShare(id))) {
    return NextResponse.json({ ok: false, error: 'Link nicht gefunden (oder ID ungültig).' }, { status: 404 });
  }
  const removed = await deleteShare(id);
  if (!removed) {
    return NextResponse.json({ ok: false, error: 'Löschen fehlgeschlagen.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id });
}
