// Text-Extraktion für den Podcast-Modus – Browser-only.
// epub.js und pdfjs-dist werden dynamisch importiert (gleiche Muster wie die
// Reader), damit diese Datei im Test-Build nur kompiliert, aber nie ausgeführt
// wird. Reine Textarbeit (Skript-Bau) liegt in podcast-script.ts und ist
// dort in node:test abgedeckt.

/** Data-URL in Bytes zerlegen (PDF.js erwartet Uint8Array, nicht Base64). */
function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1];
  if (!base64) throw new Error('Ungültige Datei (keine Data-URL)');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Data-URL als UTF-8-Text dekodieren (Muster aus text-reader.tsx). */
export function decodeDataUrlText(dataUrl: string): string {
  const base64 = dataUrl.split(',')[1];
  if (!base64) return dataUrl;
  const decoded = decodeURIComponent(
    atob(base64)
      .split('')
      .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
      .join(''),
  );
  return decoded;
}

/**
 * EPUB-Text extrahieren: spine-Abschnitte nacheinander laden und deren
 * Fließtext sammeln, bis das Zeichen-Limit erreicht ist.
 */
export async function extractEpubText(file: string | ArrayBuffer, charLimit = 6000): Promise<string> {
  const ePub = (await import('epubjs')).default;
  const book = ePub(file);
  try {
    await book.ready;
    // Die epubjs-Typen deklarieren die Spine-Items nicht – Laufzeit liefert sie.
    const items: any[] = (book.spine as any)?.items ?? [];
    const parts: string[] = [];
    let collected = 0;
    for (const item of items) {
      if (collected >= charLimit) break;
      const doc: any = await item.load(book.load.bind(book));
      const text: string = doc?.body?.textContent ?? doc?.documentElement?.textContent ?? '';
      const trimmed = text.replace(/\s+/g, ' ').trim();
      if (trimmed) {
        parts.push(trimmed);
        collected += trimmed.length;
      }
    }
    return parts.join(' ').slice(0, charLimit).trim();
  } finally {
    await (book.destroy as any)?.();
  }
}

/**
 * PDF-Text extrahieren: Seiten nacheinander über PDF.js auslesen, bis das
 * Seiten- oder Zeichen-Limit erreicht ist (große PDFs bleiben so schnell).
 */
export async function extractPdfText(file: string, charLimit = 6000, pageLimit = 30): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs';
  const data = file.startsWith('data:') ? dataUrlToBytes(file) : file;
  const pdf = await pdfjs.getDocument({ data }).promise;
  const parts: string[] = [];
  const lastPage = Math.min(pdf.numPages, pageLimit);
  try {
    for (let pageNumber = 1; pageNumber <= lastPage; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map((item: any) => item.str ?? '').join(' ').replace(/\s+/g, ' ').trim();
      if (text) parts.push(text);
      if (parts.join(' ').length >= charLimit) break;
    }
  } finally {
    await pdf.cleanup();
  }
  return parts.join('\n\n').slice(0, charLimit).trim();
}
