# Camy Piano — Partituras Interactivas para iPad y Roland FP-10

Aplicación web (PWA) gratuita y *local-first* diseñada para aprender piano desde nivel inicial en **iPad** con un **Roland FP-10**:

- **URL pública (GitHub Pages HTTPS):** https://rodgon.github.io/piano-coach/
- **Biblioteca gratuita integrada (156 partituras validadas en MusicXML — más de 50 por apartado):**
  - **Ejercicios (52):** 5 dedos (RH/LH/2 manos en varias tonalidades), escalas mayores/menores/pentatónicas/cromática, movimiento contrario, terceras y sextas, acordes e inversiones, cadencias I–IV–V–I y ii–V–I, arpegios, bajo de Alberti, vals 3/4, agilidad estilo Hanon, ritmos y lectura en clave de Fa.
  - **Populares (52):** *Estrellita*, *Fray Santiago*, *María Tenía un Corderito*, *A la Luz de la Luna*, *Jingle Bells*, *Noche de Paz*, *Cumpleaños Feliz*, *Greensleeves*, *Amazing Grace*, *Scarborough Fair*, *Sakura*, *Bella Ciao*, *Santa Lucía*, *Tarantella*, *Campana sobre Campana*, *Los Peces en el Río*, *Cielito Lindo*, *La Cucaracha*, *Danny Boy*, *Wellerman*, *Kalinka*, *Korobeiniki*, *O Tannenbaum* y muchas más (100% dominio público).
  - **Clásicas (52):** Bach, Mozart, Beethoven, Chopin, Vivaldi, Tchaikovsky, Schubert, Schumann, Brahms, Pachelbel, Haydn, Satie, Joplin, Offenbach, Verdi, Strauss, Dvořák, Grieg, Elgar, Liszt, Mendelssohn, Saint-Saëns, Rossini, Bizet, Clementi, Czerny, Gossec y Boccherini (100% dominio público).
- **Buscador online + importador de partituras gratis:** busca y añade en 1 toque partituras `.mxl` públicas (`musetrainer/library`), o importa cualquier archivo `.musicxml`, `.mxl`, `.xml` o `.mid` (los MIDI se convierten automáticamente a pentagrama). Todo se guarda en `IndexedDB` del dispositivo actual (no hay sincronización automática entre PC e iPad).
- **Corrección instantánea en rojo y verde:** Modo Espera (*Wait-for-me*) con resaltado en el pentagrama y en el teclado táctil 3D, evaluación síncrona de **notas dobles, acordes y dos manos a la vez**, selector de manos (**2 manos / Der. / Izq.**), notación **Do·Re·Mi** / **C·D·E**, **octava libre** opcional y botón **Escuchar** (pausa el micrófono para evitar eco).

## Cómo conectar tu Roland FP-10 al iPad

### Opción 1 (Recomendada): Bluetooth MIDI (precisión 100%, incluso con auriculares)
Safari de iPadOS no soporta Web MIDI de forma nativa. Para usar el Bluetooth MIDI integrado del Roland FP-10 en iPad:
1. Enciende el **Roland FP-10**. Si Bluetooth estuviera apagado, mantén pulsado **`[FUNCTION]`** + tecla negra **`Do#7`** (nota: `Re7` lo apaga).
2. **Importante:** *no* emparejes el FP-10 en *Ajustes → Bluetooth* del iPad (si aparece allí, pulsa `(i)` → *Omitir este dispositivo*).
3. Instala **Web MIDI Browser** *(de Takashi Mizuhiki)* en la App Store.
4. Abre `https://rodgon.github.io/piano-coach/` dentro de *Web MIDI Browser*.
5. Toca el icono de Bluetooth arriba a la derecha en *Web MIDI Browser*, selecciona **FP-10** y en la app pulsa **`Conectar FP-10 → Conectar MIDI`**.

*(En un ordenador con Chrome o Edge puedes conectar el FP-10 directamente por cable USB-B o Bluetooth.)*

### Opción 2 (Sin instalar apps): Micrófono del iPad en Safari
1. Usa los **altavoces** del Roland FP-10 (con auriculares el micrófono no oye el piano).
2. Apoya el iPad en el atril del FP-10.
3. Pulsa **`Conectar FP-10 → Activar Mic`** (desactiva filtros de voz `echoCancellation`/`noiseSuppression`/`autoGainControl` y aplica detección espectral armónica calibrada a 440 Hz con respaldo automático a `ScriptProcessorNode`).
4. Observa la barrita de volumen en vivo y el indicador **`Oído: …`**; si hay ruido de fondo usa **Calibrar ruido** (o **Reiniciar** para volver al valor por defecto).

> **Tip:** en Safari pulsa *Compartir → Añadir a pantalla de inicio* para abrir **Camy Piano** a pantalla completa. Ten en cuenta que Safari y *Web MIDI Browser* mantienen almacenamientos `IndexedDB` separados.

## Comandos de desarrollo

```bash
npm install
npm run catalog:build     # Regenera partituras MusicXML, catalog.json e iconos PWA
npm run catalog:validate  # Valida todas las partituras MusicXML (0 errores)
npm test                  # Ejecuta tests unitarios (Vitest)
npm run build             # Typecheck + build de producción en dist/
npm run dev               # Servidor local de pruebas (accesible en la red)
```
