// Payload-Bau für /api/digest-email.
//
// Der Digest wird nicht selbst per SMTP verschickt (kein Mail-Server im
// Reader), sondern an einen konfigurierbaren Webhook (n8n/Zapier/Make oder
// einen eigenen Mail-Relay) gepostet – reine, testbare Logik.

export const MAX_DIGEST_EMAIL_BYTES = 100 * 1024; // 100 KB Markdown

export interface DigestEmailPayload {
  to: string;
  subject: string;
  markdown: string;
  sentAt: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Prüft die Empfänger-Adresse (einfach, ehrlich – keine Vollständigkeit-Show). */
export function validateEmailAddress(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) return null;
  return trimmed;
}

/** Baut und prüft den Webhook-Payload; Grenze als Parameter für Tests. */
export function buildWebhookPayload(
  to: unknown,
  subject: unknown,
  markdown: unknown,
  maxBytes: number = MAX_DIGEST_EMAIL_BYTES
): { ok: true; payload: DigestEmailPayload } | { ok: false; error: string } {
  const recipient = validateEmailAddress(to);
  if (!recipient) return { ok: false, error: 'Empfänger-Adresse fehlt oder ist ungültig.' };
  if (typeof subject !== 'string' || subject.trim().length === 0) {
    return { ok: false, error: 'Betreff fehlt.' };
  }
  if (typeof markdown !== 'string' || markdown.trim().length === 0) {
    return { ok: false, error: 'Markdown-Inhalt fehlt.' };
  }
  if (markdown.length > maxBytes) {
    return { ok: false, error: `Digest zu groß (${Math.round(markdown.length / 1024)} KB > ${Math.round(maxBytes / 1024)} KB)` };
  }
  return {
    ok: true,
    payload: {
      to: recipient,
      subject: subject.slice(0, 200),
      markdown,
      sentAt: Date.now(),
    },
  };
}
