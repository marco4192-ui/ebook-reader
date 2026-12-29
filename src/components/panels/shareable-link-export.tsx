'use client';

import { useState } from 'react';
import { BookIcon, Link2, Copy, Share2, Check, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { type Book } from '@/lib/book-store';
import { useBookStore } from '@/lib/book-store';
import { toast } from 'sonner';
import { FutureFeatureNotice } from '@/components/future-feature-notice';
import { buildSharePayload } from '@/lib/share/share-protocol';

interface ShareCreated {
  url: string;
  id: string;
  expiresAt: number;
}

export const ShareableLinkExport = ({ book, open, onOpenChange }: { book: Book; open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { getHighlights, getNotes } = useBookStore();
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const [copied, setCopied] = useState(false);
  const [expiryHours, setExpiryHours] = useState(24);
  const [includeHighlights, setIncludeHighlights] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [creating, setCreating] = useState(false);
  const [share, setShare] = useState<ShareCreated | null>(null);

  const createLink = async () => {
    setCreating(true);
    try {
      const payload = buildSharePayload(
        book,
        includeHighlights ? getHighlights(book.id) : [],
        includeNotes ? getNotes(book.id) : []
      );
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payload, expiresInHours: expiryHours }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: string; path?: string; expiresAt?: number; error?: string };
      if (!res.ok || !data.ok || !data.id || !data.path || typeof data.expiresAt !== 'number') {
        toast.error(`Link konnte nicht erstellt werden: ${data.error ?? `Server antwortet ${res.status}`}`);
        return;
      }
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      setShare({ url: `${origin}${data.path}`, id: data.id, expiresAt: data.expiresAt });
      toast.success('Teilen-Link erstellt – öffentlich abrufbar bis zum Ablaufdatum.');
    } catch {
      toast.error('Teilen-Link konnte nicht erstellt werden – Server erreichbar?');
    } finally {
      setCreating(false);
    }
  };

  const deleteLink = async () => {
    if (!share) return;
    try {
      const res = await fetch(`/api/share?id=${encodeURIComponent(share.id)}`, { method: 'DELETE' });
      if (!res.ok) {
        toast.error('Löschen fehlgeschlagen – Link bleibt aktiv.');
        return;
      }
      setShare(null);
      toast.info('Teilen-Link gelöscht.');
    } catch {
      toast.error('Löschen fehlgeschlagen – Server erreichbar?');
    }
  };

  const copyLink = () => {
    if (!share) return;
    navigator.clipboard.writeText(share.url);
    setCopied(true);
    toast.success('Link kopiert.');
    setTimeout(() => setCopied(false), 2000);
  };

  const shareNative = async () => {
    if (!share) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: book.title,
          text: `Schau dir "${book.title}" an${book.author ? ` von ${book.author}` : ''}`,
          url: share.url,
        });
      } catch {
        // User cancelled or error
      }
    } else {
      copyLink();
    }
  };

  const formatExpiry = (timestamp: number) =>
    new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));

  if (isStaticBuild) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="h-[60vh]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Link2 className="w-5 h-5 text-primary" />
              Teilen-Link erstellen
            </SheetTitle>
          </SheetHeader>
          <FutureFeatureNotice
            title="Nur in der Server-Variante verfügbar"
            description="Teilen-Links brauchen die API-Route /api/share und die öffentliche Seite /s/[id] – im statischen Build (GitHub Pages/Capacitor) gibt es keinen Server. Web-Share und der Markdown-Export über die anderen Panels funktionieren weiterhin."
          />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[60vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-primary" />
            Teilen-Link erstellen
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {/* Book Info */}
          <Card>
            <CardContent className="p-4 flex gap-4">
              <div className="w-12 h-16 rounded bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 flex items-center justify-center shrink-0">
                <BookIcon className="w-6 h-6 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium truncate">{book.title}</h3>
                {book.author && <p className="text-sm text-muted-foreground">{book.author}</p>}
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="secondary" className="text-xs">{book.format.toUpperCase()}</Badge>
                  <span className="text-xs text-muted-foreground">{Math.round(book.progress)}% gelesen</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Inhalt des Links */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Im Link enthalten</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={includeHighlights ? 'default' : 'outline'}
                size="sm"
                onClick={() => setIncludeHighlights(!includeHighlights)}
              >
                {includeHighlights ? 'Mit' : 'Ohne'} Markierungen ({getHighlights(book.id).length})
              </Button>
              <Button
                variant={includeNotes ? 'default' : 'outline'}
                size="sm"
                onClick={() => setIncludeNotes(!includeNotes)}
              >
                {includeNotes ? 'Mit' : 'Ohne'} Notizen ({getNotes(book.id).length})
              </Button>
            </div>
          </div>

          {/* Expiry Selection */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Link gültig für</Label>
            <div className="flex gap-2">
              {[1, 24, 168].map((hours) => (
                <Button
                  key={hours}
                  variant={expiryHours === hours ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setExpiryHours(hours)}
                  className="flex-1"
                >
                  {hours === 1 ? '1 Stunde' : hours === 24 ? '1 Tag' : '1 Woche'}
                </Button>
              ))}
            </div>
          </div>

          {/* Aktionen */}
          {!share ? (
            <Button onClick={createLink} disabled={creating} className="w-full">
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Erstellt …
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 mr-2" />
                  Teilen-Link erstellen
                </>
              )}
            </Button>
          ) : (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Teilen-Link (läuft ab am {formatExpiry(share.expiresAt)})</Label>
              <div className="flex gap-2">
                <Input value={share.url} readOnly className="flex-1 text-sm" />
                <Button onClick={copyLink} variant="outline" size="icon">
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <div className="flex gap-3">
                <Button onClick={shareNative} className="flex-1">
                  <Share2 className="w-4 h-4 mr-2" />
                  Teilen
                </Button>
                <Button onClick={deleteLink} variant="outline" className="flex-1">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Link löschen
                </Button>
              </div>
            </div>
          )}

          {/* Ehrlicher Hinweis */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p className="font-medium text-foreground mb-1">Was der Link zeigt</p>
                  <p>
                    Die öffentliche Seite unter <code>/s/…</code> zeigt Buchinfo{includeHighlights ? ', Markierungen' : ''}
                    {includeNotes ? ' und Notizen' : ''} – nichts anderes, keine Bibliothek. Nach dem Ablaufdatum ist
                    die Seite weg; „Link löschen“ entfernt sie sofort. Der Link wird auf Ihrem eigenen Server
                    gespeichert (Verzeichnis <code>share-data</code>, über <code>SHARE_DATA_DIR</code> änderbar).
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
};
