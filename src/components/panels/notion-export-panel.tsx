'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Highlighter,
  Layers,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { useBookStore } from '@/lib/book-store';
import { toast } from 'sonner';
import { FutureFeatureNotice } from '@/components/future-feature-notice';

type Target = 'notion' | 'obsidian' | 'markdown';

interface NotionExportResponse {
  ok?: boolean;
  configured?: boolean;
  url?: string | null;
  blocks?: number;
  parts?: number;
  error?: string;
}

export const NotionExportPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { notes, highlights, books } = useBookStore();
  const [target, setTarget] = useState<Target>('markdown');
  const [exporting, setExporting] = useState(false);
  const [selectedBook, setSelectedBook] = useState<string>('all');
  const [notionUrl, setNotionUrl] = useState<string | null>(null);
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const filteredNotes = selectedBook === 'all' ? notes : notes.filter(n => n.bookId === selectedBook);
  const filteredHighlights = selectedBook === 'all' ? highlights : highlights.filter(h => h.bookId === selectedBook);

  const exportToNotion = async () => {
    setExporting(true);
    setNotionUrl(null);
    try {
      const bookLabel =
        selectedBook === 'all'
          ? 'Alle Bücher'
          : (books.find(b => b.id === selectedBook)?.title ?? 'Alle Bücher');
      const res = await fetch('/api/notion-export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          pageTitle: `Lese-Notizen – ${bookLabel}`,
          notes: filteredNotes.map(note => ({ title: note.title, content: note.content })),
          highlights: filteredHighlights.map(highlight => ({ text: highlight.text, note: highlight.note })),
        }),
      });
      const data = (await res.json()) as NotionExportResponse;
      if (data.ok && data.url) {
        setNotionUrl(data.url);
        toast.success(`In Notion angelegt (${data.blocks ?? 0} Blöcke${(data.parts ?? 1) > 1 ? `, ${data.parts} Teile` : ''}).`);
      } else {
        toast.error(data.error ?? `Server antwortet ${res.status}`);
      }
    } catch {
      toast.error('Notion-Export fehlgeschlagen – Server erreichbar?');
    } finally {
      setExporting(false);
    }
  };

  const exportMarkdown = () => {
    let markdown = `# eBook Reader Export\n\n`;
    markdown += `**Exportiert am:** ${new Date().toLocaleDateString('de-DE')}\n\n`;
    markdown += `## Notizen\n\n`;
    filteredNotes.forEach(note => {
      const book = books.find(b => b.id === note.bookId);
      markdown += `### ${note.title}\n`;
      if (book) markdown += `*Buch: ${book.title}*\n\n`;
      markdown += `${note.content}\n\n---\n\n`;
    });
    markdown += `## Markierungen\n\n`;
    filteredHighlights.forEach(h => {
      const book = books.find(b => b.id === h.bookId);
      markdown += `> "${h.text}"\n`;
      if (book) markdown += `— ${book.title}\n`;
      if (h.note) markdown += `*Notiz: ${h.note}*\n`;
      markdown += `\n`;
    });

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ebook-export-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Markdown-Datei heruntergeladen.');
  };

  const handleExport = async () => {
    if (target === 'markdown') {
      exportMarkdown();
      return;
    }
    if (target === 'notion') {
      if (isStaticBuild) {
        toast.error('Notion-Export braucht die Server-Variante – Markdown-Export funktioniert hier.');
        return;
      }
      await exportToNotion();
      return;
    }
    // Obsidian: kein API-Zugriff – ehrlicher Hinweis, kein Fake-Download.
    toast.info('Obsidian-Direktexport bleibt geplant – stattdessen Markdown-Export wählen und in Obsidian importieren.');
  };

  const nothingSelected = filteredNotes.length === 0 && filteredHighlights.length === 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[60vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-500" />
            Notizen exportieren
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {/* Target Selection */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'markdown' as Target, label: 'Markdown', icon: <FileText className="w-5 h-5" />, hint: 'läuft überall' },
              { id: 'notion' as Target, label: 'Notion', icon: <Layers className="w-5 h-5" />, hint: 'echte API' },
              { id: 'obsidian' as Target, label: 'Obsidian', icon: <AlertTriangle className="w-5 h-5" />, hint: 'geplant' },
            ].map((t) => (
              <Card
                key={t.id}
                className={`cursor-pointer transition-all ${target === t.id ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setTarget(t.id)}
              >
                <CardContent className="p-3 text-center">
                  <div className="flex justify-center mb-1">{t.icon}</div>
                  <h4 className="font-medium text-sm">{t.label}</h4>
                  <p className="text-[10px] text-muted-foreground">{t.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Book Filter */}
          <div className="space-y-2">
            <Label>Buch auswählen</Label>
            <select
              value={selectedBook}
              onChange={(e) => setSelectedBook(e.target.value)}
              className="w-full p-2 border rounded-lg bg-background"
            >
              <option value="all">Alle Bücher</option>
              {books.map(b => (
                <option key={b.id} value={b.id}>{b.title}</option>
              ))}
            </select>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="p-3 text-center">
                <Edit3 className="w-5 h-5 mx-auto mb-1 text-blue-500" />
                <p className="text-lg font-bold">{filteredNotes.length}</p>
                <p className="text-xs text-muted-foreground">Notizen</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <Highlighter className="w-5 h-5 mx-auto mb-1 text-yellow-500" />
                <p className="text-lg font-bold">{filteredHighlights.length}</p>
                <p className="text-xs text-muted-foreground">Markierungen</p>
              </CardContent>
            </Card>
          </div>

          {/* Obsidian: ehrlicher Hinweis */}
          {target === 'obsidian' && (
            <FutureFeatureNotice
              title="Obsidian-Direktexport ist geplant"
              description="Obsidian bietet keine Export-API wie Notion. Ehrlicher Weg jetzt: Markdown-Export herunterladen und in Obsidian importieren (Vault-Ordner oder per Drag & Drop)."
            />
          )}

          {/* Notion: Konfigurations-/Erfolgs-Status */}
          {target === 'notion' && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {notionUrl ? (
                    <ExternalLink className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div className="text-sm text-muted-foreground min-w-0">
                    {notionUrl ? (
                      <>
                        <p className="font-medium text-foreground mb-1">Seite in Notion angelegt</p>
                        <a href={notionUrl} target="_blank" rel="noreferrer" className="text-primary underline break-all">
                          {notionUrl}
                        </a>
                      </>
                    ) : (
                      <>
                        <p className="font-medium text-foreground mb-1">Was der Notion-Export braucht</p>
                        <p>
                          Auf dem Reader-Server: <code>NOTION_TOKEN</code> und <code>NOTION_PAGE_ID</code> (Notion-
                          Integration mit Schreibzugriff auf eine Eltern-Seite, siehe README). Ist beides gesetzt, wird
                          pro Export eine echte Notion-Seite mit Notizen und Markierungen angelegt – Titel, Zitat-
                          Blöcke, Notiz-Inhalte; Notion-Limits (2.000 Zeichen je Text, 100 Blöcke je Seite) werden
                          eingehalten.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Button onClick={handleExport} disabled={exporting || nothingSelected} className="w-full">
            {exporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Exportiere …
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                {target === 'notion' ? 'Nach Notion exportieren' : target === 'markdown' ? 'Markdown herunterladen' : 'Exportieren'}
              </>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};
