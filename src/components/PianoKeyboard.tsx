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
    // Expand nicely to C..B boundaries with comfortable context for beginners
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

  const blackWidthPercent = 66 / Math.max(1, whiteKeys.length);

  const getWhiteColor = (midi: number): string => {
    if (wrongSet.has(midi)) return 'bg-rose-500 text-white border-rose-700 shadow-inner';
    if (matchedSet.has(midi)) return 'bg-emerald-400 text-slate-950 border-emerald-600 shadow-inner';
    if (expectedSet.has(midi)) return 'bg-sky-300 text-slate-950 border-sky-500';
    if (activeSet.has(midi)) return 'bg-slate-200 text-slate-900 border-slate-400';
    return 'bg-white text-slate-700 border-slate-300 active:bg-slate-200';
  };

  const getBlackColor = (midi: number): string => {
    if (wrongSet.has(midi)) return 'bg-rose-500 border-rose-800 text-white';
    if (matchedSet.has(midi)) return 'bg-emerald-500 border-emerald-700 text-white';
    if (expectedSet.has(midi)) return 'bg-sky-500 border-sky-700 text-white';
    if (activeSet.has(midi)) return 'bg-slate-600 border-slate-900 text-white';
    return 'bg-slate-900 border-slate-950 text-slate-200 active:bg-slate-700';
  };

  return (
    <div
      className="relative w-full select-none overflow-hidden rounded-t-xl border-t border-slate-700/80 bg-slate-950 px-1 pt-1.5"
      style={{ paddingBottom: 'max(0.35rem, var(--safe-bottom))' }}
      aria-label={`Teclado interactivo de ${formatMidiNote(startMidi, notation)} a ${formatMidiNote(endMidi, notation)}`}
    >
      <div className="relative flex h-24 w-full sm:h-28">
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
              onPointerCancel={() => onReleaseNote?.(midi)}
              className={`relative flex h-full flex-1 flex-col items-center justify-end rounded-b-lg border pb-1.5 transition-colors duration-75 ${getWhiteColor(midi)}`}
            >
              {(showNoteNames || isHighlighted || isMiddleC) && (
                <span
                  className={`text-[10px] leading-none font-bold sm:text-xs ${
                    isMiddleC && !isHighlighted ? 'text-sky-600' : ''
                  }`}
                >
                  {formatMidiNote(midi, notation, isMiddleC || isHighlighted)}
                </span>
              )}
              {isMiddleC && !isHighlighted && (
                <span className="mt-0.5 h-1 w-1 rounded-full bg-sky-500" />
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
              onPointerCancel={(e) => {
                e.stopPropagation();
                onReleaseNote?.(midi);
              }}
              style={{
                left: `${leftPercent - blackWidthPercent / 2}%`,
                width: `${blackWidthPercent}%`,
              }}
              className={`absolute top-0 z-10 flex h-[60%] flex-col items-center justify-end rounded-b-md border pb-1 shadow-md transition-colors duration-75 ${getBlackColor(midi)}`}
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
  );
}
