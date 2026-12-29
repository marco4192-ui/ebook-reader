// Gemeinsames Protokoll für den selbst-gehosteten Sync-Server (`/api/sync`).
//
// Bewusst frei von Node-/React-Abhängigkeiten, damit Validierung und
// Empfehlungslogik in node:test abgedeckt werden können. Der Server prüft
// mit derselben Funktion, die der Client zum Vorab-Check nutzen könnte.

export const MAX_SNAPSHOT_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_DEVICE_NAME_LENGTH = 40;

export interface SnapshotCounts {
  books: number;
  bookmarks: number;
  highlights: number;
  notes: number;
}

export type SnapshotValidation =
  | { ok: true; counts: SnapshotCounts }
  | { ok: false; error: string };

/** Prüft, dass ein Snapshot dem Format des Store-Exports entspricht (v. a. books-Array mit Titeln). */
export function validateSnapshot(data: unknown, maxBytes: number = MAX_SNAPSHOT_BYTES): SnapshotValidation {
  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'Snapshot ist kein Objekt' };
  }
  const snapshot = data as Record<string, unknown>;
  if (!Array.isArray(snapshot.books)) {
    return { ok: false, error: 'Snapshot enthält kein books-Array' };
  }
  for (const book of snapshot.books) {
    if (typeof book !== 'object' || book === null) {
      return { ok: false, error: 'Buch-Eintrag ist kein Objekt' };
    }
    const title = (book as { title?: unknown }).title;
    if (typeof title !== 'string' || title.length === 0) {
      return { ok: false, error: 'Buch-Eintrag ohne Titel' };
    }
  }
  const serialized = JSON.stringify(data);
  if (serialized.length > maxBytes) {
    return { ok: false, error: `Snapshot zu groß (${Math.round(serialized.length / 1024)} KB > ${Math.round(maxBytes / 1024)} KB)` };
  }
  const count = (key: string): number => (Array.isArray(snapshot[key]) ? (snapshot[key] as unknown[]).length : 0);
  return {
    ok: true,
    counts: {
      books: snapshot.books.length,
      bookmarks: count('bookmarks'),
      highlights: count('highlights'),
      notes: count('notes'),
    },
  };
}

/** Kürzt und säubert den Gerätename, der im Server-Backup landet. */
export function sanitizeDeviceName(name: unknown): string {
  if (typeof name !== 'string') return 'Unbekanntes Gerät';
  const trimmed = name.trim().slice(0, MAX_DEVICE_NAME_LENGTH).trim();
  return trimmed.length > 0 ? trimmed : 'Unbekanntes Gerät';
}

export interface DirectionHintInput {
  hasRemote: boolean;
  remoteUpdatedAt?: number;
  lastSyncAt?: number;
}

export type DirectionHint = { hint: 'push' | 'pull'; reason: string };

/**
 * Ehrliche Empfehlung für die Sync-Richtung – ohne Merge gibt es kein
 * „automatisch richtig“, nur eine begründete Empfehlung:
 * - Server leer → erstes Backup hochladen (push)
 * - Server hat Daten, aber dieses Gerät hat noch nie abgeglichen → pull
 * - Server neuer als der letzte Abgleich → pull prüfen
 * - sonst (Server unverändert/älter) → lokalen Stand hochladen (push)
 */
export function directionHint(input: DirectionHintInput): DirectionHint {
  if (!input.hasRemote) {
    return { hint: 'push', reason: 'Der Server hat noch kein Backup – erstes Hochladen empfohlen.' };
  }
  const { remoteUpdatedAt, lastSyncAt } = input;
  if (typeof lastSyncAt !== 'number') {
    return { hint: 'pull', reason: 'Dieses Gerät hat noch nie abgeglichen – Herunterladen empfohlen.' };
  }
  if (typeof remoteUpdatedAt !== 'number' || remoteUpdatedAt <= lastSyncAt) {
    return { hint: 'push', reason: 'Server unverändert seit dem letzten Abgleich – lokalen Stand hochladen.' };
  }
  return { hint: 'pull', reason: 'Der Server hat neuere Daten als der letzte Abgleich – Herunterladen prüfen.' };
}

// --------------------------------------------------------------------------
// Geräte-Einstellungen (localStorage, nur im Browser verfügbar).
// --------------------------------------------------------------------------

const STORAGE_TOKEN_KEY = 'sync-token';
const STORAGE_DEVICE_KEY = 'sync-device-name';

export function getSyncToken(): string {
  try {
    return localStorage.getItem(STORAGE_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveSyncToken(token: string): void {
  try {
    localStorage.setItem(STORAGE_TOKEN_KEY, token);
  } catch {
    // localStorage nicht verfügbar (z. B. private Modus) – Token bleibt nur in der Session.
  }
}

export function getSyncDeviceName(): string {
  try {
    return sanitizeDeviceName(localStorage.getItem(STORAGE_DEVICE_KEY));
  } catch {
    return sanitizeDeviceName(undefined);
  }
}

export function saveSyncDeviceName(name: string): void {
  try {
    localStorage.setItem(STORAGE_DEVICE_KEY, name);
  } catch {
    // wie oben: stillschweigend ignorieren, UI zeigt den Session-Wert.
  }
}
