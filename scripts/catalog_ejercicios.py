"""52 pedagogical beginner-to-basic piano exercises (100% original, public domain)."""

from __future__ import annotations

from typing import Callable, List, Sequence, Tuple
from catalog_core import (
    Event,
    chord_alberti_measure,
    midi_to_token,
    pack_measures,
    parse_pitch,
    transpose_events,
    waltz_measure,
)

MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11, 12]
MINOR_NAT_INTERVALS = [0, 2, 3, 5, 7, 8, 10, 12]
PENTATONIC_INTERVALS = [0, 2, 4, 7, 9, 12]


def _scale_stream(root: str, intervals: Sequence[int], beat: float = 1.0, prefer_flat: bool = False) -> List[Event]:
    base = parse_pitch(root)[3]
    up = [midi_to_token(base + i, prefer_flat) for i in intervals]
    down = list(reversed(up[:-1]))
    seq = up + down
    return [(n, beat) for n in seq]


def _five_finger_pattern(root: str, major: bool = True, prefer_flat: bool = False) -> List[List[Event]]:
    base = parse_pitch(root)[3]
    ints = [0, 2, 4, 5, 7] if major else [0, 2, 3, 5, 7]
    n = [midi_to_token(base + i, prefer_flat) for i in ints]
    return [
        [(n[0], 1, "1"), (n[1], 1, "2"), (n[2], 1, "3"), (n[3], 1, "4")],
        [(n[4], 1, "5"), (n[3], 1, "4"), (n[2], 1, "3"), (n[1], 1, "2")],
        [(n[0], 1, "1"), (n[2], 1, "3"), (n[4], 1, "5"), (n[2], 1, "3")],
        [(n[1], 1, "2"), (n[3], 1, "4"), (n[2], 1, "3"), (n[1], 1, "2")],
        [(n[0], 2, "1"), (n[4], 2, "5")],
        [(n[3], 1, "4"), (n[2], 1, "3"), (n[1], 1, "2"), (n[0], 1, "1")],
        [(n[0], 4, "1")],
    ]


def _five_finger_lh(root: str, major: bool = True, prefer_flat: bool = False) -> List[List[Event]]:
    base = parse_pitch(root)[3]
    ints = [0, 2, 4, 5, 7] if major else [0, 2, 3, 5, 7]
    n = [midi_to_token(base + i, prefer_flat) for i in ints]
    return [
        [(n[0], 1, "5"), (n[1], 1, "4"), (n[2], 1, "3"), (n[3], 1, "2")],
        [(n[4], 1, "1"), (n[3], 1, "2"), (n[2], 1, "3"), (n[1], 1, "4")],
        [(n[0], 1, "5"), (n[2], 1, "3"), (n[4], 1, "1"), (n[2], 1, "3")],
        [(n[1], 1, "4"), (n[3], 1, "2"), (n[2], 1, "3"), (n[1], 1, "4")],
        [(n[0], 2, "5"), (n[4], 2, "1")],
        [(n[3], 1, "2"), (n[2], 1, "3"), (n[1], 1, "4"), (n[0], 1, "5")],
        [(n[0], 4, "5")],
    ]


def add_ejercicios(register: Callable[..., None]) -> None:
    cat = "Ejercicios"

    # --- 1..8: 5-finger patterns across keys (RH, LH, and Both) ---
    register(
        "ejercicio-cinco-dedos",
        "Ejercicio de 5 Dedos (Do–Sol)",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 72, 0, 4, 4,
        "Ideal para el primer día: coloca la mano derecha en Do4–Sol4 y sigue la digitación 1-2-3-4-5.",
        _five_finger_pattern("C4"),
        tags=["calentamiento", "digitación", "mano derecha"],
    )
    register(
        "ej-5-dedos-mano-izq-do",
        "Ejercicio de 5 Dedos — Mano Izquierda (Do)",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 68, 0, 4, 4,
        "Fortalece los dedos de la mano izquierda en clave de Fa (Do3–Sol3).",
        [[("R", 4)] for _ in range(7)],
        _five_finger_lh("C3"),
        tags=["mano izquierda", "clave de fa", "5 dedos"],
    )
    register(
        "ej-5-dedos-dos-manos-do",
        "5 Dedos Paralelo (Do Mayor · 2 Manos)",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 66, 0, 4, 4,
        "Coordina ambas manos al mismo tiempo tocando las cinco notas de Do Mayor por octava.",
        _five_finger_pattern("C4"),
        _five_finger_lh("C3"),
        tags=["dos manos", "coordinación", "5 dedos"],
    )
    for pid, title, root, key_lbl, fifths, major, flat, desc in [
        ("ej-5-dedos-sol", "5 Dedos en Sol Mayor (Sol–Re)", "G4", "Sol Mayor", 1, True, False, "Misma pauta en posición de Sol (teclas blancas)."),
        ("ej-5-dedos-fa", "5 Dedos en Fa Mayor (Fa–Do)", "F4", "Fa Mayor", -1, True, True, "Introduce el Si bemol con el dedo 4 en la mano derecha."),
        ("ej-5-dedos-re", "5 Dedos en Re Mayor (Re–La)", "D4", "Re Mayor", 2, True, False, "Practica el Fa# con el dedo 3 para ganar comodidad en teclas negras."),
        ("ej-5-dedos-la-menor", "5 Dedos en La menor (La–Mi)", "A3", "La menor", 0, False, False, "Sonoridad melancólica en posición de La usando solo teclas blancas."),
        ("ej-5-dedos-re-menor", "5 Dedos en Re menor (Re–La)", "D4", "Re menor", -1, False, True, "Práctica de tercera menor natural en Re menor."),
    ]:
        register(
            pid, title, "Didáctico", cat, 0 if fifths == 0 else 1,
            "Muy fácil" if fifths == 0 else "Inicial", key_lbl, "4/4", 72, fifths, 4, 4,
            desc, _five_finger_pattern(root, major, flat),
            tags=["5 dedos", "digitación", "mano derecha"],
        )

    # --- 9..18: Scales (Major, Natural Minor, Pentatonic) ---
    register(
        "escala-do-mayor",
        "Escala de Do Mayor (Dos Manos)",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 70, 0, 4, 4,
        "Aprende las teclas blancas desde Do hasta Do subiendo y bajando con ambas manos.",
        [
            [("C4", 1, "1"), ("D4", 1, "2"), ("E4", 1, "3"), ("F4", 1, "1")],
            [("G4", 1, "2"), ("A4", 1, "3"), ("B4", 1, "4"), ("C5", 1, "5")],
            [("C5", 1, "5"), ("B4", 1, "4"), ("A4", 1, "3"), ("G4", 1, "2")],
            [("F4", 1, "1"), ("E4", 1, "3"), ("D4", 1, "2"), ("C4", 1, "1")],
        ],
        [
            [("C3", 1, "5"), ("D3", 1, "4"), ("E3", 1, "3"), ("F3", 1, "2")],
            [("G3", 1, "1"), ("A3", 1, "3"), ("B3", 1, "2"), ("C4", 1, "1")],
            [("C4", 1, "1"), ("B3", 1, "2"), ("A3", 1, "3"), ("G3", 1, "1")],
            [("F3", 1, "2"), ("E3", 1, "3"), ("D3", 1, "4"), ("C3", 1, "5")],
        ],
        tags=["escala", "técnica", "dos manos"],
    )

    scale_specs = [
        ("ej-escala-sol-mayor", "Escala de Sol Mayor", "G4", "G3", "Sol Mayor", 1, MAJOR_INTERVALS, False, "Una octava en Sol Mayor con Fa#."),
        ("ej-escala-fa-mayor", "Escala de Fa Mayor", "F4", "F3", "Fa Mayor", -1, MAJOR_INTERVALS, True, "Una octava en Fa Mayor con Si♭."),
        ("ej-escala-re-mayor", "Escala de Re Mayor", "D4", "D3", "Re Mayor", 2, MAJOR_INTERVALS, False, "Escala brillante con Fa# y Do#."),
        ("ej-escala-sib-mayor", "Escala de Si♭ Mayor", "Bb3", "Bb2", "Si♭ Mayor", -2, MAJOR_INTERVALS, True, "Aprende a deslizar el pulgar con Si♭ y Mi♭."),
        ("ej-escala-la-mayor", "Escala de La Mayor", "A3", "A2", "La Mayor", 3, MAJOR_INTERVALS, False, "Tres sostenidos: Fa#, Do# y Sol#."),
        ("ej-escala-la-menor", "Escala de La menor Natural", "A3", "A2", "La menor", 0, MINOR_NAT_INTERVALS, False, "Escala menor relativa de Do Mayor, solo teclas blancas."),
        ("ej-escala-mi-menor", "Escala de Mi menor Natural", "E4", "E3", "Mi menor", 1, MINOR_NAT_INTERVALS, False, "Escala menor relativa de Sol Mayor (con Fa#)."),
        ("ej-escala-re-menor", "Escala de Re menor Natural", "D4", "D3", "Re menor", -1, MINOR_NAT_INTERVALS, True, "Escala menor relativa de Fa Mayor (con Si♭)."),
        ("ej-escala-pentatonica-do", "Escala Pentatónica de Do Mayor", "C4", "C3", "Do Mayor", 0, PENTATONIC_INTERVALS, False, "Cinco notas mágicas para improvisar sin equivocarse."),
    ]
    for pid, title, r_root, l_root, key_lbl, fifths, ints, flat, desc in scale_specs:
        rh_ev = _scale_stream(r_root, ints, 1.0, flat)
        lh_ev = _scale_stream(l_root, ints, 1.0, flat)
        rh_m = pack_measures(rh_ev, 4.0)
        lh_m = pack_measures(lh_ev, 4.0)
        register(
            pid, title, "Didáctico", cat, 1, "Inicial", key_lbl, "4/4", 76, fifths, 4, 4,
            desc, rh_m, lh_m, tags=["escala", "técnica", "dos manos"],
        )

    # --- 19..24: Scales in eighth notes & contrary motion ---
    register(
        "ej-escala-corcheas-do",
        "Escala de Do Mayor en Corcheas",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 72, 0, 4, 4,
        "Sube la fluidez tocando la escala de Do en corcheas parejas.",
        pack_measures(_scale_stream("C4", MAJOR_INTERVALS, 0.5) + [("C4", 0.5)], 4.0),
        tags=["escala", "corcheas", "velocidad"],
    )
    register(
        "ej-movimiento-contrario-do",
        "Movimiento Contrario desde Do4",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 68, 0, 4, 4,
        "Ambas manos parten del Do central y se abren en espejo: ¡muy fácil e intuitivo!",
        [
            [("C4", 1, "1"), ("D4", 1, "2"), ("E4", 1, "3"), ("F4", 1, "4")],
            [("G4", 1, "5"), ("F4", 1, "4"), ("E4", 1, "3"), ("D4", 1, "2")],
            [("C4", 2, "1"), ("E4", 2, "3")],
            [("G4", 2, "5"), ("C4", 2, "1")],
        ],
        [
            [("C4", 1, "1"), ("B3", 1, "2"), ("A3", 1, "3"), ("G3", 1, "4")],
            [("F3", 1, "5"), ("G3", 1, "4"), ("A3", 1, "3"), ("B3", 1, "2")],
            [("C4", 2, "1"), ("A3", 2, "3")],
            [("F3", 2, "5"), ("C4", 2, "1")],
        ],
        tags=["espejo", "coordinación", "dos manos"],
    )
    register(
        "ej-escala-pentatonica-sol",
        "Pentatónica de Sol para Improvisar",
        "Didáctico", cat, 1, "Inicial", "Sol Mayor", "4/4", 80, 1, 4, 4,
        "Cinco notas alegres en Sol Mayor ideales para inventar melodías.",
        pack_measures(_scale_stream("G4", PENTATONIC_INTERVALS, 1.0) + [("G4", 1.0)], 4.0),
        tags=["pentatónica", "improvisación"],
    )
    register(
        "ej-escala-cromatico-corto",
        "Pasos de Semitono (Cromático Corto)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 66, 0, 4, 4,
        "Sube y baja tecla por tecla (blancas y negras) entre Do4 y Sol4.",
        [
            [("C4", 1), ("C#4", 1), ("D4", 1), ("D#4", 1)],
            [("E4", 1), ("F4", 1), ("F#4", 1), ("G4", 1)],
            [("G4", 1), ("F#4", 1), ("F4", 1), ("E4", 1)],
            [("D#4", 1), ("D4", 1), ("C#4", 1), ("C4", 1)],
        ],
        tags=["cromático", "teclas negras", "precisión"],
    )
    register(
        "ej-escala-terceras-do",
        "Escala de Do en Terceras (Notas Dobles)",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 66, 0, 4, 4,
        "Excelente práctica para pulsar dos notas simultáneas con la mano derecha.",
        [
            [(("C4", "E4"), 1), (("D4", "F4"), 1), (("E4", "G4"), 1), (("F4", "A4"), 1)],
            [(("G4", "B4"), 1), (("A4", "C5"), 1), (("B4", "D5"), 1), (("C5", "E5"), 1)],
            [(("C5", "E5"), 1), (("B4", "D5"), 1), (("A4", "C5"), 1), (("G4", "B4"), 1)],
            [(("F4", "A4"), 1), (("E4", "G4"), 1), (("D4", "F4"), 1), (("C4", "E4"), 1)],
        ],
        tags=["notas dobles", "terceras", "acordes"],
    )
    register(
        "ej-escala-sextas-do",
        "Intervalos de Sexta en Do Mayor",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 64, 0, 4, 4,
        "Practica aberturas suaves de sexta con notas dobles muy musicales.",
        [
            [(("E4", "C5"), 1), (("F4", "D5"), 1), (("G4", "E5"), 1), (("A4", "F5"), 1)],
            [(("G4", "E5"), 1), (("F4", "D5"), 1), (("E4", "C5"), 2)],
            [(("D4", "B4"), 1), (("C4", "A4"), 1), (("B3", "G4"), 1), (("C4", "A4"), 1)],
            [(("D4", "B4"), 2), (("E4", "C5"), 2)],
        ],
        tags=["notas dobles", "sextas", "mano derecha"],
    )

    # --- 25..34: Chords, inversions, and progressions ---
    register(
        "acordes-basicos",
        "Primeros Acordes (Do · Lam · Fa · Sol)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 64, 0, 4, 4,
        "La progresión más famosa de la música pop y clásica. Ideal para practicar acordes con el FP-10.",
        [
            [(("C4", "E4", "G4"), 2), (("C4", "E4", "G4"), 2)],
            [(("C4", "E4", "A4"), 2), (("C4", "E4", "A4"), 2)],
            [(("C4", "F4", "A4"), 2), (("C4", "F4", "A4"), 2)],
            [(("B3", "D4", "G4"), 2), (("B3", "D4", "G4"), 2)],
            [(("C4", "E4", "G4"), 4)],
        ],
        [[("C3", 4)], [("A2", 4)], [("F2", 4)], [("G2", 4)], [("C3", 4)]],
        tags=["acordes", "armonía", "dos manos"],
    )
    register(
        "ej-cadencia-i-iv-v-i-do",
        "Cadencia Clásica I–IV–V–I (Do Mayor)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 68, 0, 4, 4,
        "Aprende la columna vertebral de cientos de canciones en Do Mayor.",
        [
            [(("C4", "E4", "G4"), 4)],
            [(("C4", "F4", "A4"), 4)],
            [(("B3", "D4", "G4"), 4)],
            [(("C4", "E4", "G4"), 4)],
        ],
        [[("C3", 4)], [("F2", 4)], [("G2", 4)], [("C3", 4)]],
        tags=["acordes", "cadencia", "dos manos"],
    )
    register(
        "ej-inversiones-do-mayor",
        "Inversiones del Acorde de Do Mayor",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 64, 0, 4, 4,
        "Estado fundamental, primera y segunda inversión del acorde de Do.",
        [
            [(("C4", "E4", "G4"), 2), (("E4", "G4", "C5"), 2)],
            [(("G4", "C5", "E5"), 2), (("C5", "E5", "G5"), 2)],
            [(("G4", "C5", "E5"), 2), (("E4", "G4", "C5"), 2)],
            [(("C4", "E4", "G4"), 4)],
        ],
        [[("C3", 4)], [("C3", 4)], [("C3", 4)], [("C3", 4)]],
        tags=["inversiones", "acordes"],
    )
    register(
        "ej-triadas-escala-do",
        "Tríadas de la Escala de Do Mayor",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 66, 0, 4, 4,
        "Sube por las siete tríadas diatónicas de Do Mayor usando solo teclas blancas.",
        [
            [(("C4", "E4", "G4"), 2), (("D4", "F4", "A4"), 2)],
            [(("E4", "G4", "B4"), 2), (("F4", "A4", "C5"), 2)],
            [(("G4", "B4", "D5"), 2), (("A4", "C5", "E5"), 2)],
            [(("B4", "D5", "F5"), 2), (("C5", "E5", "G5"), 2)],
        ],
        tags=["tríadas", "acordes", "teoría"],
    )
    register(
        "ej-progresion-sol-mayor",
        "Acordes en Sol Mayor (Sol · Mim · Do · Re)",
        "Didáctico", cat, 2, "Básico", "Sol Mayor", "4/4", 68, 1, 4, 4,
        "Progresión pop en Sol Mayor con el acorde de Re (Fa#).",
        [
            [(("G4", "B4", "D5"), 2), (("G4", "B4", "D5"), 2)],
            [(("G4", "B4", "E5"), 2), (("G4", "B4", "E5"), 2)],
            [(("G4", "C5", "E5"), 2), (("G4", "C5", "E5"), 2)],
            [(("F#4", "A4", "D5"), 2), (("F#4", "A4", "D5"), 2)],
            [(("G4", "B4", "D5"), 4)],
        ],
        [[("G2", 4)], [("E2", 4)], [("C3", 4)], [("D3", 4)], [("G2", 4)]],
        tags=["acordes", "sol mayor", "dos manos"],
    )
    register(
        "ej-progresion-fa-mayor",
        "Acordes en Fa Mayor (Fa · Rem · Si♭ · Do)",
        "Didáctico", cat, 2, "Básico", "Fa Mayor", "4/4", 66, -1, 4, 4,
        "Domina el Si bemol practicando cuatro acordes esenciales.",
        [
            [(("F4", "A4", "C5"), 4)],
            [(("F4", "A4", "D5"), 4)],
            [(("F4", "Bb4", "D5"), 4)],
            [(("E4", "G4", "C5"), 4)],
            [(("F4", "A4", "C5"), 4)],
        ],
        [[("F2", 4)], [("D3", 4)], [("Bb2", 4)], [("C3", 4)], [("F2", 4)]],
        tags=["acordes", "fa mayor", "dos manos"],
    )
    register(
        "ej-cadencia-ii-v-i",
        "Cadencia Moderna ii–V–I (Rem7 · Sol7 · Do)",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 72, 0, 4, 4,
        "El enlace favorito del jazz y las baladas de piano.",
        [
            [(("F4", "A4", "C5"), 4)],
            [(("F4", "G4", "B4"), 4)],
            [(("E4", "G4", "B4"), 4)],
            [(("E4", "G4", "C5"), 4)],
        ],
        [[("D3", 4)], [("G2", 4)], [("C3", 4)], [("C3", 4)]],
        tags=["jazz", "acordes", "séptimas"],
    )
    register(
        "ej-acordes-menores-basicos",
        "Acordes Menores (Lam · Rem · Mim)",
        "Didáctico", cat, 1, "Inicial", "La menor", "4/4", 68, 0, 4, 4,
        "Siente el color suave de los acordes menores en teclas blancas.",
        [
            [(("A3", "C4", "E4"), 4)],
            [(("D4", "F4", "A4"), 4)],
            [(("E4", "G4", "B4"), 4)],
            [(("A3", "C4", "E4"), 4)],
        ],
        [[("A2", 4)], [("D3", 4)], [("E2", 4)], [("A2", 4)]],
        tags=["acordes", "menor", "dos manos"],
    )
    register(
        "ej-quintas-abiertas-izquierda",
        "Quintas Abiertas en Mano Izquierda",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 70, 0, 4, 4,
        "Acompañamiento pop sencillo con dos notas abiertas en la mano izquierda.",
        [
            [("E4", 2), ("G4", 2)], [("F4", 2), ("A4", 2)],
            [("G4", 2), ("F4", 2)], [("E4", 4)],
        ],
        [
            [(("C3", "G3"), 4)], [(("F2", "C3"), 4)],
            [(("G2", "D3"), 4)], [(("C3", "G3"), 4)],
        ],
        tags=["quintas", "mano izquierda", "dos manos"],
    )
    register(
        "ej-acordes-octavas-basico",
        "Octavas Suaves en Mano Derecha",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 64, 0, 4, 4,
        "Practica la apertura de octava en melodías solemnes.",
        [
            [(("C4", "C5"), 2), (("D4", "D5"), 2)],
            [(("E4", "E5"), 2), (("F4", "F5"), 2)],
            [(("G4", "G5"), 2), (("F4", "F5"), 2)],
            [(("E4", "E5"), 2), (("C4", "C5"), 2)],
        ],
        tags=["octavas", "notas dobles", "extensión"],
    )

    # --- 35..44: Arpeggios, Alberti bass & accompaniments ---
    register(
        "ej-arpegio-do-mayor",
        "Arpegio de Do Mayor (1 Octava)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 74, 0, 4, 4,
        "Desgrana el acorde de Do subiendo y bajando con suavidad.",
        [
            [("C4", 1), ("E4", 1), ("G4", 1), ("C5", 1)],
            [("G4", 1), ("E4", 1), ("C4", 2)],
            [("C4", 1), ("E4", 1), ("G4", 1), ("C5", 1)],
            [("C5", 1), ("G4", 1), ("E4", 1), ("C4", 1)],
        ],
        tags=["arpegio", "mano derecha"],
    )
    register(
        "ej-arpegio-la-menor",
        "Arpegio de La menor",
        "Didáctico", cat, 1, "Inicial", "La menor", "4/4", 74, 0, 4, 4,
        "Fluye con naturalidad en el acorde de La menor.",
        [
            [("A3", 1), ("C4", 1), ("E4", 1), ("A4", 1)],
            [("E4", 1), ("C4", 1), ("A3", 2)],
            [("A3", 1), ("C4", 1), ("E4", 1), ("A4", 1)],
            [("A4", 1), ("E4", 1), ("C4", 1), ("A3", 1)],
        ],
        tags=["arpegio", "menor"],
    )
    register(
        "ej-arpegio-sol-fa",
        "Arpegios de Fa y Sol Mayor",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 74, 0, 4, 4,
        "Alterna los arpegios de Fa y Sol resolviendo en Do.",
        [
            [("F4", 1), ("A4", 1), ("C5", 1), ("A4", 1)],
            [("G4", 1), ("B4", 1), ("D5", 1), ("B4", 1)],
            [("E4", 1), ("G4", 1), ("C5", 1), ("G4", 1)],
            [("C4", 1), ("E4", 1), ("G4", 1), ("C4", 1)],
        ],
        tags=["arpegio", "acordes rotos"],
    )
    register(
        "ej-bajo-alberti-basico",
        "Bajo de Alberti (Estilo Mozart)",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 72, 0, 4, 4,
        "El acompañamiento clásico más famoso de la sonatina de Mozart.",
        [
            [("E4", 2), ("G4", 2)], [("F4", 2), ("A4", 2)],
            [("G4", 2), ("D4", 2)], [("E4", 4)],
        ],
        [
            chord_alberti_measure("C3", "E3", "G3"),
            chord_alberti_measure("C3", "F3", "A3"),
            chord_alberti_measure("B2", "D3", "G3"),
            chord_alberti_measure("C3", "E3", "G3"),
        ],
        tags=["alberti", "mozart", "dos manos"],
    )
    register(
        "ej-vals-basico-3-4",
        "Acompañamiento de Vals (3/4)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "3/4", 88, 0, 3, 4,
        "Practica el patrón «bajo–acorde–acorde» en compás de 3/4.",
        [
            [("E5", 2), ("D5", 1)], [("C5", 3)],
            [("F5", 2), ("E5", 1)], [("D5", 3)],
            [("G5", 2), ("F5", 1)], [("E5", 3)],
        ],
        [
            waltz_measure("C3", ("E3", "G3")),
            waltz_measure("C3", ("E3", "G3")),
            waltz_measure("F2", ("A2", "C3")),
            waltz_measure("G2", ("B2", "D3")),
            waltz_measure("G2", ("B2", "D3")),
            waltz_measure("C3", ("E3", "G3")),
        ],
        tags=["vals", "3/4", "dos manos"],
    )
    register(
        "ej-balada-arpegios-izquierda",
        "Arpegios de Balada en Mano Izquierda",
        "Didáctico", cat, 2, "Básico", "La menor", "4/4", 68, 0, 4, 4,
        "Crea un sonido moderno y emotivo con corcheas fluidas en la izquierda.",
        [
            [("C5", 2), ("B4", 2)], [("A4", 4)],
            [("C5", 2), ("D5", 2)], [("E5", 4)],
        ],
        [
            [("A2", 0.5), ("E3", 0.5), ("A3", 0.5), ("E3", 0.5), ("A2", 0.5), ("E3", 0.5), ("A3", 0.5), ("E3", 0.5)],
            [("F2", 0.5), ("C3", 0.5), ("F3", 0.5), ("C3", 0.5), ("F2", 0.5), ("C3", 0.5), ("F3", 0.5), ("C3", 0.5)],
            [("G2", 0.5), ("D3", 0.5), ("G3", 0.5), ("D3", 0.5), ("G2", 0.5), ("D3", 0.5), ("G3", 0.5), ("D3", 0.5)],
            [("E2", 0.5), ("B2", 0.5), ("E3", 0.5), ("B2", 0.5), ("A2", 2)],
        ],
        tags=["balada", "arpegio", "dos manos"],
    )
    register(
        "ej-hanon-1-simplificado",
        "Agilidad estilo Hanon nº 1 (Corto)",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 72, 0, 4, 4,
        "Versión corta y amable del clásico ejercicio de independencia de dedos.",
        [
            [("C4", 0.5), ("E4", 0.5), ("F4", 0.5), ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 0.5)],
            [("D4", 0.5), ("F4", 0.5), ("G4", 0.5), ("A4", 0.5), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5)],
            [("E4", 0.5), ("G4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5)],
            [("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 2)],
        ],
        tags=["hanon", "agilidad", "corcheas"],
    )
    register(
        "ej-hanon-2-descendente",
        "Agilidad estilo Hanon nº 2 (Descendente)",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 72, 0, 4, 4,
        "Trabaja especialmente los dedos 4 y 5 bajando desde el Do agudo.",
        [
            [("C5", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("F4", 0.5), ("G4", 0.5), ("A4", 0.5)],
            [("B4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("E4", 0.5), ("F4", 0.5), ("G4", 0.5)],
            [("A4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 0.5), ("D4", 0.5), ("E4", 0.5), ("F4", 0.5)],
            [("E4", 1), ("D4", 1), ("C4", 2)],
        ],
        tags=["hanon", "dedos 4 y 5", "corcheas"],
    )
    register(
        "ej-acordes-quebrados-do",
        "Acordes Quebrados en 6/8",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "6/8", 68, 0, 6, 8,
        "Acompañamiento fluido en balanceo ternario (dos pulsos de tres corcheas).",
        [
            [("C4", 0.5), ("E4", 0.5), ("G4", 0.5), ("C5", 0.5), ("G4", 0.5), ("E4", 0.5)],
            [("F4", 0.5), ("A4", 0.5), ("C5", 0.5), ("F5", 0.5), ("C5", 0.5), ("A4", 0.5)],
            [("G4", 0.5), ("B4", 0.5), ("D5", 0.5), ("G5", 0.5), ("D5", 0.5), ("B4", 0.5)],
            [("C4", 0.5), ("E4", 0.5), ("G4", 0.5), ("C5", 1.5)],
        ],
        tags=["6/8", "arpegio", "balanceo"],
    )
    register(
        "ej-alternancia-manos",
        "Diálogo entre Mano Izquierda y Derecha",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 76, 0, 4, 4,
        "Turnos entre ambas manos para acostumbrarse a leer clave de Sol y de Fa sin cruzar todavía.",
        [
            [("R", 2), ("E4", 1), ("G4", 1)],
            [("R", 2), ("F4", 1), ("D4", 1)],
            [("R", 2), ("E4", 1), ("G4", 1)],
            [("C4", 4)],
        ],
        [
            [("C3", 1), ("E3", 1), ("R", 2)],
            [("G3", 1), ("D3", 1), ("R", 2)],
            [("C3", 1), ("E3", 1), ("R", 2)],
            [("C3", 4)],
        ],
        tags=["alternancia", "lectura", "dos manos"],
    )

    # --- 45..52: Rhythm, intervals, reading & sight-reading drills ---
    register(
        "ej-ritmo-negras-blancas",
        "Ritmo: Negras, Blancas y Redondas",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 78, 0, 4, 4,
        "Aprende la duración exacta de cada figura usando solo Do, Re y Mi.",
        [
            [("C4", 1), ("C4", 1), ("D4", 2)],
            [("E4", 1), ("E4", 1), ("D4", 2)],
            [("C4", 4)],
            [("D4", 2), ("E4", 2)],
            [("C4", 4)],
        ],
        tags=["ritmo", "muy fácil", "lectura"],
    )
    register(
        "ej-ritmo-con-puntillo",
        "Ritmo: Negra con Puntillo y Corchea",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 82, 0, 4, 4,
        "El clásico salto rítmico que aparece en Oda a la Alegría y marchas populares.",
        [
            [("C4", 1.5), ("D4", 0.5), ("E4", 1), ("G4", 1)],
            [("F4", 1.5), ("E4", 0.5), ("D4", 2)],
            [("E4", 1.5), ("F4", 0.5), ("G4", 1), ("E4", 1)],
            [("D4", 1.5), ("C4", 0.5), ("C4", 2)],
        ],
        tags=["ritmo", "puntillo", "corcheas"],
    )
    register(
        "ej-ritmo-silencios",
        "Lectura de Silencios de Negra y Blanca",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 78, 0, 4, 4,
        "Aprende a respirar y contar los silencios entre notas.",
        [
            [("C4", 1), ("R", 1), ("D4", 1), ("R", 1)],
            [("E4", 2), ("R", 2)],
            [("F4", 1), ("R", 1), ("E4", 1), ("D4", 1)],
            [("C4", 2), ("R", 2)],
        ],
        tags=["silencios", "ritmo", "lectura"],
    )
    register(
        "ej-saltos-terceras",
        "Saltos de Tercera (Do–Mi, Re–Fa, Mi–Sol)",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 76, 0, 4, 4,
        "Entrena la vista para reconocer al instante los saltos de línea a línea o espacio a espacio.",
        [
            [("C4", 1), ("E4", 1), ("D4", 1), ("F4", 1)],
            [("E4", 1), ("G4", 1), ("F4", 1), ("D4", 1)],
            [("E4", 1), ("C4", 1), ("D4", 1), ("F4", 1)],
            [("E4", 2), ("C4", 2)],
        ],
        tags=["intervalos", "terceras", "lectura"],
    )
    register(
        "ej-saltos-quintas",
        "Saltos de Cuarta y Quinta (Do–Fa–Sol)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 76, 0, 4, 4,
        "Domina el salto entre tónica, cuarta y quinta sin mirar el teclado.",
        [
            [("C4", 1), ("G4", 1), ("C4", 1), ("F4", 1)],
            [("C4", 1), ("G4", 1), ("E4", 2)],
            [("G4", 1), ("D4", 1), ("F4", 1), ("C4", 1)],
            [("G4", 1), ("E4", 1), ("C4", 2)],
        ],
        tags=["intervalos", "quintas", "lectura"],
    )
    register(
        "ej-lectura-clave-fa",
        "Lectura de Notas en Clave de Fa (Do3–Do4)",
        "Didáctico", cat, 0, "Muy fácil", "Do Mayor", "4/4", 70, 0, 4, 4,
        "Ejercicio tranquilo para leer con seguridad las notas graves de la mano izquierda.",
        [[("R", 4)] for _ in range(4)],
        [
            [("C3", 1), ("E3", 1), ("G3", 1), ("C4", 1)],
            [("B3", 1), ("G3", 1), ("A3", 1), ("F3", 1)],
            [("G3", 1), ("E3", 1), ("F3", 1), ("D3", 1)],
            [("E3", 1), ("G3", 1), ("C3", 2)],
        ],
        tags=["clave de fa", "mano izquierda", "lectura"],
    )
    register(
        "ej-sincopa-facil",
        "Síncopa Divertida (Ritmo Moderno)",
        "Didáctico", cat, 1, "Inicial", "Do Mayor", "4/4", 84, 0, 4, 4,
        "Acentos en contratiempo típicos de la música pop y ragtime.",
        [
            [("C4", 0.5), ("E4", 1), ("G4", 0.5), ("E4", 1), ("D4", 1)],
            [("C4", 0.5), ("F4", 1), ("A4", 0.5), ("G4", 2)],
            [("E4", 0.5), ("G4", 1), ("E4", 0.5), ("D4", 1), ("F4", 1)],
            [("E4", 0.5), ("D4", 1), ("C4", 2.5)],
        ],
        tags=["síncopa", "ritmo", "pop"],
    )
    register(
        "ej-independencia-melodia-bajo",
        "Independencia: Melodía Rápida y Bajo Lento",
        "Didáctico", cat, 2, "Básico", "Do Mayor", "4/4", 76, 0, 4, 4,
        "La derecha toca negras y corcheas mientras la izquierda sostiene blancas tranquilas.",
        [
            [("E4", 0.5), ("F4", 0.5), ("G4", 1), ("A4", 0.5), ("G4", 0.5), ("F4", 1)],
            [("E4", 1), ("D4", 1), ("E4", 2)],
            [("G4", 0.5), ("F4", 0.5), ("E4", 1), ("D4", 0.5), ("E4", 0.5), ("F4", 1)],
            [("E4", 1), ("D4", 1), ("C4", 2)],
        ],
        [
            [("C3", 2), ("G3", 2)],
            [("F3", 2), ("C3", 2)],
            [("G3", 2), ("F3", 2)],
            [("G3", 2), ("C3", 2)],
        ],
        tags=["independencia", "dos manos", "coordinación"],
    )
