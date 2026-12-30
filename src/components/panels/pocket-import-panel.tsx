'use client';

import { useState } from 'react';
import { AlertTriangle, Download, Loader2, Newspaper, RefreshCw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useBookStore } from '@/lib/book-store';
import { toast } from 'sonner';
import { FutureFeatureNotice } from '@/components/future-feature-notice';

interface PocketArticle {
  id: string;
  title: string;
  url: string;
  excerpt: string;
}

interface PocketResponse {
  ok?: boolean;
  configured?: boolean;
  total?: number;
  skipped?: number;
  articles?: PocketArticle[];
  error?: string;
}

export const PocketImportPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { addWebArticle, saveWebArticleAsBook, webArticles } = useBookStore();
  const [loading, setLoading] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [articles, setArticles] = useState<PocketArticle[] | null>(null);
  const [skipped, setSkipped] = useState(0);
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const loadArticles = async () => {
    setLoading(true);
    setNotConfigured(false);
    try {
      const res = await fetch('/api/pocket-import');
      const data = (await res.json()) as PocketResponse;
      if (data.ok) {
        setArticles(data.articles || []);
        setSkipped(data.skipped || 0);
        toast.success(`${data.total ?? 0} Pocket-Artikel geladen.`);
      } else if (data.configured === false) {
        setNotConfigured(true);
        setArticles(null);
      } else {
        toast.error(data.error ?? `Server antwortet ${res.status}`);
      }
    } catch {
      toast.error('Pocket-Import fehlgeschlagen – Server erreichbar?');
    } finally {
      setLoading(false);
    }
  };

  const importArticle = (article: PocketArticle) => {
    const id = addWebArticle({
      title: article.title,
      url: article.url,
      content: article.excerpt, // ehrlich: Auszug, kein Volltext (Pocket-API liefert ihn nicht)
      source: 'Pocket',
    });
    toast.success(`„${article.title}“ lokal gespeichert – im Web-Artikel-Saver weiterlesbar.`);
    return id;
  };

  const importAsBook = (article: PocketArticle) => {
    const id = importArticle(article);
    const bookId = saveWebArticleAsBook(id);
    if (bookId) {
      toast.info(`„${article.title}“ als Buch-Eintrag angelegt (Auszug als Inhalt).`);
    }
  };

  const alreadySaved = (article: PocketArticle) =>
    webArticles.some(saved => saved.url === article.url);

  if (isStaticBuild) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="h-[60vh]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Save className="w-5 h-5 text-red-500" />
              Artikel speichern
            </SheetTitle>
          </SheetHeader>
          <FutureFeatureNotice
            title="Nur in der Server-Variante verfügbar"
            description="Der Pocket-Import braucht die API-Route /api/pocket-import – im statischen Build (GitHub Pages/Capacitor) gibt es keinen Server. Artikel per URL direkt im Web-Artikel-Saver speichern funktioniert weiterhin."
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
            <Save className="w-5 h-5 text-red-500" />
            Artikel speichern
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {/* Pocket-Import */}
          <Button onClick={loadArticles} disabled={loading} className="w-full">
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Lädt …
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Gespeicherte Pocket-Artikel laden
              </>
            )}
          </Button>

          {notConfigured && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">Pocket ist nicht konfiguriert</p>
                    <p>
                      Auf dem Reader-Server <code>POCKET_CONSUMER_KEY</code> und <code>POCKET_ACCESS_TOKEN</code>
                      setzen (Pocket-Developer-Plattform, siehe README) – dann erscheinen hier die 30 neuesten
                      ungelesenen Artikel.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {articles && (
            <>
              {skipped > 0 && (
                <p className="text-xs text-muted-foreground">{skipped} Einträge ohne URL übersprungen.</p>
              )}
              <ScrollArea className="h-[280px]">
                <div className="space-y-2">
                  {articles.map((article) => (
                    <Card key={article.id}>
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Newspaper className="w-5 h-5 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <h4 className="font-medium text-sm truncate">{article.title}</h4>
                              <a
                                href={article.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-muted-foreground truncate block hover:text-foreground"
                              >
                                {article.url}
                              </a>
                            </div>
                          </div>
                          {alreadySaved(article) ? (
                            <span className="text-xs text-muted-foreground shrink-0">gespeichert</span>
                          ) : (
                            <div className="flex gap-1 shrink-0">
                              <Button size="sm" variant="outline" onClick={() => importArticle(article)}>
                                <Save className="w-4 h-4" />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => importAsBook(article)}>
                                <Download className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        {article.excerpt && (
                          <p className="text-xs text-muted-foreground line-clamp-2">{article.excerpt}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                  {articles.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      Keine ungelesenen Pocket-Artikel gefunden.
                    </p>
                  )}
                </div>
              </ScrollArea>
            </>
          )}

          {/* Ehrliche Grenzen */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p className="font-medium text-foreground mb-1">Ehrliche Grenzen</p>
                  <p>
                    Die Pocket-API liefert Titel, URL und Auszug – <strong>keinen Volltext</strong>: gespeicherte
                    Artikel landen mit Auszug als Web-Artikel (und optional als Buch-Eintrag); der Link öffnet den
                    Rest im Browser. Instapaper bietet keine öffentliche API und bleibt geplant – Artikel dort lassen
                    sich weiterhin per URL im Web-Artikel-Saver speichern.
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
