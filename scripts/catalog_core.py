"""Core MusicXML 3.1 generator utilities for Camy Piano's free library."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Callable, List, Optional, Sequence, Tuple
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
SCORES_DIR = ROOT / "public" / "scores"

DIVISIONS = 8  # 8 divisions per quarter note (supports up to 32nd notes cleanly)

NOTE_RE = re.compile(r"^([A-GR])([#b]?)(-?\d)?$")
STEP_TO_SEMITONE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
SEMITONE_TO_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
SEMITONE_TO_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]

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

Event = Tuple[object, float] | Tuple[object, float, str]


def parse_pitch(token: str) -> Tuple[str, int, int, int]:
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


def midi_to_token(midi: int, prefer_flat: bool = False) -> str:
    table = SEMITONE_TO_FLAT if prefer_flat else SEMITONE_TO_SHARP
    pc = midi % 12
    octave = (midi // 12) - 1
    return f"{table[pc]}{octave}"


def beats_to_divs(beats: float) -> int:
    val = beats * DIVISIONS
    rounded = round(val)
    if abs(val - rounded) > 1e-6:
        raise ValueError(f"Beat value {beats} does not map cleanly to DIVISIONS={DIVISIONS}")
    return int(rounded)


def split_duration(divs: int) -> List[int]:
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
        pitches = [raw_p] if isinstance(raw_p, str) else list(raw_p)  # type: ignore[arg-type]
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
        "      <software>Camy Piano Catalog Builder</software>",
        "    </encoding>",
        "  </identification>",
        "  <part-list>",
        '    <score-part id="P1">',
        "      <part-name>Piano</part-name>",
        "      <part-abbreviation>Pno.</part-abbreviation>",
        '      <score-instrument id="P1-I1">',
        "        <instrument-name>Acoustic Grand Piano</instrument-name>",
        "      </score-instrument>",
        '      <midi-instrument id="P1-I1">',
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
    duration_sec = max(4, round((total_quarters / tempo) * 60))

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


def make_registrar(entries: List[dict]) -> Callable[..., None]:
    seen_ids: set[str] = {e["id"] for e in entries}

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
        source: str = "Camy Piano (dominio público)",
    ) -> None:
        if piece_id in seen_ids:
            raise ValueError(f"Duplicate score id: {piece_id}")
        seen_ids.add(piece_id)
        try:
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
        except Exception as exc:
            raise ValueError(f"Error building {piece_id} ({title}): {exc}") from exc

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
                "source": source,
                "tags": tags or [],
                **stats,
            }
        )

    return register


def pack_measures(events: Sequence[Event], measure_beats: float) -> List[List[Event]]:
    """Pack a flat stream of events into exact measures of `measure_beats` quarter notes.
    Notes crossing a barline are split cleanly so every measure sums identically to `measure_beats`.
    """
    out: List[List[Event]] = []
    cur: List[Event] = []
    acc = 0.0
    eps = 1e-6
    for ev in events:
        p = ev[0]
        remaining = float(ev[1])
        finger = ev[2] if len(ev) == 3 else None  # type: ignore[misc]
        first_chunk = True
        while remaining > eps:
            space = measure_beats - acc
            take = min(remaining, space)
            # Snap cleanly to 32nd-note grid (DIVISIONS=8 -> 0.125 beat step)
            take = round(take * DIVISIONS) / DIVISIONS
            if take <= eps:
                if cur:
                    out.append(cur)
                cur = []
                acc = 0.0
                continue
            if first_chunk and finger is not None:
                cur.append((p, take, finger))
            else:
                cur.append((p, take))
            first_chunk = False
            acc += take
            remaining -= take
            if abs(acc - measure_beats) < eps:
                out.append(cur)
                cur = []
                acc = 0.0
    if cur:
        rem = round((measure_beats - acc) * DIVISIONS) / DIVISIONS
        if rem > eps:
            cur.append(("R", rem))
        out.append(cur)
    return out


def transpose_events(events: Sequence[Event], semitones: int, prefer_flat: bool = False) -> List[Event]:
    res: List[Event] = []
    for ev in events:
        p = ev[0]
        b = ev[1]
        if isinstance(p, str):
            new_p = "R" if p == "R" else midi_to_token(parse_pitch(p)[3] + semitones, prefer_flat)
        else:
            new_p = tuple(
                "R" if x == "R" else midi_to_token(parse_pitch(x)[3] + semitones, prefer_flat)
                for x in p  # type: ignore[union-attr]
            )
        if len(ev) == 3:
            res.append((new_p, b, ev[2]))  # type: ignore[misc]
        else:
            res.append((new_p, b))
    return res


def simple_bass_measures(roots: Sequence[str], beats_per_measure: float) -> List[List[Event]]:
    return [[(r, beats_per_measure)] for r in roots]


def chord_alberti_measure(p1: str, p2: str, p3: str, beats: float = 4.0) -> List[Event]:
    if abs(beats - 4.0) < 1e-6:
        return [(p1, 0.5), (p3, 0.5), (p2, 0.5), (p3, 0.5), (p1, 0.5), (p3, 0.5), (p2, 0.5), (p3, 0.5)]
    if abs(beats - 3.0) < 1e-6:
        return [(p1, 0.5), (p3, 0.5), (p2, 0.5), (p3, 0.5), (p2, 0.5), (p3, 0.5)]
    return [(p1, 0.5), (p3, 0.5), (p2, 0.5), (p3, 0.5)]


def waltz_measure(bass: str, chord: Tuple[str, ...]) -> List[Event]:
    return [(bass, 1), (chord, 1), (chord, 1)]
