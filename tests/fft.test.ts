import { describe, expect, it } from 'vitest';
import { buildHannWindow, computeMagnitudeSpectrum, detectPianoPitches } from '../src/utils/fft';
import { midiToFrequency } from '../src/utils/noteNames';

function synthesizePianoFrame(midis: number[], sampleRate: number, fftSize: number): Float32Array {
  const out = new Float32Array(fftSize);
  for (const midi of midis) {
    const f = midiToFrequency(midi);
    for (let i = 0; i < fftSize; i++) {
      const t = i / sampleRate;
      out[i] +=
        0.5 * Math.sin(2 * Math.PI * f * t) +
        0.25 * Math.sin(2 * Math.PI * f * 2 * t) +
        0.1 * Math.sin(2 * Math.PI * f * 3 * t);
    }
  }
  return out;
}

describe('fft harmonic pitch detector', () => {
  const sampleRate = 22050;
  const fftSize = 4096;
  const win = buildHannWindow(fftSize);

  it('identifies single A4 without octave ghosting', () => {
    const frame = synthesizePianoFrame([69], sampleRate, fftSize);
    const mag = new Float32Array(fftSize >> 1);
    computeMagnitudeSpectrum(frame, win, new Float32Array(fftSize), new Float32Array(fftSize), mag);

    const detected = detectPianoPitches(mag, sampleRate, fftSize, { maxResults: 2 });
    expect(detected[0]?.midi).toBe(69);
  });

  it('identifies middle C4 accurately', () => {
    const frame = synthesizePianoFrame([60], sampleRate, fftSize);
    const mag = new Float32Array(fftSize >> 1);
    computeMagnitudeSpectrum(frame, win, new Float32Array(fftSize), new Float32Array(fftSize), mag);

    const detected = detectPianoPitches(mag, sampleRate, fftSize, { expectedMidis: [62], maxResults: 2 });
    // Even when expecting D4 (62), playing C4 (60) must be reported as 60!
    expect(detected[0]?.midi).toBe(60);
  });

  it('detects a C-major triad chord', () => {
    const frame = synthesizePianoFrame([60, 64, 67], sampleRate, fftSize);
    const mag = new Float32Array(fftSize >> 1);
    computeMagnitudeSpectrum(frame, win, new Float32Array(fftSize), new Float32Array(fftSize), mag);

    const detected = detectPianoPitches(mag, sampleRate, fftSize, {
      expectedMidis: [60, 64, 67],
      maxResults: 3,
    });
    const midis = detected.map((d) => d.midi).sort((a, b) => a - b);
    expect(midis).toEqual([60, 64, 67]);
  });

  it('detects a quiet piano note typical of an iPad mic on a digital piano stand', () => {
    const frame = synthesizePianoFrame([64], sampleRate, fftSize).map((v) => v * 0.025);
    const mag = new Float32Array(fftSize >> 1);
    computeMagnitudeSpectrum(frame, win, new Float32Array(fftSize), new Float32Array(fftSize), mag);

    const detected = detectPianoPitches(mag, sampleRate, fftSize, {
      expectedMidis: [64],
      minPeak: 0.002,
      maxResults: 2,
    });
    expect(detected[0]?.midi).toBe(64);
  });
});
