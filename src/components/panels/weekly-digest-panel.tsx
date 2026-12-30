'use client';

import { useMemo, useState } from 'react';
import { BookIcon, Download, Flame, Highlighter, Clock, Mail, Send, Share2, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { useBookStore, type Highlight } from '@/lib/book-store';
import { computeWeeklyDigest, generateDigestMarkdown } from '@/lib/reading/weekly-digest';
import { toast } from 'sonner';

const HIGHLIGHT_DOT: Record<Highlight['color'], string> = {
  yellow: 'bg-yellow-400',
  green: 'bg-green-500',
  blue: 'bg-blue-500',
  pink: 'bg-pink-400',
  purple: 'bg-purple-500',
};

const formatMinutes = (minutes: number) => {
  if (minutes < 60) return `${Math.round(minutes)}`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest > 0 ? `${hours}h ${rest}` : `${hours}h`;
};

const DeltaBadge = ({ delta }: { delta: number | null }) => {
  if (delta === null) {
    return (
      <span className="rounded bg-muted px-1 py-0.5 text-[10px] font-normal text-muted-foreground">neu</span>
    );
  }
  const positive = delta >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-normal ${
        positive
          ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
          : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
      }`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {Math.abs(delta)} %
    </span>
  );
};

export const WeeklyDigestPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { books, highlights, readingStats, readingSessions } = useBookStore();

  const digest = useMemo(
    () =>
      computeWeeklyDigest({
        sessions: readingSessions,
        highlights,
        books,
        readingStats,
        now: Date.now(),
      }),
    [readingSessions, highlights, books, readingStats],
  );

  const isEmpty = digest.sessions === 0 && digest.highlights === 0;

  const [emailTo, setEmailTo] = useState('');
  const [sending, setSending] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const sendDigestEmail = async () => {
    setSending(true);
    setEmailConfigured(null);
    try {
      const res = await fetch('/api/digest-email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          to: emailTo,
          subject: `Wochen-Digest eBook Reader – ${new Date(digest.generatedAt).toLocaleDateString('de-DE')}`,
          markdown: generateDigestMarkdown(digest),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; configured?: boolean; error?: string };
      if (data.ok) {
        toast.success('Digest an den Mail-Webhook übergeben – Zustellung übernimmt die konfigurierte Stelle.');
      } else if (data.configured === false) {
        setEmailConfigured(false);
        toast.error('E-Mail-Versand ist nicht konfiguriert (Details im Panel).');
      } else {
        toast.error(data.error ?? `Server antwortet ${res.status}`);
      }
    } catch {
      toast.error('Versand fehlgeschlagen – Server erreichbar?');
    } finally {
      setSending(false);
    }
  };

  const exportMarkdown = () => {
    const markdown = generateDigestMarkdown(digest);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Wochen-Digest_${new Date(digest.generatedAt).toISOString().slice(0, 10)}.md`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Wochen-Digest als Markdown exportiert');
  };

  const shareDigest = async () => {
    const markdown = generateDigestMarkdown(digest);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Wochen-Digest', text: markdown });
        toast.success('Wochen-Digest geteilt');
      } catch (error) {
        if ((error as DOMException)?.name !== 'AbortError') toast.error('Teilen fehlgeschlagen');
      }
    } else {
      toast.info('Web-Share wird von diesem Browser nicht unterstützt – nutze den Markdown-Export.');
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex h-[75vh] flex-col overflow-hidden">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-blue-500" aria-hidden="true" />
            Wöchentliche Zusammenfassung
          </SheetTitle>
        </SheetHeader>
        <ScrollArea className="flex-1">
          <div className="space-y-6 px-4 pb-6">
            <p className="text-sm text-muted-foreground">
              Aus deinen lokalen Lese-Spuren der letzten 7 Tagen berechnet – vollständig offline, ohne Server.
            </p>

            {isEmpty ? (
              <Card>
                <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
                  <Mail className="h-10 w-10 text-muted-foreground/50" aria-hidden="true" />
                  <h4 className="font-medium">Keine Lese-Spuren in dieser Woche</h4>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Sobald du liest, Markierungen setzt oder Sitzungen beendest, erscheint hier deine persönliche
                    Wochen-Zusammenfassung mit Zahlen, Tagesverlauf und Markierungen.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Zahlen der Woche */}
                <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20">
                  <CardContent className="p-4">
                    <h4 className="mb-4 font-medium">Diese Woche im Überblick</h4>
                    <div className="grid grid-cols-4 gap-4">
                      <div className="text-center">
                        <Clock className="mx-auto mb-1 h-5 w-5 text-blue-500" aria-hidden="true" />
                        <p className="flex items-center justify-center gap-1 text-lg font-bold">
                          {formatMinutes(digest.minutes)}
                          <DeltaBadge delta={digest.deltaMinutes} />
                        </p>
                        <p className="text-xs text-muted-foreground">Minuten</p>
                      </div>
                      <div className="text-center">
                        <BookIcon className="mx-auto mb-1 h-5 w-5 text-amber-500" aria-hidden="true" />
                        <p className="flex items-center justify-center gap-1 text-lg font-bold">
                          {digest.pages}
                          <DeltaBadge delta={digest.deltaPages} />
                        </p>
                        <p className="text-xs text-muted-foreground">Seiten</p>
                      </div>
                      <div className="text-center">
                        <Highlighter className="mx-auto mb-1 h-5 w-5 text-yellow-500" aria-hidden="true" />
                        <p className="text-lg font-bold">{digest.highlights}</p>
                        <p className="text-xs text-muted-foreground">Markierungen</p>
                      </div>
                      <div className="text-center">
                        <Flame className="mx-auto mb-1 h-5 w-5 text-orange-500" aria-hidden="true" />
                        <p className="text-lg font-bold">{digest.streak}</p>
                        <p className="text-xs text-muted-foreground">Tage Streak</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Tagesverlauf */}
                <Card>
                  <CardContent className="p-4">
                    <h4 className="mb-4 font-medium">Tagesverlauf (Minuten pro Tag)</h4>
                    <div className="flex h-24 items-stretch gap-1.5">
                      {digest.daily.map((day) => {
                        const maxMinutes = Math.max(...digest.daily.map((d) => d.minutes), 1);
                        const barHeight = day.minutes > 0 ? Math.max(6, (day.minutes / maxMinutes) * 100) : 0;
                        return (
                          <div
                            key={day.date}
                            className="flex flex-1 flex-col items-center justify-end gap-1"
                            title={`${day.date} · ${Math.round(day.minutes)} Min. · ${day.pages} Seiten`}
                          >
                            <div
                              className={`w-full max-w-8 rounded-t-sm ${day.minutes > 0 ? 'bg-primary/70' : 'bg-muted'}`}
                              style={{ height: `${barHeight}%` }}
                              aria-hidden="true"
                            />
                            <span className="text-[10px] text-muted-foreground">{day.label}</span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {digest.sessions} Sitzungen · {digest.daysActive} aktive Tage · längste Sitzung{' '}
                      {formatMinutes(digest.longestSessionMinutes)}
                      {digest.favoriteCategory ? ` · Kategorie ${digest.favoriteCategory} geführt` : ''}
                    </p>
                  </CardContent>
                </Card>

                {/* Bücher der Woche */}
                {digest.topBooks.length > 0 && (
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="mb-3 font-medium">Bücher dieser Woche</h4>
                      <ol className="space-y-2">
                        {digest.topBooks.map((book, index) => (
                          <li key={book.bookId} className="flex items-center justify-between gap-2 text-sm">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground">
                                {index + 1}
                              </span>
                              <span className="truncate">
                                {book.title}
                                {book.author ? <span className="text-muted-foreground"> – {book.author}</span> : null}
                              </span>
                            </span>
                            <span className="shrink-0 text-muted-foreground">
                              {formatMinutes(book.minutes)} · {book.pages} S.
                            </span>
                          </li>
                        ))}
                      </ol>
                    </CardContent>
                  </Card>
                )}

                {/* Neueste Markierungen */}
                {digest.recentHighlights.length > 0 && (
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="mb-3 font-medium">Neueste Markierungen</h4>
                      <ul className="space-y-2">
                        {digest.recentHighlights.map((h) => (
                          <li key={h.id} className="flex gap-2 text-sm">
                            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${HIGHLIGHT_DOT[h.color]}`} aria-hidden="true" />
                            <span className="min-w-0">
                              <span className="italic line-clamp-2">„{h.text}“</span>
                              <span className="text-xs text-muted-foreground">
                                {h.bookTitle}
                                {h.page ? ` · S. ${h.page}` : ''}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            {/* Export & Teilen */}
            <Card>
              <CardContent className="space-y-3 p-4">
                <h4 className="font-medium">Digest mitnehmen</h4>
                <div className="flex flex-col gap-2">
                  <Button onClick={exportMarkdown} className="w-full" disabled={isEmpty}>
                    <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                    Als Markdown exportieren
                  </Button>
                  <Button variant="outline" onClick={shareDigest} className="w-full" disabled={isEmpty}>
                    <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
                    Über Web-Share teilen
                  </Button>
                </div>
                {/* E-Mail-Versand über konfigurierbaren Webhook – kein Fake-Senden */}
                {!isStaticBuild && (
                  <div className="space-y-2 border-t pt-3">
                    <div className="flex gap-2">
                      <Input
                        type="email"
                        inputMode="email"
                        placeholder="Empfänger-Adresse für den Digest"
                        value={emailTo}
                        onChange={(e) => setEmailTo(e.target.value)}
                        className="flex-1"
                        aria-label="Empfänger-Adresse"
                      />
                      <Button
                        variant="outline"
                        onClick={sendDigestEmail}
                        disabled={sending || isEmpty || emailTo.trim().length === 0}
                      >
                        <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                        {sending ? 'Sendet …' : 'Per E-Mail'}
                      </Button>
                    </div>
                    {emailConfigured === false ? (
                      <p className="text-xs text-amber-600 dark:text-amber-400">
                        E-Mail-Versand ist nicht konfiguriert: auf dem Reader-Server <code>DIGEST_EMAIL_WEBHOOK_URL</code> setzen
                        (n8n/Zapier/Make-Webhook oder eigener Mail-Relay, der Empfänger, Betreff und Markdown
                        entgegennimmt). Der Reader selbst enthält bewusst keinen Mail-Server.
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Versendet den Digest an einen auf dem Server konfigurierten Mail-Webhook
                        (<code>DIGEST_EMAIL_WEBHOOK_URL</code>) – Zustellung übernimmt die dortige Stelle, nicht der Reader.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};
