# Registro de cambios — Camy Piano

Historial de todo lo construido, corregido y verificado en el proyecto (`/datos/Desarrollos_IA/piano-coach`, publicado en https://rodgon.github.io/piano-coach/).

## [2026-12-26] — Auditoría final, corrección MIDI y documentación

### Revisión y ajustes
- **`src/utils/midiToMusicXml.ts`:** deduplicación de notas MIDI idénticas en el mismo instante (evita cabezas de nota duplicadas al importar archivos `.mid` multipista).
- **`src/components/ConnectionModal.tsx`:** añadida la combinación exacta del **Roland FP-10** para activar Bluetooth MIDI (`Function + Do#7`) y recordatorio de **no** emparejar desde *Ajustes → Bluetooth* del iPad.
- **`README.md`:** actualizado completamente a la marca **Camy Piano**, con la URL pública de GitHub Pages, guía exacta de Roland FP-10 + *Web MIDI Browser* y nota sobre almacenamiento local independiente entre dispositivos/navegadores.
- **Auditoría estática Python:** verificadas rutas de `manifest.webmanifest`, `sw.js`, `index.html`, `catalog.json` (15/15 archivos existentes), ausencia de `console.log`, `TODO`/`FIXME` o referencias antiguas a la marca.

---

## [2026-12-26] — Corrección de notas dobles y buscador online (`a28f4c4`)

### Corregido
- **Notas dobles, acordes y dos manos simultáneas (`App.tsx`, `PracticeView.tsx`):**
  - *Causa raíz:* los eventos MIDI/micrófono pasaban por un único estado React (`latestNoteEvent`), de modo que cuando dos teclas se pulsaban a la vez, React agrupaba ambos `setState` y descartaba la primera nota.
  - *Solución:* canal síncrono mediante callback (`registerNoteListener`) y actualización inmediata de `feedbackRef` / `statsRef` antes del re-render. Todas las notas simultáneas se evalúan en orden sin pérdidas.
- **`tests/practiceEngine.test.ts`:** nuevo test unitario simulando dos manos tocadas en el mismo milisegundo (`C3 + E4`).

### Añadido
- **Buscador online gratuito en 1 toque (`src/services/onlineLibrary.ts`, `src/components/ImportModal.tsx`):**
  - Pestaña **Buscar online gratis** conectada al catálogo público `musetrainer/library` (69 partituras `.mxl` de piano con caché local de 12 h).
  - Descarga y guardado directo en `IndexedDB` del iPad.
  - Chips rápidos y enlaces directos de búsqueda a **MuseScore (Piano)** y **BitMidi** para canciones con copyright (p. ej. *River Flows in You*, que no se incluye en el repo público por derechos de autor).
- **Service Worker:** actualizado a `camy-piano-v4`.

### Nota de arquitectura importante
- Los archivos subidos o descargados en **Importar** se guardan localmente en **`IndexedDB`** dentro de cada navegador y dispositivo (sin sincronización automática entre PC e iPad, ni entre Safari y *Web MIDI Browser*).

---

## [2026-12-26] — Corrección del micrófono en iPad (`2e76785`)

### Corregido (`src/services/input/micDetector.ts`, `src/utils/fft.ts`)
- **Tope seguro en calibración de ruido:** evita que pulsar *Calibrar ruido* con sonido ambiente deje sordo el micrófono (percentil bajo + límite máximo `0.022`) y botón **Reiniciar**.
- **Normalización FFT (ventana Hann):** corregida escala de `2/N` a `4/N` y ajustado el umbral `minPeak` para detectar notas suaves de los altavoces del Roland FP-10.
- **Compatibilidad iPadOS:** eliminada restricción `channelCount: 1` y añadido respaldo automático a `ScriptProcessorNode` si `AudioWorklet` no emite muestras en `700 ms`.
- **Monitor en vivo:** barra de volumen e indicador **`Oído: Do4`** (y motor activo) tanto en `PracticeView` como en `ConnectionModal`.
- **`tests/fft.test.ts`:** nuevo test para nota suave típica de micrófono de iPad.
- **Service Worker:** actualizado a `camy-piano-v3`.

---

## [2026-12-26] — Rediseño visual "Camy Piano" (`08ba746`)

- **Identidad y gráficos propios:** portada ilustrada fresca (`public/images/camy-piano-hero.jpg`) con tipografía **"Camy Piano"** y nuevo icono de app (`public/icons/camy-icon.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`).
- **Tema claro de estudio:** fondo perlado luminoso, tarjetas blancas con cintas de color por categoría, puntos de dificultad, rango de notas, estadísticas de progreso y botón rápido de inicio/continuación.
- **Modo Atril y teclado 3D:** feedback motivador (*"¡Muy bien, Camy!"* / *"¡Bravo, Camy!"*), papel cálido para la partitura y teclado marfil/ébano sombreado con resaltado azul/verde/rojo.
- **Service Worker:** actualizado a `camy-piano-v2`.

---

## [2026-12-26] — Versión inicial y despliegue en GitHub Pages (`90a3ba1`)

- Proyecto creado y movido de `juegos/` a `/datos/Desarrollos_IA/piano-coach`.
- **Catálogo gratuito integrado (15 partituras MusicXML validadas):** generador `scripts/build_catalog.py` y validador `scripts/validate_scores.py` (0 errores).
- **Motor interactivo:** Vite + React 19 + TypeScript + Tailwind v4 + OpenSheetMusicDisplay + Web Audio synth + IndexedDB + Web MIDI API + Micrófono FFT + PWA.
- **Despliegue automático:** workflow `.github/workflows/deploy.yml` en `main` hacia `https://rodgon.github.io/piano-coach/`.
