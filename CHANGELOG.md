# Registro de cambios — Camy Piano

Historial de todo lo construido, corregido y verificado en el proyecto (`/datos/Desarrollos_IA/piano-coach`, publicado en https://rodgon.github.io/piano-coach/).

## [2026-12-26] — Bucle de auditoría multi-pasada (0 bugs) y catálogo de 156 partituras

### Catálogo ampliado (+141 partituras → 156 totales, 0 errores MusicXML)
- **Modularización del generador (`scripts/`):** `catalog_core.py`, `catalog_ejercicios.py`, `catalog_populares.py`, `catalog_clasicas.py` y `build_catalog.py`.
- **`Ejercicios`: 52** | **`Populares`: 52** | **`Clásicas`: 52** (todas validadas con `validate_scores.py` y auditoría de `dist/scores/catalog.json`).
- **Paginación y rendimiento (`LibraryView.tsx`):** renderizado en lotes de 24 tarjetas (*Mostrar más*), `React.memo`, conteo `O(N+P)` y accesibilidad corregida (sin `<button>` anidados).

### Auditoría continua en paralelo (4 pasadas con auditores limpios independientes)
- **Pasada 1 (3 auditores en paralelo):** corregidos 35 hallazgos reales:
  - `ImportModal.tsx`: eliminado bucle infinito de reintento ante error de red, añadido botón *Reintentar*, `Escape`, safe-area y prevención de duplicados.
  - `PracticeView.tsx`: lectura de altura real (`sn.Pitch.getHalfTone()`) inmune a marcas `8va`/`8vb`, duración correcta en **Escuchar** (antes truncaba blancas/redondas a negras), guardas en partituras vacías/solo silencios, `osmd.AutoResizeEnabled = false` al desmontar, preservación de colores en acordes parciales al hacer zoom, rango dinámico real del teclado desde OSMD y `role="dialog"` en overlay final.
  - `PianoKeyboard.tsx`: `onPointerLeave` (sin teclas pegadas al deslizar el dedo en iPad) y `overflow-x-auto` con ancho mínimo táctil.
  - `micDetector.ts` + `pitch-capture.js`: supresión de re-disparo en notas sostenidas, desconexión completa del `AudioWorklet` al pasar a `ScriptProcessorNode`, guarda `startEpoch` ante carreras `start()`/`stop()`, limpieza total de buffers y soporte real cuando `sampleRate < 22050 Hz`.
  - `webMidi.ts`: parser completo de paquetes MIDI multipaquete (BLE-MIDI / CoreMIDI) y *running status*.
  - `fft.ts`: supresión estricta de vecinos y corrección de bypass de sub-octava.
  - `practiceEngine.ts`: `matchedInputMidis` para evitar que una misma tecla resuelva dos notas de octava en modo *Octava libre*.
  - `synthPlayer.ts`: limpieza de nodos en `playSoftErrorCue()`/`stopSequence()` y cálculo exacto de duración total.
  - `midiToMusicXml.ts`: sin `RangeError` en MIDIs grandes, soporte de compases cortos (`3/16`), saneo de caracteres de control XML, `Number.isFinite` en tempo y detección real de `'left'`/`'right'`/`'both'`.
  - `scoreStorage.ts`: conexión singleton `IDBDatabase`, `onversionchange`/`onclose`/`onblocked` y `tx.onabort` en todas las transacciones.
  - `onlineLibrary.ts`: ID determinista sin duplicados, validación de cabecera ZIP (`PK`) y raíz MusicXML, fallback a caché obsoleta ante rate-limit 403/429 y validación `https:`.
  - `sw.js` (`camy-piano-v5`) + `manifest.webmanifest` + `index.html`: guarda `res.ok`, fallback offline seguro, *stale-while-revalidate* para partituras/worklet y `purpose` de iconos separado.
- **Pasada 2 (3 auditores limpios):** *Storage & PWA* → **`0 REAL BUGS FOUND`**. Corregidos 9 hallazgos sutiles restantes (`flashWrong` cancelado por funciones inline en `App.tsx`, `osmdRef` antes de `load()`, `Importadas` contado doble en `LibraryView`, `matchedInputMidis` omitido en rama de fallo, `0xFE` Active Sensing intercalado en `webMidi.ts`, carrera en `start()` de `micDetector.ts`, `subIsCandidate` en `fft.ts`, spinner en `ImportModal` con StrictMode y estado `Añadida` tras borrado).
- **Pasada 3 (2 auditores limpios):** *UI & OSMD* → **`0 REAL BUGS FOUND`**. Corregida la última condición de carrera de `localWorklet` en `micDetector.ts`.
- **Pasada 4–5 (auditoría final sobre `micDetector.ts`):** añadidas guardas `!this.active || this.paused` en `onaudioprocess`, `ingestSamples` y bucle `for (const d of detected)` para impedir re-entradas si un callback llama a `stop()`. Resultado final: **0 bugs reales en todo el proyecto.**

---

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
