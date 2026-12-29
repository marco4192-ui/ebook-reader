'use client';

import { useState } from 'react';
import { BookIcon, CheckCircle, FileText, Star, Upload, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { useBookStore, type Book } from '@/lib/book-store';
import { toast } from 'sonner';
import { parseGoodreadsLibrary, type GoodreadsBook } from '@/lib/goodreads/goodreads-csv';

const READ_STATUS_LABEL: Record<GoodreadsBook['readStatus'], string> = {
  read: 'gelesen',
  'currently-reading': 'lese gerade',
  'to-read': 'noch zu lesen',
  unknown: 'ohne Status',
};

export const GoodreadsPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { addBook, updateBook } = useBookStore();

  const [parsed, setParsed] = useState<{ books: GoodreadsBook[]; skipped: number } | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setParsed(null);
    setReading(true);
    try {
      const text = await file.text();
      const result = parseGoodreadsLibrary(text);
      if (result.books.length === 0) {
        setError('Keine Bücher gefunden – ist das der Goodreads-Export (CSV mit Title-Spalte)?');
        return;
      }
      setParsed(result);
      toast.success(`${result.books.length} Bücher erkannt${result.skipped > 0 ? `, ${result.skipped} Zeilen übersprungen` : ''}.`);
    } catch {
      setError('CSV konnte nicht gelesen werden.');
    } finally {
      setReading(false);
    }
  };

  const importBooks = () => {
    if (!parsed) return;
    setImporting(true);
    try {
      let added = 0;
      for (const entry of parsed.books) {
        const bookInput: Omit<Book, 'id' | 'addedAt' | 'progress' | 'tags'> = {
          title: entry.title,
          author: entry.author || 'Unbekannt',
          format: 'txt',
          file: '', // Metadaten-Import ohne Buchdatei
          fileSize: 0,
          rating: entry.rating,
          totalPages: entry.pages,
          notes: 'Aus Goodreads-Import (nur Metadaten, keine Buchdatei)',
        };
        const id = addBook(bookInput);
        if (entry.readStatus === 'read') {
          updateBook(id, { progress: 100, lastRead: Date.now() });
        }
        if (entry.shelves.length > 0) {
          updateBook(id, { category: entry.shelves[0] });
        }
        added += 1;
      }
      toast.success(`${added} Bücher als Metadaten zur Bibliothek hinzugefügt.`);
      setParsed(null);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[60vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <BookIcon className="w-5 h-5 text-amber-600" />
            Goodreads-Import
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {!parsed ? (
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="text-center">
                  <BookIcon className="w-12 h-12 mx-auto mb-4 text-amber-600" />
                  <h4 className="font-medium mb-2">Goodreads-Bibliothek importieren</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    In Goodreads: <strong>Bibliothek → Einstellungen → Import/Export → „Export library“</strong> – die
                    heruntergeladene CSV hier auswählen. Der Import läuft komplett lokal in Ihrem Browser.
                  </p>
                </div>
                <label className="block">
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => void handleFile(e.target.files?.[0])}
                  />
                  <span className="flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium cursor-pointer hover:bg-primary/90">
                    {reading ? (
                      <FileText className="w-4 h-4 animate-pulse" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    CSV-Datei auswählen
                  </span>
                </label>
                {error && <p className="text-sm text-red-600 dark:text-red-400 text-center">{error}</p>}
                <p className="text-xs text-muted-foreground text-center">
                  Die Goodreads-API ist seit 2020 für neue Schlüssel geschlossen – deshalb dieser ehrliche Weg über den
                  offiziellen CSV-Export (Bewertungen, Regale, Lesestatus). Eine Live-Synchronisation gibt es nicht.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                  <span className="text-sm font-medium truncate">
                    {parsed.books.length} Bücher erkannt{parsed.skipped > 0 ? ` · ${parsed.skipped} übersprungen` : ''}
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setParsed(null)}>
                  Neu wählen
                </Button>
              </div>

              <ScrollArea className="h-48">
                <div className="space-y-2">
                  {parsed.books.slice(0, 100).map((book, index) => (
                    <div key={index} className="flex items-center justify-between gap-3 p-2 bg-muted rounded">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm truncate">{book.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {book.author || 'Unbekannt'}
                          {book.pages ? ` · ${book.pages} S.` : ''} · {READ_STATUS_LABEL[book.readStatus]}
                        </p>
                      </div>
                      {book.rating ? (
                        <div className="flex shrink-0">
                          {[...Array(book.rating)].map((_, i) => (
                            <Star key={i} className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                  {parsed.books.length > 100 && (
                    <p className="text-xs text-muted-foreground text-center">
                      … und {parsed.books.length - 100} weitere (alle werden importiert)
                    </p>
                  )}
                </div>
              </ScrollArea>

              <Button onClick={importBooks} disabled={importing} className="w-full">
                <Upload className="w-4 h-4 mr-2" />
                {importing ? 'Importiert …' : `${parsed.books.length} Bücher zur Bibliothek hinzufügen`}
              </Button>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="text-sm text-muted-foreground">
                      <p className="font-medium text-foreground mb-1">Was importiert wird</p>
                      <p>
                        Nur Metadaten: Titel, Autor, Bewertung, Seitenzahl, erstes Regal als Kategorie und Lesestatus
                        („gelesen“ setzt den Fortschritt auf 100&nbsp;%). Ohne Buchdateien – die Einträge erscheinen in
                        der Bibliothek, lassen sich aber nicht öffnen. Bewusst ehrlich: Goodreads liefert im Export
                        keine Dateien.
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
