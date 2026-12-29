import { NextRequest, NextResponse } from 'next/server';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { sanitizeDeviceName, validateSnapshot } from '@/lib/sync/sync-protocol';

// Selbst-gehosteter Sync-Server („Cloud-Sync“ ohne Cloud-Drittanbieter):
// speichert genau EIN vollständiges JSON-Backup (Push) und gibt es auf
// Anfrage zurück (Pull). Bewusst ehrlich und simpel:
// - kein Merge, kein Account, kein Cloud-Provider
// - beide Richtungen ersetzen den jeweils anderen Stand vollständig
// - optional per SYNC_TOKEN geschützt (siehe README, Abschnitt Umgebungsvariablen)

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface StoredSnapshot {
  snapshot: unknown;
  updatedAt: number;
  updatedBy: string;
}

const DATA_DIR = process.env.SYNC_DATA_DIR || path.join(process.cwd(), 'sync-data');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'snapshot.json');
const SYNC_TOKEN = process.env.SYNC_TOKEN || '';

function tokenFrom(request: NextRequest): string {
  const headerToken = request.headers.get('x-sync-token');
  if (headerToken) return headerToken;
  const authHeader = request.headers.get('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) return authHeader.slice(7).trim();
  return '';
}

function isAuthorized(request: NextRequest): boolean {
  if (!SYNC_TOKEN) return true; // kein Token konfiguriert → offener Betrieb (siehe Warnung in der Antwort)
  const given = tokenFrom(request);
  if (given.length !== SYNC_TOKEN.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) diff |= given.charCodeAt(i) ^ SYNC_TOKEN.charCodeAt(i);
  return diff === 0;
}

/** Backup lesen; bei fehlender oder defekter Datei ehrlich null liefern. */
async function readStore(): Promise<StoredSnapshot | null> {
  try {
    const raw = await readFile(SNAPSHOT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredSnapshot;
    if (typeof parsed.updatedAt === 'number' && typeof parsed.updatedBy === 'string' && parsed.snapshot !== undefined) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/** Atomar schreiben (tmp + rename), damit kein halbes Backup entstehen kann. */
async function writeStore(entry: StoredSnapshot): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${SNAPSHOT_FILE}.tmp-${Date.now()}`;
  await writeFile(tmp, JSON.stringify(entry), 'utf8');
  await rename(tmp, SNAPSHOT_FILE);
}

function unauthorized(): NextResponse {
  return NextResponse.json({ error: 'Sync-Token falsch oder fehlt.' }, { status: 401 });
}

// GET: Metadaten des Server-Backups (bewusst ohne Snapshot-Inhalt).
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return unauthorized();

  const stored = await readStore();
  if (stored) {
    const validation = validateSnapshot(stored.snapshot);
    if (validation.ok) {
      return NextResponse.json({
        available: true,
        updatedAt: stored.updatedAt,
        updatedBy: stored.updatedBy,
        counts: validation.counts,
        auth: SYNC_TOKEN ? ('token' as const) : ('off' as const),
      });
    }
  }
  return NextResponse.json({
    available: false,
    auth: SYNC_TOKEN ? ('token' as const) : ('off' as const),
    ...(SYNC_TOKEN
      ? {}
      : { warning: 'Kein SYNC_TOKEN gesetzt – der Sync-Server ist ungeschützt. Nur lokal oder im privaten Netzwerk betreiben.' }),
  });
}

// POST: push (Backup ersetzen) oder pull (Backup zurückholen).
export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ungültiger Request-Body.' }, { status: 400 });
  }
  const action = (body as { action?: unknown })?.action;

  if (action === 'pull') {
    const stored = await readStore();
    if (!stored) {
      return NextResponse.json({ ok: false, error: 'Kein Backup auf dem Server vorhanden.' }, { status: 404 });
    }
    const validation = validateSnapshot(stored.snapshot);
    if (!validation.ok) {
      return NextResponse.json({ ok: false, error: `Server-Backup ist beschädigt: ${validation.error}` }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      snapshot: stored.snapshot,
      updatedAt: stored.updatedAt,
      updatedBy: stored.updatedBy,
    });
  }

  if (action === 'push') {
    const pushBody = body as { snapshot?: unknown; deviceName?: unknown };
    const validation = validateSnapshot(pushBody.snapshot);
    if (!validation.ok) {
      return NextResponse.json({ ok: false, error: validation.error }, { status: 400 });
    }
    const entry: StoredSnapshot = {
      snapshot: pushBody.snapshot,
      updatedAt: Date.now(),
      updatedBy: sanitizeDeviceName(pushBody.deviceName),
    };
    await writeStore(entry);
    return NextResponse.json({
      ok: true,
      updatedAt: entry.updatedAt,
      updatedBy: entry.updatedBy,
      counts: validation.counts,
    });
  }

  return NextResponse.json({ error: 'Unbekannte action – erwartet: push oder pull.' }, { status: 400 });
}
