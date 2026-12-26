import { Bluetooth, CheckCircle2, Info, Mic, MicOff, Piano, SlidersHorizontal, X } from 'lucide-react';
import type { ConnectionStatus, InputMode } from '../types/music';

interface ConnectionModalProps {
  open: boolean;
  onClose: () => void;
  status: ConnectionStatus;
  activeInput: InputMode;
  micSensitivity: number;
  onChangeMicSensitivity: (val: number) => void;
  onConnectMidi: () => void;
  onToggleMic: () => void;
  onCalibrateMic: () => void;
  onSelectTouch: () => void;
}

export function ConnectionModal({
  open,
  onClose,
  status,
  activeInput,
  micSensitivity,
  onChangeMicSensitivity,
  onConnectMidi,
  onToggleMic,
  onCalibrateMic,
  onSelectTouch,
}: ConnectionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Conectar piano Roland FP-10 e iPad"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white sm:text-xl">
              Conectar tu Roland FP-10 al iPad
            </h2>
            <p className="text-xs text-slate-400 sm:text-sm">
              Elige Bluetooth MIDI (máxima precisión, incluso con auriculares) o el micrófono del iPad.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Option 1: Bluetooth MIDI / USB MIDI */}
          <section
            className={`rounded-xl border p-4 transition-colors ${
              status.midiConnected
                ? 'border-emerald-500/70 bg-emerald-950/30'
                : 'border-sky-500/40 bg-slate-800/60'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-sky-500/20 p-2.5 text-sky-400">
                  <Bluetooth className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white">1. Roland FP-10 por Bluetooth MIDI / USB</h3>
                    <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                      Recomendado
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Precisión exacta al 100%, sin retraso, reconoce acordes completos y funciona con auriculares.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onConnectMidi}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  status.midiConnected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                }`}
              >
                {status.midiConnected ? 'MIDI Conectado' : 'Conectar MIDI'}
              </button>
            </div>

            {status.midiConnected && status.midiDevices.length > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Detectado: {status.midiDevices.join(', ')}</span>
              </div>
            )}

            {status.midiError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{status.midiError}</span>
              </div>
            )}

            <ol className="mt-3 space-y-1.5 border-t border-slate-700/70 pt-3 text-xs text-slate-300">
              <li>
                <strong className="text-white">En el Roland FP-10:</strong> enciéndelo y activa el Bluetooth (mantén pulsado <kbd className="rounded bg-slate-700 px-1.5 py-0.5">Function</kbd> + la tecla <kbd className="rounded bg-slate-700 px-1.5 py-0.5">Do#</kbd> si fuera necesario, o déjalo encendido: viene listo por defecto para Bluetooth MIDI).
              </li>
              <li>
                <strong className="text-white">En iPad:</strong> Safari no soporta Web MIDI de forma nativa. Para usar Bluetooth MIDI en iPad, abre esta misma dirección en la app <strong>Web MIDI Browser</strong> (App Store), toca el icono de Bluetooth arriba a la derecha, selecciona <strong>FP-10</strong> y pulsa <em>Conectar MIDI</em>.
              </li>
              <li>
                <strong className="text-white">En ordenador (Chrome/Edge):</strong> conecta el FP-10 por cable USB-B o Bluetooth y pulsa <em>Conectar MIDI</em> directamente.
              </li>
            </ol>
          </section>

          {/* Option 2: Microphone (native Safari iPad) */}
          <section
            className={`rounded-xl border p-4 transition-colors ${
              status.micActive
                ? 'border-emerald-500/70 bg-emerald-950/30'
                : 'border-slate-700 bg-slate-800/60'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-indigo-500/20 p-2.5 text-indigo-300">
                  {status.micActive ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                </div>
                <div>
                  <h3 className="font-semibold text-white">2. Micrófono del iPad (Safari directo)</h3>
                  <p className="mt-1 text-xs text-slate-300">
                    Funciona sin instalar apps extra. Usa los altavoces del Roland FP-10 (no auriculares) y apoya el iPad en el atril.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMic}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  status.micActive
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-indigo-500 text-white hover:bg-indigo-400'
                }`}
              >
                {status.micActive ? 'Apagar Mic' : 'Activar Mic'}
              </button>
            </div>

            {status.micError && (
              <div className="mt-3 rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {status.micError}
              </div>
            )}

            <div className="mt-3 space-y-3 border-t border-slate-700/70 pt-3">
              <div className="flex items-center gap-3">
                <span className="w-20 text-xs text-slate-400">Nivel audio</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400 transition-all duration-75"
                    style={{ width: `${Math.round(status.micLevel * 100)}%` }}
                  />
                </div>
                <button
                  type="button"
                  disabled={!status.micActive}
                  onClick={onCalibrateMic}
                  className="rounded-lg border border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  Calibrar ruido
                </button>
              </div>
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-4 w-4 text-slate-400" />
                <span className="w-20 text-xs text-slate-400">Sensibilidad</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={micSensitivity}
                  onChange={(e) => onChangeMicSensitivity(parseFloat(e.target.value))}
                  className="flex-1 accent-sky-400"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-300">
                  {Math.round(micSensitivity * 100)}%
                </span>
              </div>
            </div>
          </section>

          {/* Option 3: Touch keyboard */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/40 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-slate-700 p-2.5 text-slate-200">
                <Piano className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-white">3. Teclado táctil en pantalla</h3>
                <p className="text-xs text-slate-400">
                  Siempre disponible para probar canciones sin piano o repasar la posición de las notas.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectTouch();
                onClose();
              }}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                activeInput === 'touch'
                  ? 'bg-slate-600 text-white'
                  : 'border border-slate-600 text-slate-200 hover:bg-slate-700'
              }`}
            >
              Usar teclado
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
