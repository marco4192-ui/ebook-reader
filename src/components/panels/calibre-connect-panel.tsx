'use client';

import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle, Database, Download, Link2, RefreshCw, Search, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useBookStore } from '@/lib/book-store';
import { toast } from 'sonner';
import { FutureFeatureNotice } from '@/components/future-feature-notice';
import { pickImportFormat, type CalibreBook } from '@/lib/calibre/calibre-protocol';

const SERVER_STORAGE_KEY = 'calibre-server-url';

interface ListResponse {
  ok: boolean;
  server?: string;
  total?: number;
  skipped?: number;
  truncated?: boolean;
  note?: string;
  books?: CalibreBook[];
  error?: string;
}

export const CalibreConnectPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { addBook } = useBookStore();
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const [serverUrl, setServerUrl] = useState('');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [calibreBooks, setCalibreBooks] = useState<CalibreBook[]>([]);
  const [search, setSearch] = useState('');
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ total: number; skipped: number; truncated: boolean } | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      try {
        const stored = localStorage.getItem(SERVER_STORAGE_KEY);
        if (stored) setServerUrl(stored);
      } catch {
        // localStorage nicht verfügbar – Feld bleibt leer
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      localStorage.setItem(SERVER_STORAGE_KEY, serverUrl);
    } catch {
      // Speichern optional – Session-Wert genügt
    }
    try {
      const res = await fetch(`/api/calibre?action=list&url=${encodeURIComponent(serverUrl)}`);
      const data = (await res.json()) as ListResponse;
      if (!data.ok) {
        setConnected(false);
        setError(data.error ?? `Server antwortet ${res.status}`);
        toast.error('Calibre-Verbindung fehlgeschlagen.');
        return;
      }
      setCalibreBooks(data.books || []);
      setMeta({ total: data.total || 0, skipped: data.skipped || 0, truncated: data.truncated || false });
      setConnected(true);
      toast.success(`${data.books?.length ?? 0} Bücher aus Calibre geladen.`);
      if (data.note) toast.info(data.note);
    } catch {
      setConnected(false);
      setError('Verbindung über den Reader-Server fehlgeschlagen.');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    setConnected(false);
    setCalibreBooks([]);
    setMeta(null);
    setSearch('');
  };

  const proxyFileUrl = (path: string) =>
    `/api/calibre?action=file&url=${encodeURIComponent(serverUrl)}&path=${encodeURIComponent(path)}`;

  const importBook = async (book: CalibreBook) => {
    const format = pickImportFormat(book.formats);
    if (!format) return;
    setImportingId(book.id);
    try {
      const res = await fetch(proxyFileUrl(`/get/${format}/${book.id}`));
      if (!res.ok) {
        toast.error(`Download von „${book.title}“ fehlgeschlagen.`);
        return;
      }
      const buffer = await res.arrayBuffer();
      const base64 = arrayBufferToBase64(buffer);
      const mime = format === 'pdf' ? 'application/pdf' : 'application/octet-stream';
      const dataUrl = `data:${mime};base64,${base64}`;
      addBook({
        title: book.title,
        author: book.author || 'Unbekannt',
        format,
        file: dataUrl,
        fileSize: buffer.byteLength,
      });
      toast.success(`„${book.title}“ wurde zur Bibliothek hinzugefügt.`);
    } catch {
      toast.error(`Import von „${book.title}“ fehlgeschlagen.`);
    } finally {
      setImportingId(null);
    }
  };

  const visibleBooks = search.trim()
    ? calibreBooks.filter(
        (book) =>
          book.title.toLowerCase().includes(search.trim().toLowerCase()) ||
          book.author.toLowerCase().includes(search.trim().toLowerCase())
      )
    : calibreBooks;

  if (isStaticBuild) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="h-[70vh]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Database className="w-5 h-5 text-orange-500" />
              Calibre-Sync
            </SheetTitle>
          </SheetHeader>
          <FutureFeatureNotice
            title="Nur in der Server-Variante verfügbar"
            description="Die Calibre-Anbindung braucht die API-Route /api/calibre als Proxy (CORS) – im statischen Build (GitHub Pages/Capacitor) gibt es keinen Server. Bibliothek und der Gutenberg-Import über die anderen Panels funktionieren weiterhin."
          />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[70vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Database className="w-5 h-5 text-orange-500" />
            Calibre-Sync
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {!connected ? (
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <Database className="w-8 h-8 text-orange-500" />
                  <div>
                    <h4 className="font-medium">Calibre Content Server</h4>
                    <p className="text-sm text-muted-foreground">Verbinden Sie Ihre eigene Calibre-Bibliothek</p>
                  </div>
                </div>
                <Input
                  placeholder="http://192.168.1.20:8080"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleConnect();
                  }}
                />
                {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
                <Button onClick={handleConnect} disabled={connecting || !serverUrl.trim()} className="w-full">
                  {connecting ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
                  {connecting ? 'Verbinde …' : 'Verbinden'}
                </Button>
                <p className="text-xs text-muted-foreground">
                  In Calibre: „Starte Content Server“ aktivieren (Freigabe über das Netzwerk). Der Reader-Server ruft die
                  Bibliothek als Proxy ab – der Browser braucht keinen direkten Zugriff.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                  <span className="text-sm font-medium truncate">
                    Verbunden · {calibreBooks.length} Bücher{meta?.truncated ? ' (gekürzt)' : ''}
                    {meta && meta.skipped > 0 ? ` · ${meta.skipped} übersprungen` : ''}
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={handleDisconnect}>
                  Trennen
                </Button>
              </div>

              <div className="flex gap-2">
                <Input
                  placeholder="Titel oder Autor suchen …"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="flex-1"
                />
                <Button variant="outline" size="icon" onClick={() => setSearch('')} disabled={!search}>
                  <Search className="w-4 h-4" />
                </Button>
              </div>

              <ScrollArea className="h-[280px]">
                <div className="space-y-2">
                  {visibleBooks.map((book) => {
                    const importFormat = pickImportFormat(book.formats);
                    const busy = importingId === book.id;
                    return (
                      <Card key={book.id}>
                        <CardContent className="p-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {book.coverPath ? (
                              <img
                                src={proxyFileUrl(book.coverPath)}
                                alt=""
                                className="w-8 h-11 object-cover rounded shrink-0 bg-muted"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.visibility = 'hidden';
                                }}
                              />
                            ) : (
                              <BookOpen className="w-6 h-6 text-muted-foreground shrink-0" />
                            )}
                            <div className="min-w-0">
                              <h4 className="font-medium text-sm truncate">{book.title}</h4>
                              <p className="text-xs text-muted-foreground truncate">
                                {book.author || 'Unbekannter Autor'}
                                {book.formats.length > 0 ? ` · ${book.formats.join(', ')}` : ' · ohne Datei'}
                              </p>
                            </div>
                          </div>
                          {importFormat ? (
                            <Button size="sm" variant="outline" onClick={() => void importBook(book)} disabled={busy}>
                              {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                            </Button>
                          ) : (
                            <Badge variant="secondary" className="text-xs shrink-0">
                              Format nicht lesbar
                            </Badge>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                  {visibleBooks.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      Keine Bücher gefunden{search ? ' – anderen Suchbegriff versuchen' : ''}.
                    </p>
                  )}
                </div>
              </ScrollArea>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="text-sm text-muted-foreground">
                      <p className="font-medium text-foreground mb-1">Wie der Import funktioniert</p>
                      <p>
                        Der Reader-Server ruft die Bibliothek über den Calibre-Content-Server ab (Proxy, CORS umgangen)
                        und lädt beim Import die Buchdatei in Ihrem Format (EPUB bevorzugt) in die lokale Bibliothek –
                        als eigene Kopie, danach unabhängig von Calibre. Server mit Passwortschutz werden noch nicht
                        unterstützt (Fehlermeldung erscheint ehrlich).
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
