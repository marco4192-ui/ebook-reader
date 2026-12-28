// Podcast-Modus: lokal berechnetes Hör-Skript aus Buchtext (kein KI-Server).
// Reine Funktionen ohne Browser-Abhängigkeit, damit sie in node:test abgedeckt
// werden können. Die Extraktion von EPUB/PDF-Dateien erfolgt separat in
// extract-text.ts (Browser-only, dynamische Imports).

export interface PodcastScriptInput {
  title: string;
  author?: string;
  text: string;
  /** Zeichen-Limit für den Text-Auszug (Standard 6000, ~20 Minuten Hörzeit). */
  limit?: number;
}

export interface PodcastScript {
  /** Komplettes Hör-Skript (Intro + Auszug + Outro), sprechbar via TTS. */
  script: string;
  /** true, wenn der Originaltext gekürzt wurde. */
  truncated: boolean;
  /** Wortanzahl des Skripts. */
  words: number;
  /** Geschätzte Hörzeit in Minuten (≈ 150 Wörter pro Minute). */
  estimatedMinutes: number;
}

/** Markdown-Syntax entfernen, damit die Sprachausgabe keinen Code liest. */
export function stripToPlain(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~]{1,3}([^*_~]+?)[*_~]{1,3}/g, '$1')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Baut ein ehrliches, lokal generiertes Podcast-Skript: kurzes Intro,
 * Text-Auszug des Buches und Info, ob es sich um eine Kürzung handelt.
 * Kein KI-Aufruf, kein Server – funktioniert identisch im Server- und im
 * statischen GitHub-Pages-Build.
 */
export function buildPodcastScript(input: PodcastScriptInput): PodcastScript {
  const limit = input.limit ?? 6000;
  const authorPart = input.author ? ` von ${input.author}` : '';
  const plain = stripToPlain(input.text);
  const excerpt = plain.slice(0, limit);
  const truncated = plain.length > limit;

  const intro = `Willkommen zur Hör-Fassung von „${input.title}“${authorPart}. Wir lesen dir jetzt den Anfang vor.`;
  const outro = truncated
    ? `Du hast den Anfang von „${input.title}“ gehört. Öffne das Buch im Reader, um weiterzulesen.`
    : `Das war „${input.title}“${authorPart} – vollständig vorgelesen.`;

  const script = `${intro} ${excerpt} ${outro}`.replace(/\s+/g, ' ').trim();
  const words = countWords(script);
  const estimatedMinutes = Math.max(1, Math.round(words / 150));

  return { script, truncated, words, estimatedMinutes };
}
