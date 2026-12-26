import { useMemo } from 'react';
import type { PitchNotation } from '../types/music';
import { formatMidiNote, isBlackKey } from '../utils/noteNames';

interface PianoKeyboardProps {
  minMidi: number;
  maxMidi: number;
  expectedMidis: number[];
  matchedMidis: number[];
  wrongMidis: number[];
  activeMidis: number[];
  showNoteNames: boolean;
  notation: PitchNotation;
  onPressNote: (midi: number) => void;
  onReleaseNote?: (midi: number) => void;
}

export function PianoKeyboard({
  minMidi,
  maxMidi,
  expectedMidis,
  matchedMidis,
  wrongMidis,
  activeMidis,
  showNoteNames,
  notation,
  onPressNote,
  onReleaseNote,
}: PianoKeyboardProps) {
  const { startMidi, endMidi, whiteKeys, blackKeys } = useMemo(() => {
    let start = Math.max(24, Math.min(48, minMidi - 3));
    let end = Math.min(96, Math.max(72, maxMidi + 3));
    while (isBlackKey(start) && start > 24) start--;
    while (isBlackKey(end) && end < 96) end++;
    if (end - start < 24) {
      end = Math.min(96, start + 24);
      while (isBlackKey(end) && end < 96) end++;
    }

    const whites: number[] = [];
    const blacks: Array<{ midi: number; leftPercent: number }> = [];
    for (let m = start; m <= end; m++) {
      if (!isBlackKey(m)) whites.push(m);
    }

    const totalWhites = whites.length;
    let whiteIdx = 0;
    for (let m = start; m <= end; m++) {
      if (!isBlackKey(m)) {
        whiteIdx++;
      } else {
        blacks.push({
          midi: m,
          leftPercent: (whiteIdx / totalWhites) * 100,
        });
      }
    }

    return { startMidi: start, endMidi: end, whiteKeys: whites, blackKeys: blacks };
  }, [minMidi, maxMidi]);

  const expectedSet = useMemo(() => new Set(expectedMidis), [expectedMidis]);
  const matchedSet = useMemo(() => new Set(matchedMidis), [matchedMidis]);
  const wrongSet = useMemo(() => new Set(wrongMidis), [wrongMidis]);
  const activeSet = useMemo(() => new Set(activeMidis), [activeMidis]);

  const blackWidthPercent = 62 / Math.max(1, whiteKeys.length);
  const minTrackWidthPx = Math.max(0, whiteKeys.length * 26);

  const getWhiteClass = (midi: number): string => {
    if (wrongSet.has(midi)) return 'piano-white-wrong text-white border-rose-500';
    if (matchedSet.has(midi)) return 'piano-white-correct text-emerald-950 border-emerald-500';
    if (expectedSet.has(midi)) return 'piano-white-expected text-sky-950 border-sky-500';
    if (activeSet.has(midi)) return 'piano-white-active text-sky-900 border-sky-400';
    return 'piano-white text-slate-500 border-slate-200/90';
  };

  const getBlackClass = (midi: number): string => {
    if (wrongSet.has(midi)) return 'piano-black-wrong border-rose-700 text-white';
    if (matchedSet.has(midi)) return 'piano-black-correct border-emerald-700 text-white';
    if (expectedSet.has(midi)) return 'piano-black-expected border-sky-700 text-white';
    if (activeSet.has(midi)) return 'bg-slate-600 border-slate-800 text-white';
    return 'piano-black border-slate-950 text-slate-200';
  };

  return (
    <div
      className="relative w-full select-none overflow-hidden bg-slate-900 px-1.5 pt-2 shadow-[0_-6px_24px_rgba(15,23,42,0.14)]"
      style={{ paddingBottom: 'max(0.45rem, var(--safe-bottom))' }}
      aria-label={`Teclado interactivo de ${formatMidiNote(startMidi, notation)} a ${formatMidiNote(endMidi, notation)}`}
    >
      {/* Decorative slim felt accent rail */}
      <div className="mb-1 h-1 w-full rounded-full bg-gradient-to-r from-sky-400/70 via-emerald-400/70 to-amber-300/70 opacity-75" />

      <div className="w-full overflow-x-auto pb-0.5">
        <div
          className="relative flex h-24 w-full gap-[2px] sm:h-28"
          style={minTrackWidthPx > 0 ? { minWidth: `${minTrackWidthPx}px` } : undefined}
        >
        {whiteKeys.map((midi) => {
          const isMiddleC = midi === 60;
          const isHighlighted = expectedSet.has(midi) || matchedSet.has(midi) || wrongSet.has(midi);
          return (
            <button
              key={midi}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPressNote(midi);
              }}
              onPointerUp={() => onReleaseNote?.(midi)}
              onPointerLeave={() => onReleaseNote?.(midi)}
              onPointerCancel={() => onReleaseNote?.(midi)}
              className={`relative flex h-full flex-1 flex-col items-center justify-end rounded-b-xl border pb-1.5 transition-all duration-75 ${getWhiteClass(midi)}`}
            >
              {(showNoteNames || isHighlighted || isMiddleC) && (
                <span
                  className={`text-[10px] leading-none font-bold tracking-tight sm:text-[11px] ${
                    isMiddleC && !isHighlighted ? 'text-sky-600' : ''
                  }`}
                >
                  {formatMidiNote(midi, notation, isMiddleC || isHighlighted)}
                </span>
              )}
              {isMiddleC && !isHighlighted && (
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-500 shadow-sm" />
              )}
            </button>
          );
        })}

        {blackKeys.map(({ midi, leftPercent }) => {
          const isHighlighted = expectedSet.has(midi) || matchedSet.has(midi) || wrongSet.has(midi);
          return (
            <button
              key={midi}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onPressNote(midi);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onReleaseNote?.(midi);
              }}
              onPointerLeave={(e) => {
                e.stopPropagation();
                onReleaseNote?.(midi);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                onReleaseNote?.(midi);
              }}
              style={{
                left: `${leftPercent - blackWidthPercent / 2}%`,
                width: `${blackWidthPercent}%`,
              }}
              className={`absolute top-0 z-10 flex h-[60%] flex-col items-center justify-end rounded-b-lg border pb-1.5 transition-all duration-75 ${getBlackClass(midi)}`}
              aria-label={formatMidiNote(midi, notation)}
            >
              {isHighlighted && (
                <span className="text-[8px] font-bold leading-none sm:text-[10px]">
                  {formatMidiNote(midi, notation, false)}
                </span>
              )}
            </button>
          );
        })}
        </div>
      </div>
    </div>
  );
}
