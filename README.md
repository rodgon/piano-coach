# Piano Coach — Partituras Interactivas para iPad y Roland FP-10

Aplicación web (PWA) gratuita y *local-first* diseñada para aprender piano desde nivel inicial en **iPad** con un **Roland FP-10**:

- **Biblioteca gratuita integrada (15 partituras validadas en MusicXML):** ejercicios de 5 dedos, escala de Do Mayor, primeros acordes, *Estrellita*, *Oda a la Alegría* (fácil y 2 manos), *Fray Santiago*, *María Tenía un Corderito*, *A la Luz de la Luna*, *Jingle Bells*, *Noche de Paz*, *Canción de Cuna (Brahms)*, *Minueto en Sol Mayor (Bach/Petzold)*, *Para Elisa (tema)* y *Preludio en Do Mayor (BWV 846)*.
- **Importador ilimitado de partituras gratis:** arrastra o elige archivos `.musicxml`, `.mxl`, `.xml` o `.mid` (los MIDI se convierten automáticamente a partitura en el navegador y se guardan en el iPad con `IndexedDB`). Incluye enlaces directos a **OpenScore**, **KernScores**, **The Mutopia Project** y **PDMX**.
- **Corrección instantánea en rojo y verde:** Modo Espera (*Wait-for-me*) con resaltado en el pentagrama y en el teclado táctil inferior, selector de manos (**2 manos / Der. / Izq.**), notación **Do·Re·Mi** / **C·D·E**, **octava libre** opcional y botón **Escuchar** (pausa el micrófono para evitar eco).

## Cómo conectar tu Roland FP-10 al iPad

### Opción 1 (Recomendada): Bluetooth MIDI (precisión 100%, incluso con auriculares)
Safari de iPadOS no soporta Web MIDI de forma nativa. Para usar el Bluetooth MIDI integrado del Roland FP-10 en iPad:
1. Enciende el **Roland FP-10** (viene con Bluetooth MIDI listo por defecto).
2. Instala **Web MIDI Browser** en el iPad desde la App Store.
3. Abre la URL HTTPS de Piano Coach dentro de *Web MIDI Browser*.
4. Pulsa el icono de Bluetooth arriba a la derecha en *Web MIDI Browser*, selecciona **FP-10** y dentro de la app toca **Conectar → Conectar MIDI**.

*(En un ordenador con Chrome o Edge puedes conectar el FP-10 directamente por cable USB-B o Bluetooth.)*

### Opción 2 (Sin instalar apps): Micrófono del iPad en Safari
1. Usa los **altavoces** del Roland FP-10 (con auriculares el micrófono no puede oír el piano).
2. Apoya el iPad en el atril del FP-10.
3. Pulsa **Conectar → Activar Mic** (la app desactiva filtros de voz `echoCancellation`/`noiseSuppression`/`autoGainControl` y aplica detección espectral armónica calibrada a 440 Hz).
4. Si hay ruido de fondo, pulsa **Calibrar ruido** o ajusta el control de sensibilidad.

> **Importante:** en iPad, el micrófono y `AudioWorklet` requieren **HTTPS**. Puedes publicar la carpeta `dist/` gratis en **Cloudflare Pages**, **GitHub Pages** o **Netlify**, y en el iPad usar *Compartir → Añadir a pantalla de inicio* para abrirlo a pantalla completa como app.

## Comandos de desarrollo

```bash
npm install
npm run catalog:build     # Regenera partituras MusicXML, catalog.json e iconos PWA
npm run catalog:validate  # Valida todas las partituras MusicXML (0 errores)
npm test                  # Ejecuta tests unitarios (Vitest)
npm run build             # Typecheck + build de producción en dist/
npm run dev               # Servidor local de pruebas (accesible en la red)
```
