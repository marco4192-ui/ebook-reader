'use client';

import { useMemo, useState } from 'react';
import { Loader2, Pause, Play, Radio, Sparkles, Square } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useBookStore, type Book } from '@/lib/book-store';
import { getFile } from '@/lib/file-storage';
import { buildPodcastScript, type PodcastScript } from '@/lib/reading/podcast-script';
import { decodeDataUrlText, extractEpubText, extractPdfText } from '@/lib/reading/extract-text';
import { useTTS } from '@/hooks/use-tts';
import { FutureFeatureNotice } from '@/components/future-feature-notice';
import { toast } from 'sonner';

const PODCAST_FORMATS: Book['format'][] = ['epub', 'pdf', 'txt', 'md'];

export const PodcastModePanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const books = useBookStore((state) => state.books);
  const tts = useTTS();

  const sortedBooks = useMemo(
    () =>
      [...books].sort((a, b) => {
        const lastA = a.lastRead ?? a.addedAt;
        const lastB = b.lastRead ?? b.addedAt;
        return lastB - lastA;
      }),
    [books],
  );

  const [selectedId, setSelectedId] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [podcast, setPodcast] = useState<PodcastScript | null>(null);

  const selectedBook = sortedBooks.find((b) => b.id === selectedId);
  const formatSupported = selectedBook ? PODCAST_FORMATS.includes(selectedBook.format) : true;

  const buildPodcast = async () => {
    if (!selectedBook) return;
    setIsBuilding(true);
    try {
      const file = selectedBook.file || (await getFile(selectedBook.id)) || '';
      if (!file) {
        toast.error('Buchdatei nicht gefunden (IndexedDB leer oder Migration ausstehend)');
        return;
      }
      let text = '';
      if (selectedBook.format === 'epub') {
        text = await extractEpubText(file);
      } else if (selectedBook.format === 'pdf') {
        text = await extractPdfText(file);
      } else {
        text = file.startsWith('data:') ? decodeDataUrlText(file) : file;
      }
      if (!text.trim()) {
        toast.error('Kein lesbarer Text gefunden – vermutlich ein Bild-Scan oder Comic.');
        return;
      }
      const result = buildPodcastScript({ title: selectedBook.title, author: selectedBook.author, text });
      setPodcast(result);
      tts.stop();
    } catch (err) {
      toast.error(`Extraktion fehlgeschlagen: ${err instanceof Error ? err.message : 'unbekannter Fehler'}`);
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex h-[75vh] flex-col overflow-hidden">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Radio className="h-5 w-5 text-primary" aria-hidden="true" />
            Podcast-Modus
          </SheetTitle>
        </SheetHeader>
        <ScrollArea className="flex-1">
          <div className="space-y-6 px-4 pb-6">
            <p className="text-sm text-muted-foreground">
              Wandle dein Buch in eine Hör-Fassung um – der Text wird lokal aus der Datei extrahiert
              (EPUB, PDF, txt, md) und über die Sprachausgabe vorgelesen. Kein KI-Server nötig.
            </p>

            {sortedBooks.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
                  <Radio className="h-10 w-10 text-muted-foreground/50" aria-hidden="true" />
                  <h4 className="font-medium">Keine Bücher in der Bibliothek</h4>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Lade zuerst ein Buch im EPUB-, PDF-, txt- oder md-Format hoch, um daraus eine Hör-Fassung zu erzeugen.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="space-y-3 p-4">
                  <h4 className="font-medium">Buch wählen</h4>
                  <select
                    className="w-full border rounded-md p-2 text-sm"
                    value={selectedId}
                    onChange={(e) => {
                      setSelectedId(e.target.value);
                      setPodcast(null);
                      tts.stop();
                    }}
                    aria-label="Buch für den Podcast-Modus wählen"
                  >
                    <option value="">– Buch auswählen –</option>
                    {sortedBooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                        {b.author ? ` – ${b.author}` : ''} ({b.format})
                      </option>
                    ))}
                  </select>

                  {selectedBook && !formatSupported && (
                    <FutureFeatureNotice
                      title="Format noch nicht unterstützt"
                      description={`Für „${selectedBook.format}“ ist die Text-Extraktion noch eine geplante Funktion – aktuell unterstützen wir EPUB, PDF, txt und md.`}
                    />
                  )}

                  <Button
                    onClick={buildPodcast}
                    disabled={!selectedBook || !formatSupported || isBuilding}
                    className="w-full"
                  >
                    {isBuilding ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        Extrahiere Text…
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                        Hör-Fassung erstellen
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            )}

            {podcast && (
              <Card>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-medium">Hör-Skript</h4>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{podcast.words} Wörter</Badge>
                      <Badge variant="secondary">≈ {podcast.estimatedMinutes} Min. Hörzeit</Badge>
                      {podcast.truncated && <Badge variant="outline">gekürzter Anfang</Badge>}
                    </div>
                  </div>

                  <ScrollArea className="h-48 rounded-md border p-3">
                    <p className="text-sm whitespace-pre-wrap">{podcast.script}</p>
                  </ScrollArea>

                  <div className="flex gap-2">
                    {tts.isSpeaking ? (
                      tts.isPaused ? (
                        <Button onClick={tts.resume} className="flex-1">
                          <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                          Weiter
                        </Button>
                      ) : (
                        <Button onClick={tts.pause} className="flex-1">
                          <Pause className="mr-2 h-4 w-4" aria-hidden="true" />
                          Pause
                        </Button>
                      )
                    ) : (
                      <Button onClick={() => tts.speak(podcast.script)} className="flex-1">
                        <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                        Vorlesen
                      </Button>
                    )}
                    <Button variant="outline" onClick={tts.stop} disabled={!tts.isSpeaking}>
                      <Square className="mr-2 h-4 w-4" aria-hidden="true" />
                      Stopp
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Stimme und Tempo folgen den TTS-Einstellungen in den Leseeinstellungen. Gekürzte Fassungen
                    lesen den Buchanfang vor – öffne das Buch, um weiterzulesen.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};
