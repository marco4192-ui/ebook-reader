import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildWebhookPayload, validateEmailAddress, MAX_DIGEST_EMAIL_BYTES } from '../src/lib/digest/digest-email';

describe('Digest-E-Mail: Adress-Validierung', () => {
  it('akzeptiert plausible Adressen (getrimmt)', () => {
    assert.equal(validateEmailAddress(' leser@example.com '), 'leser@example.com');
    assert.equal(validateEmailAddress('a.b-c@sub.example.org'), 'a.b-c@sub.example.org');
  });

  it('lehnt Müll ab', () => {
    assert.equal(validateEmailAddress('kein-at'), null);
    assert.equal(validateEmailAddress('a@b'), null); // keine TLD
    assert.equal(validateEmailAddress('@example.com'), null);
    assert.equal(validateEmailAddress('a b@example.com'), null);
    assert.equal(validateEmailAddress(''), null);
    assert.equal(validateEmailAddress(null), null);
    assert.equal(validateEmailAddress(42), null);
  });
});

describe('Digest-E-Mail: Webhook-Payload', () => {
  it('baut vollständigen Payload mit Zeitstempel', () => {
    const result = buildWebhookPayload('leser@example.com', 'Wochen-Digest', '# Digest\n\n42 Minuten');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.payload.to, 'leser@example.com');
      assert.equal(result.payload.subject, 'Wochen-Digest');
      assert.equal(result.payload.markdown, '# Digest\n\n42 Minuten');
      assert.equal(typeof result.payload.sentAt, 'number');
    }
  });

  it('lehnt fehlende/ungültige Empfänger, Betreff und leeren Markdown ab', () => {
    assert.equal(buildWebhookPayload('kaputt', 'Betreff', 'x').ok, false);
    assert.equal(buildWebhookPayload('leser@example.com', '', 'x').ok, false);
    assert.equal(buildWebhookPayload('leser@example.com', 'Betreff', '').ok, false);
    assert.equal(buildWebhookPayload(null, 'Betreff', 'x').ok, false);
  });

  it('kürzt überlange Betreffs und lehnt übergroßen Markdown ab (Grenze als Parameter)', () => {
    const longSubject = buildWebhookPayload('leser@example.com', `S`.repeat(300), 'x');
    assert.equal(longSubject.ok, true);
    if (longSubject.ok) assert.equal(longSubject.payload.subject.length, 200);

    const tooBig = buildWebhookPayload('leser@example.com', 'B', `M`.repeat(2048), 1024);
    assert.equal(tooBig.ok, false);
    assert.equal(tooBig.ok && true, false);

    const justRight = buildWebhookPayload('leser@example.com', 'B', `M`.repeat(1024), 1024);
    assert.equal(justRight.ok, true);
    assert.equal(MAX_DIGEST_EMAIL_BYTES, 100 * 1024);
  });
});
