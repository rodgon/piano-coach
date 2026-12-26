import type { PitchNotation } from '../types/music';

const SCIENTIFIC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const SOLFEGE_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'] as const;
const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);

export function midiToFrequency(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function frequencyToMidi(freq: number, a4 = 440): number {
  return Math.round(69 + 12 * Math.log2(freq / a4));
}

export function isBlackKey(midi: number): boolean {
  return BLACK_SEMITONES.has(((midi % 12) + 12) % 12);
}

export function midiToPitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function midiToOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function formatMidiNote(
  midi: number,
  notation: PitchNotation = 'solfege',
  includeOctave = true,
): string {
  const pc = midiToPitchClass(midi);
  const name = notation === 'solfege' ? SOLFEGE_NAMES[pc] : SCIENTIFIC_NAMES[pc];
  if (!includeOctave) return name;
  return `${name}${midiToOctave(midi)}`;
}

export function formatMidiList(
  midis: number[],
  notation: PitchNotation = 'solfege',
  includeOctave = true,
): string {
  return [...midis]
    .sort((a, b) => a - b)
    .map((m) => formatMidiNote(m, notation, includeOctave))
    .join(' + ');
}

export function osmdFundamentalToMidi(fundamentalNote: number): number {
  // OSMD Pitch.getHalfTone() returns midi - 12 (C4 = 48 in OSMD halfTone, 60 in MIDI)
  return Math.round(fundamentalNote) + 12;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
}

/** Standard computer-keyboard mapping for desktop testing (C4–E5) */
export const PC_KEY_TO_MIDI: Record<string, number> = {
  a: 60, // C4
  w: 61, // C#4
  s: 62, // D4
  e: 63, // D#4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // G#4
  h: 69, // A4
  u: 70, // A#4
  j: 71, // B4
  k: 72, // C5
  o: 73, // C#5
  l: 74, // D5
  p: 75, // D#5
  ';': 76, // E5
};
