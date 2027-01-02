#!/usr/bin/env python3
"""
Bündelt die beliebtesten Project-Gutenberg-Bücher als EPUB ins statische Bundle.

Zweck: gutenberg.org sendet keine CORS-Header, deshalb kann die statische
PWA (GitHub Pages) Buchdateien nicht direkt in den Browser laden. Das
CI-Deploy lädt deshalb die Top-N-Titel des gebündelten Offline-Katalogs
(public/gutenberg-catalog.json, Sortierung nach Beliebtheit) als kleine
„epub.noimages“-Varianten nach public/books/ herunter. Die App greift auf
diese Dateien same-origin zu – kein CORS, kein Proxy, und nach dem ersten
Download hält der Service Worker sie offline vor.

Eigenschaften:
- Best effort: Netzwerkfehler überspringen einzelne Bücher, das Skript
  beendet sich immer mit Exit-Code 0 (ein ausgefallener Drittanbieter
  darf den Deploy nicht blockieren).
- Validierung: nur Dateien mit EPUB-Magic-Bytes (PK) und > 10 KiB werden
  übernommen.
- Stetige Reihenfolge: index.json listet alle erfolgreich gebündelten IDs,
  damit die App sie als zuverlässige Downloads kennzeichnen kann.

Konfiguration über Umgebungsvariablen:
- BUNDLE_BOOKS_COUNT  Anzahl Titel (Standard: 60)
- BUNDLE_BOOKS_DELAY  Pause zwischen Downloads in Sekunden (Standard: 0.4)
"""

from __future__ import annotations

import datetime
import json
import os
import pathlib
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "public" / "gutenberg-catalog.json"
OUT_DIR = ROOT / "public" / "books"


def _env(name: str, default: str) -> str:
    return os.environ.get(name) or default


COUNT = int(_env("BUNDLE_BOOKS_COUNT", "60"))
DELAY = float(_env("BUNDLE_BOOKS_DELAY", "0.4"))
TIMEOUT = 60
RETRIES = 2
MIN_SIZE = 10_240  # 10 KiB: kleinere Dateien sind Fehlerseiten/leer
USER_AGENT = "ebook-reader-deploy/1.0 (https://github.com/marco4192-ui/Ebook-reader)"

_EPUB_MAGIC = b"PK\x03\x04"


def log(message: str) -> None:
    print(f"[bundle-books] {message}", flush=True)


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        return response.read()


def is_epub(data: bytes) -> bool:
    return len(data) >= MIN_SIZE and data[:4] == _EPUB_MAGIC


def main() -> int:
    if not CATALOG_PATH.exists():
        log(f"Katalog fehlt ({CATALOG_PATH}) – nichts zu bündeln.")
        return 0

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    entries = catalog.get("books", [])
    # Der Katalog ist nach Beliebtheit sortiert – die ersten N Einträge sind
    # die weltweit meistgeladenen Titel.
    top_ids = [entry[0] for entry in entries[:COUNT]]

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bundled: list[int] = []
    failed: list[int] = []

    log(f"Lade bis zu {len(top_ids)} Bücher nach {OUT_DIR} …")

    for index, book_id in enumerate(top_ids, start=1):
        destination = OUT_DIR / f"{book_id}.epub"

        # Bereits vorhandene Dateien wiederverwenden (idempotent).
        if destination.exists() and destination.stat().st_size >= MIN_SIZE:
            bundled.append(book_id)
            continue

        url = f"https://www.gutenberg.org/ebooks/{book_id}.epub.noimages"
        success = False
        for attempt in range(1 + RETRIES):
            try:
                data = fetch(url)
                if not is_epub(data):
                    raise ValueError("Antwort ist kein EPUB (Magic-Bytes/Größe)")
                destination.write_bytes(data)
                success = True
                log(f"[{index}/{len(top_ids)}] Buch {book_id}: {len(data) // 1024} KiB")
                break
            except Exception as exc:  # noqa: BLE001 – bewusst breit gefasst
                if attempt < RETRIES:
                    time.sleep(1.5)
                else:
                    log(f"[{index}/{len(top_ids)}] Buch {book_id} FEHLGESCHLAGEN: {exc}")

        (bundled if success else failed).append(book_id)
        time.sleep(DELAY)

    index_payload = {
        "v": 1,
        "generated": datetime.date.today().isoformat(),
        "count": len(bundled),
        "books": bundled,
    }
    (OUT_DIR / "index.json").write_text(
        json.dumps(index_payload, separators=(",", ":")), encoding="utf-8"
    )
    log(f"Fertig: {len(bundled)} Bücher gebündelt, {len(failed)} fehlgeschlagen.")
    if failed:
        log(f"Übersprungene IDs: {failed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
