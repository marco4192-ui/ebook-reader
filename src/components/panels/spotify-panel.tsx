'use client';

import { useState } from 'react';
import { AlertTriangle, ExternalLink, Loader2, Music, RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { toast } from 'sonner';
import { FutureFeatureNotice } from '@/components/future-feature-notice';
import { SPOTIFY_MOODS } from '@/lib/spotify/spotify-mood';

interface SpotifyPlaylist {
  name: string;
  url: string;
  tracks: number;
  image: string | null;
}

interface SpotifyResponse {
  ok?: boolean;
  configured?: boolean;
  mood?: string;
  query?: string;
  playlists?: SpotifyPlaylist[];
  error?: string;
}

const MOOD_LABEL: Record<string, string> = {
  happy: 'Fröhlich',
  sad: 'Melancholisch',
  exciting: 'Spannend',
  calm: 'Ruhig (Lesen)',
  tense: 'Anspannend',
  romantic: 'Romantisch',
  mysterious: 'Geheimnisvoll',
};

export const SpotifyPanel = ({ open, onOpenChange, mood }: { open: boolean; onOpenChange: (open: boolean) => void; mood?: string }) => {
  const initialMood = mood && (SPOTIFY_MOODS as readonly string[]).includes(mood) ? mood : 'calm';
  const [selectedMood, setSelectedMood] = useState<string>(initialMood);
  const [loading, setLoading] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[] | null>(null);
  const [queryUsed, setQueryUsed] = useState<string | null>(null);
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const searchPlaylists = async () => {
    setLoading(true);
    setNotConfigured(false);
    try {
      const res = await fetch(`/api/spotify?mood=${encodeURIComponent(selectedMood)}`);
      const data = (await res.json()) as SpotifyResponse;
      if (data.ok) {
        setPlaylists(data.playlists || []);
        setQueryUsed(data.query ?? null);
        toast.success(`${data.playlists?.length ?? 0} Playlists gefunden.`);
      } else if (data.configured === false) {
        setNotConfigured(true);
        setPlaylists(null);
      } else {
        toast.error(data.error ?? `Server antwortet ${res.status}`);
      }
    } catch {
      toast.error('Spotify-Suche fehlgeschlagen – Server erreichbar?');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setPlaylists(null);
    setQueryUsed(null);
    setNotConfigured(false);
  };

  if (isStaticBuild) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="h-[60vh]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Music className="w-5 h-5 text-green-500" />
              Spotify
            </SheetTitle>
          </SheetHeader>
          <FutureFeatureNotice
            title="Nur in der Server-Variante verfügbar"
            description="Die Playlist-Suche braucht die API-Route /api/spotify – im statischen Build (GitHub Pages/Capacitor) gibt es keinen Server. Web-Share über die anderen Panels funktioniert weiterhin."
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
            <Music className="w-5 h-5 text-green-500" />
            Spotify
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {/* Stimmung wählen */}
          <div className="space-y-2">
            <p className="text-sm font-medium">Stimmung</p>
            <div className="flex flex-wrap gap-2">
              {SPOTIFY_MOODS.map((m) => (
                <Button
                  key={m}
                  variant={selectedMood === m ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setSelectedMood(m);
                    reset();
                  }}
                >
                  {MOOD_LABEL[m] ?? m}
                </Button>
              ))}
            </div>
          </div>

          {/* Suche starten */}
          <Button onClick={searchPlaylists} disabled={loading} className="w-full">
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sucht …
              </>
            ) : (
              <>
                <Search className="w-4 h-4 mr-2" />
                Passende Playlists suchen
              </>
            )}
          </Button>

          {/* Nicht konfiguriert */}
          {notConfigured && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">Spotify ist nicht konfiguriert</p>
                    <p>
                      Auf dem Reader-Server <code>SPOTIFY_CLIENT_ID</code> und <code>SPOTIFY_CLIENT_SECRET</code>
                      setzen (App aus dem Spotify-Developer-Dashboard, siehe README). Ehrlich: Wir zeigen nur
                      öffentliche Playlist-Vorschläge – Wiedergabe-Steuerung bräuchte OAuth und bleibt geplant.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Ergebnisse */}
          {playlists && (
            <>
              {queryUsed && (
                <p className="text-xs text-muted-foreground">
                  Spotify-Suche: „{queryUsed}“ – Playlists öffnen sich in Spotify (neuer Tab).
                </p>
              )}
              <ScrollArea className="h-[240px]">
                <div className="space-y-2">
                  {playlists.map((playlist, index) => (
                    <Card key={index}>
                      <CardContent className="p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {playlist.image ? (
                            <img src={playlist.image} alt="" className="w-10 h-10 rounded object-cover shrink-0 bg-muted" />
                          ) : (
                            <Music className="w-6 h-6 text-muted-foreground shrink-0" />
                          )}
                          <div className="min-w-0">
                            <h4 className="font-medium text-sm truncate">{playlist.name}</h4>
                            <p className="text-xs text-muted-foreground">
                              {playlist.tracks > 0 ? `${playlist.tracks} Titel` : 'Anzahl unbekannt'}
                            </p>
                          </div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => window.open(playlist.url, '_blank')}>
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                  {playlists.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      Keine Playlists gefunden – andere Stimmung versuchen.
                    </p>
                  )}
                </div>
              </ScrollArea>
            </>
          )}

          {/* Ehrlicher Hinweis */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <RefreshCw className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p className="font-medium text-foreground mb-1">Was hier passiert</p>
                  <p>
                    Die Route nutzt Spotifys öffentliche Suche (Client-Credentials, kein Konto-Zugriff) und zeigt
                    Playlists passend zur Stimmung. Klicks öffnen Spotify selbst – der Reader steuert keine Wiedergabe
                    (dafür bräuchte es OAuth + Web Playback SDK, bleibt geplant).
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
