// Server-seitiger Datei-Speicher für Teilen-Links (`share-data/`, eine JSON
// pro Link). Wird von /api/share und der öffentlichen Seite /s/[id] benutzt –
// bewusst dieselbe simple Ablage wie beim Sync-Server.

import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { sanitizeShareId } from './share-protocol';

export interface StoredShare {
  id: string;
  payload: unknown;
  createdAt: number;
  expiresAt: number;
}

const DATA_DIR = process.env.SHARE_DATA_DIR || path.join(process.cwd(), 'share-data');

function filePathFor(id: string): string | null {
  const safe = sanitizeShareId(id);
  return safe ? path.join(DATA_DIR, `${safe}.json`) : null;
}

/** Link lesen; bei fehlender oder beschädigter Datei ehrlich null. */
export async function readShare(id: string): Promise<StoredShare | null> {
  const file = filePathFor(id);
  if (!file) return null;
  try {
    const raw = await readFile(file, 'utf8');
    const parsed = JSON.parse(raw) as StoredShare;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.createdAt === 'number' &&
      typeof parsed.expiresAt === 'number' &&
      parsed.payload !== undefined
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/** Atomar schreiben (tmp + rename), damit kein halber Link entstehen kann. */
export async function writeShare(entry: StoredShare): Promise<void> {
  const file = filePathFor(entry.id);
  if (!file) throw new Error('Ungültige Share-ID');
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${file}.tmp-${Date.now()}`;
  await writeFile(tmp, JSON.stringify(entry), 'utf8');
  await rename(tmp, file);
}

/** Link löschen; true, wenn etwas gelöscht wurde. */
export async function deleteShare(id: string): Promise<boolean> {
  const file = filePathFor(id);
  if (!file) return false;
  try {
    await unlink(file);
    return true;
  } catch {
    return false;
  }
}
