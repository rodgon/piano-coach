"""52 public-domain popular, folk, children's, and holiday piano melodies."""

from __future__ import annotations

from typing import Callable, List, Optional, Sequence
from catalog_core import Event, pack_measures, simple_bass_measures


def add_populares(register: Callable[..., None]) -> None:
    cat = "Populares"

    def song(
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
            # Split pickup manually from front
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
            # Match measure count cleanly
            roots = list(lh_roots)
            if len(roots) < len(rh_m):
                roots.extend([roots[-1]] * (len(rh_m) - len(roots)))
            roots = roots[: len(rh_m)]
            lh_m = []
            for i, r in enumerate(roots):
                dur = pickup if (i == 0 and pickup is not None) else m_beats
                lh_m.append([(r, dur)])

        register(
            pid, title, composer, cat, diff,
            "Muy fácil" if diff == 0 else ("Inicial" if diff == 1 else "Básico"),
            key_lbl, f"{beats}/{beat_type}", tempo, fifths, beats, beat_type,
            desc, rh_m, lh_m, pickup=pickup, tags=tags or ["popular", "tradicional"],
        )

    # 1. Estrellita
    song(
        "estrellita", "Estrellita, ¿Dónde Estás?", "Tradicional / W. A. Mozart", 0, "Do Mayor", 0, 4, 4, 84,
        "Melodía clásica infantil en Do Mayor. Perfecta para soltarse leyendo negras y blancas.",
        [
            ("C4", 1, "1"), ("C4", 1), ("G4", 1, "5"), ("G4", 1), ("A4", 1), ("A4", 1), ("G4", 2),
            ("F4", 1), ("F4", 1), ("E4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 2),
            ("G4", 1), ("G4", 1), ("F4", 1), ("F4", 1), ("E4", 1), ("E4", 1), ("D4", 2),
            ("G4", 1), ("G4", 1), ("F4", 1), ("F4", 1), ("E4", 1), ("E4", 1), ("D4", 2),
            ("C4", 1), ("C4", 1), ("G4", 1), ("G4", 1), ("A4", 1), ("A4", 1), ("G4", 2),
            ("F4", 1), ("F4", 1), ("E4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 2),
        ],
        tags=["infantil", "famosa", "mano derecha"],
    )
    # 2. Fray Santiago
    song(
        "fray-santiago", "Fray Santiago (Frère Jacques)", "Tradicional", 0, "Do Mayor", 0, 4, 4, 92,
        "Canción popular repetitiva ideal para ganar seguridad en Do Mayor.",
        [
            ("C4", 1, "1"), ("D4", 1), ("E4", 1), ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("C4", 1),
            ("E4", 1), ("F4", 1), ("G4", 2), ("E4", 1), ("F4", 1), ("G4", 2),
            ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1),
            ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 1), ("C4", 1),
            ("C4", 1), ("G3", 1), ("C4", 2), ("C4", 1), ("G3", 1), ("C4", 2),
        ],
        tags=["infantil", "canon", "francesa"],
    )
    # 3. María Tenía un Corderito
    song(
        "maria-tenia-un-corderito", "María Tenía un Corderito", "Tradicional", 0, "Do Mayor", 0, 4, 4, 92,
        "Solo usa cuatro notas (Do, Re, Mi, Sol). Excelente para el primer día.",
        [
            ("E4", 1, "3"), ("D4", 1, "2"), ("C4", 1, "1"), ("D4", 1, "2"),
            ("E4", 1), ("E4", 1), ("E4", 2), ("D4", 1), ("D4", 1), ("D4", 2), ("E4", 1), ("G4", 1, "5"), ("G4", 2),
            ("E4", 1), ("D4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("E4", 1), ("E4", 1), ("E4", 1),
            ("D4", 1), ("D4", 1), ("E4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["infantil", "4 notas", "muy fácil"],
    )
    # 4. A la Luz de la Luna
    song(
        "au-clair-de-la-lune", "A la Luz de la Luna", "Tradicional francesa", 0, "Do Mayor", 0, 4, 4, 84,
        "Pieza francesa dulce y lenta en posición de Do.",
        [
            ("C4", 1), ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 2), ("D4", 2),
            ("C4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 4),
            ("D4", 1), ("D4", 1), ("D4", 1), ("D4", 1), ("A3", 2), ("A3", 2),
            ("D4", 1), ("C4", 1), ("B3", 1), ("A3", 1), ("G3", 4),
            ("C4", 1), ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 2), ("D4", 2),
            ("C4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["francesa", "5 dedos", "lenta"],
    )
    # 5. Jingle Bells
    song(
        "jingle-bells", "Jingle Bells (Estribillo)", "J. Pierpont", 1, "Do Mayor", 0, 4, 4, 104,
        "Alegre villancico ideal para practicar notas repetidas y ritmo.",
        [
            ("E4", 1), ("E4", 1), ("E4", 2), ("E4", 1), ("E4", 1), ("E4", 2),
            ("E4", 1), ("G4", 1), ("C4", 1.5), ("D4", 0.5), ("E4", 4),
            ("F4", 1), ("F4", 1), ("F4", 1.5), ("F4", 0.5), ("F4", 1), ("E4", 1), ("E4", 1), ("E4", 0.5), ("E4", 0.5),
            ("E4", 1), ("D4", 1), ("D4", 1), ("E4", 1), ("D4", 2), ("G4", 2),
            ("E4", 1), ("E4", 1), ("E4", 2), ("E4", 1), ("E4", 1), ("E4", 2),
            ("E4", 1), ("G4", 1), ("C4", 1.5), ("D4", 0.5), ("E4", 4),
            ("F4", 1), ("F4", 1), ("F4", 1.5), ("F4", 0.5), ("F4", 1), ("E4", 1), ("E4", 1), ("E4", 0.5), ("E4", 0.5),
            ("G4", 1), ("G4", 1), ("F4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["navidad", "villancico", "alegre"],
    )
    # 6. Noche de Paz
    song(
        "noche-de-paz", "Noche de Paz", "F. X. Gruber", 1, "Do Mayor", 0, 3, 4, 78,
        "Clásico villancico en compás de 3/4 con bajo suave en mano izquierda.",
        [
            ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("E4", 3),
            ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("E4", 3),
            ("D5", 2), ("D5", 1), ("B4", 3),
            ("C5", 2), ("C5", 1), ("G4", 3),
            ("A4", 2), ("A4", 1), ("C5", 1.5), ("B4", 0.5), ("A4", 1),
            ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("E4", 3),
        ],
        ["C3", "C3", "C3", "C3", "G2", "G2", "C3", "C3", "F2", "F2", "C3", "C3"],
        tags=["navidad", "3/4", "dos manos"],
    )
    # 7. Rema, Rema tu Bote
    song(
        "rema-rema-tu-bote", "Rema, Rema tu Bote", "Tradicional", 0, "Do Mayor", 0, 3, 4, 96,
        "Sencilla y pegadiza en 3/4, perfecta para cambiar de octava.",
        [
            ("C4", 1.5), ("C4", 1.5), ("C4", 1), ("D4", 0.5), ("E4", 1.5),
            ("E4", 1), ("D4", 0.5), ("E4", 1), ("F4", 0.5), ("G4", 3),
            ("C5", 0.5), ("C5", 0.5), ("C5", 0.5), ("G4", 0.5), ("G4", 0.5), ("G4", 0.5),
            ("E4", 0.5), ("E4", 0.5), ("E4", 0.5), ("C4", 0.5), ("C4", 0.5), ("C4", 0.5),
            ("G4", 1), ("F4", 0.5), ("E4", 1), ("D4", 0.5), ("C4", 3),
        ],
        tags=["infantil", "3/4"],
    )
    # 8. El Puente de Londres
    song(
        "puente-de-londres", "El Puente de Londres", "Tradicional inglesa", 0, "Do Mayor", 0, 4, 4, 94,
        "Muy fácil de leer y ideal para practicar el ritmo de negra con puntillo.",
        [
            ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("F4", 1), ("E4", 1), ("F4", 1), ("G4", 2),
            ("D4", 1), ("E4", 1), ("F4", 2), ("E4", 1), ("F4", 1), ("G4", 2),
            ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("F4", 1), ("E4", 1), ("F4", 1), ("G4", 2),
            ("D4", 2), ("G4", 2), ("E4", 1), ("C4", 3),
        ],
        tags=["inglesa", "infantil", "5 dedos"],
    )
    # 9. Cumpleaños Feliz (US/EU public domain)
    song(
        "cumpleanos-feliz", "Cumpleaños Feliz", "M. & P. Hill", 1, "Do Mayor", 0, 3, 4, 96,
        "¡La canción favorita para tocarle a toda la familia!",
        [
            ("G3", 0.75), ("G3", 0.25),
            ("A3", 1), ("G3", 1), ("C4", 1), ("B3", 2), ("G3", 0.75), ("G3", 0.25),
            ("A3", 1), ("G3", 1), ("D4", 1), ("C4", 2), ("G3", 0.75), ("G3", 0.25),
            ("G4", 1), ("E4", 1), ("C4", 1), ("B3", 1), ("A3", 2), ("F4", 0.75), ("F4", 0.25),
            ("E4", 1), ("C4", 1), ("D4", 1), ("C4", 3),
        ],
        pickup=1.0,
        tags=["fiesta", "famosa", "familia"],
    )
    # 10. En la Granja de Pepito (Old MacDonald)
    song(
        "old-macdonald", "Old MacDonald (La Granja)", "Tradicional", 0, "Do Mayor", 0, 4, 4, 98,
        "Famosa melodía infantil en posición cómoda de Do–La.",
        [
            ("C4", 1), ("C4", 1), ("C4", 1), ("G3", 1), ("A3", 1), ("A3", 1), ("G3", 2),
            ("E4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 3), ("G3", 1),
            ("C4", 1), ("C4", 1), ("C4", 1), ("G3", 1), ("A3", 1), ("A3", 1), ("G3", 2),
            ("E4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["infantil", "alegre"],
    )
    # 11. Campanita del Lugar
    song(
        "campanita-del-lugar", "Campanita del Lugar (Alouette)", "Tradicional francesa", 0, "Do Mayor", 0, 4, 4, 96,
        "Alegre canción popular francesa para practicar el salto Do–Sol.",
        [
            ("C4", 1.5), ("D4", 0.5), ("E4", 1), ("E4", 1), ("D4", 0.5), ("C4", 0.5), ("D4", 0.5), ("E4", 0.5), ("C4", 1), ("G3", 1),
            ("C4", 1.5), ("D4", 0.5), ("E4", 1), ("E4", 1), ("D4", 0.5), ("C4", 0.5), ("D4", 0.5), ("E4", 0.5), ("C4", 2),
            ("C4", 0.5), ("C4", 0.5), ("G4", 0.5), ("G4", 0.5), ("G4", 1), ("G4", 1),
            ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 0.5), ("D4", 1), ("G3", 1),
            ("C4", 1.5), ("D4", 0.5), ("E4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 2),
        ],
        tags=["francesa", "alegre"],
    )
    # 12. Cuando los Santos Vienen Marchando
    song(
        "when-the-saints", "When the Saints Go Marching In", "Espiritual tradicional", 1, "Do Mayor", 0, 4, 4, 108,
        "Un clásico lleno de energía para practicar notas ligadas y bajos sencillos.",
        [
            ("C4", 1), ("E4", 1), ("F4", 1),
            ("G4", 4), ("R", 1), ("C4", 1), ("E4", 1), ("F4", 1),
            ("G4", 4), ("R", 1), ("C4", 1), ("E4", 1), ("F4", 1),
            ("G4", 2), ("E4", 2), ("C4", 2), ("E4", 2), ("D4", 4), ("R", 1),
            ("E4", 1), ("E4", 1), ("D4", 1), ("C4", 2.5), ("C4", 0.5), ("E4", 1),
            ("G4", 2), ("G4", 1), ("F4", 1), ("E4", 4),
            ("F4", 2), ("E4", 1), ("D4", 1), ("C4", 2), ("D4", 2), ("C4", 4),
        ],
        ["R", "C3", "C3", "C3", "C3", "C3", "F2", "G2", "C3", "F2", "G2", "C3", "G2", "C3"],
        pickup=3.0,
        tags=["jazz", "tradicional", "dos manos"],
    )
    # 13. La Bamba (esquema tradicional popular)
    song(
        "la-bamba-tema", "Son Popular (Estilo La Bamba)", "Folclore mexicano", 1, "Do Mayor", 0, 4, 4, 104,
        "Progresión alegre Do–Fa–Sol para soltar ambas manos con ritmo.",
        [
            ("G4", 0.5), ("A4", 0.5), ("B4", 0.5),
            ("C5", 1), ("C5", 0.5), ("E4", 0.5), ("G4", 0.5), ("A4", 0.5), ("F4", 1),
            ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("D4", 0.5), ("G4", 1), ("G4", 1),
            ("C5", 1), ("C5", 0.5), ("E4", 0.5), ("G4", 0.5), ("A4", 0.5), ("F4", 1),
            ("A4", 0.5), ("G4", 0.5), ("F4", 0.5), ("D4", 0.5), ("C4", 2),
        ],
        ["R", "C3", "G2", "C3", "C3"],
        pickup=1.5,
        tags=["latina", "alegre", "dos manos"],
    )
    # 14. Amazing Grace
    song(
        "amazing-grace", "Amazing Grace", "Tradicional", 1, "Sol Mayor", 1, 3, 4, 78,
        "Himno emotivo en Sol Mayor ideal para practicar el fraseo suave.",
        [
            ("D4", 1),
            ("G4", 2), ("B4", 0.5), ("G4", 0.5), ("B4", 2), ("A4", 1),
            ("G4", 2), ("E4", 1), ("D4", 2), ("D4", 1),
            ("G4", 2), ("B4", 0.5), ("G4", 0.5), ("B4", 2), ("A4", 1),
            ("D5", 3), ("R", 2), ("B4", 1),
            ("D5", 1.5), ("B4", 0.5), ("D5", 0.5), ("B4", 0.5), ("G4", 2), ("D4", 1),
            ("E4", 1.5), ("G4", 0.5), ("G4", 0.5), ("E4", 0.5), ("D4", 2), ("D4", 1),
            ("G4", 2), ("B4", 0.5), ("G4", 0.5), ("B4", 2), ("A4", 1), ("G4", 3),
        ],
        ["R", "G2", "G2", "C3", "G2", "G2", "E2", "D3", "D3", "G2", "G2", "C3", "G2", "G2", "D3", "G2"],
        pickup=1.0,
        tags=["himno", "sol mayor", "dos manos"],
    )
    # 15. Greensleeves
    song(
        "greensleeves", "Greensleeves (Mangas Verdes)", "Tradicional inglesa (s. XVI)", 2, "La menor", 0, 3, 4, 82,
        "Bellísima melodía renacentista en La menor con acompañamiento de bajo.",
        [
            ("A4", 1),
            ("C5", 2), ("D5", 1), ("E5", 1.5), ("F5", 0.5), ("E5", 1),
            ("D5", 2), ("B4", 1), ("G4", 1.5), ("A4", 0.5), ("B4", 1),
            ("C5", 2), ("A4", 1), ("A4", 1.5), ("G#4", 0.5), ("A4", 1),
            ("B4", 2), ("G#4", 1), ("E4", 2), ("A4", 1),
            ("C5", 2), ("D5", 1), ("E5", 1.5), ("F5", 0.5), ("E5", 1),
            ("D5", 2), ("B4", 1), ("G4", 1.5), ("A4", 0.5), ("B4", 1),
            ("C5", 1.5), ("B4", 0.5), ("A4", 1), ("G#4", 1.5), ("F#4", 0.5), ("G#4", 1),
            ("A4", 3),
        ],
        ["R", "A2", "C3", "G2", "G2", "A2", "F2", "E2", "E2", "A2", "C3", "G2", "G2", "A2", "E2", "A2"],
        pickup=1.0,
        tags=["inglesa", "renacimiento", "dos manos"],
    )
    # 16. Oh! Susanna
    song(
        "oh-susanna", "Oh! Susanna", "S. Foster", 1, "Do Mayor", 0, 4, 4, 108,
        "Melodía folk norteamericana llena de ritmo y alegría.",
        [
            ("C4", 0.5), ("D4", 0.5),
            ("E4", 1), ("G4", 1), ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("E4", 1), ("C4", 1.5), ("D4", 0.5),
            ("E4", 1), ("E4", 1), ("D4", 1), ("C4", 1), ("D4", 3), ("C4", 0.5), ("D4", 0.5),
            ("E4", 1), ("G4", 1), ("G4", 1.5), ("A4", 0.5), ("G4", 1), ("E4", 1), ("C4", 1.5), ("D4", 0.5),
            ("E4", 1), ("E4", 1), ("D4", 1), ("D4", 1), ("C4", 4),
        ],
        pickup=1.0,
        tags=["folk", "americana", "alegre"],
    )
    # 17. Yankee Doodle
    song(
        "yankee-doodle", "Yankee Doodle", "Tradicional", 1, "Do Mayor", 0, 4, 4, 108,
        "Marcha alegre ideal para practicar negras seguidas y saltos cortos.",
        [
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("C4", 1), ("E4", 1), ("D4", 2),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("C4", 2), ("B3", 2),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 1),
            ("B3", 1), ("G3", 1), ("A3", 1), ("B3", 1), ("C4", 2), ("C4", 2),
        ],
        tags=["marcha", "folk", "alegre"],
    )
    # 18. Camptown Races
    song(
        "camptown-races", "Camptown Races", "S. Foster", 1, "Do Mayor", 0, 4, 4, 110,
        "Ritmo vivo con corcheas y síncopas muy fáciles.",
        [
            ("G4", 1), ("G4", 1), ("E4", 1), ("G4", 1), ("A4", 1), ("G4", 1), ("E4", 2),
            ("E4", 1), ("D4", 3), ("E4", 1), ("D4", 3),
            ("G4", 1), ("G4", 1), ("E4", 1), ("G4", 1), ("A4", 1), ("G4", 1), ("E4", 2),
            ("D4", 1), ("E4", 1), ("D4", 1), ("C4", 1), ("C4", 4),
        ],
        tags=["folk", "alegre"],
    )
    # 19. Aura Lee (melodía base de Love Me Tender)
    song(
        "aura-lee", "Aura Lee (Balada Clásica)", "G. R. Poulton", 1, "Do Mayor", 0, 4, 4, 78,
        "Melodía romántica del siglo XIX muy tranquila y fácil de memorizar.",
        [
            ("C4", 1), ("F4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("D4", 1), ("G4", 2),
            ("F4", 1), ("E4", 1), ("D4", 1), ("E4", 1), ("F4", 4),
            ("C4", 1), ("F4", 1), ("E4", 1), ("F4", 1), ("G4", 1), ("D4", 1), ("G4", 2),
            ("F4", 1), ("E4", 1), ("D4", 1), ("E4", 1), ("F4", 4),
        ],
        ["F2", "G2", "C3", "F2", "F2", "G2", "C3", "F2"],
        tags=["balada", "lenta", "dos manos"],
    )
    # 20. Auld Lang Syne
    song(
        "auld-lang-syne", "Auld Lang Syne (Despedida de Año)", "Tradicional escocesa", 1, "Do Mayor", 0, 4, 4, 82,
        "Emotiva canción escocesa que se canta en Nochevieja por todo el mundo.",
        [
            ("G3", 1),
            ("C4", 1.5), ("C4", 0.5), ("C4", 1), ("E4", 1), ("D4", 1.5), ("C4", 0.5), ("D4", 1), ("E4", 1),
            ("C4", 1.5), ("C4", 0.5), ("E4", 1), ("G4", 1), ("A4", 3), ("A4", 1),
            ("G4", 1.5), ("E4", 0.5), ("E4", 1), ("C4", 1), ("D4", 1.5), ("C4", 0.5), ("D4", 1), ("E4", 1),
            ("C4", 1.5), ("A3", 0.5), ("A3", 1), ("G3", 1), ("C4", 3),
        ],
        pickup=1.0,
        tags=["escocesa", "año nuevo", "lenta"],
    )
    # 21. Scarborough Fair
    song(
        "scarborough-fair", "Scarborough Fair", "Tradicional inglesa", 1, "Re menor", -1, 3, 4, 84,
        "Melodía antigua de sonido místico en modo dórico.",
        [
            ("D4", 2), ("D4", 1), ("A4", 2), ("A4", 1), ("E4", 1.5), ("F4", 0.5), ("E4", 1), ("D4", 3),
            ("R", 1), ("A4", 1), ("C5", 1), ("D5", 2), ("C5", 1), ("A4", 1), ("B4", 1), ("G4", 1), ("A4", 3),
            ("D5", 2), ("D5", 1), ("C5", 2), ("A4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 3),
        ],
        tags=["inglesa", "medieval", "3/4"],
    )
    # 22. Sakura Sakura
    song(
        "sakura-sakura", "Sakura (Flor de Cerezo)", "Tradicional japonesa", 1, "La menor", 0, 4, 4, 72,
        "Melodía japonesa bellísima y serena que usa solo teclas blancas.",
        [
            ("A4", 1), ("A4", 1), ("B4", 2), ("A4", 1), ("A4", 1), ("B4", 2),
            ("A4", 1), ("B4", 1), ("C5", 1), ("B4", 1), ("A4", 1), ("B4", 0.5), ("A4", 0.5), ("F4", 2),
            ("E4", 1), ("C4", 1), ("E4", 1), ("F4", 1), ("E4", 1), ("E4", 0.5), ("C4", 0.5), ("B3", 2),
            ("A4", 1), ("A4", 1), ("B4", 2), ("A4", 1), ("A4", 1), ("B4", 2),
            ("E4", 1), ("F4", 1), ("B4", 0.5), ("A4", 0.5), ("F4", 1), ("E4", 4),
        ],
        tags=["japonesa", "tranquila", "exótica"],
    )
    # 23. Bella Ciao (tradicional italiana)
    song(
        "bella-ciao", "Bella Ciao", "Tradicional italiana", 1, "La menor", 0, 4, 4, 108,
        "Famosa canción popular italiana llena de carácter en La menor.",
        [
            ("E4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5),
            ("A4", 2), ("E4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5),
            ("A4", 2), ("E4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5),
            ("C5", 1), ("B4", 0.5), ("A4", 0.5), ("C5", 1), ("B4", 0.5), ("A4", 0.5),
            ("E5", 1), ("E5", 1), ("E5", 1), ("D5", 0.5), ("E5", 0.5),
            ("F5", 1), ("F5", 1), ("F5", 2),
            ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("F5", 0.5), ("E5", 2),
            ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("B4", 0.5), ("E5", 1), ("C5", 1), ("B4", 1), ("A4", 1),
        ],
        pickup=2.0,
        tags=["italiana", "famosa", "la menor"],
    )
    # 24. Tarantella (tradicional napolitana)
    song(
        "tarantella-napolitana", "Tarantella Napolitana", "Tradicional italiana", 2, "La menor", 0, 6, 8, 92,
        "Danza rápida y divertida del sur de Italia en compás de 6/8.",
        [
            ("A4", 0.5), ("B4", 0.5), ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("E5", 0.5),
            ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 1.5),
            ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("D5", 1.5),
            ("D5", 0.5), ("C5", 0.5), ("B4", 0.5), ("C5", 1.5),
            ("C5", 0.5), ("B4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5), ("B4", 0.5),
            ("A4", 1.5), ("A4", 1.5),
        ],
        tags=["italiana", "danza", "6/8"],
    )
    # 25. Santa Lucía
    song(
        "santa-lucia", "Santa Lucía", "T. Cottrau (Napolitana)", 1, "Do Mayor", 0, 3, 4, 92,
        "Barcarola napolitana muy expresiva y fácil de acompañar.",
        [
            ("G4", 2), ("G4", 1), ("C5", 1.5), ("B4", 0.5), ("B4", 1),
            ("F4", 2), ("F4", 1), ("A4", 1.5), ("G4", 0.5), ("G4", 1),
            ("E4", 1), ("C5", 1), ("B4", 1), ("B4", 1.5), ("A4", 0.5), ("A4", 1),
            ("G4", 1), ("F4", 1), ("E4", 1), ("G4", 3),
            ("E5", 1), ("D5", 1), ("C5", 1), ("B4", 1.5), ("A4", 0.5), ("A4", 1),
            ("D5", 1), ("C5", 1), ("B4", 1), ("A4", 2), ("G4", 1),
            ("E5", 1), ("C5", 1), ("G4", 1), ("A4", 1.5), ("F4", 0.5), ("D4", 1),
            ("E4", 1), ("G4", 1), ("D4", 1), ("C4", 3),
        ],
        tags=["italiana", "3/4", "expresiva"],
    )
    # 26. Funiculì Funiculà (tema)
    song(
        "funiculi-funicula", "Funiculì, Funiculà (Tema)", "L. Denza", 2, "Do Mayor", 0, 6, 8, 96,
        "Estribillo napolitano rebosante de energía.",
        [
            ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("E4", 1), ("C4", 0.5),
            ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("E4", 1.5),
            ("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 1), ("F4", 0.5),
            ("E4", 1), ("D4", 0.5), ("C4", 1.5),
        ],
        tags=["italiana", "6/8", "alegre"],
    )
    # 27. We Wish You a Merry Christmas
    song(
        "we-wish-you-merry-christmas", "We Wish You a Merry Christmas", "Tradicional inglesa", 1, "Do Mayor", 0, 3, 4, 108,
        "Villancico alegre en 3/4 ideal para tocar en familia.",
        [
            ("G3", 1),
            ("C4", 1), ("C4", 0.5), ("D4", 0.5), ("C4", 0.5), ("B3", 0.5),
            ("A3", 1), ("A3", 1), ("A3", 1),
            ("D4", 1), ("D4", 0.5), ("E4", 0.5), ("D4", 0.5), ("C4", 0.5),
            ("B3", 1), ("G3", 1), ("G3", 1),
            ("E4", 1), ("E4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 0.5),
            ("C4", 1), ("A3", 1), ("G3", 0.5), ("G3", 0.5),
            ("A3", 1), ("D4", 1), ("B3", 1), ("C4", 2),
        ],
        pickup=1.0,
        tags=["navidad", "villancico", "3/4"],
    )
    # 28. Deck the Halls
    song(
        "deck-the-halls", "Deck the Halls", "Tradicional galesa", 1, "Do Mayor", 0, 4, 4, 108,
        "Clásico navideño con frases simétricas muy fáciles de memorizar.",
        [
            ("G4", 1.5), ("F4", 0.5), ("E4", 1), ("D4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("C4", 1),
            ("D4", 0.5), ("E4", 0.5), ("F4", 0.5), ("D4", 0.5), ("E4", 1.5), ("D4", 0.5), ("C4", 1), ("B3", 1), ("C4", 2),
            ("G4", 1.5), ("F4", 0.5), ("E4", 1), ("D4", 1), ("C4", 1), ("D4", 1), ("E4", 1), ("C4", 1),
            ("D4", 0.5), ("E4", 0.5), ("F4", 0.5), ("D4", 0.5), ("E4", 1.5), ("D4", 0.5), ("C4", 1), ("B3", 1), ("C4", 2),
        ],
        tags=["navidad", "villancico", "alegre"],
    )
    # 29. Joy to the World
    song(
        "joy-to-the-world", "Joy to the World (Al Mundo Paz)", "L. Mason / G. F. Händel", 1, "Do Mayor", 0, 4, 4, 96,
        "Empieza bajando la escala completa de Do Mayor: ¡ideal para principiantes!",
        [
            ("C5", 2), ("B4", 1.5), ("A4", 0.5), ("G4", 3), ("F4", 1),
            ("E4", 2), ("D4", 2), ("C4", 3), ("G4", 1),
            ("A4", 3), ("A4", 1), ("B4", 3), ("B4", 1), ("C5", 4),
        ],
        tags=["navidad", "escala", "famosa"],
    )
    # 30. Campana sobre Campana
    song(
        "campana-sobre-campana", "Campana sobre Campana", "Villancico andaluz", 1, "Do Mayor", 0, 4, 4, 94,
        "Uno de los villancicos españoles más queridos.",
        [
            ("E4", 1), ("E4", 0.5), ("E4", 0.5), ("E4", 1), ("D4", 0.5), ("E4", 0.5),
            ("F4", 1.5), ("E4", 0.5), ("D4", 2),
            ("D4", 1), ("D4", 0.5), ("D4", 0.5), ("G4", 1), ("F4", 0.5), ("D4", 0.5),
            ("E4", 3), ("R", 1),
            ("E4", 1), ("E4", 0.5), ("E4", 0.5), ("E4", 1), ("D4", 0.5), ("E4", 0.5),
            ("F4", 1.5), ("E4", 0.5), ("D4", 2),
            ("G4", 1), ("F4", 0.5), ("E4", 0.5), ("D4", 1), ("B3", 1), ("C4", 4),
        ],
        tags=["navidad", "española", "villancico"],
    )
    # 31. El Tamborilero (tradicional / melodía sencilla)
    song(
        "los-peces-en-el-rio", "Los Peces en el Río (Estribillo)", "Villancico español", 1, "La menor", 0, 4, 4, 100,
        "Estribillo español muy alegre en La menor.",
        [
            ("A4", 1), ("C5", 0.5), ("B4", 0.5), ("A4", 1), ("G#4", 1), ("A4", 1), ("E4", 1), ("E4", 2),
            ("E4", 1), ("G#4", 0.5), ("A4", 0.5), ("B4", 1), ("A4", 1), ("G#4", 1), ("E4", 3),
            ("A4", 1), ("C5", 0.5), ("B4", 0.5), ("A4", 1), ("G#4", 1), ("A4", 1), ("E4", 1), ("E4", 2),
            ("F4", 1), ("E4", 0.5), ("D4", 0.5), ("C4", 1), ("B3", 1), ("A3", 4),
        ],
        tags=["navidad", "española", "villancico"],
    )
    # 32. Estaba el Señor Don Gato
    song(
        "senor-don-gato", "El Señor Don Gato", "Tradicional española", 1, "Do Mayor", 0, 6, 8, 90,
        "Canción infantil española en 6/8 con mucho encanto.",
        [
            ("G4", 0.5), ("E4", 0.5), ("G4", 0.5), ("E4", 0.5), ("G4", 0.5), ("A4", 0.5),
            ("G4", 1.5), ("F4", 1.5),
            ("F4", 0.5), ("D4", 0.5), ("F4", 0.5), ("D4", 0.5), ("F4", 0.5), ("G4", 0.5),
            ("F4", 1.5), ("E4", 1.5),
            ("C4", 0.5), ("E4", 0.5), ("G4", 0.5), ("C5", 1), ("B4", 0.5),
            ("A4", 1.5), ("G4", 1.5),
            ("F4", 0.5), ("E4", 0.5), ("D4", 0.5), ("G4", 1), ("F4", 0.5),
            ("E4", 1.5), ("C4", 1.5),
        ],
        tags=["española", "infantil", "6/8"],
    )
    # 33. Tengo una Vaca Lechera (sustituida por canción tradicional PD: Arroz con Leche)
    song(
        "arroz-con-leche", "Arroz con Leche", "Tradicional hispanoamericana", 0, "Do Mayor", 0, 4, 4, 96,
        "Canción infantil tradicional de toda la vida en posición de Do.",
        [
            ("G4", 0.5), ("G4", 0.5),
            ("E4", 1), ("A4", 1), ("G4", 1), ("E4", 1), ("C4", 1), ("G4", 1), ("G4", 1), ("G4", 1),
            ("F4", 1), ("D4", 1), ("G4", 1), ("F4", 1), ("E4", 3), ("G4", 0.5), ("G4", 0.5),
            ("E4", 1), ("A4", 1), ("G4", 1), ("E4", 1), ("C4", 1), ("G4", 1), ("G4", 1), ("G4", 1),
            ("F4", 1), ("D4", 1), ("B3", 1), ("D4", 1), ("C4", 4),
        ],
        pickup=1.0,
        tags=["española", "infantil", "latina"],
    )
    # 34. Debajo de un Botón
    song(
        "debajo-de-un-boton", "Debajo de un Botón", "Tradicional española", 0, "Do Mayor", 0, 4, 4, 96,
        "Muy divertida para aprender a repetir motivos melódicos.",
        [
            ("C4", 1), ("E4", 1), ("G4", 1), ("E4", 1), ("D4", 1), ("F4", 1), ("E4", 2),
            ("D4", 1), ("F4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 2),
            ("C4", 0.5), ("D4", 0.5), ("E4", 1), ("G4", 1), ("E4", 1), ("F4", 1), ("D4", 1), ("E4", 2),
            ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["española", "infantil"],
    )
    # 35. Que Llueva, Que Llueva
    song(
        "que-llueva", "Que Llueva, Que Llueva", "Tradicional española", 0, "Do Mayor", 0, 4, 4, 94,
        "Sencillísima melodía popular en 5 notas.",
        [
            ("G4", 1), ("E4", 1), ("G4", 1), ("E4", 1), ("G4", 0.5), ("A4", 0.5), ("G4", 1), ("F4", 1), ("E4", 1),
            ("D4", 1), ("F4", 1), ("D4", 1), ("F4", 1), ("G4", 0.5), ("F4", 0.5), ("E4", 1), ("D4", 1), ("C4", 1),
            ("G4", 1), ("E4", 1), ("G4", 1), ("E4", 1), ("A4", 1), ("G4", 1), ("F4", 2),
            ("E4", 1), ("G4", 1), ("F4", 1), ("D4", 1), ("C4", 4),
        ],
        tags=["española", "infantil", "5 dedos"],
    )
    # 36. De Colores (melodía popular)
    song(
        "de-colores", "De Colores", "Tradicional española / mexicana", 1, "Do Mayor", 0, 3, 4, 94,
        "Vals tradicional alegre y muy luminoso.",
        [
            ("G4", 1), ("G4", 1), ("G4", 1), ("E4", 1.5), ("C4", 0.5), ("C4", 1),
            ("F4", 1), ("F4", 1), ("F4", 1), ("D4", 2), ("R", 1),
            ("G4", 1), ("F4", 1), ("E4", 1), ("D4", 1), ("E4", 1), ("F4", 1),
            ("G4", 3), ("E4", 3),
            ("A4", 1), ("G4", 1), ("F4", 1), ("E4", 1), ("F4", 1), ("G4", 1),
            ("F4", 1), ("E4", 1), ("D4", 1), ("C4", 3),
        ],
        tags=["latina", "española", "3/4"],
    )
    # 37. Cielito Lindo (Estribillo)
    song(
        "cielito-lindo", "Cielito Lindo (Ay, Ay, Ay, Ay)", "Q. Mendoza y Cortés", 1, "Do Mayor", 0, 3, 4, 108,
        "El famoso estribillo mexicano en compás de vals.",
        [
            ("E5", 2), ("E5", 1), ("C5", 2), ("A4", 1), ("D5", 2), ("D5", 1), ("B4", 2), ("G4", 1),
            ("C5", 2), ("C5", 1), ("A4", 2), ("F4", 1), ("B4", 3), ("R", 3),
            ("D5", 2), ("D5", 1), ("B4", 2), ("G4", 1), ("C5", 2), ("C5", 1), ("A4", 2), ("F4", 1),
            ("G4", 1), ("A4", 1), ("B4", 1), ("C5", 3),
        ],
        tags=["mexicana", "vals", "famosa"],
    )
    # 38. La Cucaracha
    song(
        "la-cucaracha", "La Cucaracha", "Tradicional mexicana", 1, "Do Mayor", 0, 4, 4, 112,
        "Ritmo divertido con saltos en Do Mayor.",
        [
            ("C4", 0.5), ("C4", 0.5), ("C4", 0.5),
            ("F4", 1.5), ("A4", 1), ("C4", 0.5), ("C4", 0.5), ("C4", 0.5),
            ("F4", 1.5), ("A4", 1.5), ("R", 1),
            ("F4", 0.5), ("F4", 0.5), ("E4", 0.5), ("E4", 0.5), ("D4", 0.5), ("D4", 0.5), ("C4", 1.5),
            ("C4", 0.5), ("C4", 0.5), ("C4", 0.5), ("E4", 1.5), ("G4", 1),
            ("C4", 0.5), ("C4", 0.5), ("C4", 0.5), ("E4", 1.5), ("G4", 1.5), ("R", 1),
            ("C5", 0.5), ("D5", 0.5), ("C5", 0.5), ("Bb4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 1.5),
        ],
        pickup=1.5,
        tags=["mexicana", "divertida"],
    )
    # 39. Guantanamera (estribillo tradicional)
    song(
        "guantanamera-tema", "Melodía Guajira (Estribillo)", "Tradicional cubana", 1, "Do Mayor", 0, 4, 4, 96,
        "Cadencia alegre caribeña sobre Do–Fa–Sol.",
        [
            ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("A4", 1), ("G4", 1), ("F4", 2),
            ("D4", 1), ("E4", 1), ("F4", 1), ("F4", 1), ("G4", 1), ("F4", 1), ("E4", 2),
            ("E4", 1), ("F4", 1), ("G4", 1), ("G4", 1), ("A4", 1), ("G4", 1), ("F4", 2),
            ("D4", 1), ("E4", 1), ("F4", 1), ("D4", 1), ("C4", 4),
        ],
        ["C3", "F2", "G2", "C3", "C3", "F2", "G2", "C3"],
        tags=["cubana", "latina", "dos manos"],
    )
    # 40. Danny Boy (Londonderry Air)
    song(
        "danny-boy", "Danny Boy (Aire Irlandés)", "Tradicional irlandesa", 2, "Do Mayor", 0, 4, 4, 68,
        "Una de las melodías más emocionantes del folclore irlandés.",
        [
            ("B3", 0.5), ("C4", 0.5), ("D4", 0.5),
            ("E4", 1.5), ("D4", 0.5), ("E4", 0.5), ("A4", 0.5), ("G4", 0.5), ("E4", 0.5),
            ("D4", 1), ("C4", 1), ("A3", 1), ("C4", 0.5), ("E4", 0.5), ("F4", 0.5),
            ("G4", 1.5), ("A4", 0.5), ("G4", 0.5), ("E4", 0.5), ("C4", 0.5), ("E4", 0.5),
            ("D4", 3), ("G4", 0.5), ("A4", 0.5), ("B4", 0.5),
            ("C5", 1.5), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5), ("E4", 0.5), ("D4", 0.5),
            ("C4", 3), ("R", 1),
        ],
        pickup=1.5,
        tags=["irlandesa", "lenta", "expresiva"],
    )
    # 41. Drunken Sailor
    song(
        "drunken-sailor", "What Shall We Do with a Drunken Sailor", "Saloma marina tradicional", 1, "Re menor", -1, 4, 4, 112,
        "Canción marinera con energía ideal para practicar el dedo meñique.",
        [
            ("A4", 1), ("A4", 0.5), ("A4", 0.5), ("A4", 1), ("A4", 0.5), ("A4", 0.5),
            ("A4", 1), ("D4", 1), ("F4", 1), ("A4", 1),
            ("G4", 1), ("G4", 0.5), ("G4", 0.5), ("G4", 1), ("G4", 0.5), ("G4", 0.5),
            ("G4", 1), ("C4", 1), ("E4", 1), ("G4", 1),
            ("A4", 1), ("A4", 0.5), ("A4", 0.5), ("A4", 1), ("A4", 0.5), ("A4", 0.5),
            ("A4", 1), ("B4", 1), ("C5", 1), ("D5", 1),
            ("C5", 1), ("A4", 1), ("G4", 1), ("E4", 1), ("D4", 2), ("D4", 2),
        ],
        tags=["marinera", "celta", "energía"],
    )
    # 42. Wellerman (saloma neozelandesa tradicional)
    song(
        "wellerman", "Wellerman (Tema Marino)", "Tradicional (s. XIX)", 2, "La menor", 0, 4, 4, 104,
        "La famosa canción marinera en La menor, muy pegadiza al piano.",
        [
            ("E4", 1),
            ("A4", 1), ("A4", 1), ("C5", 1), ("E5", 1), ("E5", 1), ("E5", 1), ("D5", 0.5), ("C5", 0.5),
            ("D5", 1), ("D5", 1), ("D5", 1), ("B4", 1), ("C5", 1), ("A4", 2), ("E4", 1),
            ("F5", 2), ("F5", 1), ("D5", 1), ("E5", 2), ("E5", 1), ("C5", 1),
            ("D5", 2), ("B4", 1), ("G4", 1), ("A4", 4),
        ],
        ["R", "A2", "A2", "D3", "E2", "F2", "C3", "G2", "A2"],
        pickup=1.0,
        tags=["marinera", "famosa", "dos manos"],
    )
    # 43. Hava Nagila (tema folk)
    song(
        "hava-nagila", "Hava Nagila (Tema)", "Tradicional", 2, "Mi mayor / frigio", 0, 4, 4, 112,
        "Danza tradicional muy viva con el característico Sol#.",
        [
            ("E4", 2), ("E4", 1.5), ("G#4", 0.5), ("F4", 1), ("E4", 1), ("G#4", 2),
            ("A4", 2), ("A4", 1.5), ("C5", 0.5), ("B4", 1), ("A4", 1), ("G#4", 2),
            ("F4", 1), ("G#4", 1), ("A4", 1), ("B4", 1), ("A4", 1), ("G#4", 1), ("F4", 2),
            ("E4", 1), ("F4", 1), ("G#4", 1), ("F4", 1), ("E4", 4),
        ],
        tags=["danza", "oriental", "energía"],
    )
    # 44. Kalinka (tema ruso)
    song(
        "kalinka", "Kalinka (Estribillo)", "I. Larionov (1860)", 1, "La menor", 0, 4, 4, 108,
        "Estribillo ruso famoso ideal para jugar con la velocidad poco a poco.",
        [
            ("C5", 1), ("B4", 1), ("A4", 1), ("G#4", 1), ("A4", 2), ("E4", 2),
            ("C5", 1), ("B4", 1), ("A4", 1), ("G#4", 1), ("A4", 2), ("E4", 2),
            ("A4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5), ("D5", 1), ("C5", 1),
            ("B4", 0.5), ("B4", 0.5), ("C5", 0.5), ("D5", 0.5), ("E5", 2),
            ("C5", 1), ("B4", 1), ("A4", 1), ("G#4", 1), ("A4", 4),
        ],
        tags=["rusa", "danza", "alegre"],
    )
    # 45. Korobeiniki (melodía popular rusa del siglo XIX)
    song(
        "korobeiniki", "Korobeiniki (Folk Ruso)", "Tradicional rusa (1861)", 2, "La menor", 0, 4, 4, 118,
        "¡La melodía popular rusa que todo el mundo reconoce al instante!",
        [
            ("E5", 1), ("B4", 0.5), ("C5", 0.5), ("D5", 1), ("C5", 0.5), ("B4", 0.5),
            ("A4", 1), ("A4", 0.5), ("C5", 0.5), ("E5", 1), ("D5", 0.5), ("C5", 0.5),
            ("B4", 1.5), ("C5", 0.5), ("D5", 1), ("E5", 1),
            ("C5", 1), ("A4", 1), ("A4", 2),
            ("R", 0.5), ("D5", 1), ("F5", 0.5), ("A5", 1), ("G5", 0.5), ("F5", 0.5),
            ("E5", 1.5), ("C5", 0.5), ("E5", 1), ("D5", 0.5), ("C5", 0.5),
            ("B4", 1), ("B4", 0.5), ("C5", 0.5), ("D5", 1), ("E5", 1),
            ("C5", 1), ("A4", 1), ("A4", 2),
        ],
        ["E2", "A2", "E2", "A2", "D3", "A2", "E2", "A2"],
        tags=["rusa", "famosa", "dos manos"],
    )
    # 46. El Cóndor Pasa (melodía andina tradicional)
    song(
        "el-condor-pasa", "Melodía Andina (El Cóndor Pasa)", "D. Alomía Robles (1913)", 2, "La menor", 0, 4, 4, 84,
        "Aire andino melancólico en La menor, muy bonito con pedal.",
        [
            ("E4", 0.5), ("A4", 0.5), ("G#4", 0.5), ("A4", 0.5),
            ("B4", 0.5), ("C5", 0.5), ("B4", 0.5), ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("G5", 1),
            ("E5", 2), ("R", 1), ("D5", 0.5), ("C5", 0.5),
            ("A4", 2), ("C5", 0.5), ("E5", 1.5), ("D5", 1), ("C5", 1), ("B4", 2),
            ("A4", 4),
        ],
        pickup=2.0,
        tags=["andina", "latina", "lenta"],
    )
    # 47. La Cucaracha / Cielito / Bésame? No (copyright). Add traditional: "Frère Jacques" en Sol!
    song(
        "tres-ratones-ciegos", "Three Blind Mice", "Tradicional inglesa", 0, "Do Mayor", 0, 4, 4, 96,
        "Canon inglés sencillísimo de solo tres notas en la frase principal.",
        [
            ("E4", 1), ("D4", 1), ("C4", 2), ("E4", 1), ("D4", 1), ("C4", 2),
            ("G4", 1), ("F4", 0.5), ("F4", 0.5), ("E4", 2), ("G4", 1), ("F4", 0.5), ("F4", 0.5), ("E4", 2),
            ("G4", 0.5), ("C5", 0.5), ("C5", 0.5), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5), ("B4", 0.5), ("C5", 0.5),
            ("G4", 1), ("G4", 1), ("G4", 2),
            ("E4", 1), ("D4", 1), ("C4", 2),
        ],
        tags=["inglesa", "infantil", "canon"],
    )
    # 48. Pop Goes the Weasel
    song(
        "pop-goes-the-weasel", "Pop Goes the Weasel", "Tradicional inglesa", 1, "Do Mayor", 0, 6, 8, 96,
        "Muy saltarina y divertida en 6/8.",
        [
            ("C4", 1), ("C4", 0.5), ("D4", 1), ("D4", 0.5),
            ("E4", 0.5), ("G4", 0.5), ("E4", 0.5), ("C4", 1), ("G3", 0.5),
            ("C4", 1), ("C4", 0.5), ("D4", 1), ("D4", 0.5),
            ("E4", 1.5), ("C4", 1.5),
            ("C4", 1), ("C4", 0.5), ("D4", 1), ("D4", 0.5),
            ("E4", 0.5), ("G4", 0.5), ("E4", 0.5), ("C4", 1.5),
            ("A4", 1.5), ("D4", 1), ("F4", 0.5), ("E4", 1.5), ("C4", 1.5),
        ],
        tags=["inglesa", "6/8", "infantil"],
    )
    # 49. Hickory Dickory Dock
    song(
        "hickory-dickory-dock", "Hickory Dickory Dock", "Tradicional inglesa", 0, "Do Mayor", 0, 6, 8, 94,
        "Sencilla melodía en 6/8 que imita el tic-tac de un reloj.",
        [
            ("E4", 0.5), ("F4", 0.5), ("G4", 0.5), ("F4", 0.5), ("E4", 0.5), ("D4", 0.5),
            ("C4", 1.5), ("C4", 1.5),
            ("E4", 0.5), ("F4", 0.5), ("G4", 0.5), ("G4", 1.5),
            ("F4", 1.5), ("F4", 1.5),
            ("G4", 1.5), ("C5", 1.5),
            ("B4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F4", 1), ("E4", 0.5),
            ("D4", 1.5), ("G4", 1.5), ("C4", 3),
        ],
        tags=["inglesa", "6/8", "infantil"],
    )
    # 50. BINGO
    song(
        "bingo-song", "B-I-N-G-O", "Tradicional", 0, "Do Mayor", 0, 4, 4, 102,
        "¡Divertida canción infantil para palmear y tocar a ritmo!",
        [
            ("G3", 1),
            ("C4", 1), ("C4", 1), ("G3", 1), ("G3", 1), ("A3", 1), ("A3", 1), ("G3", 2),
            ("C4", 1), ("C4", 1), ("D4", 1), ("D4", 1), ("E4", 2), ("C4", 2),
            ("E4", 1), ("E4", 1), ("F4", 2), ("F4", 1), ("F4", 1), ("F4", 2),
            ("D4", 1), ("D4", 1), ("E4", 2), ("E4", 1), ("E4", 1), ("E4", 2),
            ("C4", 1), ("C4", 1), ("D4", 2), ("D4", 1), ("C4", 1), ("B3", 1), ("G3", 1),
            ("C4", 1), ("B3", 1), ("C4", 1), ("D4", 1), ("C4", 4),
        ],
        pickup=1.0,
        tags=["infantil", "alegre"],
    )
    # 51. Home on the Range
    song(
        "home-on-the-range", "Home on the Range", "D. E. Kelley (1872)", 1, "Do Mayor", 0, 3, 4, 88,
        "Clásico vals folk tranquilo y muy cantable.",
        [
            ("G3", 1),
            ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 2), ("C4", 1), ("B3", 1), ("A3", 1), ("F4", 1), ("F4", 2), ("F4", 1),
            ("E4", 1), ("F4", 1), ("G4", 1), ("C4", 2), ("C4", 1), ("C4", 1), ("B3", 1), ("C4", 1), ("D4", 3),
            ("G3", 1), ("C4", 1), ("C4", 1), ("D4", 1), ("E4", 2), ("C4", 1), ("B3", 1), ("A3", 1), ("F4", 1), ("F4", 2), ("F4", 1),
            ("E4", 1), ("D4", 1), ("C4", 1), ("D4", 2), ("E4", 1), ("C4", 3),
        ],
        pickup=1.0,
        tags=["folk", "vals", "americana"],
    )
    # 52. Alouette / O Christmas Tree (O Tannenbaum)
    song(
        "o-tannenbaum", "O Tannenbaum (El Abeto)", "Tradicional alemana", 1, "Do Mayor", 0, 3, 4, 88,
        "Villancico alemán elegante en 3/4 ideal para practicar bajos suaves.",
        [
            ("G3", 1),
            ("C4", 1.5), ("C4", 0.5), ("C4", 1), ("D4", 1), ("E4", 1.5), ("E4", 0.5),
            ("E4", 1), ("E4", 0.5), ("D4", 0.5), ("E4", 1), ("F4", 1), ("B3", 1), ("D4", 1), ("C4", 2),
            ("G4", 0.5), ("G4", 0.5), ("E4", 1.5), ("A4", 0.5), ("G4", 1), ("G4", 0.5), ("F4", 0.5),
            ("F4", 1.5), ("F4", 0.5), ("D4", 1.5), ("G4", 0.5), ("F4", 1), ("F4", 0.5), ("E4", 0.5),
            ("E4", 1), ("G3", 1), ("C4", 1.5), ("C4", 0.5), ("C4", 1), ("D4", 1), ("E4", 1.5), ("E4", 0.5),
            ("E4", 1), ("E4", 0.5), ("D4", 0.5), ("E4", 1), ("F4", 1), ("B3", 1), ("D4", 1), ("C4", 2),
        ],
        ["R", "C3", "C3", "F2", "G2", "C3", "C3", "G2", "G2", "C3", "C3", "F2", "G2", "C3"],
        pickup=1.0,
        tags=["navidad", "alemana", "3/4", "dos manos"],
    )
