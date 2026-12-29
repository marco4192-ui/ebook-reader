import { NextRequest, NextResponse } from 'next/server';

import { buildWebhookPayload } from '@/lib/digest/digest-email';

// Digest-E-Mail: verschickt den Wochen-Digest nicht selbst (kein Mail-Server
// im Reader), sondern postet ihn an einen konfigurierbaren Webhook
// (DIGEST_EMAIL_WEBHOOK_URL – z. B. n8n, Zapier, Make oder eigener SMTP-Relay),
// der die Zustellung übernimmt. Ohne Webhook ehrliche 503-Antwort.

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const WEBHOOK_URL = process.env.DIGEST_EMAIL_WEBHOOK_URL || '';

function notConfigured(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      configured: false,
      error: 'E-Mail-Versand ist nicht konfiguriert: DIGEST_EMAIL_WEBHOOK_URL auf dem Server setzen (z. B. n8n/Zapier/Make-Webhook oder eigener Mail-Relay, der {to, subject, markdown} entgegennimmt).',
    },
    { status: 503 }
  );
}

// POST /api/digest-email {to, subject, markdown} → {ok, deliveredAt}
export async function POST(request: NextRequest) {
  if (!WEBHOOK_URL) return notConfigured();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Ungültiger Request-Body.' }, { status: 400 });
  }

  const { to, subject, markdown } = body as { to?: unknown; subject?: unknown; markdown?: unknown };
  const payload = buildWebhookPayload(to, subject, markdown);
  if (!payload.ok) {
    return NextResponse.json({ ok: false, error: payload.error }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(WEBHOOK_URL, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload.payload),
      });
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `Webhook antwortet mit ${res.status} – Konfiguration prüfen.` },
          { status: 502 }
        );
      }
    } finally {
      clearTimeout(timeout);
    }
    return NextResponse.json({ ok: true, deliveredAt: payload.payload.sentAt });
  } catch {
    return NextResponse.json({ ok: false, error: 'Webhook nicht erreichbar (Netzwerkfehler).' }, { status: 502 });
  }
}
