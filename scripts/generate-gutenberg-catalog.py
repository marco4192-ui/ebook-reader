#!/usr/bin/env python3
"""
Erzeugt public/gutenberg-catalog.json – den gebündelten Offline-Katalog für
das Gutenberg-Panel. Er dient als Fallback, wenn gutendex.com nicht
erreichbar ist (z. B. Cloudflare-Block „Just a moment…“ / HTTP 403).

Datenquellen (beide offiziell, keine erfundenen Daten):
  1. Project-Gutenberg-Katalog-CSV
     https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz
  2. Top-100-Listen (echte Download-Popularität)
     https://www.gutenberg.org/browse/scores/top

Auswahl pro Sprache:
  - Englisch: die Top-100-IDs (gestern → 7 Tage → 30 Tage, dedupliziert),
    danach aufgefüllt mit kuratierten Büchern (Bookshelves-Eintrag, aufsteigend
    nach Text# – niedrige IDs sind die klassischen Einträge).
  - Andere Sprachen: kuratierte Bücher (Bookshelves-Eintrag), aufsteigend nach
    Text#, bis zum Limit aus CAPS.

Aufruf:  python3 scripts/generate-gutenberg-catalog.py [pfad/zu/pg_catalog.csv.gz]
Ohne Argument wird die CSV von gutenberg.org heruntergeladen.
"""
import csv
import gzip
import io
import json
import re
import sys
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

CSV_URL = "https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz"
TOP_URL = "https://www.gutenberg.org/browse/scores/top"
OUT_PATH = Path(__file__).resolve().parents[1] / "public" / "gutenberg-catalog.json"

# Sprachen, die das Gutenberg-Panel anbietet (vgl. languageOptions im Panel)
LANGS = ["de", "en", "fr", "es", "it", "pt", "nl", "fi", "sv", "pl", "zh", "ja"]
# Maximale Anzahl gebündelter Bücher je Sprache
CAPS = {
    "en": 300, "de": 200, "fr": 150, "es": 100, "it": 100, "nl": 100,
    "fi": 100, "pt": 80, "sv": 60, "zh": 60, "pl": 29, "ja": 22,
}
TITLE_MAX = 140


def clean(text: str) -> str:
    """Zeilenumbrüche und Mehrfach-Leerzeichen beseitigen."""
    return re.sub(r"\s+", " ", text or "").strip()


def download(url: str) -> bytes:
    req = urllib.request.Request(
        url, headers={"User-Agent": "ebook-reader-catalog-generator/1.0"}
    )
    with urllib.request.urlopen(req, timeout=90) as r:
        return r.read()


def fetch_top_ids() -> list:
    """Top-100-EBook-IDs (gestern, 7 Tage, 30 Tage) in Prioritätsreihenfolge."""
    html = download(TOP_URL).decode("utf-8", "replace")
    blocks = re.findall(
        r"<h2[^>]*>Top 100 EBooks[^<]*</h2>\s*<ol[^>]*>(.*?)</ol>", html, re.S
    )
    ids, seen = [], set()
    for block in blocks:
        for match in re.findall(r'href="/ebooks/(\d+)"', block):
            if match not in seen:
                seen.add(match)
                ids.append(match)
    return ids


def main() -> None:
    if len(sys.argv) > 1:
        data = Path(sys.argv[1]).read_bytes()
    else:
        print(f"Lade {CSV_URL} …")
        data = download(CSV_URL)

    with gzip.open(io.BytesIO(data), "rt", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    all_by_id: dict = {}
    shelf_by_lang: dict = {lang: [] for lang in LANGS}
    for row in rows:
        if row.get("Type") != "Text":
            continue
        lang = clean(row.get("Language", "")).split(";")[0].strip()
        if lang not in LANGS:
            continue
        authors = clean(row.get("Authors", ""))
        entry = {
            "id": int(row["Text#"]),
            "title": clean(row["Title"]),
            "author": clean(authors.split(";")[0]) if authors else "Unbekannt",
            "lang": lang,
        }
        all_by_id[str(entry["id"])] = entry
        if clean(row.get("Bookshelves", "")):
            shelf_by_lang[lang].append(entry)

    print(f"Katalog: {len(all_by_id)} Texte in {len(LANGS)} Sprachen")

    selected: dict = {}  # id -> entry, Einfügereihenfolge bleibt erhalten
    top_ids = fetch_top_ids()
    top_used = 0
    for tid in top_ids:
        entry = all_by_id.get(tid)
        if entry and entry["lang"] == "en":
            selected[tid] = entry
            top_used += 1
    print(f"Top-100-Listen: {top_used} englische Titel übernommen")

    for lang in LANGS:
        cap = CAPS[lang]
        taken = sum(1 for e in selected.values() if e["lang"] == lang)
        for entry in sorted(shelf_by_lang[lang], key=lambda e: e["id"]):
            if taken >= cap:
                break
            key = str(entry["id"])
            if key in selected:
                continue
            selected[key] = entry
            taken += 1

    books = []
    for entry in selected.values():
        title = entry["title"]
        if len(title) > TITLE_MAX:
            title = title[:TITLE_MAX].rstrip() + "…"
        books.append([entry["id"], title, entry["author"], entry["lang"]])

    payload = {
        "v": 1,
        "generated": date.today().isoformat(),
        "count": len(books),
        "books": books,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    per_lang = Counter(b[3] for b in books)
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"geschrieben: {OUT_PATH} ({len(books)} Bücher, {size_kb:.0f} KB)")
    print("pro Sprache:", json.dumps(per_lang, ensure_ascii=False))


if __name__ == "__main__":
    main()
