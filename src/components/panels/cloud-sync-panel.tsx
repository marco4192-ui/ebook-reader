'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Server,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useBookStore } from '@/lib/book-store';
import { toast } from 'sonner';
import { FutureFeatureNotice } from '@/components/future-feature-notice';
import {
  directionHint,
  getSyncDeviceName,
  getSyncToken,
  saveSyncDeviceName,
  saveSyncToken,
} from '@/lib/sync/sync-protocol';

interface ServerMeta {
  available: boolean;
  updatedAt?: number;
  updatedBy?: string;
  counts?: { books: number; bookmarks: number; highlights: number; notes: number };
  auth: 'token' | 'off';
  warning?: string;
}

const AUTO_UPLOAD_INTERVAL_MS = 15 * 60 * 1000;

export const CloudSyncPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { cloudSyncStatus, setCloudSyncStatus, syncWithCloud, pullFromCloud, autoSyncEnabled, toggleAutoSync } = useBookStore();
  const isStaticBuild = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const [serverMeta, setServerMeta] = useState<ServerMeta | null>(null);
  const [checking, setChecking] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pushing, setPushing] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [deviceName, setDeviceName] = useState('');
  const [token, setToken] = useState('');

  // Server-Zustand abfragen (GET /api/sync): Metadaten ohne Snapshot-Inhalt.
  const checkServer = async () => {
    setChecking(true);
    setServerError(null);
    try {
      const res = await fetch('/api/sync', { headers: { 'x-sync-token': getSyncToken() } });
      if (res.ok) {
        const meta = (await res.json()) as ServerMeta;
        setServerMeta(meta);
        setCloudSyncStatus({ provider: 'self_hosted', connected: true });
      } else if (res.status === 401) {
        setServerMeta(null);
        setServerError('Sync-Token abgelehnt (401) – Sync-Server prüfen.');
        setCloudSyncStatus({ provider: 'none', connected: false });
      } else {
        setServerMeta(null);
        setServerError(`Sync-Server antwortet mit ${res.status}.`);
        setCloudSyncStatus({ provider: 'none', connected: false });
      }
    } catch {
      setServerMeta(null);
      setServerError('Sync-Server nicht erreichbar.');
      setCloudSyncStatus({ provider: 'none', connected: false });
    } finally {
      setChecking(false);
    }
  };

  // Beim Öffnen: Geräte-Einstellungen laden und Server prüfen (SetState erst
  // nach der ersten await-Phase, um set-state-in-effect sauber zu bleiben).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      const storedDevice = getSyncDeviceName();
      setDeviceName(storedDevice === 'Unbekanntes Gerät' ? '' : storedDevice);
      setToken(getSyncToken());
      await checkServer();
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Auto-Upload: alle 15 Minuten den lokalen Stand hochladen, solange die App offen ist.
  useEffect(() => {
    if (!autoSyncEnabled || !cloudSyncStatus.connected || isStaticBuild) return;
    const id = setInterval(() => {
      void useBookStore.getState().syncWithCloud();
    }, AUTO_UPLOAD_INTERVAL_MS);
    return () => clearInterval(id);
  }, [autoSyncEnabled, cloudSyncStatus.connected, isStaticBuild]);

  const handleUpload = async () => {
    saveSyncDeviceName(deviceName);
    setPushing(true);
    const success = await syncWithCloud();
    setPushing(false);
    if (success) {
      toast.success('Backup hochgeladen – der Server-Stand wurde ersetzt.');
      await checkServer();
    } else {
      toast.error('Hochladen fehlgeschlagen – ist der Sync-Server erreichbar?');
    }
  };

  const handleDownload = async () => {
    const confirmed = window.confirm(
      'Herunterladen ersetzt ALLE lokalen Daten (Bücher, Markierungen, Notizen, Statistiken) durch das Server-Backup. Fortfahren?'
    );
    if (!confirmed) return;
    setPulling(true);
    const success = await pullFromCloud();
    setPulling(false);
    if (success) {
      toast.success('Server-Backup heruntergeladen – lokale Daten ersetzt.');
    } else {
      toast.error('Herunterladen fehlgeschlagen – kein Backup vorhanden oder Server nicht erreichbar.');
    }
  };

  const saveTokenSettings = () => {
    saveSyncDeviceName(deviceName);
    saveSyncToken(token);
    void checkServer();
  };

  const formatLastSync = (timestamp?: number) => {
    if (!timestamp) return 'Nie';
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Gerade eben';
    if (minutes < 60) return `Vor ${minutes} Min`;
    if (hours < 24) return `Vor ${hours} Std`;
    return `Vor ${days} Tagen`;
  };

  const hint = directionHint({
    hasRemote: serverMeta?.available === true,
    remoteUpdatedAt: serverMeta?.updatedAt,
    lastSyncAt: cloudSyncStatus.lastSync,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[70vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-primary" />
            Cloud-Synchronisation
          </SheetTitle>
        </SheetHeader>

        {isStaticBuild ? (
          <FutureFeatureNotice
            title="Nur in der Server-Variante verfügbar"
            description="Der Cloud-Sync braucht die API-Route /api/sync – im statischen Build (GitHub Pages/Capacitor) gibt es keinen Server. Bibliothek, Reader und der JSON-Export/Import über die Einstellungen funktionieren weiterhin."
          />
        ) : (
          <div className="mt-6 space-y-6">
            {/* Server-Status */}
            <Card className={serverMeta?.available ? 'border-green-500/50 bg-green-50/50 dark:bg-green-900/20' : ''}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${serverMeta?.available ? 'bg-green-100 dark:bg-green-900/50' : 'bg-muted'}`}>
                      {serverMeta?.available ? <Cloud className="w-5 h-5 text-green-600" /> : <CloudOff className="w-5 h-5 text-muted-foreground" />}
                    </div>
                    <div className="min-w-0">
                      {checking ? (
                        <p className="font-medium">Prüfe Sync-Server …</p>
                      ) : serverError ? (
                        <>
                          <p className="font-medium text-red-600 dark:text-red-400">Server nicht verbunden</p>
                          <p className="text-xs text-muted-foreground">{serverError}</p>
                        </>
                      ) : serverMeta?.available ? (
                        <>
                          <p className="font-medium">Backup auf dem Server vorhanden</p>
                          <p className="text-xs text-muted-foreground truncate">
                            Aktualisiert {formatLastSync(serverMeta.updatedAt)} · von „{serverMeta.updatedBy}“
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-medium">Server erreichbar – noch kein Backup</p>
                          <p className="text-xs text-muted-foreground">Laden Sie Ihren ersten Stand hoch.</p>
                        </>
                      )}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void checkServer()} disabled={checking}>
                    <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                  </Button>
                </div>

                {serverMeta?.available && serverMeta.counts && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2 py-1 rounded-full bg-muted">{serverMeta.counts.books} Bücher</span>
                    <span className="px-2 py-1 rounded-full bg-muted">{serverMeta.counts.bookmarks} Lesezeichen</span>
                    <span className="px-2 py-1 rounded-full bg-muted">{serverMeta.counts.highlights} Markierungen</span>
                    <span className="px-2 py-1 rounded-full bg-muted">{serverMeta.counts.notes} Notizen</span>
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {serverMeta?.auth === 'token' ? (
                    <><ShieldCheck className="w-4 h-4 text-green-600" /> Token-geschützter Sync-Server</>
                  ) : serverMeta ? (
                    <><ShieldAlert className="w-4 h-4 text-amber-500" /> Ungeschützt – kein SYNC_TOKEN gesetzt, nur lokal/privates Netz betreiben</>
                  ) : null}
                </div>

                <p className="text-xs text-muted-foreground">
                  Letzter Abgleich dieses Geräts: {formatLastSync(cloudSyncStatus.lastSync)}
                </p>
              </CardContent>
            </Card>

            {/* Empfehlung */}
            <div className="flex items-start gap-2 text-sm text-muted-foreground px-1">
              <Server className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                <span className="text-foreground font-medium">Empfehlung: {hint.hint === 'push' ? 'Hochladen' : 'Herunterladen'}.</span> {hint.reason}
              </p>
            </div>

            {/* Aktionen */}
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={handleUpload} disabled={pushing || pulling || checking} className="flex flex-col h-auto py-3 gap-1">
                <span className="flex items-center gap-2">
                  {pushing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {pushing ? 'Lädt hoch …' : 'Backup hochladen'}
                </span>
                <span className="text-[11px] font-normal opacity-80">ersetzt den Server-Stand</span>
              </Button>
              <Button variant="outline" onClick={handleDownload} disabled={pushing || pulling || checking || !serverMeta?.available} className="flex flex-col h-auto py-3 gap-1">
                <span className="flex items-center gap-2">
                  {pulling ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  {pulling ? 'Lädt herunter …' : 'Vom Server holen'}
                </span>
                <span className="text-[11px] font-normal opacity-80">ersetzt die lokalen Daten</span>
              </Button>
            </div>

            {/* Auto-Upload */}
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <RefreshCw className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Auto-Upload</p>
                  <p className="text-xs text-muted-foreground">Alle 15 Min. hochladen, solange die App geöffnet ist</p>
                </div>
              </div>
              <Button
                variant={autoSyncEnabled ? 'default' : 'outline'}
                size="sm"
                onClick={toggleAutoSync}
              >
                {autoSyncEnabled ? 'An' : 'Aus'}
              </Button>
            </div>

            {/* Gerät & Token */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sync-device-name">Gerätename (landet im Server-Backup)</Label>
                  <Input
                    id="sync-device-name"
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    placeholder="z. B. Wohnzimmer-Laptop"
                    maxLength={40}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sync-token">Sync-Token (nur nötig, wenn der Server SYNC_TOKEN setzt)</Label>
                  <Input
                    id="sync-token"
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="leer lassen, wenn ungeschützt"
                  />
                </div>
                <Button size="sm" variant="outline" onClick={saveTokenSettings}>
                  Speichern & Server prüfen
                </Button>
              </CardContent>
            </Card>

            {/* Ehrlicher Hinweis */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">Wie der Sync funktioniert</p>
                    <p>
                      Es gibt kein automatisches Zusammenführen (Merge): Hochladen und Herunterladen ersetzen den
                      jeweils anderen Stand vollständig. Das Server-Backup liegt als JSON-Datei auf Ihrem eigenen
                      Server (Verzeichnis <code>sync-data</code>, über <code>SYNC_DATA_DIR</code> änderbar) – bei
                      konfiguriertem <code>SYNC_TOKEN</code> nur mit Token zugreifbar.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
