// Gemeinsames Protokoll für teilbare Lese-Einblicke (`/api/share` + `/s/[id]`).
//
// Bewusst frei von Node-/React-Abhängigkeiten, damit Validierung und Bau der
// Nutzdaten in node:test abgedeckt sind. `sanitizeShareId` ist die
// Sicherheitsgrenze gegen Pfad-Tricks: nur kleines Alphabet + feste Länge.

import type { Book, Highlight, Note } from '../book-store/types';

export const MAX_SHARE_BYTES = 256 * 1024; // 256 KB pro Link
export const SHARE_ID_LENGTH = 10;
export const SHARE_ID_PATTERN = /^[a-z0-9]{10}$/;
export const ALLOWED_EXPIRY_HOURS = [1, 24, 168] as const;

export interface SharedHighlight {
  text: string;
  color?: Highlight['color'];
  note?: string;
  page?: number;
  createdAt?: number;
}

export interface SharedNote {
  title: string;
  content: string;
  createdAt?: number;
}

export interface SharePayload {
  version: 1;
  book: {
    title: string;
    author?: string;
    format?: Book['format'];
    progress?: number;
  };
  highlights: SharedHighlight[];
  notes: SharedNote[];
}

export type ShareValidation =
  | { ok: true; counts: { highlights: number; notes: number } }
  | { ok: false; error: string };

/** Prüft die Form eines Teilen-Payloads; Grenze als Parameter für Tests. */
export function validateSharePayload(data: unknown, maxBytes: number = MAX_SHARE_BYTES): ShareValidation {
  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'Payload ist kein Objekt' };
  }
  const payload = data as { version?: unknown; book?: unknown; highlights?: unknown; notes?: unknown };
  if (payload.version !== 1) {
    return { ok: false, error: 'Unbekannte Payload-Version (erwartet: 1)' };
  }
  const book = payload.book;
  if (typeof book !== 'object' || book === null) {
    return { ok: false, error: 'Payload ohne Buch' };
  }
  if (typeof (book as { title?: unknown }).title !== 'string' || (book as { title: string }).title.length === 0) {
    return { ok: false, error: 'Buch ohne Titel' };
  }
  if (!Array.isArray(payload.highlights) || !Array.isArray(payload.notes)) {
    return { ok: false, error: 'highlights und notes müssen Arrays sein' };
  }
  for (const highlight of payload.highlights) {
    if (typeof highlight !== 'object' || highlight === null || typeof (highlight as { text?: unknown }).text !== 'string' || (highlight as { text: string }).text.length === 0) {
      return { ok: false, error: 'Markierung ohne Text' };
    }
  }
  for (const note of payload.notes) {
    if (typeof note !== 'object' || note === null) {
      return { ok: false, error: 'Notiz ist kein Objekt' };
    }
    const title = (note as { title?: unknown }).title;
    if (typeof title !== 'string' || title.length === 0) {
      return { ok: false, error: 'Notiz ohne Titel' };
    }
  }
  const serialized = JSON.stringify(data);
  if (serialized.length > maxBytes) {
    return { ok: false, error: `Payload zu groß (${Math.round(serialized.length / 1024)} KB > ${Math.round(maxBytes / 1024)} KB)` };
  }
  return { ok: true, counts: { highlights: payload.highlights.length, notes: payload.notes.length } };
}

/** Nur IDs mit exakt dem erlaubten Alphabet und Länge sind gültig (kein Pfad-Missbrauch). */
export function sanitizeShareId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return SHARE_ID_PATTERN.test(raw) ? raw : null;
}

/** Erlaubte Ablaufzeiten durchlassen, alles andere ehrlich auf 24 Std. fallen. */
export function clampExpiryHours(input: unknown): number {
  const value = typeof input === 'number' ? input : Number(input);
  if (!Number.isFinite(value)) return 24;
  return (ALLOWED_EXPIRY_HOURS as readonly number[]).includes(value) ? value : 24;
}

export function computeExpiry(createdAt: number, hours: number): number {
  return createdAt + hours * 60 * 60 * 1000;
}

export function isExpired(expiresAt: number, now: number): boolean {
  return expiresAt <= now;
}

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Zufällige, URL-sichere ID (crypto in Node und Browser identisch verfügbar). */
export function generateShareId(): string {
  const bytes = new Uint8Array(SHARE_ID_LENGTH);
  crypto.getRandomValues(bytes);
  let id = '';
  for (const byte of bytes) {
    id += ID_ALPHABET[byte % ID_ALPHABET.length];
  }
  return id;
}

/** Baut den ehrlichen Subset aus dem Store: Buchinfo + Markierungen + Notizen, ohne interne IDs. */
export function buildSharePayload(book: Book, highlights: Highlight[], notes: Note[]): SharePayload {
  return {
    version: 1,
    book: {
      title: book.title,
      author: book.author,
      format: book.format,
      progress: Math.round(book.progress),
    },
    highlights: highlights.map((highlight) => ({
      text: highlight.text,
      color: highlight.color,
      note: highlight.note,
      page: highlight.page,
      createdAt: highlight.createdAt,
    })),
    notes: notes.map((note) => ({
      title: note.title,
      content: note.content,
      createdAt: note.createdAt,
    })),
  };
}
