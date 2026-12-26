#!/usr/bin/env python3
"""
Deterministic generator for Camy Piano's free beginner MusicXML catalog
(52 Ejercicios + 52 Populares + 52 Clásicas = 156 validated scores)
and PWA icons. Zero external dependencies (pure Python stdlib).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import List

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from catalog_core import SCORES_DIR, make_registrar  # noqa: E402
from catalog_ejercicios import add_ejercicios  # noqa: E402
from catalog_populares import add_populares  # noqa: E402
from catalog_clasicas import add_clasicas  # noqa: E402


def main() -> None:
    SCORES_DIR.mkdir(parents=True, exist_ok=True)
    for old in SCORES_DIR.glob("*.musicxml"):
        old.unlink()

    entries: List[dict] = []
    register = make_registrar(entries)

    add_ejercicios(register)
    add_populares(register)
    add_clasicas(register)

    counts: dict[str, int] = {}
    for e in entries:
        counts[e["category"]] = counts.get(e["category"], 0) + 1

    for req_cat in ("Ejercicios", "Populares", "Clásicas"):
        if counts.get(req_cat, 0) < 50:
            raise SystemExit(
                f"ERROR: category {req_cat!r} has only {counts.get(req_cat, 0)} scores (expected >= 50)"
            )

    catalog = {
        "version": 2,
        "title": "Biblioteca Gratuita Camy Piano",
        "count": len(entries),
        "categoryCounts": counts,
        "externalSources": [
            {
                "name": "OpenScore (GitHub)",
                "url": "https://github.com/OpenScore",
                "description": "Partituras clásicas de dominio público en formato MusicXML/MuseScore con licencias CC0 y CC-BY.",
            },
            {
                "name": "KernScores (Stanford)",
                "url": "https://kern.humdrum.org/",
                "description": "Archivo académico con cientos de obras de Bach, Mozart, Beethoven, Chopin y Joplin exportables a MusicXML y MIDI.",
            },
            {
                "name": "The Mutopia Project",
                "url": "https://www.mutopiaproject.org/",
                "description": "Biblioteca comunitaria de partituras clásicas gratuitas (MIDI, PDF y LilyPond).",
            },
            {
                "name": "PDMX Dataset (Zenodo)",
                "url": "https://zenodo.org/records/14648209",
                "description": "Más de 250.000 partituras de dominio público en formato MusicXML bajo licencia CC-BY.",
            },
        ],
        "scores": entries,
    }
    (SCORES_DIR / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Generated {len(entries)} MusicXML scores: {counts}")


if __name__ == "__main__":
    main()
