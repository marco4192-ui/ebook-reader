'use client';

import { useState, useEffect, useRef } from 'react';
import { arrayBufferToBase64 } from '@/lib/utils';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Download,
  Globe,
  RefreshCw,
  Filter,
  Grid,
  Languages,
  CheckCircle,
  HardDriveDownload
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useBookStore } from '@/lib/book-store';
import {
  bundledBookUrl,
  fetchGutenbergCatalog,
  loadBundledBookIds,
} from '@/lib/gutenberg';
import { toast } from 'sonner';

import { languageOptions } from '@/components/reader/translation-popup';

export const GutenbergPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const [books, setBooks] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['de', 'en']);
  // Suchbegriff, auf dem die angezeigte Liste basiert (das Suchfeld selbst
  // wird erst bei Enter/Button übernommen – Tippen löst keinen Ladezustand aus)
  const [activeSearch, setActiveSearch] = useState('');
  // Schlüssel der tatsächlich geladenen Liste; der Ladezustand wird
  // daraus abgeleitet (statt setLoading synchron im Effekt zu setzen)
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  // Zeigt an, ob gerade der gebündelte Offline-Katalog statt des Live-Katalogs
  // genutzt wird (gutendex.com blockiert/nicht erreichbar)
  const [offlineMode, setOfflineMode] = useState(false);
  const offlineToastShown = useRef(false);
  // IDs der Bücher, deren Datei im eigenen Bundle liegt (public/books/) –
  // nur im Deploy mit Bundling-Schritt gefüllt (GitHub Pages), sonst leer.
  const [bundledIds, setBundledIds] = useState<Set<number>>(() => new Set());
  const { addBook } = useBookStore();

  const listKey = (searchTerm: string, pageNum: number, languages: string[]) =>
    `${searchTerm}::${pageNum}::${languages.slice().sort().join(',')}`;
  const loading = open && loadedKey !== listKey(activeSearch, page, selectedLanguages);

  // Übernimmt Katalogdaten und setzt den Offline-Hinweis (Toast nur einmal)
  const applyCatalog = (data: Awaited<ReturnType<typeof fetchGutenbergCatalog>>) => {
    setBooks(data.books);
    setTotalCount(data.count);
    setOfflineMode(data.source === 'offline');
    if (data.source === 'offline' && !offlineToastShown.current) {
      offlineToastShown.current = true;
      toast.info('Live-Katalog nicht erreichbar – zeige den mitgelieferten Offline-Katalog.');
    }
  };

  const fetchBooks = async (searchTerm: string, pageNum: number, languages: string[]) => {
    try {
      // Server-Build: eigener Proxy (/api/gutenberg); statischer Build:
      // direkter Browser-Fetch gegen gutendex.com (CORS erlaubt) – schlägt das
      // fehl (z. B. Cloudflare-Block), liefert fetchGutenbergCatalog automatisch
      // den gebündelten Offline-Katalog aus public/gutenberg-catalog.json.
      const data = await fetchGutenbergCatalog({
        page: pageNum,
        languages: languages.join(','),
        search: searchTerm || undefined,
      });
      applyCatalog(data);
    } catch {
      toast.error('Fehler beim Laden der Bücher');
    }
    // alles erst NACH dem await: kein synchrones setState im Effekt
    setPage(pageNum);
    setActiveSearch(searchTerm);
    setLoadedKey(listKey(searchTerm, pageNum, languages));
  };

  // Beim Öffnen die erste Seite (ungefiltert) laden – Fetch direkt im Effekt,
  // alle setState-Aufrufe erst NACH dem await
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchGutenbergCatalog({
          page: 1,
          languages: selectedLanguages.join(','),
        });
        if (!cancelled) {
          applyCatalog(data);
          setPage(1);
          setActiveSearch('');
          setLoadedKey(listKey('', 1, selectedLanguages));
        }
      } catch {
        if (!cancelled) toast.error('Fehler beim Laden der Bücher');
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Gebündelte Buch-IDs laden (public/books/index.json) – markiert Bücher,
  // deren Download garantiert funktioniert (same-origin, auch offline).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    loadBundledBookIds().then((ids) => {
      if (!cancelled) setBundledIds(ids);
    });
    return () => { cancelled = true; };
  }, [open]);

  const handleSearch = () => {
    // Suchparameter im Event-Handler übernehmen -> Ladeindikator leuchtet sofort
    setPage(1);
    setActiveSearch(search);
    void fetchBooks(search, 1, selectedLanguages);
  };

  const toggleLanguage = (code: string) => {
    const nextLanguages = selectedLanguages.includes(code)
      ? selectedLanguages.filter(c => c !== code)
      : [...selectedLanguages, code];
    setSelectedLanguages(nextLanguages);
    // Sprachwechsel: zurück auf Seite 1 und neu laden – im Event-Handler statt im Effekt
    setPage(1);
    setActiveSearch(search);
    void fetchBooks(search, 1, nextLanguages);
  };

  /** fetch mit Timeout – ein hängender Download soll die UI nicht blockieren. */
  const fetchDownloadWithTimeout = (url: string, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { signal: controller.signal })
      .finally(() => clearTimeout(timer));
  };

  /**
   * Versucht, die Buchdatei zu laden und direkt über addBook in der
   * Bibliothek zu speichern (Datei via IndexedDB, sofort lesbar).
   * Download-Kette:
   *   1. Gebündelte Buchdatei aus dem eigenen Bundle (same-origin, kein
   *      CORS-Problem – zuverlässig, und nach dem ersten Download hält der
   *      Service Worker die Datei offline vor).
   *   2. Server-Build: eigener Proxy (gutenberg.org sendet keine CORS-Header,
   *      der Server hat das Problem nicht). Statischer Build: direkter Fetch
   *      gegen gutenberg.org – scheitert heute an CORS, würde aber automatisch
   *      funktionieren, sobald gutenberg.org CORS erlaubt.
   * Rückgabe: true bei Erfolg, false → Aufrufer nutzt den Fallback.
   */
  const addBookToLibrary = async (book: any): Promise<boolean> => {
    const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';
    const candidates: { url: string; format: 'epub' | 'txt'; mime: string }[] = [];

    // 1) Gebündelte Datei aus dem eigenen Bundle
    if (bundledIds.has(book.id)) {
      candidates.push({ url: bundledBookUrl(book.id), format: 'epub', mime: 'application/epub+zip' });
    }

    // 2) Proxy (Server-Build) bzw. direkter Fetch (statischer Build)
    const directFormats: { format: 'epub' | 'txt'; mime: string; url?: string }[] = [
      { format: 'epub', mime: 'application/epub+zip', url: book.formats?.epub },
      { format: 'txt', mime: 'text/plain', url: book.formats?.txt },
    ];
    for (const direct of directFormats) {
      if (!direct.url) continue;
      candidates.push({
        url: isStaticBuild ? direct.url : `/api/gutenberg/download?id=${book.id}&format=${direct.format}`,
        format: direct.format,
        mime: direct.mime,
      });
    }

    for (const candidate of candidates) {
      try {
        const response = await fetchDownloadWithTimeout(candidate.url, 60_000);
        if (!response.ok) continue;

        // HTML-Antwort = Gutenberg-Fehlerseite, keine Buchdatei
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('text/html')) continue;

        const buffer = await response.arrayBuffer();
        if (buffer.byteLength === 0) continue;

        const base64 = arrayBufferToBase64(buffer);
        addBook({
          title: book.title,
          author: book.author || 'Unbekannt',
          format: candidate.format,
          file: `data:${candidate.mime};base64,${base64}`,
          fileSize: buffer.byteLength,
          cover: book.cover,
        });
        return true;
      } catch {
        // CORS-/Netzwerkfehler oder Abbruch → nächsten Kandidaten versuchen
        continue;
      }
    }
    return false;
  };

  const downloadBook = async (book: any) => {
    toast.info(`Lade "${book.title}" herunter...`);

    // 1) Direkt in die Bibliothek laden (Datei landet in IndexedDB, das Buch
    //    ist sofort lesbar). Server-Build: eigener Proxy umgeht das fehlende
    //    CORS von gutenberg.org. Statischer Build: direkter Fetch, der aktuell
    //    an CORS scheitert – dann greift der Fallback unter 2).
    if (await addBookToLibrary(book)) {
      toast.success(`"${book.title}" wurde zur Bibliothek hinzugefügt!`);
      return;
    }

    // 2) Fallback: Datei im neuen Tab öffnen – der Browser lädt sie herunter;
    //    Import danach über „Eigenes Buch“. (Statischer Build ohne Server.)
    const directUrl = book.formats?.epub || book.formats?.html || book.formats?.txt;
    if (directUrl) {
      window.open(directUrl, '_blank');
      toast.info('Direkter Download in die Bibliothek nicht möglich – die Datei wird in einem neuen Tab geöffnet. Nach dem Download über „Eigenes Buch“ importieren.');
      return;
    }

    // 3) Letzter Fallback: Buchseite auf Gutenberg öffnen
    window.open(`https://www.gutenberg.org/ebooks/${book.id}`, '_blank');
    toast.info('Das Buch wird auf Gutenberg geöffnet. Laden Sie es dort herunter.');
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[85vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 flex-wrap">
            <Globe className="w-5 h-5" />
            Kostenlose Bücher ({totalCount.toLocaleString()} verfügbar)
            {offlineMode && (
              <Badge variant="outline" title="gutendex.com ist nicht erreichbar – stattdessen werden die vorab mitgelieferten Bücher (Offline-Katalog) durchsucht." className="text-xs font-normal cursor-help">
                Offline-Katalog
              </Badge>
            )}
          </SheetTitle>
        </SheetHeader>
        
        <div className="mt-4 space-y-4">
          {/* Search */}
          <div className="flex gap-2">
            <Input placeholder="Bücher durchsuchen..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearch()} />
            <Button onClick={handleSearch}><Search className="w-4 h-4" /></Button>
          </div>

          {/* Language Filter */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2 text-sm font-medium">
              <Languages className="w-4 h-4" />
              Sprachen filtern
            </Label>
            <div className="flex flex-wrap gap-2">
              {languageOptions.map((lang) => (
                <Badge
                  key={lang.code}
                  variant={selectedLanguages.includes(lang.code) ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1"
                  onClick={() => toggleLanguage(lang.code)}
                >
                  <span className="mr-1">{lang.flag}</span>
                  {lang.name}
                  {selectedLanguages.includes(lang.code) && <CheckCircle className="w-3 h-3 ml-1" />}
                </Badge>
              ))}
            </div>
            {selectedLanguages.length === 0 && (
              <p className="text-xs text-muted-foreground">Wählen Sie mindestens eine Sprache</p>
            )}
          </div>

          {/* Books Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-12"><RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" /></div>
          ) : (
            <ScrollArea className="h-[calc(100vh-380px)]">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {books.map((book) => (
                  <Card key={book.id} className="overflow-hidden cursor-pointer hover:shadow-lg transition-shadow">
                    <div className="aspect-[2/3] bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/30 dark:to-indigo-900/30 relative">
                      {book.cover ? (
                        <img src={book.cover} alt={book.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center"><Globe className="w-12 h-12 text-blue-500/40" /></div>
                      )}
                      {/* Language badges */}
                      <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                        {book.languages?.slice(0, 2).map((lang: string) => {
                          const langInfo = languageOptions.find(l => l.code === lang);
                          return langInfo ? (
                            <Badge key={lang} variant="secondary" className="text-[10px] px-1">
                              {langInfo.flag} {langInfo.code.toUpperCase()}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                      {/* Offline-Badge: Datei liegt im eigenen Bundle */}
                      {bundledIds.has(book.id) && (
                        <Badge
                          variant="secondary"
                          title="Buchdatei liegt dem Bundle bei – Download funktioniert zuverlässig, auch offline."
                          className="absolute top-2 right-2 text-[10px] px-1"
                        >
                          <HardDriveDownload className="w-3 h-3" /> Offline
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-3">
                      <h4 className="font-medium text-xs line-clamp-2">{book.title}</h4>
                      <p className="text-[10px] text-muted-foreground mt-1">{book.author}</p>
                      <Button size="sm" variant="outline" className="w-full mt-2" onClick={() => downloadBook(book)}>
                        <Download className="w-3 h-3 mr-1" />Download
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Pagination */}
              {totalCount > 32 && (
                <div className="flex justify-center gap-2 mt-4">
                  <Button variant="outline" size="sm" onClick={() => { setPage(p => p - 1); fetchBooks(search, page - 1, selectedLanguages); }} disabled={page <= 1}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="flex items-center px-4 text-sm">Seite {page}</span>
                  <Button variant="outline" size="sm" onClick={() => { setPage(p => p + 1); fetchBooks(search, page + 1, selectedLanguages); }}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </ScrollArea>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
