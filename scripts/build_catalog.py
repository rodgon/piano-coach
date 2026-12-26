#!/usr/bin/env python3
"""
Deterministic generator for Piano Coach's free beginner MusicXML catalog
and PWA icons. Zero external dependencies (pure Python stdlib).

All included pieces are verified public-domain compositions or original
pedagogical exercises, encoded in clean MusicXML 3.1 with accurate
grand-staff alignment, key signatures, time signatures, and measure sums.
"""

from __future__ import annotations

import json
import math
import os
import re
import struct
import zlib
from pathlib import Path
from typing import Iterable, List, Optional, Sequence, Tuple
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
SCORES_DIR = ROOT / "public" / "scores"
ICONS_DIR = ROOT / "public" / "icons"

DIVISIONS = 8  # 8 divisions per quarter note (supports up to 32nd notes cleanly)

NOTE_RE = re.compile(r"^([A-GR])([#b]?)(-?\d)?$")
STEP_TO_SEMITONE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
FIFTHS_KEY = {
    -2: "Si♭ Mayor",
    -1: "Fa Mayor",
    0: "Do Mayor",
    1: "Sol Mayor",
    2: "Re Mayor",
}
DUR_TYPES = {
    32: ("whole", False),
    24: ("half", True),
    16: ("half", False),
    12: ("quarter", True),
    8: ("quarter", False),
    6: ("eighth", True),
    4: ("eighth", False),
    3: ("16th", True),
    2: ("16th", False),
    1: ("32nd", False),
}

# An event is (pitches, beats_in_quarters, optional_lyric_or_finger)
# pitches: "C4", "R", or tuple/list like ("C4", "E4", "G4")
Event = Tuple[object, float] | Tuple[object, float, str]


def parse_pitch(token: str) -> Tuple[str, int, int, int]:
    """Return (step, alter, octave, midi)."""
    m = NOTE_RE.match(token.strip())
    if not m:
        raise ValueError(f"Invalid pitch token: {token!r}")
    step, acc, oct_s = m.groups()
    if step == "R":
        raise ValueError("Use rest handling for 'R'")
    if oct_s is None:
        raise ValueError(f"Missing octave in pitch: {token!r}")
    alter = 1 if acc == "#" else (-1 if acc == "b" else 0)
    octave = int(oct_s)
    midi = (octave + 1) * 12 + STEP_TO_SEMITONE[step] + alter
    return step, alter, octave, midi


def beats_to_divs(beats: float) -> int:
    val = beats * DIVISIONS
    rounded = round(val)
    if abs(val - rounded) > 1e-6:
        raise ValueError(f"Beat value {beats} does not map cleanly to DIVISIONS={DIVISIONS}")
    return int(rounded)


def split_duration(divs: int) -> List[int]:
    """Split a duration into standard single-notehead MusicXML durations."""
    if divs in DUR_TYPES:
        return [divs]
    pieces: List[int] = []
    remaining = divs
    for candidate in sorted(DUR_TYPES.keys(), reverse=True):
        while remaining >= candidate:
            pieces.append(candidate)
            remaining -= candidate
    if remaining != 0:
        raise ValueError(f"Cannot split duration {divs}")
    return pieces


def render_note_xml(
    pitch_token: str,
    divs: int,
    staff: int,
    voice: int,
    is_chord: bool = False,
    tie_start: bool = False,
    tie_stop: bool = False,
    fingering: Optional[str] = None,
) -> str:
    n_type, dotted = DUR_TYPES[divs]
    lines: List[str] = ["      <note>"]
    if is_chord:
        lines.append("        <chord/>")
    if pitch_token == "R":
        lines.append("        <rest/>")
    else:
        step, alter, octave, _ = parse_pitch(pitch_token)
        lines.append("        <pitch>")
        lines.append(f"          <step>{step}</step>")
        if alter != 0:
            lines.append(f"          <alter>{alter}</alter>")
        lines.append(f"          <octave>{octave}</octave>")
        lines.append("        </pitch>")
    lines.append(f"        <duration>{divs}</duration>")
    if tie_stop:
        lines.append('        <tie type="stop"/>')
    if tie_start:
        lines.append('        <tie type="start"/>')
    lines.append(f"        <voice>{voice}</voice>")
    lines.append(f"        <type>{n_type}</type>")
    if dotted:
        lines.append("        <dot/>")
    lines.append(f"        <staff>{staff}</staff>")
    if tie_start or tie_stop or fingering:
        lines.append("        <notations>")
        if tie_stop:
            lines.append('          <tied type="stop"/>')
        if tie_start:
            lines.append('          <tied type="start"/>')
        if fingering and pitch_token != "R" and not is_chord:
            lines.append("          <technical>")
            lines.append(f"            <fingering>{escape(fingering)}</fingering>")
            lines.append("          </technical>")
        lines.append("        </notations>")
    lines.append("      </note>")
    return "\n".join(lines)


def build_measure_voice(
    events: Sequence[Event],
    staff: int,
    voice: int,
    expected_divs: int,
) -> Tuple[str, int, List[int]]:
    xml_parts: List[str] = []
    total = 0
    midis: List[int] = []
    for ev in events:
        if len(ev) == 2:
            raw_p, beats = ev
            finger = None
        else:
            raw_p, beats, finger = ev  # type: ignore[misc]
        divs = beats_to_divs(beats)
        total += divs
        chunks = split_duration(divs)
        if isinstance(raw_p, str):
            pitches = [raw_p]
        else:
            pitches = list(raw_p)
        for p in pitches:
            if p != "R":
                midis.append(parse_pitch(p)[3])
        for ci, chunk in enumerate(chunks):
            tie_stop = ci > 0 and pitches[0] != "R"
            tie_start = ci < len(chunks) - 1 and pitches[0] != "R"
            for pi, p in enumerate(pitches):
                xml_parts.append(
                    render_note_xml(
                        p,
                        chunk,
                        staff=staff,
                        voice=voice,
                        is_chord=(pi > 0),
                        tie_start=tie_start,
                        tie_stop=tie_stop,
                        fingering=(finger if ci == 0 and pi == 0 else None),
                    )
                )
    if total != expected_divs:
        raise ValueError(
            f"Measure staff={staff} voice={voice} duration mismatch: got {total}, expected {expected_divs}"
        )
    return "\n".join(xml_parts), total, midis


def build_musicxml(
    title: str,
    composer: str,
    beats_per_measure: int,
    beat_type: int,
    fifths: int,
    tempo: int,
    rh_measures: Sequence[Sequence[Event]],
    lh_measures: Optional[Sequence[Sequence[Event]]] = None,
    pickup_beats: Optional[float] = None,
) -> Tuple[str, dict]:
    has_lh = lh_measures is not None and len(lh_measures) > 0
    if has_lh and len(lh_measures) != len(rh_measures):  # type: ignore[arg-type]
        raise ValueError(f"{title}: RH measures ({len(rh_measures)}) != LH measures ({len(lh_measures)})")

    full_measure_divs = beats_to_divs(beats_per_measure * (4.0 / beat_type))
    all_midis: List[int] = []
    rh_notes = 0
    lh_notes = 0

    lines: List[str] = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" '
        '"http://www.musicxml.org/dtds/partwise.dtd">',
        '<score-partwise version="3.1">',
        "  <work>",
        f"    <work-title>{escape(title)}</work-title>",
        "  </work>",
        "  <identification>",
        f'    <creator type="composer">{escape(composer)}</creator>',
        "    <encoding>",
        "      <software>Piano Coach Catalog Builder</software>",
        "    </encoding>",
        "  </identification>",
        "  <part-list>",
        '    <score-part id="P1">',
        "      <part-name>Piano</part-name>",
        "      <part-abbreviation>Pno.</part-abbreviation>",
        "      <score-instrument id=\"P1-I1\">",
        "        <instrument-name>Acoustic Grand Piano</instrument-name>",
        "      </score-instrument>",
        "      <midi-instrument id=\"P1-I1\">",
        "        <midi-channel>1</midi-channel>",
        "        <midi-program>1</midi-program>",
        "      </midi-instrument>",
        "    </score-part>",
        "  </part-list>",
        '  <part id="P1">',
    ]

    for idx, rh_ev in enumerate(rh_measures):
        m_num = idx + 1
        expected = beats_to_divs(pickup_beats) if (idx == 0 and pickup_beats is not None) else full_measure_divs
        implicit_attr = ' implicit="yes"' if (idx == 0 and pickup_beats is not None) else ""
        lines.append(f'    <measure number="{m_num}"{implicit_attr}>')
        if idx == 0:
            lines.append("      <attributes>")
            lines.append(f"        <divisions>{DIVISIONS}</divisions>")
            lines.append("        <key>")
            lines.append(f"          <fifths>{fifths}</fifths>")
            lines.append("        </key>")
            lines.append("        <time>")
            lines.append(f"          <beats>{beats_per_measure}</beats>")
            lines.append(f"          <beat-type>{beat_type}</beat-type>")
            lines.append("        </time>")
            lines.append(f"        <staves>{2 if has_lh else 1}</staves>")
            lines.append('        <clef number="1">')
            lines.append("          <sign>G</sign>")
            lines.append("          <line>2</line>")
            lines.append("        </clef>")
            if has_lh:
                lines.append('        <clef number="2">')
                lines.append("          <sign>F</sign>")
                lines.append("          <line>4</line>")
                lines.append("        </clef>")
            lines.append("      </attributes>")
            lines.append('      <direction placement="above">')
            lines.append("        <direction-type>")
            lines.append("          <metronome>")
            lines.append("            <beat-unit>quarter</beat-unit>")
            lines.append(f"            <per-minute>{tempo}</per-minute>")
            lines.append("          </metronome>")
            lines.append("        </direction-type>")
            lines.append(f'        <sound tempo="{tempo}"/>')
            lines.append("      </direction>")

        rh_xml, _, rh_midis = build_measure_voice(rh_ev, staff=1, voice=1, expected_divs=expected)
        lines.append(rh_xml)
        all_midis.extend(rh_midis)
        rh_notes += len(rh_midis)

        if has_lh:
            lh_ev = lh_measures[idx]  # type: ignore[index]
            lines.append("      <backup>")
            lines.append(f"        <duration>{expected}</duration>")
            lines.append("      </backup>")
            lh_xml, _, lh_midis = build_measure_voice(lh_ev, staff=2, voice=2, expected_divs=expected)
            lines.append(lh_xml)
            all_midis.extend(lh_midis)
            lh_notes += len(lh_midis)

        if idx == len(rh_measures) - 1:
            lines.append('      <barline location="right">')
            lines.append("        <bar-style>light-heavy</bar-style>")
            lines.append("      </barline>")
        lines.append("    </measure>")

    lines.append("  </part>")
    lines.append("</score-partwise>")

    total_quarters = (
        (pickup_beats if pickup_beats is not None else 0.0)
        + (len(rh_measures) - (1 if pickup_beats is not None else 0)) * beats_per_measure * (4.0 / beat_type)
    )
    duration_sec = round((total_quarters / tempo) * 60)

    stats = {
        "measures": len(rh_measures),
        "noteCount": len(all_midis),
        "rhNoteCount": rh_notes,
        "lhNoteCount": lh_notes,
        "minMidi": min(all_midis) if all_midis else 60,
        "maxMidi": max(all_midis) if all_midis else 60,
        "durationSec": duration_sec,
        "hands": "both" if has_lh else "right",
    }
    return "\n".join(lines) + "\n", stats


def make_catalog_entries() -> List[dict]:
    entries: List[dict] = []

    def register(
        piece_id: str,
        title: str,
        composer: str,
        category: str,
        difficulty: int,
        difficulty_label: str,
        key_label: str,
        time_sig: str,
        tempo: int,
        fifths: int,
        beats: int,
        beat_type: int,
        description: str,
        rh: Sequence[Sequence[Event]],
        lh: Optional[Sequence[Sequence[Event]]] = None,
        pickup: Optional[float] = None,
        tags: Optional[List[str]] = None,
    ) -> None:
        xml, stats = build_musicxml(
            title=title,
            composer=composer,
            beats_per_measure=beats,
            beat_type=beat_type,
            fifths=fifths,
            tempo=tempo,
            rh_measures=rh,
            lh_measures=lh,
            pickup_beats=pickup,
        )
        filename = f"{piece_id}.musicxml"
        (SCORES_DIR / filename).write_text(xml, encoding="utf-8")
        entries.append(
            {
                "id": piece_id,
                "title": title,
                "composer": composer,
                "category": category,
                "difficulty": difficulty,
                "difficultyLabel": difficulty_label,
                "key": key_label,
                "timeSignature": time_sig,
                "tempo": tempo,
                "description": description,
                "file": f"./scores/{filename}",
                "license": "Dominio público",
                "source": "Piano Coach (catálogo gratuito)",
                "tags": tags or [],
                **stats,
            }
        )

    # 1. Calentamiento 5 dedos (Do-Sol) — Nivel 0
    register(
        piece_id="ejercicio-cinco-dedos",
        title="Ejercicio de 5 Dedos (Do–Sol)",
        composer="Didáctico",
        category="Ejercicios",
        difficulty=0,
        difficulty_label="Muy fácil",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=72,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Ideal para el primer día: coloca la mano derecha en Do4–Sol4 y sigue la digitación 1-2-3-4-5.",
        tags=["calentamiento", "digitación", "mano derecha"],
        rh=[
            [("C4", 1, "1"), ("D4", 1, "2"), ("E4", 1, "3"), ("F4", 1, "4")],
            [("G4", 1, "5"), ("F4", 1, "4"), ("E4", 1, "3"), ("D4", 1, "2")],
            [("C4", 1, "1"), ("E4", 1, "3"), ("G4", 1, "5"), ("E4", 1, "3")],
            [("D4", 1, "2"), ("F4", 1, "4"), ("E4", 1, "3"), ("D4", 1, "2")],
            [("C4", 2, "1"), ("G4", 2, "5")],
            [("F4", 1, "4"), ("E4", 1, "3"), ("D4", 1, "2"), ("C4", 1, "1")],
            [("C4", 4, "1")],
        ],
    )

    # 2. Escala de Do Mayor — Nivel 0 (2 manos en paralelo por octava)
    register(
        piece_id="escala-do-mayor",
        title="Escala de Do Mayor (Dos Manos)",
        composer="Didáctico",
        category="Ejercicios",
        difficulty=0,
        difficulty_label="Muy fácil",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=70,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Aprende las teclas blancas desde Do hasta Do subiendo y bajando con mano derecha e izquierda.",
        tags=["escala", "técnica", "dos manos"],
        rh=[
            [("C4", 1, "1"), ("D4", 1, "2"), ("E4", 1, "3"), ("F4", 1, "1")],
            [("G4", 1, "2"), ("A4", 1, "3"), ("B4", 1, "4"), ("C5", 1, "5")],
            [("C5", 1, "5"), ("B4", 1, "4"), ("A4", 1, "3"), ("G4", 1, "2")],
            [("F4", 1, "1"), ("E4", 1, "3"), ("D4", 1, "2"), ("C4", 1, "1")],
        ],
        lh=[
            [("C3", 1, "5"), ("D3", 1, "4"), ("E3", 1, "3"), ("F3", 1, "2")],
            [("G3", 1, "1"), ("A3", 1, "3"), ("B3", 1, "2"), ("C4", 1, "1")],
            [("C4", 1, "1"), ("B3", 1, "2"), ("A3", 1, "3"), ("G3", 1, "1")],
            [("F3", 1, "2"), ("E3", 1, "3"), ("D3", 1, "4"), ("C3", 1, "5")],
        ],
    )

    # 3. Acordes básicos (Do, Lam, Fa, Sol) — Nivel 1
    register(
        piece_id="acordes-basicos",
        title="Primeros Acordes (Do · Lam · Fa · Sol)",
        composer="Didáctico",
        category="Ejercicios",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=64,
        fifths=0,
        beats=4,
        beat_type=4,
        description="La progresión más famosa de la música pop y clásica. Ideal para probar detección de acordes con MIDI o micrófono.",
        tags=["acordes", "armonía", "dos manos"],
        rh=[
            [(("C4", "E4", "G4"), 2), (("C4", "E4", "G4"), 2)],
            [(("C4", "E4", "A4"), 2), (("C4", "E4", "A4"), 2)],
            [(("C4", "F4", "A4"), 2), (("C4", "F4", "A4"), 2)],
            [(("B3", "D4", "G4"), 2), (("B3", "D4", "G4"), 2)],
            [(("C4", "E4", "G4"), 4)],
        ],
        lh=[
            [("C3", 4)],
            [("A2", 4)],
            [("F2", 4)],
            [("G2", 4)],
            [("C3", 4)],
        ],
    )

    # 4. Estrellita, ¿Dónde Estás? (Twinkle Twinkle) — Nivel 1
    register(
        piece_id="estrellita",
        title="Estrellita, ¿Dónde Estás?",
        composer="Tradicional / W. A. Mozart",
        category="Populares",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=84,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Melodía clásica infantil en Do Mayor. Perfecta para soltarse leyendo negras y blancas.",
        tags=["infantil", "famosa", "mano derecha"],
        rh=[
            [("C4", 1, "1"), ("C4", 1), ("G4", 1, "5"), ("G4", 1)],
            [("A4", 1), ("A4", 1), ("G4", 2)],
            [("F4", 1), ("F4", 1), ("E4", 1), ("E4", 1)],
            [("D4", 1), ("D4", 1), ("C4", 2)],
            [("G4", 1), ("G4", 1), ("F4", 1), ("F4", 1)],
            [("E4", 1), ("E4", 1), ("D4", 2)],
            [("G4", 1), ("G4", 1), ("F4", 1), ("F4", 1)],
            [("E4", 1), ("E4", 1), ("D4", 2)],
            [("C4", 1), ("C4", 1), ("G4", 1), ("G4", 1)],
            [("A4", 1), ("A4", 1), ("G4", 2)],
            [("F4", 1), ("F4", 1), ("E4", 1), ("E4", 1)],
            [("D4", 1), ("D4", 1), ("C4", 2)],
        ],
    )

    # 5. Oda a la Alegría (Fácil - 1 mano) — Nivel 1
    register(
        piece_id="oda-a-la-alegria-facil",
        title="Oda a la Alegría (Fácil)",
        composer="L. van Beethoven",
        category="Clásicas",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=92,
        fifths=0,
        beats=4,
        beat_type=4,
        description="El tema inolvidable de la Novena Sinfonía usando solo los 5 dedos en posición de Do.",
        tags=["beethoven", "5 dedos", "mano derecha"],
        rh=[
            [("E4", 1, "3"), ("E4", 1), ("F4", 1, "4"), ("G4", 1, "5")],
            [("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1, "2")],
            [("C4", 1, "1"), ("C4", 1), ("D4", 1), ("E4", 1)],
            [("E4", 1.5), ("D4", 0.5), ("D4", 2)],
            [("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1)],
            [("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1)],
            [("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1)],
            [("D4", 1.5), ("C4", 0.5), ("C4", 2)],
            [("D4", 1), ("D4", 1), ("E4", 1), ("C4", 1)],
            [("D4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1)],
            [("D4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 1), ("D4", 1)],
            [("C4", 1), ("D4", 1), ("G3", 2)],
            [("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1)],
            [("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1)],
            [("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1)],
            [("D4", 1.5), ("C4", 0.5), ("C4", 2)],
        ],
    )

    # 6. Oda a la Alegría (Dos Manos) — Nivel 2
    register(
        piece_id="oda-a-la-alegria-dos-manos",
        title="Oda a la Alegría (Dos Manos)",
        composer="L. van Beethoven",
        category="Clásicas",
        difficulty=2,
        difficulty_label="Básico",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=88,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Versión a dos manos con bajo sencillo en redondas y blancas. Ideal para dar el salto al gran pentagrama.",
        tags=["beethoven", "dos manos", "gran pentagrama"],
        rh=[
            [("E4", 1, "3"), ("E4", 1), ("F4", 1, "4"), ("G4", 1, "5")],
            [("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1, "2")],
            [("C4", 1, "1"), ("C4", 1), ("D4", 1), ("E4", 1)],
            [("E4", 1.5), ("D4", 0.5), ("D4", 2)],
            [("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1)],
            [("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1)],
            [("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1)],
            [("D4", 1.5), ("C4", 0.5), ("C4", 2)],
            [("D4", 1), ("D4", 1), ("E4", 1), ("C4", 1)],
            [("D4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1)],
            [("D4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 1), ("D4", 1)],
            [("C4", 1), ("D4", 1), ("G3", 2)],
            [("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1)],
            [("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1)],
            [("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1)],
            [("D4", 1.5), ("C4", 0.5), ("C4", 2)],
        ],
        lh=[
            [("C3", 4, "5")],
            [("G3", 4, "1")],
            [("C3", 4, "5")],
            [("G3", 4, "1")],
            [("C3", 4, "5")],
            [("G3", 4, "1")],
            [("C3", 2, "5"), ("F3", 2, "2")],
            [("G3", 2, "1"), ("C3", 2, "5")],
            [("G3", 4, "1")],
            [("G3", 2, "1"), ("C3", 2, "5")],
            [("G3", 2, "1"), ("C3", 2, "5")],
            [("F3", 2, "2"), ("G3", 2, "1")],
            [("C3", 4, "5")],
            [("G3", 4, "1")],
            [("C3", 2, "5"), ("F3", 2, "2")],
            [("G3", 2, "1"), ("C3", 2, "5")],
        ],
    )

    # 7. Frère Jacques (Fray Santiago) — Nivel 1
    register(
        piece_id="fray-santiago",
        title="Fray Santiago (Frère Jacques)",
        composer="Tradicional",
        category="Populares",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=92,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Canción popular repetitiva ideal para ganar seguridad en la lectura de notas en Do Mayor.",
        tags=["infantil", "repetitiva", "mano derecha"],
        rh=[
            [("C4", 1, "1"), ("D4", 1), ("E4", 1), ("C4", 1)],
            [("C4", 1), ("D4", 1), ("E4", 1), ("C4", 1)],
            [("E4", 1), ("F4", 1), ("G4", 2)],
            [("E4", 1), ("F4", 1), ("G4", 2)],
            [("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1)],
            [("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1)],
            [("C4", 1), ("G3", 1), ("C4", 2)],
            [("C4", 1), ("G3", 1), ("C4", 2)],
        ],
    )

    # 8. María tenía un corderito — Nivel 1
    register(
        piece_id="maria-tenia-un-corderito",
        title="María Tenía un Corderito",
        composer="Tradicional",
        category="Populares",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=92,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Solo usa cuatro notas (Do, Re, Mi, Sol). Excelente para practicar los primeros días sin mover la mano.",
        tags=["muy fácil", "infantil", "4 notas"],
        rh=[
            [("E4", 1, "3"), ("D4", 1, "2"), ("C4", 1, "1"), ("D4", 1, "2")],
            [("E4", 1), ("E4", 1), ("E4", 2)],
            [("D4", 1), ("D4", 1), ("D4", 2)],
            [("E4", 1), ("G4", 1, "5"), ("G4", 2)],
            [("E4", 1), ("D4", 1), ("C4", 1), ("D4", 1)],
            [("E4", 1), ("E4", 1), ("E4", 1), ("E4", 1)],
            [("D4", 1), ("D4", 1), ("E4", 1), ("D4", 1)],
            [("C4", 4)],
        ],
    )

    # 9. Au Clair de la Lune — Nivel 1
    register(
        piece_id="au-clair-de-la-lune",
        title="A la Luz de la Luna",
        composer="Tradicional francesa",
        category="Populares",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=84,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Una pieza francesa dulce y muy lenta con solo cinco notas en posición de Do.",
        tags=["francesa", "5 dedos", "lenta"],
        rh=[
            [("C4", 1, "1"), ("C4", 1), ("C4", 1), ("D4", 1, "2")],
            [("E4", 2, "3"), ("D4", 2, "2")],
            [("C4", 1), ("E4", 1), ("D4", 1), ("D4", 1)],
            [("C4", 4)],
            [("C4", 1), ("C4", 1), ("C4", 1), ("D4", 1)],
            [("E4", 2), ("D4", 2)],
            [("C4", 1), ("E4", 1), ("D4", 1), ("D4", 1)],
            [("C4", 4)],
            [("D4", 1), ("D4", 1), ("D4", 1), ("D4", 1)],
            [("A3", 2), ("A3", 2)],
            [("D4", 1), ("C4", 1), ("B3", 1), ("A3", 1)],
            [("G3", 4)],
            [("C4", 1), ("C4", 1), ("C4", 1), ("D4", 1)],
            [("E4", 2), ("D4", 2)],
            [("C4", 1), ("E4", 1), ("D4", 1), ("D4", 1)],
            [("C4", 4)],
        ],
    )

    # 10. Jingle Bells (Estribillo) — Nivel 1
    register(
        piece_id="jingle-bells",
        title="Jingle Bells (Estribillo)",
        composer="J. Pierpont",
        category="Populares",
        difficulty=1,
        difficulty_label="Inicial",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=104,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Alegre y muy divertida para practicar ritmo con negras, blancas y notas repetidas.",
        tags=["navidad", "alegre", "5 dedos"],
        rh=[
            [("E4", 1, "3"), ("E4", 1), ("E4", 2)],
            [("E4", 1), ("E4", 1), ("E4", 2)],
            [("E4", 1), ("G4", 1, "5"), ("C4", 1.5, "1"), ("D4", 0.5, "2")],
            [("E4", 4)],
            [("F4", 1, "4"), ("F4", 1), ("F4", 1.5), ("F4", 0.5)],
            [("F4", 1), ("E4", 1), ("E4", 1), ("E4", 0.5), ("E4", 0.5)],
            [("E4", 1), ("D4", 1), ("D4", 1), ("E4", 1)],
            [("D4", 2), ("G4", 2)],
            [("E4", 1), ("E4", 1), ("E4", 2)],
            [("E4", 1), ("E4", 1), ("E4", 2)],
            [("E4", 1), ("G4", 1), ("C4", 1.5), ("D4", 0.5)],
            [("E4", 4)],
            [("F4", 1), ("F4", 1), ("F4", 1.5), ("F4", 0.5)],
            [("F4", 1), ("E4", 1), ("E4", 1), ("E4", 0.5), ("E4", 0.5)],
            [("G4", 1), ("G4", 1), ("F4", 1), ("D4", 1)],
            [("C4", 4)],
        ],
    )

    # 11. Noche de Paz (Fácil - 2 manos) — Nivel 2
    register(
        piece_id="noche-de-paz",
        title="Noche de Paz",
        composer="F. X. Gruber",
        category="Populares",
        difficulty=2,
        difficulty_label="Básico",
        key_label="Do Mayor",
        time_sig="3/4",
        tempo=78,
        fifths=0,
        beats=3,
        beat_type=4,
        description="En compás de 3/4 con acompañamiento muy suave en la mano izquierda.",
        tags=["navidad", "3/4", "dos manos"],
        rh=[
            [("G4", 1.5), ("A4", 0.5), ("G4", 1)],
            [("E4", 3)],
            [("G4", 1.5), ("A4", 0.5), ("G4", 1)],
            [("E4", 3)],
            [("D5", 2), ("D5", 1)],
            [("B4", 3)],
            [("C5", 2), ("C5", 1)],
            [("G4", 3)],
            [("A4", 2), ("A4", 1)],
            [("C5", 1.5), ("B4", 0.5), ("A4", 1)],
            [("G4", 1.5), ("A4", 0.5), ("G4", 1)],
            [("E4", 3)],
        ],
        lh=[
            [("C3", 3)],
            [("C3", 3)],
            [("C3", 3)],
            [("C3", 3)],
            [("G2", 3)],
            [("G2", 3)],
            [("C3", 3)],
            [("C3", 3)],
            [("F2", 3)],
            [("F2", 3)],
            [("C3", 3)],
            [("C3", 3)],
        ],
    )

    # 12. Canción de Cuna (Brahms) — Nivel 2
    register(
        piece_id="cancion-de-cuna-brahms",
        title="Canción de Cuna (Lullaby)",
        composer="J. Brahms",
        category="Clásicas",
        difficulty=2,
        difficulty_label="Básico",
        key_label="Do Mayor",
        time_sig="3/4",
        tempo=80,
        fifths=0,
        beats=3,
        beat_type=4,
        description="El famoso vals de cuna de Brahms transpuesto a Do Mayor para tocarlo sin teclas negras.",
        tags=["brahms", "3/4", "lenta"],
        pickup=1.0,
        rh=[
            [("E4", 0.5), ("E4", 0.5)],
            [("G4", 2), ("E4", 0.5), ("E4", 0.5)],
            [("G4", 2), ("E4", 0.5), ("G4", 0.5)],
            [("C5", 1), ("B4", 1.5), ("A4", 0.5)],
            [("A4", 1), ("G4", 1), ("D4", 0.5), ("E4", 0.5)],
            [("F4", 1), ("D4", 1), ("D4", 0.5), ("E4", 0.5)],
            [("F4", 2), ("D4", 0.5), ("F4", 0.5)],
            [("B4", 0.5), ("A4", 0.5), ("G4", 1), ("B4", 1)],
            [("C5", 2), ("C4", 0.5), ("C4", 0.5)],
            [("C5", 2), ("A4", 0.5), ("F4", 0.5)],
            [("G4", 2), ("E4", 0.5), ("C4", 0.5)],
            [("F4", 1), ("G4", 1), ("A4", 1)],
            [("G4", 2), ("C4", 0.5), ("C4", 0.5)],
            [("C5", 2), ("A4", 0.5), ("F4", 0.5)],
            [("G4", 2), ("E4", 0.5), ("C4", 0.5)],
            [("F4", 1), ("E4", 1), ("D4", 1)],
            [("C4", 3)],
        ],
    )

    # 13. Minueto en Sol Mayor (BWV Anh. 114 - primeros 8 compases) — Nivel 2
    register(
        piece_id="minueto-en-sol",
        title="Minueto en Sol Mayor (Inicio)",
        composer="C. Petzold / J. S. Bach",
        category="Clásicas",
        difficulty=2,
        difficulty_label="Básico",
        key_label="Sol Mayor",
        time_sig="3/4",
        tempo=92,
        fifths=1,
        beats=3,
        beat_type=4,
        description="Primera frase del celebérrimo minueto del Cuaderno de Anna Magdalena. Introduce Fa# en la armadura.",
        tags=["bach", "barroco", "dos manos", "sol mayor"],
        rh=[
            [("D5", 1, "5"), ("G4", 0.5, "1"), ("A4", 0.5, "2"), ("B4", 0.5, "3"), ("C5", 0.5, "4")],
            [("D5", 1, "5"), ("G4", 1, "1"), ("G4", 1, "1")],
            [("E5", 1, "5"), ("C5", 0.5, "3"), ("D5", 0.5, "4"), ("E5", 0.5, "5"), ("F#5", 0.5, "4")],
            [("G5", 1, "5"), ("G4", 1, "1"), ("G4", 1, "1")],
            [("C5", 1, "4"), ("D5", 0.5, "5"), ("C5", 0.5, "4"), ("B4", 0.5, "3"), ("A4", 0.5, "2")],
            [("B4", 1, "3"), ("C5", 0.5, "4"), ("B4", 0.5, "3"), ("A4", 0.5, "2"), ("G4", 0.5, "1")],
            [("F#4", 1, "2"), ("G4", 0.5, "1"), ("A4", 0.5, "2"), ("B4", 0.5, "3"), ("G4", 0.5, "1")],
            [("A4", 3, "2")],
        ],
        lh=[
            [(("G3", "B3"), 2), ("A3", 1)],
            [("B3", 3)],
            [("C4", 3)],
            [("B3", 3)],
            [("A3", 3)],
            [("G3", 3)],
            [("D3", 2), ("B3", 0.5), ("G3", 0.5)],
            [("D3", 1), ("D4", 0.5), ("C4", 0.5), ("B3", 0.5), ("A3", 0.5)],
        ],
    )

    # 14. Para Elisa (Tema principal) — Nivel 2
    register(
        piece_id="para-elisa",
        title="Para Elisa (Tema Principal)",
        composer="L. van Beethoven",
        category="Clásicas",
        difficulty=2,
        difficulty_label="Básico",
        key_label="La menor",
        time_sig="3/8",
        tempo=60,
        fifths=0,
        beats=3,
        beat_type=8,
        description="El comienzo más icónico del piano. Usa Mi–Re#–Mi y un acompañamiento sencillo en La menor y Mi Mayor.",
        tags=["beethoven", "famosa", "dos manos"],
        pickup=0.5,
        rh=[
            [("E5", 0.25, "5"), ("D#5", 0.25, "4")],
            [("E5", 0.25), ("D#5", 0.25), ("E5", 0.25), ("B4", 0.25), ("D5", 0.25), ("C5", 0.25)],
            [("A4", 0.5), ("R", 0.25), ("C4", 0.25), ("E4", 0.25), ("A4", 0.25)],
            [("B4", 0.5), ("R", 0.25), ("E4", 0.25), ("G#4", 0.25), ("B4", 0.25)],
            [("C5", 0.5), ("R", 0.25), ("E4", 0.25), ("E5", 0.25), ("D#5", 0.25)],
            [("E5", 0.25), ("D#5", 0.25), ("E5", 0.25), ("B4", 0.25), ("D5", 0.25), ("C5", 0.25)],
            [("A4", 0.5), ("R", 0.25), ("C4", 0.25), ("E4", 0.25), ("A4", 0.25)],
            [("B4", 0.5), ("R", 0.25), ("E4", 0.25), ("C5", 0.25), ("B4", 0.25)],
            [("A4", 1.0), ("R", 0.5)],
        ],
        lh=[
            [("R", 0.5)],
            [("R", 1.5)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
            [("E2", 0.25), ("E3", 0.25), ("G#3", 0.25), ("R", 0.75)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
            [("R", 1.5)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
            [("E2", 0.25), ("E3", 0.25), ("G#3", 0.25), ("R", 0.75)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
        ],
    )

    # 15. Preludio en Do Mayor BWV 846 (Inicio) — Nivel 2
    def prelude_pair(lh_bass: str, lh_top: str, rh1: str, rh2: str, rh3: str) -> Tuple[List[Event], List[Event]]:
        rh = [
            ("R", 0.5), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25), (rh2, 0.25), (rh3, 0.25), (rh1, 0.25),
            ("R", 0.5), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25), (rh2, 0.25), (rh3, 0.25), (rh1, 0.25),
        ]
        # Wait: 0.5 + 6*0.25 = 2.0 beats each half -> fix exact 16th pattern of Bach BWV 846:
        rh = [
            ("R", 0.5), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25), (rh2, 0.25), (rh3, 0.25), (rh1, 0.25),
        ]
        # Bach BWV 846 bar = 2 identical half-bars of 8 sixteenth notes:
        # 1: bass(16th) 2: mid(16th) 3: rh1 4: rh2 5: rh3 6: rh1 7: rh2 8: rh3 (2 beats)
        rh = [
            ("R", 0.5), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25),
            ("R", 0.5), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25), (rh1, 0.25), (rh2, 0.25), (rh3, 0.25),
        ]
        lh = [
            (lh_bass, 0.25), (lh_top, 1.75),
            (lh_bass, 0.25), (lh_top, 1.75),
        ]
        return rh, lh

    p_pairs = [
        prelude_pair("C4", "E4", "G4", "C5", "E5"),
        prelude_pair("C4", "D4", "A4", "D5", "F5"),
        prelude_pair("B3", "D4", "G4", "D5", "F5"),
        prelude_pair("C4", "E4", "G4", "C5", "E5"),
        prelude_pair("C4", "E4", "A4", "E5", "A5"),
        prelude_pair("C4", "D4", "F#4", "A4", "D5"),
        prelude_pair("B3", "D4", "G4", "D5", "G5"),
        prelude_pair("B3", "C4", "E4", "G4", "C5"),
    ]
    register(
        piece_id="bach-preludio-do-mayor",
        title="Preludio en Do Mayor (BWV 846, Inicio)",
        composer="J. S. Bach",
        category="Clásicas",
        difficulty=2,
        difficulty_label="Básico",
        key_label="Do Mayor",
        time_sig="4/4",
        tempo=68,
        fifths=0,
        beats=4,
        beat_type=4,
        description="Los primeros 8 compases del preludio más famoso de Bach. Excelente para practicar arpegios relajados.",
        tags=["bach", "arpegios", "dos manos"],
        rh=[p[0] for p in p_pairs],
        lh=[p[1] for p in p_pairs],
    )

    return entries


def write_png(path: Path, width: int, height: int, rgba_rows: List[bytes]) -> None:
    """Write a valid PNG file using only Python stdlib."""
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = b"".join(b"\x00" + row for row in rgba_rows)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def generate_icon_png(path: Path, size: int) -> None:
    rows: List[bytes] = []
    radius = size * 0.22
    pad = size * 0.14
    for y in range(size):
        row = bytearray()
        for x in range(size):
            # Rounded-square background gradient (slate-900 -> indigo/sky)
            t = (x + y) / (2.0 * max(1, size - 1))
            r = int(15 + (14 - 15) * t)
            g = int(23 + (165 - 23) * (t * 0.35))
            b = int(42 + (233 - 42) * (t * 0.45))
            a = 255

            # Piano icon inside padded box
            px0, py0 = pad, size * 0.22
            px1, py1 = size - pad, size * 0.78
            if px0 <= x <= px1 and py0 <= y <= py1:
                rel_x = (x - px0) / (px1 - px0)
                rel_y = (y - py0) / (py1 - py0)
                # 5 white keys with thin dividers
                key_pos = rel_x * 5.0
                if abs(key_pos - round(key_pos)) < 0.04 and 0 < key_pos < 5:
                    r, g, b = 30, 41, 59
                else:
                    # Highlight middle key in sky blue
                    if 2.0 <= key_pos < 3.0 and rel_y > 0.56:
                        r, g, b = 56, 189, 248
                    else:
                        r, g, b = 248, 250, 252
                # Black keys on top 58%
                if rel_y < 0.58:
                    for bk in (1.0, 2.0, 4.0):
                        if abs(key_pos - bk) < 0.30:
                            r, g, b = 15, 23, 42
                # Outer subtle border
                if x - px0 < 2 or px1 - x < 2 or y - py0 < 2 or py1 - y < 2:
                    r, g, b = 56, 189, 248
            # Subtle corner clip
            cx = min(max(x, radius), size - 1 - radius)
            cy = min(max(y, radius), size - 1 - radius)
            if math.hypot(x - cx, y - cy) > radius:
                a = 255  # keep opaque for Apple touch icon maskability
            row.extend((r, g, b, a))
        rows.append(bytes(row))
    write_png(path, size, size, rows)


def generate_icons() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#0c4a6e"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#bg)"/>
  <g transform="translate(18, 28)">
    <rect width="92" height="72" rx="8" fill="#f8fafc" stroke="#38bdf8" stroke-width="3"/>
    <line x1="18.4" y1="0" x2="18.4" y2="72" stroke="#1e293b" stroke-width="2"/>
    <line x1="36.8" y1="0" x2="36.8" y2="72" stroke="#1e293b" stroke-width="2"/>
    <line x1="55.2" y1="0" x2="55.2" y2="72" stroke="#1e293b" stroke-width="2"/>
    <line x1="73.6" y1="0" x2="73.6" y2="72" stroke="#1e293b" stroke-width="2"/>
    <rect x="38" y="42" width="16" height="27" rx="3" fill="#38bdf8" opacity="0.85"/>
    <rect x="12" y="0" width="12.8" height="42" rx="3" fill="#0f172a"/>
    <rect x="30.4" y="0" width="12.8" height="42" rx="3" fill="#0f172a"/>
    <rect x="67.2" y="0" width="12.8" height="42" rx="3" fill="#0f172a"/>
  </g>
</svg>
"""
    (ICONS_DIR / "icon.svg").write_text(svg, encoding="utf-8")
    generate_icon_png(ICONS_DIR / "icon-192.png", 192)
    generate_icon_png(ICONS_DIR / "icon-512.png", 512)
    generate_icon_png(ICONS_DIR / "apple-touch-icon.png", 180)


def main() -> None:
    SCORES_DIR.mkdir(parents=True, exist_ok=True)
    # Remove stale files before regenerating
    for old in SCORES_DIR.glob("*.musicxml"):
        old.unlink()
    entries = make_catalog_entries()
    catalog = {
        "version": 1,
        "title": "Biblioteca Gratuita Piano Coach",
        "count": len(entries),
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
    generate_icons()
    print(f"Generated {len(entries)} MusicXML scores, catalog.json, and PWA icons.")


if __name__ == "__main__":
    main()
