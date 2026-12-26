"""52 public-domain classical piano themes and beginner arrangements."""

from __future__ import annotations

from typing import Callable, List, Optional, Sequence
from catalog_core import Event, pack_measures


def add_clasicas(register: Callable[..., None]) -> None:
    cat = "Clásicas"

    def piece(
        pid: str,
        title: str,
        composer: str,
        diff: int,
        key_lbl: str,
        fifths: int,
        beats: int,
        beat_type: int,
        tempo: int,
        desc: str,
        rh_flat: Sequence[Event],
        lh_roots: Optional[Sequence[str]] = None,
        pickup: Optional[float] = None,
        tags: Optional[List[str]] = None,
    ) -> None:
        m_beats = beats * (4.0 / beat_type)
        if pickup is not None:
            p_ev: List[Event] = []
            acc = 0.0
            idx = 0
            while idx < len(rh_flat) and acc < pickup - 1e-6:
                p_ev.append(rh_flat[idx])
                acc += float(rh_flat[idx][1])
                idx += 1
            rh_m = [p_ev] + pack_measures(rh_flat[idx:], m_beats)
        else:
            rh_m = pack_measures(rh_flat, m_beats)

        lh_m = None
        if lh_roots:
            roots = list(lh_roots)
            if len(roots) < len(rh_m):
                roots.extend([roots[-1]] * (len(rh_m) - len(roots)))
            roots = roots[: len(rh_m)]
            lh_m = [[(r, pickup if (i == 0 and pickup is not None) else m_beats)] for i, r in enumerate(roots)]

        register(
            pid, title, composer, cat, diff,
            "Muy fácil" if diff == 0 else ("Inicial" if diff == 1 else "Básico"),
            key_lbl, f"{beats}/{beat_type}", tempo, fifths, beats, beat_type,
            desc, rh_m, lh_m, pickup=pickup, tags=tags or ["clásica"],
        )

    # 1. Oda a la Alegría (Fácil)
    piece(
        "oda-a-la-alegria-facil", "Oda a la Alegría (Fácil)", "L. van Beethoven", 0, "Do Mayor", 0, 4, 4, 92,
        "El tema inolvidable de la Novena Sinfonía usando solo los 5 dedos en Do.",
        [
            ("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("E4", 1.5), ("D4", 0.5), ("D4", 2),
            ("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("D4", 1.5), ("C4", 0.5), ("C4", 2),
            ("D4", 1), ("D4", 1), ("E4", 1), ("C4", 1), ("D4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1),
            ("D4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 1), ("D4", 1), ("C4", 1), ("D4", 1), ("G3", 2),
            ("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("D4", 1.5), ("C4", 0.5), ("C4", 2),
        ],
        tags=["beethoven", "5 dedos", "famosa"],
    )
    # 2. Oda a la Alegría (2 Manos)
    piece(
        "oda-a-la-alegria-dos-manos", "Oda a la Alegría (Dos Manos)", "L. van Beethoven", 1, "Do Mayor", 0, 4, 4, 88,
        "Versión a dos manos con bajo sencillo en redondas.",
        [
            ("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("E4", 1.5), ("D4", 0.5), ("D4", 2),
            ("E4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("D4", 1.5), ("C4", 0.5), ("C4", 2),
        ],
        ["C3", "G3", "C3", "G3", "C3", "G3", "F3", "C3"],
        tags=["beethoven", "dos manos"],
    )
    # 3. Para Elisa (Tema)
    register(
        "para-elisa", "Para Elisa (Tema Principal)", "L. van Beethoven", cat, 2, "Básico", "La menor", "3/8", 60, 0, 3, 8,
        "El comienzo más icónico del piano: Mi–Re#–Mi y acompañamiento sencillo en La menor.",
        [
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
        [
            [("R", 0.5)], [("R", 1.5)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
            [("E2", 0.25), ("E3", 0.25), ("G#3", 0.25), ("R", 0.75)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
            [("R", 1.5)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
            [("E2", 0.25), ("E3", 0.25), ("G#3", 0.25), ("R", 0.75)],
            [("A2", 0.25), ("E3", 0.25), ("A3", 0.25), ("R", 0.75)],
        ],
        pickup=0.5, tags=["beethoven", "famosa", "dos manos"],
    )
    # 4. Minueto en Sol Mayor (Petzold / Bach)
    register(
        "minueto-en-sol", "Minueto en Sol Mayor (Inicio)", "C. Petzold / J. S. Bach", cat, 2, "Básico", "Sol Mayor", "3/4", 92, 1, 3, 4,
        "Primera frase del famoso minueto del Cuaderno de Anna Magdalena.",
        [
            [("D5", 1, "5"), ("G4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5)],
            [("D5", 1), ("G4", 1), ("G4", 1)],
            [("E5", 1), ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("F#5", 0.5)],
            [("G5", 1), ("G4", 1), ("G4", 1)],
            [("C5", 1), ("D5", 0.5), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5)],
            [("B4", 1), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5)],
            [("F#4", 1), ("G4", 0.5), ("A4", 0.5), ("B4", 0.5), ("G4", 0.5)],
            [("A4", 3)],
        ],
        [
            [(("G3", "B3"), 2), ("A3", 1)], [("B3", 3)], [("C4", 3)], [("B3", 3)],
            [("A3", 3)], [("G3", 3)], [("D3", 2), ("B3", 0.5), ("G3", 0.5)],
            [("D3", 1), ("D4", 0.5), ("C4", 0.5), ("B3", 0.5), ("A3", 0.5)],
        ],
        tags=["bach", "barroco", "dos manos"],
    )
    # 5. Preludio en Do Mayor BWV 846
    def _prel(lb: str, lt: str, r1: str, r2: str, r3: str):
        rh = [
            ("R", 0.5), (r1, 0.25), (r2, 0.25), (r3, 0.25), (r1, 0.25), (r2, 0.25), (r3, 0.25),
            ("R", 0.5), (r1, 0.25), (r2, 0.25), (r3, 0.25), (r1, 0.25), (r2, 0.25), (r3, 0.25),
        ]
        lh = [(lb, 0.25), (lt, 1.75), (lb, 0.25), (lt, 1.75)]
        return rh, lh
    pp = [
        _prel("C4", "E4", "G4", "C5", "E5"), _prel("C4", "D4", "A4", "D5", "F5"),
        _prel("B3", "D4", "G4", "D5", "F5"), _prel("C4", "E4", "G4", "C5", "E5"),
        _prel("C4", "E4", "A4", "E5", "A5"), _prel("C4", "D4", "F#4", "A4", "D5"),
        _prel("B3", "D4", "G4", "D5", "G5"), _prel("B3", "C4", "E4", "G4", "C5"),
    ]
    register(
        "bach-preludio-do-mayor", "Preludio en Do Mayor (BWV 846)", "J. S. Bach", cat, 2, "Básico", "Do Mayor", "4/4", 68, 0, 4, 4,
        "Los primeros 8 compases del preludio más célebre de Bach en arpegios.",
        [x[0] for x in pp], [x[1] for x in pp], tags=["bach", "arpegios", "dos manos"],
    )
    # 6. Canción de Cuna (Brahms)
    piece(
        "cancion-de-cuna-brahms", "Canción de Cuna (Lullaby)", "J. Brahms", 1, "Do Mayor", 0, 3, 4, 80,
        "El famoso vals de cuna transpuesto a Do Mayor.",
        [
            ("E4", 0.5), ("E4", 0.5),
            ("G4", 2), ("E4", 0.5), ("E4", 0.5), ("G4", 2), ("E4", 0.5), ("G4", 0.5),
            ("C5", 1), ("B4", 1.5), ("A4", 0.5), ("A4", 1), ("G4", 1), ("D4", 0.5), ("E4", 0.5),
            ("F4", 1), ("D4", 1), ("D4", 0.5), ("E4", 0.5), ("F4", 2), ("D4", 0.5), ("F4", 0.5),
            ("B4", 0.5), ("A4", 0.5), ("G4", 1), ("B4", 1), ("C5", 2), ("C4", 0.5), ("C4", 0.5),
            ("C5", 2), ("A4", 0.5), ("F4", 0.5), ("G4", 2), ("E4", 0.5), ("C4", 0.5),
            ("F4", 1), ("G4", 1), ("A4", 1), ("G4", 2), ("C4", 0.5), ("C4", 0.5),
            ("C5", 2), ("A4", 0.5), ("F4", 0.5), ("G4", 2), ("E4", 0.5), ("C4", 0.5),
            ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 3),
        ],
        pickup=1.0, tags=["brahms", "3/4", "lenta"],
    )
    # 7. Canon en Re (Tema fácil en Do)
    piece(
        "canon-en-re-facil", "Canon de Pachelbel (Fácil en Do)", "J. Pachelbel", 1, "Do Mayor", 0, 4, 4, 72,
        "La famosa secuencia armónica del Canon en una versión cristalina en Do Mayor.",
        [
            ("E5", 2), ("D5", 2), ("C5", 2), ("B4", 2), ("A4", 2), ("G4", 2), ("A4", 2), ("B4", 2),
            ("C5", 1), ("E5", 1), ("G4", 1), ("B4", 1), ("A4", 1), ("C5", 1), ("E4", 1), ("G4", 1),
            ("F4", 1), ("A4", 1), ("C4", 1), ("E4", 1), ("F4", 1), ("A4", 1), ("G4", 1), ("B4", 1),
            ("C5", 4),
        ],
        ["C3", "G2", "A2", "E2", "F2", "C3", "F2", "G2", "C3"],
        tags=["pachelbel", "barroco", "dos manos"],
    )
    # 8. Claro de Luna (Beethoven - inicio simplificado)
    piece(
        "claro-de-luna-beethoven", "Sonata Claro de Luna (Tema)", "L. van Beethoven", 2, "La menor", 0, 4, 4, 62,
        "Melodía hipnótica y serena basada en el inicio del Op. 27 nº 2.",
        [
            ("E4", 1), ("A4", 1), ("C5", 2), ("E4", 1), ("A4", 1), ("C5", 2),
            ("E4", 1), ("G#4", 1), ("B4", 2), ("E4", 1), ("A4", 1), ("C5", 2),
            ("G4", 3), ("G4", 1), ("G4", 2), ("F#4", 1), ("G4", 1), ("A4", 2), ("E4", 2), ("E4", 4),
        ],
        ["A2", "G2", "F2", "E2", "C3", "D3", "A2"],
        tags=["beethoven", "lenta", "dos manos"],
    )
    # 9. Sinfonía nº 5 (Motivo)
    piece(
        "beethoven-sinfonia-5", "Sinfonía nº 5 (Tema)", "L. van Beethoven", 1, "La menor", 0, 2, 4, 102,
        "El motivo de cuatro notas más famoso de la historia de la música.",
        [
            ("R", 0.5), ("E4", 0.5), ("E4", 0.5), ("E4", 0.5), ("C4", 2),
            ("R", 0.5), ("D4", 0.5), ("D4", 0.5), ("D4", 0.5), ("B3", 2),
            ("R", 0.5), ("F4", 0.5), ("F4", 0.5), ("F4", 0.5), ("E4", 2),
            ("R", 0.5), ("G4", 0.5), ("G4", 0.5), ("G4", 0.5), ("E4", 2),
        ],
        tags=["beethoven", "dramática"],
    )
    # 10. Sinfonía del Nuevo Mundo (Largo)
    piece(
        "dvorak-nuevo-mundo", "Sinfonía del Nuevo Mundo (Largo)", "A. Dvořák", 1, "Do Mayor", 0, 4, 4, 68,
        "Una de las melodías más cálidas y emotivas del repertorio sinfónico.",
        [
            ("E4", 1.5), ("G4", 0.5), ("G4", 2), ("E4", 1.5), ("D4", 0.5), ("C4", 2),
            ("D4", 1.5), ("E4", 0.5), ("G4", 1.5), ("E4", 0.5), ("D4", 4),
            ("E4", 1.5), ("G4", 0.5), ("G4", 2), ("E4", 1.5), ("D4", 0.5), ("C4", 2),
            ("D4", 1.5), ("E4", 0.5), ("D4", 1.5), ("C4", 0.5), ("C4", 4),
        ],
        ["C3", "C3", "G2", "G2", "C3", "F2", "G2", "C3"],
        tags=["dvorak", "lenta", "dos manos"],
    )
    # 11. La Primavera (Vivaldi)
    piece(
        "vivaldi-primavera", "La Primavera (Tema)", "A. Vivaldi", 1, "Do Mayor", 0, 4, 4, 104,
        "Brillante y alegre apertura de Las Cuatro Estaciones.",
        [
            ("C4", 1),
            ("E4", 1), ("E4", 1), ("E4", 1), ("D4", 0.5), ("C4", 0.5), ("G4", 3), ("G4", 0.5), ("F4", 0.5),
            ("E4", 1), ("E4", 1), ("E4", 1), ("D4", 0.5), ("C4", 0.5), ("G4", 3), ("G4", 0.5), ("F4", 0.5),
            ("E4", 1), ("F4", 0.5), ("G4", 0.5), ("F4", 1), ("E4", 1), ("D4", 3), ("C4", 1),
        ],
        pickup=1.0, tags=["vivaldi", "barroco", "alegre"],
    )
    # 12. El Otoño (Vivaldi)
    piece(
        "vivaldi-otono", "El Otoño (Tema)", "A. Vivaldi", 1, "Do Mayor", 0, 4, 4, 102,
        "Ritmo elegante y luminoso del concierto de El Otoño.",
        [
            ("E4", 1), ("E4", 1), ("E4", 1), ("F4", 0.5), ("G4", 0.5), ("F4", 1), ("E4", 1), ("D4", 2),
            ("F4", 1), ("F4", 1), ("F4", 1), ("G4", 0.5), ("A4", 0.5), ("G4", 1), ("F4", 1), ("E4", 2),
            ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["vivaldi", "barroco"],
    )
    # 13. El Invierno (Vivaldi - Largo)
    piece(
        "vivaldi-invierno-largo", "El Invierno (Largo)", "A. Vivaldi", 1, "Do Mayor", 0, 4, 4, 70,
        "Melodía dulce junto al fuego, perfecta para practicar expresividad.",
        [
            ("E4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 2), ("C4", 2),
            ("D4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 2), ("B3", 2),
            ("C4", 1), ("E4", 1), ("G4", 1), ("A4", 1), ("G4", 2), ("F4", 2),
            ("E4", 1), ("D4", 1), ("C4", 2), ("C4", 4),
        ],
        tags=["vivaldi", "lenta"],
    )
    # 14. Gymnopédie nº 1 (Tema simplificado)
    piece(
        "satie-gymnopedie-1", "Gymnopédie nº 1 (Tema)", "E. Satie", 2, "Do Mayor", 0, 3, 4, 68,
        "Atmósfera soñadora y tranquila del compositor francés Erik Satie.",
        [
            ("R", 3), ("R", 3),
            ("R", 1), ("E5", 1), ("G5", 1), ("F5", 1), ("E5", 1), ("B4", 1),
            ("A4", 1), ("B4", 1), ("C5", 1), ("E4", 3),
            ("R", 1), ("E5", 1), ("G5", 1), ("F5", 1), ("E5", 1), ("B4", 1),
            ("A4", 1), ("B4", 1), ("C5", 1), ("G4", 3),
        ],
        ["C3", "G2", "C3", "G2", "C3", "G2", "C3", "G2", "F2", "G2"],
        tags=["satie", "francesa", "lenta", "dos manos"],
    )
    # 15. Pequeña Serenata Nocturna (Mozart)
    piece(
        "mozart-serenata-nocturna", "Pequeña Serenata Nocturna", "W. A. Mozart", 1, "Sol Mayor", 1, 4, 4, 112,
        "Energía y elegancia clásica en el célebre comienzo de Mozart.",
        [
            ("G4", 1.5), ("D4", 0.5), ("G4", 1.5), ("D4", 0.5),
            ("G4", 0.5), ("D4", 0.5), ("G4", 0.5), ("B4", 0.5), ("D5", 2),
            ("C5", 1.5), ("A4", 0.5), ("C5", 1.5), ("A4", 0.5),
            ("C5", 0.5), ("A4", 0.5), ("F#4", 0.5), ("A4", 0.5), ("D4", 2),
            ("G4", 1), ("G4", 1), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F#4", 0.5),
            ("G4", 2), ("G4", 2),
        ],
        tags=["mozart", "alegre", "sol mayor"],
    )
    # 16. Marcha Turca (Mozart - Tema)
    piece(
        "mozart-marcha-turca", "Marcha Turca (Tema)", "W. A. Mozart", 2, "La menor", 0, 2, 4, 108,
        "La melodía enérgica más célebre de la Sonata K. 331.",
        [
            ("B4", 0.25), ("A4", 0.25), ("G#4", 0.25), ("A4", 0.25),
            ("C5", 1), ("D5", 0.25), ("C5", 0.25), ("B4", 0.25), ("C5", 0.25),
            ("E5", 1), ("F5", 0.25), ("E5", 0.25), ("D#5", 0.25), ("E5", 0.25),
            ("B5", 0.25), ("A5", 0.25), ("G#5", 0.25), ("A5", 0.25), ("B5", 0.25), ("A5", 0.25), ("G#5", 0.25), ("A5", 0.25),
            ("C6", 1), ("A5", 0.5), ("C6", 0.5),
        ],
        pickup=1.0, tags=["mozart", "rápida", "famosa"],
    )
    # 17. Sonata K. 545 (Mozart - Tema)
    piece(
        "mozart-sonata-k545", "Sonata Fácil K. 545 (Inicio)", "W. A. Mozart", 2, "Do Mayor", 0, 4, 4, 102,
        "La famosa sonata «facile» de Mozart en Do Mayor.",
        [
            ("C5", 2), ("E5", 1), ("G5", 1), ("B4", 1.5), ("C5", 0.25), ("D5", 0.25), ("C5", 2),
            ("A5", 2), ("G5", 1), ("C6", 1), ("G5", 1), ("F5", 0.25), ("G5", 0.25), ("F5", 0.25), ("E5", 0.25), ("E5", 2),
        ],
        ["C3", "G2", "C3", "G2"],
        tags=["mozart", "sonata", "dos manos"],
    )
    # 18. El Lago de los Cisnes (Tchaikovsky)
    piece(
        "tchaikovsky-lago-cisnes", "El Lago de los Cisnes (Tema)", "P. I. Tchaikovsky", 1, "La menor", 0, 4, 4, 82,
        "El tema romántico e inolvidable del ballet.",
        [
            ("E5", 2), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5), ("D5", 0.5),
            ("E5", 1.5), ("C5", 0.5), ("E5", 2), ("E5", 1.5), ("C5", 0.5), ("E5", 2),
            ("A4", 1), ("C5", 1), ("A4", 1), ("F4", 1), ("E4", 4),
            ("D5", 1.5), ("C5", 0.5), ("B4", 1), ("C5", 1), ("A4", 4),
        ],
        ["A2", "A2", "F2", "E2", "D3", "A2"],
        tags=["tchaikovsky", "ballet", "dos manos"],
    )
    # 19. Vals de las Flores (Tchaikovsky)
    piece(
        "tchaikovsky-vals-flores", "Vals de las Flores (Tema)", "P. I. Tchaikovsky", 1, "Do Mayor", 0, 3, 4, 108,
        "Fragancia romántica en compás de 3/4 de El Cascanueces.",
        [
            ("G4", 2), ("E4", 1), ("F4", 2), ("D4", 1), ("E4", 3), ("C4", 3),
            ("G4", 2), ("F4", 1), ("E4", 2), ("D4", 1), ("C4", 3), ("R", 3),
            ("A4", 2), ("F4", 1), ("G4", 2), ("E4", 1), ("F4", 2), ("D4", 1), ("C4", 3),
        ],
        tags=["tchaikovsky", "vals", "3/4"],
    )
    # 20. Hada de Azúcar (Tchaikovsky)
    piece(
        "tchaikovsky-hada-azucar", "Danza del Hada de Azúcar", "P. I. Tchaikovsky", 2, "Mi menor", 1, 2, 4, 88,
        "Misteriosa y mágica melodía navideña de El Cascanueces.",
        [
            ("R", 1), ("G5", 0.5), ("E5", 0.5), ("G5", 1), ("F#5", 1),
            ("D#5", 1), ("E5", 1), ("D5", 0.5), ("D5", 0.5), ("D5", 1),
            ("C#5", 0.5), ("C#5", 0.5), ("C5", 1), ("B4", 0.5), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5), ("B4", 2),
        ],
        tags=["tchaikovsky", "navidad", "mágica"],
    )
    # 21. Preludio en Mi menor Op. 28 nº 4 (Chopin - inicio)
    piece(
        "chopin-preludio-mi-menor", "Preludio en Mi menor (Op. 28 nº 4)", "F. Chopin", 2, "Mi menor", 1, 4, 4, 58,
        "Melodía íntima y conmovedora que casi no se mueve de sitio.",
        [
            ("B3", 1),
            ("G4", 3), ("F#4", 1), ("F#4", 3), ("G4", 0.5), ("F#4", 0.5),
            ("F#4", 3), ("E4", 1), ("E4", 3), ("F#4", 0.5), ("E4", 0.5),
            ("E4", 4),
        ],
        pickup=1.0, tags=["chopin", "romántica", "lenta"],
    )
    # 22. Nocturno Op. 9 nº 2 (Chopin - tema fácil)
    piece(
        "chopin-nocturno-op9-2", "Nocturno Op. 9 nº 2 (Tema Fácil)", "F. Chopin", 2, "Do Mayor", 0, 3, 4, 68,
        "El nocturno más querido de Chopin adaptado sin alteraciones.",
        [
            ("G4", 1),
            ("E5", 2), ("D5", 0.5), ("E5", 0.5), ("D5", 2), ("C5", 1),
            ("G4", 2), ("E4", 1), ("C5", 2), ("B4", 1),
            ("A4", 2), ("G4", 1), ("F4", 1.5), ("E4", 0.5), ("D4", 1), ("E4", 3),
        ],
        pickup=1.0, tags=["chopin", "nocturno", "lenta"],
    )
    # 23. Marcha Nupcial (Mendelssohn)
    piece(
        "mendelssohn-marcha-nupcial", "Marcha Nupcial (Tema)", "F. Mendelssohn", 1, "Do Mayor", 0, 4, 4, 108,
        "Fanfarria majestuosa en Do Mayor.",
        [
            ("C4", 1), ("C4", 1), ("C4", 1), ("G4", 1.5), ("F4", 0.5), ("E4", 1), ("D4", 1),
            ("C4", 2), ("G4", 2), ("F4", 1), ("E4", 1), ("D4", 2),
            ("C4", 1), ("C4", 1), ("C4", 1), ("G4", 1.5), ("F4", 0.5), ("E4", 1), ("D4", 1),
            ("C4", 4),
        ],
        tags=["mendelssohn", "solemne"],
    )
    # 24. Coro Nupcial (Wagner)
    piece(
        "wagner-coro-nupcial", "Coro Nupcial (Tema)", "R. Wagner", 1, "Do Mayor", 0, 4, 4, 78,
        "Muy fácil de leer y ideal para practicar el salto de cuarta Do–Fa.",
        [
            ("C4", 2), ("F4", 1.5), ("F4", 0.5), ("F4", 4),
            ("C4", 2), ("G4", 1.5), ("E4", 0.5), ("F4", 4),
            ("C4", 2), ("F4", 1.5), ("A4", 0.5), ("A4", 2), ("G4", 1), ("F4", 1),
            ("E4", 1.5), ("F4", 0.5), ("G4", 1), ("F4", 1), ("C4", 4),
        ],
        tags=["wagner", "lenta"],
    )
    # 25. Danubio Azul (Strauss)
    piece(
        "strauss-danubio-azul", "El Danubio Azul (Vals)", "J. Strauss II", 1, "Do Mayor", 0, 3, 4, 114,
        "El vals vienés más famoso del mundo en Do Mayor.",
        [
            ("C4", 1), ("C4", 1), ("E4", 1), ("G4", 1), ("G4", 1), ("R", 1),
            ("G4", 1), ("R", 2), ("G4", 1), ("R", 2),
            ("C4", 1), ("C4", 1), ("E4", 1), ("G4", 1), ("G4", 1), ("R", 1),
            ("F4", 1), ("R", 2), ("F4", 1), ("R", 2),
            ("B3", 1), ("D4", 1), ("F4", 1), ("A4", 1), ("A4", 1), ("R", 1),
            ("G4", 1), ("R", 2), ("E4", 3),
        ],
        tags=["strauss", "vals", "3/4"],
    )
    # 26. En la Gruta del Rey de la Montaña (Grieg)
    piece(
        "grieg-gruta-rey-montana", "En la Gruta del Rey de la Montaña", "E. Grieg", 1, "La menor", 0, 4, 4, 102,
        "Misteriosa, divertida y perfecta para ir acelerando poco a poco.",
        [
            ("A3", 0.5), ("B3", 0.5), ("C4", 0.5), ("D4", 0.5), ("E4", 0.5), ("C4", 0.5), ("E4", 1),
            ("D#4", 0.5), ("B3", 0.5), ("D#4", 1), ("D4", 0.5), ("B3", 0.5), ("D4", 1),
            ("A3", 0.5), ("B3", 0.5), ("C4", 0.5), ("D4", 0.5), ("E4", 0.5), ("C4", 0.5), ("E4", 1),
            ("A4", 0.5), ("G4", 0.5), ("E4", 0.5), ("C4", 0.5), ("E4", 2),
        ],
        tags=["grieg", "misteriosa", "famosa"],
    )
    # 27. La Mañana (Grieg - Peer Gynt)
    piece(
        "grieg-la-manana", "La Mañana (Peer Gynt)", "E. Grieg", 1, "Do Mayor", 0, 6, 8, 76,
        "Amanecer luminoso en compás de 6/8 con notas dulces.",
        [
            ("G4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 0.5), ("D4", 0.5), ("E4", 0.5),
            ("G4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 0.5), ("D4", 0.25), ("E4", 0.25), ("D4", 0.25), ("E4", 0.25),
            ("G4", 0.5), ("E4", 0.5), ("G4", 0.5), ("A4", 0.5), ("E4", 0.5), ("A4", 0.5),
            ("G4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 1.5),
        ],
        tags=["grieg", "6/8", "tranquila"],
    )
    # 28. La Donna è Mobile (Verdi)
    piece(
        "verdi-la-donna-e-mobile", "La Donna è Mobile (Rigoletto)", "G. Verdi", 1, "Do Mayor", 0, 3, 4, 114,
        "Aria de ópera alegre e inolvidable.",
        [
            ("E4", 1), ("E4", 1), ("E4", 1), ("G4", 1), ("F4", 0.5), ("E4", 0.5), ("D4", 1),
            ("D4", 1), ("D4", 1), ("F4", 1), ("E4", 0.5), ("D4", 0.5), ("C4", 1),
            ("C4", 1), ("E4", 1), ("G4", 2), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 3),
        ],
        tags=["verdi", "ópera", "3/4"],
    )
    # 29. Habanera (Bizet - Carmen)
    piece(
        "bizet-habanera", "Habanera (Carmen)", "G. Bizet", 2, "Re menor", -1, 2, 4, 88,
        "Melodía descendente llena de estilo con sabor español.",
        [
            ("D5", 0.5), ("C#5", 0.5), ("C5", 0.5), ("B4", 0.5), ("Bb4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5),
            ("E4", 0.5), ("F4", 0.5), ("G4", 0.5), ("E4", 0.5), ("D4", 2),
            ("D5", 0.5), ("C#5", 0.5), ("C5", 0.5), ("B4", 0.5), ("Bb4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5),
            ("E4", 0.5), ("F4", 0.5), ("G4", 0.5), ("E4", 0.5), ("D4", 2),
        ],
        tags=["bizet", "ópera", "española"],
    )
    # 30. Can-Can (Offenbach)
    piece(
        "offenbach-cancan", "Can-Can (Tema Alegre)", "J. Offenbach", 1, "Do Mayor", 0, 4, 4, 118,
        "Energía pura en negras seguidas ideal para soltar los dedos.",
        [
            ("C4", 2), ("E4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("G4", 1), ("G4", 1),
            ("G4", 1), ("A4", 1), ("E4", 1), ("F4", 1), ("D4", 2), ("D4", 2),
            ("D4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 1), ("C5", 1), ("B4", 1), ("A4", 1),
            ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["offenbach", "rápida", "divertida"],
    )
    # 31. El Barbero de Sevilla / Guillermo Tell (Obertura)
    piece(
        "rossini-guillermo-tell", "Obertura Guillermo Tell (Final)", "G. Rossini", 1, "Do Mayor", 0, 4, 4, 120,
        "¡El famoso galope de Guillermo Tell en versión ágil para principiantes!",
        [
            ("G3", 0.5), ("G3", 0.5), ("G3", 1), ("G3", 0.5), ("G3", 0.5), ("C4", 1), ("D4", 1), ("E4", 1),
            ("G3", 0.5), ("G3", 0.5), ("C4", 1), ("E4", 1), ("D4", 1), ("B3", 1), ("G3", 2),
            ("G3", 0.5), ("G3", 0.5), ("G3", 1), ("G3", 0.5), ("G3", 0.5), ("C4", 1), ("D4", 1), ("E4", 1),
            ("G4", 1), ("E4", 1), ("D4", 1), ("C4", 1), ("C4", 4),
        ],
        tags=["rossini", "rápida", "famosa"],
    )
    # 32. Pompa y Circunstancia (Elgar)
    piece(
        "elgar-pompa-circunstancia", "Pompa y Circunstancia (Tema)", "E. Elgar", 1, "Do Mayor", 0, 4, 4, 80,
        "Melodía solemne y emotiva de graduación.",
        [
            ("E4", 2), ("D4", 1), ("C4", 1), ("G4", 2), ("F4", 1), ("E4", 1),
            ("A4", 2), ("G4", 1), ("F4", 1), ("E4", 4),
            ("F4", 2), ("E4", 1), ("D4", 1), ("G4", 2), ("F4", 1), ("E4", 1),
            ("D4", 2), ("E4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["elgar", "solemne", "lenta"],
    )
    # 33. The Entertainer (Scott Joplin - Tema)
    piece(
        "joplin-entertainer", "The Entertainer (Tema Fácil)", "S. Joplin", 2, "Do Mayor", 0, 4, 4, 96,
        "El clásico ragtime lleno de síncopas alegres.",
        [
            ("D4", 0.5), ("D#4", 0.5),
            ("E4", 0.5), ("C5", 1), ("E4", 0.5), ("C5", 1), ("E4", 0.5), ("C5", 0.5),
            ("C5", 2), ("R", 1), ("C5", 0.5), ("D5", 0.5), ("D#5", 0.5), ("E5", 0.5),
            ("C5", 0.5), ("D5", 0.5), ("E5", 1), ("B4", 0.5), ("D5", 1), ("C5", 0.5),
            ("C5", 2), ("R", 2),
        ],
        pickup=1.0, tags=["joplin", "ragtime", "síncopa"],
    )
    # 34. Ave María (Schubert - Tema)
    piece(
        "schubert-ave-maria", "Ave María (Tema)", "F. Schubert", 1, "Do Mayor", 0, 4, 4, 64,
        "Melodía serena e intemporal de Schubert.",
        [
            ("C5", 3), ("B4", 0.5), ("C5", 0.5), ("D5", 2), ("C5", 2),
            ("A4", 2), ("G4", 1), ("A4", 1), ("G4", 4),
            ("E4", 1.5), ("G4", 0.5), ("C5", 1.5), ("B4", 0.5), ("A4", 2), ("G4", 2),
            ("F4", 1.5), ("E4", 0.5), ("D4", 2), ("C4", 4),
        ],
        tags=["schubert", "lenta", "clásica"],
    )
    # 35. Trucha / Serenata (Schubert)
    piece(
        "schubert-serenata", "Serenata (Ständchen · Tema)", "F. Schubert", 2, "Re menor", -1, 3, 4, 72,
        "Canción nocturna delicada en Re menor.",
        [
            ("A4", 1), ("Bb4", 0.5), ("A4", 0.5), ("D5", 1), ("A4", 3),
            ("A4", 1), ("Bb4", 0.5), ("A4", 0.5), ("E5", 1), ("A4", 3),
            ("F5", 2), ("E5", 1), ("D5", 2), ("C5", 1), ("A4", 3),
        ],
        tags=["schubert", "lenta", "3/4"],
    )
    # 36. El Cisne (Saint-Saëns)
    piece(
        "saint-saens-el-cisne", "El Cisne (Tema)", "C. Saint-Saëns", 1, "Do Mayor", 0, 6, 4, 62,
        "Línea melódica suave y elegante del Carnaval de los Animales.",
        [
            ("G4", 2), ("F4", 1), ("E4", 1), ("C4", 2),
            ("D4", 2), ("E4", 2), ("F4", 2),
            ("G4", 2), ("A4", 1), ("G4", 1), ("F4", 2),
            ("E4", 6),
        ],
        tags=["saint-saens", "lenta", "romántica"],
    )
    # 37. Melodía en Fa (Rubinstein)
    piece(
        "rubinstein-melodia-en-fa", "Melodía en Fa (Tema Fácil)", "A. Rubinstein", 1, "Fa Mayor", -1, 2, 4, 72,
        "Romántica y muy cantable para practicar Si♭.",
        [
            ("A4", 1), ("C5", 1), ("A4", 1), ("F4", 1), ("G4", 1.5), ("A4", 0.5), ("G4", 2),
            ("A4", 1), ("C5", 1), ("D5", 1), ("Bb4", 1), ("A4", 1.5), ("G4", 0.5), ("F4", 2),
        ],
        tags=["rubinstein", "fa mayor", "lenta"],
    )
    # 38. Humoresque (Dvořák)
    piece(
        "dvorak-humoresque", "Humoresque (Tema)", "A. Dvořák", 1, "Sol Mayor", 1, 2, 4, 86,
        "Tema travieso y ligero con negras con puntillo.",
        [
            ("G4", 0.75), ("A4", 0.25), ("G4", 0.75), ("A4", 0.25),
            ("B4", 0.75), ("D5", 0.25), ("C5", 0.75), ("A4", 0.25),
            ("B4", 1.5), ("G4", 0.5), ("A4", 2),
            ("G4", 0.75), ("A4", 0.25), ("G4", 0.75), ("A4", 0.25),
            ("B4", 0.75), ("D5", 0.25), ("E5", 0.75), ("D5", 0.25), ("G4", 2),
        ],
        tags=["dvorak", "alegre", "sol mayor"],
    )
    # 39. Träumerei / Ensueño (Schumann)
    piece(
        "schumann-ensueno", "Ensueño (Träumerei · Inicio)", "R. Schumann", 2, "Fa Mayor", -1, 4, 4, 58,
        "Poesía pura del Álbum de Escenas Infantiles.",
        [
            ("C4", 1),
            ("F4", 3), ("E4", 0.5), ("F4", 0.5), ("A4", 1), ("C5", 1), ("F5", 2),
            ("E5", 1), ("D5", 1), ("C5", 1), ("F4", 1), ("A4", 1), ("G4", 1), ("F4", 2),
        ],
        pickup=1.0, tags=["schumann", "lenta", "fa mayor"],
    )
    # 40. El Labrador Alegre (Schumann)
    piece(
        "schumann-labrador-alegre", "El Labrador Alegre (Inicio)", "R. Schumann", 1, "Fa Mayor", -1, 4, 4, 96,
        "Clásico de estudio donde la melodía suele ir en la mano izquierda.",
        [
            ("C3", 0.5),
            ("F3", 1), ("A3", 0.5), ("C4", 1), ("A3", 0.5), ("D4", 1), ("C4", 0.5), ("Bb3", 0.5), ("A3", 0.5), ("G3", 0.5),
            ("F3", 1), ("A3", 0.5), ("C4", 1), ("A3", 0.5), ("G3", 1), ("F3", 2),
        ],
        pickup=0.5, tags=["schumann", "alegre"],
    )
    # 41. Marcha de los Soldaditos (Schumann)
    piece(
        "schumann-marcha-soldaditos", "Marcha de los Soldaditos", "R. Schumann", 1, "Sol Mayor", 1, 2, 4, 102,
        "Marcha simpática y nítida para principiantes.",
        [
            ("G4", 1), ("B4", 1), ("D5", 1), ("B4", 1), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5), ("A4", 2),
            ("G4", 1), ("B4", 1), ("D5", 1), ("G5", 1), ("F#5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("G4", 2),
        ],
        tags=["schumann", "marcha", "sol mayor"],
    )
    # 42. Melodía Op. 68 nº 1 (Schumann)
    piece(
        "schumann-melodia", "Melodía (Álbum para la Juventud)", "R. Schumann", 1, "Do Mayor", 0, 4, 4, 84,
        "La primera pieza del famoso Álbum para la Juventud de Schumann.",
        [
            ("E5", 1), ("D5", 1), ("C5", 1), ("B4", 1), ("C5", 1), ("B4", 1), ("A4", 2),
            ("G4", 1), ("A4", 1), ("B4", 1), ("C5", 1), ("D5", 2), ("G4", 2),
            ("E5", 1), ("D5", 1), ("C5", 1), ("B4", 1), ("A4", 1), ("G4", 1), ("F4", 2),
            ("E4", 1), ("G4", 1), ("F4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["schumann", "estudio", "clásica"],
    )
    # 43. Sinfonía Sorpresa (Haydn)
    piece(
        "haydn-sinfonia-sorpresa", "Sinfonía Sorpresa (Andante)", "J. Haydn", 0, "Do Mayor", 0, 2, 4, 92,
        "Famosísima melodía en negras que usa solo tríadas y notas vecinas.",
        [
            ("C4", 0.5), ("C4", 0.5), ("E4", 0.5), ("E4", 0.5), ("G4", 0.5), ("G4", 0.5), ("E4", 1),
            ("F4", 0.5), ("F4", 0.5), ("D4", 0.5), ("D4", 0.5), ("B3", 0.5), ("B3", 0.5), ("G3", 1),
            ("C4", 0.5), ("C4", 0.5), ("E4", 0.5), ("E4", 0.5), ("G4", 0.5), ("G4", 0.5), ("E4", 1),
            ("C5", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1),
        ],
        tags=["haydn", "muy fácil", "clásica"],
    )
    # 44. Sonatina Op. 36 nº 1 (Clementi - Tema)
    piece(
        "clementi-sonatina-op36-1", "Sonatina Op. 36 nº 1 (Inicio)", "M. Clementi", 1, "Do Mayor", 0, 4, 4, 102,
        "Clásico imprescindible del repertorio juvenil de piano.",
        [
            ("C5", 1), ("E5", 0.5), ("C5", 0.5), ("G4", 1), ("G4", 1),
            ("C5", 1), ("E5", 0.5), ("C5", 0.5), ("G4", 2),
            ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("B4", 0.5), ("C5", 0.5), ("D5", 0.5), ("B4", 0.5),
            ("C5", 4),
        ],
        ["C3", "C3", "G2", "C3"],
        tags=["clementi", "sonatina", "dos manos"],
    )
    # 45. Estudio Op. 599 nº 1 (Czerny)
    piece(
        "czerny-op599-1", "Estudio Fácil Op. 599 nº 1", "C. Czerny", 1, "Do Mayor", 0, 4, 4, 88,
        "Clásico ejercicio melódico de agilidad en posición de Do.",
        [
            ("C5", 1), ("D5", 1), ("E5", 1), ("F5", 1), ("G5", 2), ("E5", 2),
            ("F5", 1), ("E5", 1), ("D5", 1), ("C5", 1), ("D5", 2), ("G4", 2),
            ("C5", 1), ("D5", 1), ("E5", 1), ("F5", 1), ("G5", 1), ("F5", 1), ("E5", 1), ("D5", 1),
            ("C5", 4),
        ],
        ["C3", "G2", "C3", "C3"],
        tags=["czerny", "estudio", "dos manos"],
    )
    # 46. Musette en Re Mayor (Bach - versión fácil)
    piece(
        "bach-musette-do", "Musette (Cuaderno Anna Magdalena)", "J. S. Bach", 1, "Do Mayor", 0, 2, 4, 96,
        "Alegre danza barroca adaptada a Do Mayor.",
        [
            ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("F4", 0.5), ("G4", 1),
            ("C4", 0.5), ("D4", 0.5), ("E4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 1),
            ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("F4", 0.5), ("G4", 1),
            ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("B3", 0.5), ("C4", 2),
        ],
        ["C3", "C3", "G2", "C3"],
        tags=["bach", "barroco", "dos manos"],
    )
    # 47. Aria de las Variaciones Goldberg (Inicio)
    piece(
        "bach-aria-goldberg", "Aria Goldberg (Tema)", "J. S. Bach", 2, "Sol Mayor", 1, 3, 4, 64,
        "Noble melodía barroca llena de serenidad.",
        [
            ("G5", 1.5), ("F#5", 0.5), ("G5", 1), ("F#5", 2), ("E5", 1),
            ("E5", 1.5), ("D5", 0.5), ("C5", 1), ("B4", 3),
            ("A4", 1.5), ("B4", 0.5), ("C5", 1), ("D5", 2), ("G4", 1),
            ("A4", 2), ("F#4", 1), ("G4", 3),
        ],
        ["G3", "F#3", "E3", "D3", "C3", "B2", "C3", "G2"],
        tags=["bach", "lenta", "dos manos"],
    )
    # 48. Air en Sol (Bach)
    piece(
        "bach-aria-cuerda-sol", "Aria en la Cuerda de Sol (Tema)", "J. S. Bach", 1, "Do Mayor", 0, 4, 4, 60,
        "Paz absoluta en esta célebre melodía barroca.",
        [
            ("E5", 4), ("E5", 1), ("F5", 1), ("E5", 1), ("D5", 1),
            ("D5", 1), ("C5", 1), ("B4", 1), ("A4", 1), ("G4", 4),
            ("A4", 2), ("B4", 1), ("C5", 1), ("B4", 2), ("A4", 1), ("G4", 1), ("G4", 4),
        ],
        ["C3", "A2", "F2", "G2", "C3"],
        tags=["bach", "lenta", "dos manos"],
    )
    # 49. Gavotte en Sol (Gossec)
    piece(
        "gossec-gavotte", "Gavotte (Famosa)", "F. J. Gossec", 1, "Do Mayor", 0, 4, 4, 108,
        "Danza graciosa y muy conocida por estudiantes de piano y violín.",
        [
            ("C4", 1), ("E4", 1), ("G4", 1), ("C5", 1), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 2),
            ("F4", 1), ("D4", 1), ("G4", 1), ("E4", 1), ("D4", 0.5), ("C4", 0.5), ("B3", 0.5), ("A3", 0.5), ("G3", 2),
            ("C4", 1), ("E4", 1), ("G4", 1), ("C5", 1), ("D5", 1), ("B4", 1), ("C5", 2),
        ],
        tags=["gossec", "danza", "alegre"],
    )
    # 50. Minueto de Boccherini
    piece(
        "boccherini-minueto", "Minueto (Tema)", "L. Boccherini", 1, "Do Mayor", 0, 3, 4, 96,
        "Elegante minueto clásico del siglo XVIII.",
        [
            ("E5", 1), ("D5", 0.5), ("E5", 0.5), ("F5", 1), ("E5", 1), ("D5", 1), ("C5", 1),
            ("B4", 1), ("A4", 0.5), ("B4", 0.5), ("C5", 1), ("B4", 2), ("R", 1),
            ("G4", 1), ("C5", 1), ("E5", 1), ("D5", 1), ("F5", 1), ("B4", 1), ("C5", 3),
        ],
        tags=["boccherini", "minueto", "3/4"],
    )
    # 51. Lullaby / Barcarola (Offenbach)
    piece(
        "offenbach-barcarola", "Barcarola (Los Cuentos de Hoffmann)", "J. Offenbach", 1, "Do Mayor", 0, 6, 8, 72,
        "Balanceo nocturno muy relajante en 6/8.",
        [
            ("E4", 1.5), ("E4", 1.5), ("F4", 1), ("E4", 0.5), ("D4", 1.5),
            ("E4", 1.5), ("E4", 1.5), ("G4", 1), ("F4", 0.5), ("E4", 1.5),
            ("A4", 1.5), ("G4", 1.5), ("F4", 1), ("E4", 0.5), ("D4", 1.5),
            ("E4", 1.5), ("D4", 1.5), ("C4", 3),
        ],
        tags=["offenbach", "6/8", "lenta"],
    )
    # 52. Liebestraum nº 3 (Liszt - Tema simplificado)
    piece(
        "liszt-liebestraum-3", "Sueño de Amor nº 3 (Tema Fácil)", "F. Liszt", 2, "Do Mayor", 0, 6, 4, 68,
        "El tema romántico más soñador de Franz Liszt adaptado a Do Mayor.",
        [
            ("E4", 2), ("G4", 1), ("C5", 2), ("E5", 1), ("D5", 2), ("C5", 1), ("B4", 2), ("A4", 1),
            ("G4", 3), ("E4", 1), ("F4", 2), ("G4", 3), ("C4", 3),
            ("E4", 2), ("G4", 1), ("C5", 2), ("E5", 1), ("F5", 2), ("E5", 1), ("D5", 2), ("C5", 1), ("C5", 6),
        ],
        ["C3", "F2", "G2", "C3", "C3", "C3", "C3", "G2"],
        tags=["liszt", "romántica", "lenta", "dos manos"],
    )
