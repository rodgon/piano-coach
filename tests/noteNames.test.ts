import { describe, expect, it } from 'vitest';
import {
  formatMidiList,
  formatMidiNote,
  frequencyToMidi,
  isBlackKey,
  midiToFrequency,
  osmdFundamentalToMidi,
} from '../src/utils/noteNames';

describe('noteNames', () => {
  it('converts MIDI to frequency and back accurately', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 4);
    expect(midiToFrequency(60)).toBeCloseTo(261.6256, 3);
    expect(frequencyToMidi(440)).toBe(69);
    expect(frequencyToMidi(261.63)).toBe(60);
  });

  it('formats Spanish solfege and scientific note names', () => {
    expect(formatMidiNote(60, 'solfege')).toBe('Do4');
    expect(formatMidiNote(66, 'solfege')).toBe('Fa#4');
    expect(formatMidiNote(69, 'scientific')).toBe('A4');
    expect(formatMidiList([67, 60, 64], 'solfege', false)).toBe('Do + Mi + Sol');
  });

  it('maps black keys and OSMD halfTone offsets', () => {
    expect(isBlackKey(60)).toBe(false);
    expect(isBlackKey(61)).toBe(true);
    expect(osmdFundamentalToMidi(48)).toBe(60);
  });
});
