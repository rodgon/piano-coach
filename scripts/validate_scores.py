#!/usr/bin/env python3
"""Zero-quota static validator for all generated MusicXML files and catalog.json."""

from __future__ import annotations

import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCORES_DIR = ROOT / "public" / "scores"
CATALOG_PATH = SCORES_DIR / "catalog.json"

STEP_SEMITONE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def validate_musicxml(path: Path) -> list[str]:
    errors: list[str] = []
    try:
        tree = ET.parse(path)
    except ET.ParseError as exc:
        return [f"{path.name}: XML parse error: {exc}"]

    root = tree.getroot()
    if root.tag != "score-partwise":
        errors.append(f"{path.name}: root tag is {root.tag!r}, expected 'score-partwise'")

    divisions = 1
    beats = 4
    beat_type = 4
    staves = 1

    for measure in root.findall(".//part/measure"):
        m_num = measure.attrib.get("number", "?")
        is_implicit = measure.attrib.get("implicit") == "yes"
        attr = measure.find("attributes")
        if attr is not None:
            div_el = attr.find("divisions")
            if div_el is not None and div_el.text:
                divisions = int(div_el.text)
            time_el = attr.find("time")
            if time_el is not None:
                b = time_el.find("beats")
                bt = time_el.find("beat-type")
                if b is not None and b.text:
                    beats = int(b.text)
                if bt is not None and bt.text:
                    beat_type = int(bt.text)
            st_el = attr.find("staves")
            if st_el is not None and st_el.text:
                staves = int(st_el.text)

        if beat_type <= 0:
            errors.append(f"{path.name} m{m_num}: invalid beat-type {beat_type}")
            continue
        expected = round(divisions * beats * (4.0 / beat_type))
        voice_totals: dict[str, int] = {}

        for child in measure:
            if child.tag == "forward":
                voice = (child.findtext("voice") or "1").strip()
                dur_text = child.findtext("duration")
                if dur_text is not None:
                    voice_totals[voice] = voice_totals.get(voice, 0) + int(dur_text)
                continue
            if child.tag == "note":
                if child.find("chord") is not None:
                    continue
                voice = (child.findtext("voice") or "1").strip()
                dur_text = child.findtext("duration")
                if dur_text is None:
                    errors.append(f"{path.name} m{m_num}: note missing <duration>")
                    continue
                dur = int(dur_text)
                voice_totals[voice] = voice_totals.get(voice, 0) + dur

                pitch = child.find("pitch")
                if pitch is not None:
                    step = (pitch.findtext("step") or "").strip()
                    alter = int(pitch.findtext("alter") or "0")
                    octave = int(pitch.findtext("octave") or "4")
                    if step not in STEP_SEMITONE:
                        errors.append(f"{path.name} m{m_num}: invalid step {step!r}")
                    else:
                        midi = (octave + 1) * 12 + STEP_SEMITONE[step] + alter
                        if not (21 <= midi <= 108):
                            errors.append(f"{path.name} m{m_num}: MIDI {midi} out of piano range")

        if not is_implicit:
            for voice, total in voice_totals.items():
                if total != expected:
                    errors.append(
                        f"{path.name} m{m_num} voice {voice}: duration {total} != expected {expected}"
                    )
        if staves == 2 and len(voice_totals) < 2:
            errors.append(f"{path.name} m{m_num}: grand staff measure has fewer than 2 voices")

    return errors


def main() -> int:
    if not CATALOG_PATH.exists():
        print(f"ERROR: Missing {CATALOG_PATH}", file=sys.stderr)
        return 1
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    all_errors: list[str] = []
    scores = catalog.get("scores", [])
    if not scores:
        all_errors.append("catalog.json has 0 scores")

    for entry in scores:
        rel = entry["file"].lstrip("./")
        path = ROOT / "public" / rel
        if not path.exists():
            all_errors.append(f"Missing score file: {path}")
            continue
        all_errors.extend(validate_musicxml(path))

    if all_errors:
        print("VALIDATION FAILED:")
        for e in all_errors:
            print(f"  - {e}")
        return 1

    print(f"OK: {len(scores)} scores validated with 0 errors.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
