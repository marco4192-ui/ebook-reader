import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { isExpired, validateSharePayload, type SharePayload } from '@/lib/share/share-protocol';
import { deleteShare, readShare } from '@/lib/share/share-store';

// Öffentliche Teilen-Ansicht: Buchinfo + geteilte Markierungen und Notizen,
// erzeugt über /api/share. Nach Ablauf (expiresAt) wird der Link beim ersten
// Zugriff gelöscht und die Seite 404.
//
// force-dynamic: jeder Aufruf frisch gerendert – Ablauf und „Link löschen“
// müssen sofort wirken, nicht aus einem Route-Cache kommen. Im statischen
// Export (GitHub Pages) entfernt scripts/build-static.sh /s komplett:
// Teilen-Links brauchen die Server-Variante.

export const dynamic = 'force-dynamic';

interface LoadedShare {
  expiresAt: number;
  createdAt: number;
  payload: SharePayload;
}

async function loadShare(id: string): Promise<LoadedShare | null> {
  const stored = await readShare(id);
  if (!stored) return null;
  if (isExpired(stored.expiresAt, Date.now())) {
    await deleteShare(stored.id); // abgelaufen → ehrlich aufräumen
    return null;
  }
  const validation = validateSharePayload(stored.payload);
  if (!validation.ok) return null;
  return {
    expiresAt: stored.expiresAt,
    createdAt: stored.createdAt,
    payload: stored.payload as SharePayload,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadShare(id);
  if (!loaded) return { title: 'Link nicht gefunden' };
  const { book } = loaded.payload;
  return {
    title: `${book.title}${book.author ? ` – ${book.author}` : ''}`,
    description: `Geteilte Markierungen und Notizen zu „${book.title}“ aus eBook Reader Pro`,
  };
}

const HIGHLIGHT_BORDER: Record<string, string> = {
  yellow: 'border-yellow-400',
  green: 'border-green-500',
  blue: 'border-blue-500',
  pink: 'border-pink-500',
  purple: 'border-purple-500',
};

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
}

export default async function SharedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadShare(id);
  if (!loaded) notFound();

  const { payload, createdAt, expiresAt } = loaded;
  const { book, highlights, notes } = payload;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-8">
        {/* Buch */}
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold leading-tight">{book.title}</h1>
          {book.author && <p className="text-muted-foreground">{book.author}</p>}
          <div className="flex items-center gap-2 text-sm text-muted-foreground pt-1">
            {book.format && <span className="px-2 py-0.5 rounded-full bg-muted font-medium text-xs uppercase">{book.format}</span>}
            {typeof book.progress === 'number' && <span>{book.progress}% gelesen</span>}
          </div>
        </header>

        {/* Markierungen */}
        {highlights.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Markierungen ({highlights.length})
            </h2>
            <div className="space-y-3">
              {highlights.map((highlight, index) => (
                <blockquote
                  key={index}
                  className={`border-l-4 pl-4 pr-2 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
                    highlight.color ? (HIGHLIGHT_BORDER[highlight.color] || 'border-border') : 'border-border'
                  }`}
                >
                  <p>{highlight.text}</p>
                  {highlight.note && <p className="mt-2 text-xs text-muted-foreground italic">{highlight.note}</p>}
                  {typeof highlight.page === 'number' && (
                    <p className="mt-1 text-xs text-muted-foreground">S. {highlight.page}</p>
                  )}
                </blockquote>
              ))}
            </div>
          </section>
        )}

        {/* Notizen */}
        {notes.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Notizen ({notes.length})
            </h2>
            <div className="space-y-3">
              {notes.map((note, index) => (
                <article key={index} className="rounded-lg border p-4 space-y-2">
                  <h3 className="font-medium text-sm">{note.title}</h3>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{note.content}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="border-t pt-4 space-y-1 text-xs text-muted-foreground">
          <p>
            Erstellt {formatDate(createdAt)} · läuft ab am {formatDate(expiresAt)} – danach ist diese Seite weg.
          </p>
          <p>
            Geteilt aus eBook Reader Pro. Diese Seite enthält genau die oben gezeigten Inhalte – keine Bibliothek, keine
            Account-Daten.
          </p>
        </footer>
      </div>
    </main>
  );
}
