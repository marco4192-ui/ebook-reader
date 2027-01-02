# eBook Reader Pro

Ein **lokaler**, offline-fähiger E-Book-Reader als PWA mit zwei Deploy-Varianten:

| Variante | Enthält | Deployment |
| --- | --- | --- |
| **Server** (standalone) | Alle Funktionen inkl. KI-API-Routen (Zusammenfassung, Chat, Übersetzung, Analyse, Quiz, Auto-Tagging, RSS-Abruf …) | Vercel / eigener Server |
| **Statisch** (Export) | Bibliothek, alle Reader, TTS, Statistiken, Gutenberg-Katalog und Wikipedia-Lookup (direkter Abruf aus dem Browser) – **ohne** Server-Funktionen; die App zeigt dazu beim Start einen ehrlichen Hinweis-Banner | GitHub Pages / Capacitor (Android/iOS) |

> **Ehrlichkeits-Prinzip:** Funktionen, die (noch) nicht existieren, werden als
> „Geplante Funktion“ markiert (`src/components/future-feature-notice.tsx`) –
> es werden keine Schein-Erfolge („Verbunden!“, „E-Mail gesendet!“) angezeigt.
>
> **Umgekehrt gilt:** Was als funktioniert angezeigt wird, funktioniert auch
> wirklich – inklusive der Sync-Server-Funktion (siehe unten).

## Funktionen (funktionieren vollständig lokal)

- **Formate:** EPUB, PDF, TXT, MD, MOBI/AZW3 (als Text), FB2, CBZ (ZIP) – Comics als CBR/CB7/CBT/ACV über libarchive (sofern der Browser das Archiv entpacken kann)
- **Bibliothek:** Suche, Tags (manuell + KI-Auto-Tagging*), Smart Shelves, Lesezeichen, Markierungen, Notizen, Lesezeichen-Ordner
- **Reader:** Fortschritt pro Buch, echte Seitenzählung (PDF: Seiten, EPUB: Locations, Text/FB2: Länge-basiert, Comics: Bildseiten), Nacht-/Sepia-Modus, Dyslexie-Font
- **Statistiken:** Streak, Heatmap, Lesegeschwindigkeit, Leseziele, Erfolge
- **TTS** (Sprachausgabe) über die Web Speech API
- **Datenschutz:** Daten liegen ausschließlich lokal (IndexedDB + localStorage), Export/Import als JSON, GDPR-Export
- **PWA:** Service Worker, Manifest, Installation auf dem Homescreen
- **Gutenberg-Katalog:** 1.300 Bücher als Offline-Katalog; im Pages-Deploy (deploy.yml) liegen zusätzlich die 60 beliebtesten Titel als EPUB dem Bundle bei (`public/books/`) – Downloads laufen same-origin, also ohne CORS-Probleme, und sind nach dem ersten Laden offline verfügbar („Offline“-Badge im Panel). Im APK- und Server-Build greift dort der bewährte Fallback (Proxy bzw. neue-Tab-Download).

\* KI-Funktionen benötigen die **Server-Version**; in der statischen Variante erscheint eine Fehlermeldung bzw. der Hinweis-Banner.

## Cloud-Sync (selbst-gehosteter Sync-Server)

Die „Cloud-Synchronisation“ ist kein Google-Drive-/Dropbox-/OneDrive-Connector,
sondern ein **mitgelieferter, eigener Sync-Server** (API-Route `/api/sync`, nur
Server-Variante): Das Gerät lädt per Knopfdruck ein **vollständiges Backup**
hoch („Push“) und kann es auf anderen Geräten wiederherstellen („Pull“).
Bewusst ehrlich: **kein Merge** – jede Richtung ersetzt den anderen Stand
vollständig – plus Richtungs-Empfehlung anhand der Zeitstempel, optionaler
**Auto-Upload** (alle 15 Minuten, solange die App offen ist) und ein optionaler
**`SYNC_TOKEN`** als Zugangsschutz. Das Backup liegt als eine JSON-Datei im
Verzeichnis `sync-data/` neben dem Server (über `SYNC_DATA_DIR` änderbar).

## Teilen-Links (öffentliche Lese-Einblicke)

„Teilen-Link erstellen“ erzeugt über die API-Route `/api/share` einen
öffentlich abrufbaren Lese-Einblick unter `/s/[id]`: Buchinfo plus – wählbar –
Markierungen und Notizen, mehr nicht. Jeder Link läuft nach 1 Stunde / 1 Tag /
1 Woche ab (danach 404, beim ersten Zugriff wird er gelöscht) und lässt sich
vorher per „Link löschen“ entfernen. Ablage als eine JSON-Datei pro Link im
Verzeichnis `share-data/` (über `SHARE_DATA_DIR` änderbar), 256-KB-Limit pro
Link. Nur Server-Variante – im statischen Build erscheint ein ehrlicher
Hinweis.

## Calibre-Sync (eigener Content-Server)

Die Calibre-Anbindung verbindet sich mit **Ihrem eigenen Calibre Content
Server** (in Calibre: „Freigeben → Starte Content Server“): Der Reader-Server
ruft die Bibliothek über `/api/calibre` als Proxy ab – derselbe Ursprung, kein
CORS-Problem im Browser. Bücher erscheinen mit Cover, Formaten und Suche und
werden beim Import als **eigenständige Kopie** (bevorzugt EPUB, sonst PDF/txt/…)
in die lokale Bibliothek geladen. Passwortgeschützte Server werden noch nicht
unterstützt (ehrliche Fehlermeldung). Nur Server-Variante.

## Goodreads-Import (Bibliotheks-CSV, lokal)

Die Goodreads-API ist seit 2020 für neue Schlüssel geschlossen – der ehrliche
Weg ist der offizielle Bibliotheks-Export: Goodreads → Bibliothek →
Import/Export → „Export library“ (CSV). Die Datei wird **lokal im Browser**
geparst (RFC 4180 inkl. BOM): Titel, Autor, Bewertung, Seitenzahl, erstes
Regal als Kategorie und Lesestatus („gelesen“ → Fortschritt 100 %) – als
**Metadaten ohne Buchdateien** (Goodreads liefert im Export keine Dateien).
Funktioniert auch im statischen Build.

## Externe Dienste (per Umgebungsvariable aktivierbar)

Vier weitere „geplante Funktionen“ sind jetzt echte, ehrliche Server-Backends –
sie werden erst aktiv, wenn die zugehörige Umgebungsvariable auf dem Reader-
Server gesetzt ist; ohne Konfiguration antwortet die Route ehrlich mit 503 und
Konfigurationshinweis (kein Schein-Erfolg):

- **Notion-Export** (`/api/notion-export`, `NOTION_TOKEN` + `NOTION_PAGE_ID`):
  erzeugt pro Export eine echte Notion-Seite aus Notizen + Markierungen
  (Überschriften, Zitat-Blöcke, Notion-Limits 2.000 Zeichen je Text und
  100 Blöcke je Seite werden eingehalten, große Exporte werden in Teile
  angehängt). Markdown-Export bleibt überall verfügbar; Obsidian ohne API
  bleibt geplant (ehrlicher Hinweis im Panel).
- **Spotify-Playlists** (`/api/spotify`, `SPOTIFY_CLIENT_ID` +
  `SPOTIFY_CLIENT_SECRET`): öffentliche Playlist-Suche passend zur Stimmung
  (Client-Credentials, kein Konto-Zugriff). Bewusst keine Wiedergabe-
  Steuerung – die bräuchte OAuth + Web Playback SDK und bleibt geplant.
- **Pocket-Import** (`/api/pocket-import`, `POCKET_CONSUMER_KEY` +
  `POCKET_ACCESS_TOKEN`): lädt die 30 neuesten ungelesenen Pocket-Artikel
  (Titel, URL, Auszug – die API liefert keinen Volltext) und speichert sie
  lokal als Web-Artikel oder Buch-Eintrag. Instapaper bietet keine öffentliche
  API und bleibt geplant.
- **Digest-E-Mail** (`/api/digest-email`, `DIGEST_EMAIL_WEBHOOK_URL`):
  verschickt den Wochen-Digest als Markdown an einen konfigurierbaren
  Webhook (n8n/Zapier/Make oder eigener Mail-Relay), der die Zustellung
  übernimmt – der Reader enthält bewusst keinen eigenen Mail-Server.

## Geplante Funktionen (bewusst als „Geplant“ markiert)

Diese Features existieren **nicht** und tun nur so, als ob: Obsidian-
Direktexport (Markdown-Export und -Import in Obsidian funktioniert),
Spotify-Wiedergabe-Steuerung, Instapaper-Import (keine öffentliche API),
Book-Clubs/Buddy-Reading (soziale Features ohne Backend),
Lese-Challenge-Battles.

## Entwicklung

```bash
npm install
npm run dev            # Entwicklung (http://localhost:3000)
npm run typecheck      # TypeScript-Prüfung (strikt)
npm run lint           # ESLint
npm run build          # Server-Build (standalone, mit API-Routen)
npm run start          # Server-Build starten (node)
npm run build:static   # Statischer Export nach ./out/ (API-Routen werden
                       # temporär entfernt und danach wiederhergestellt)
```

### Umgebungsvariablen (Server-Variante)

Die KI-API-Routen nutzen `z-ai-web-dev-sdk` und benötigen die entsprechende
Konfiguration (siehe `src/app/api/*/route.ts`). Die statische Variante
funktioniert ohne jede Konfiguration.

| Variable | Zweck | Standard |
| --- | --- | --- |
| `SYNC_TOKEN` | Zugangsschutz für den Sync-Server `/api/sync`; ohne Token läuft der Server ungeschützt (UI warnt entsprechend) | nicht gesetzt |
| `SYNC_DATA_DIR` | Verzeichnis für das Sync-Backup (`snapshot.json`) | `./sync-data` neben dem Server-Prozess |
| `SHARE_DATA_DIR` | Verzeichnis für Teilen-Links (`/api/share`, je Link eine JSON) | `./share-data` neben dem Server-Prozess |
| `NOTION_TOKEN` | Notion-Export über `/api/notion-export` (Integration mit Schreibzugriff) | nicht gesetzt → Route antwortet 503 |
| `NOTION_PAGE_ID` | Eltern-Seite in Notion, unter der Exporte angelegt werden | nicht gesetzt → Route antwortet 503 |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | Spotify-Playlist-Suche über `/api/spotify` (Client-Credentials) | nicht gesetzt → Route antwortet 503 |
| `POCKET_CONSUMER_KEY` / `POCKET_ACCESS_TOKEN` | Pocket-Artikel-Import über `/api/pocket-import` | nicht gesetzt → Route antwortet 503 |
| `DIGEST_EMAIL_WEBHOOK_URL` | Mail-Webhook für den Wochen-Digest (`/api/digest-email`) | nicht gesetzt → Route antwortet 503 |

### Architektur-Notiz

Der Code basiert auf einem Monolithen (`src/app/page.tsx`, ~10.000 Zeilen),
der bewusst noch nicht aufgeteilt wurde. Der statische Export und der
Server-Build teilen sich eine `next.config.ts`, die per Umgebungsvariable
`NEXT_PUBLIC_STATIC_EXPORT` zwischen `output: 'export'` und
`output: 'standalone'` verzweigt. PDF.js-Worker wird lokal aus `/public`
ausgeliefert (kein CDN, versionsstabil).

## Projektstruktur

```
src/
  app/
    page.tsx          # Monolith: UI, Reader, Panels
    layout.tsx        # Root-Layout, PWA-Header (relative Pfade)
    api/              # 22 Server-Routen (nur Server-Variante)
  components/
    ui/               # Genutzte shadcn/ui-Komponenten (13)
    future-feature-notice.tsx  # „Geplante Funktion“-Hinweis
  lib/
    book-store.ts     # Zustand-Store (persist + IndexedDB-Hydratation)
    file-storage.ts   # IndexedDB-Dateispeicher (localStorage bleibt klein)
    encryption.ts     # Web-Crypto-Helfer
public/
  sw.js               # Service Worker (relative Pfade)
  manifest.json       # PWA-Manifest (relative Pfade)
  pdf.worker.min.mjs  # Lokaler PDF.js-Worker
scripts/
  build-static.sh     # Statischer Build mit API-Backup/-Restore
```

## Bekannte Grenzen

- gutenberg.org sendet keine CORS-Header: Die statische PWA kann Buchdateien nicht direkt laden. Im Pages-Deploy liegen deshalb die 60 beliebtesten Bücher dem Bundle bei; alle anderen Titel werden über einen neuen Tab heruntergeladen und über „Eigenes Buch“ importiert. Die Server-Version nutzt `/api/gutenberg/download` als Proxy und kennt das Problem nicht.
- CBR/CB7/CBT/ACV-Comics: Das Entpacken erfolgt über `libarchive.js` im Browser; Fehlschläge werden als Fehlermeldung angezeigt (kein Still-Return).
- MOBI/AZW3 werden als einfacher Text angezeigt, DJVU wird noch nicht unterstützt (eigene Hinweisansicht im Reader).
- Die sozialen Features sind ohne Backend nicht funktional und deshalb entfernt bzw. als „geplant“ markiert.
