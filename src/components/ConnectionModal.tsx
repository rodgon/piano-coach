import { Bluetooth, CheckCircle2, Info, Mic, MicOff, Piano, SlidersHorizontal, X } from 'lucide-react';
import { useEffect } from 'react';
import type { ConnectionStatus, InputMode } from '../types/music';
import { formatMidiNote } from '../utils/noteNames';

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
  onResetMicCalibration: () => void;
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
  onResetMicCalibration,
  onSelectTouch,
}: ConnectionModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      style={{
        paddingTop: 'max(1rem, var(--safe-top))',
        paddingBottom: 'max(1rem, var(--safe-bottom))',
        paddingLeft: 'max(1rem, var(--safe-left))',
        paddingRight: 'max(1rem, var(--safe-right))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Conectar piano Roland FP-10 e iPad"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Conectar tu Roland FP-10
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Elige Bluetooth MIDI (máxima precisión, incluso con auriculares) o el micrófono del iPad.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Option 1: Bluetooth MIDI */}
          <section
            className={`rounded-2xl border p-4 transition-colors ${
              status.midiConnected
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-sky-200 bg-sky-50/50'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-sky-500 p-2.5 text-white shadow-sm">
                  <Bluetooth className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900">1. Bluetooth MIDI / USB-B</h3>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                      Recomendado
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Precisión exacta al 100%, acordes completos, sin ruido y funciona con auriculares.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onConnectMidi}
                className={`rounded-xl px-4 py-2 text-sm font-bold shadow-sm transition-colors ${
                  status.midiConnected
                    ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                    : 'bg-sky-500 text-white hover:bg-sky-600'
                }`}
              >
                {status.midiConnected ? 'MIDI Conectado' : 'Conectar MIDI'}
              </button>
            </div>

            {status.midiConnected && status.midiDevices.length > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Detectado: {status.midiDevices.join(', ')}</span>
              </div>
            )}

            {status.midiError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{status.midiError}</span>
              </div>
            )}

            <ol className="mt-3 space-y-1.5 border-t border-sky-200/70 pt-3 text-xs leading-relaxed text-slate-600">
              <li>
                <strong className="text-slate-800">En el Roland FP-10:</strong> enciéndelo; si el Bluetooth estuviera apagado, mantén pulsado <kbd className="rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">Function</kbd> + <kbd className="rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">Do#7</kbd>. <strong>No</strong> lo emparejes desde <em>Ajustes → Bluetooth</em> del iPad.
              </li>
              <li>
                <strong className="text-slate-800">En iPad:</strong> abre esta web en la app <strong>Web MIDI Browser</strong> (App Store), toca el icono Bluetooth arriba a la derecha, selecciona <strong>FP-10</strong> y pulsa <em>Conectar MIDI</em>.
              </li>
              <li>
                <strong className="text-slate-800">En ordenador (Chrome/Edge):</strong> conecta por cable USB-B o Bluetooth y pulsa <em>Conectar MIDI</em>.
              </li>
            </ol>
          </section>

          {/* Option 2: Microphone */}
          <section
            className={`rounded-2xl border p-4 transition-colors ${
              status.micActive
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-indigo-500 p-2.5 text-white shadow-sm">
                  {status.micActive ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">2. Micrófono del iPad (Safari directo)</h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Sin instalar nada. Usa los altavoces del FP-10 (sin auriculares) y apoya el iPad en el atril.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMic}
                className={`rounded-xl px-4 py-2 text-sm font-bold shadow-sm transition-colors ${
                  status.micActive
                    ? 'bg-rose-500 text-white hover:bg-rose-600'
                    : 'bg-indigo-500 text-white hover:bg-indigo-600'
                }`}
              >
                {status.micActive ? 'Apagar Mic' : 'Activar Mic'}
              </button>
            </div>

            {status.micError && (
              <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200">
                {status.micError}
              </div>
            )}

            <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 text-xs font-medium text-slate-500">Nivel audio</span>
                <div className="h-2.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400 transition-all duration-75"
                    style={{ width: `${Math.round(status.micLevel * 100)}%` }}
                  />
                </div>
                <button
                  type="button"
                  disabled={!status.micActive}
                  onClick={onCalibrateMic}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-40"
                >
                  Calibrar ruido
                </button>
                <button
                  type="button"
                  disabled={!status.micActive}
                  onClick={onResetMicCalibration}
                  className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200 disabled:opacity-40"
                >
                  Reiniciar
                </button>
              </div>
              {status.micActive && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200">
                  <span className="text-slate-600">
                    Nota oída:{' '}
                    <strong className="text-sky-700">
                      {status.micLastHeardMidi !== null
                        ? formatMidiNote(status.micLastHeardMidi, 'solfege', true)
                        : 'Esperando sonido…'}
                    </strong>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Motor: {status.micEngine === 'processor' ? 'Compatibilidad iPad' : 'AudioWorklet'}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-4 w-4 text-slate-400" />
                <span className="w-20 text-xs font-medium text-slate-500">Sensibilidad</span>
                <input
                  type="range"
                  aria-label="Sensibilidad del micrófono"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={micSensitivity}
                  onChange={(e) => onChangeMicSensitivity(parseFloat(e.target.value))}
                  className="flex-1 accent-sky-500"
                />
                <span className="w-9 text-right text-xs font-bold text-slate-700">
                  {Math.round(micSensitivity * 100)}%
                </span>
              </div>
            </div>
          </section>

          {/* Option 3: Touch keyboard */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-100 p-2.5 text-amber-600">
                <Piano className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">3. Teclado táctil en pantalla</h3>
                <p className="text-xs text-slate-500">
                  Ideal para practicar en cualquier sitio o repasar las notas antes de tocar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectTouch();
                onClose();
              }}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                activeInput === 'touch'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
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
