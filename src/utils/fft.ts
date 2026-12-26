/**
 * Minimal in-place radix-2 Cooley-Tukey FFT for real-time piano pitch analysis.
 * Zero dependencies; runs comfortably inside a 4096-point window at 22,050 Hz (~5.38 Hz/bin).
 */

export function buildHannWindow(size: number): Float32Array {
  const win = new Float32Array(size);
  const denom = Math.max(1, size - 1);
  for (let i = 0; i < size; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
  }
  return win;
}

export function fftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  if (n <= 1) return;

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  // Butterfly passes
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);

    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let k = 0; k < half; k++) {
        const evenIdx = i + k;
        const oddIdx = evenIdx + half;
        const or = real[oddIdx];
        const oi = imag[oddIdx];
        const tr = wr * or - wi * oi;
        const ti = wr * oi + wi * or;

        real[oddIdx] = real[evenIdx] - tr;
        imag[oddIdx] = imag[evenIdx] - ti;
        real[evenIdx] += tr;
        imag[evenIdx] += ti;

        const nextWr = wr * wStepR - wi * wStepI;
        wi = wr * wStepI + wi * wStepR;
        wr = nextWr;
      }
    }
  }
}

export function computeMagnitudeSpectrum(
  timeDomain: Float32Array,
  window: Float32Array,
  realBuf: Float32Array,
  imagBuf: Float32Array,
  magOut: Float32Array,
): void {
  const n = timeDomain.length;
  for (let i = 0; i < n; i++) {
    realBuf[i] = timeDomain[i] * window[i];
    imagBuf[i] = 0;
  }
  fftInPlace(realBuf, imagBuf);
  const half = n >> 1;
  // Compensate for Hann window coherent gain (0.5) so amplitudes match true sine peaks
  const scale = 4 / n;
  for (let i = 0; i < half; i++) {
    magOut[i] = Math.hypot(realBuf[i], imagBuf[i]) * scale;
  }
}

/**
 * Finds the peak magnitude around a target frequency within a narrow cent window,
 * using parabolic interpolation across adjacent FFT bins for cleaner pitch separation.
 */
export function samplePeakMagnitude(
  mag: Float32Array,
  sampleRate: number,
  fftSize: number,
  freqHz: number,
  toleranceBins = 1.2,
): number {
  const maxBin = mag.length - 2;
  const centerBin = (freqHz * fftSize) / sampleRate;
  if (centerBin < 1 || centerBin > maxBin) return 0;

  const start = Math.max(1, Math.floor(centerBin - toleranceBins));
  const end = Math.min(maxBin, Math.ceil(centerBin + toleranceBins));
  let best = 0;
  let bestIdx = start;
  for (let b = start; b <= end; b++) {
    if (mag[b] > best) {
      best = mag[b];
      bestIdx = b;
    }
  }
  // Gentle quadratic peak correction
  const y0 = mag[bestIdx - 1];
  const y1 = mag[bestIdx];
  const y2 = mag[bestIdx + 1];
  const denom = y0 - 2 * y1 + y2;
  if (Math.abs(denom) > 1e-8) {
    const p = 0.5 * (y0 - y2) / denom;
    if (Math.abs(p) <= 0.7) {
      return Math.max(best, y1 - 0.25 * (y0 - y2) * p);
    }
  }
  return best;
}

export interface DetectedPianoPitch {
  midi: number;
  score: number;
  fundamentalMag: number;
}

/**
 * Harmonic salience pitch detector calibrated for A4=440 Hz digital pianos (e.g., Roland FP-10).
 * Combines fundamental + 2nd + 3rd harmonic energy and checks against sub-harmonic octave confusion.
 */
export function detectPianoPitches(
  mag: Float32Array,
  sampleRate: number,
  fftSize: number,
  options: {
    minMidi?: number;
    maxMidi?: number;
    expectedMidis?: number[];
    minPeak?: number;
    maxResults?: number;
  } = {},
): DetectedPianoPitch[] {
  const minMidi = options.minMidi ?? 36; // C2
  const maxMidi = options.maxMidi ?? 96; // C7
  const minPeak = options.minPeak ?? 0.008;
  const maxResults = options.maxResults ?? 3;
  const expectedSet = new Set(options.expectedMidis ?? []);

  const rawScores = new Float32Array(maxMidi + 1);
  const fMags = new Float32Array(maxMidi + 1);

  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const f1 = 440 * Math.pow(2, (midi - 69) / 12);
    const tol = midi < 52 ? 0.9 : 1.25;
    const m1 = samplePeakMagnitude(mag, sampleRate, fftSize, f1, tol);
    const m2 = samplePeakMagnitude(mag, sampleRate, fftSize, f1 * 2, 1.4);
    const m3 = samplePeakMagnitude(mag, sampleRate, fftSize, f1 * 3, 1.6);

    // Require noticeable fundamental energy (prevents pure overtones from winning)
    if (m1 < minPeak * 0.28) continue;
    const salience = m1 * 1.0 + m2 * 0.55 + m3 * 0.28;
    fMags[midi] = m1;
    rawScores[midi] = salience;
  }

  // Suppress false upper-octave ghosts caused by strong 2nd harmonics of bass notes,
  // and suppress neighboring FFT bleed (+/- 1 semitone) from a louder true pitch.
  const candidates: DetectedPianoPitch[] = [];
  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const sc = rawScores[midi];
    if (sc <= minPeak) continue;

    // Strict neighbor peak suppression (prevents bass semitone clusters when bins are wider than 1 semitone)
    if (midi > minMidi && rawScores[midi - 1] >= sc) continue;
    if (midi < maxMidi && rawScores[midi + 1] > sc) continue;

    // Sub-octave suppression: only suppress if the lower octave is itself a valid local peak above minPeak
    // (avoids sub-threshold hum or adjacent-semitone bleed hiding a true note).
    const subOctave = midi - 12;
    if (subOctave >= minMidi) {
      const subIsCandidate =
        rawScores[subOctave] > minPeak &&
        (subOctave === minMidi || rawScores[subOctave - 1] < rawScores[subOctave]) &&
        rawScores[subOctave + 1] <= rawScores[subOctave];
      const subStrong = subIsCandidate && fMags[subOctave] > fMags[midi] * 0.85;
      if (subStrong && !expectedSet.has(subOctave)) {
        if (!expectedSet.has(midi) || fMags[midi] < fMags[subOctave] * 1.15) {
          continue;
        }
      }
    }

    // Mild tie-breaker only for expected notes when signals are genuinely close
    const adjusted = expectedSet.has(midi) ? sc * 1.05 : sc;
    candidates.push({
      midi,
      score: adjusted,
      fundamentalMag: fMags[midi],
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length === 0) return [];

  // Keep only strong simultaneous chord tones relative to top peak
  const top = candidates[0].score;
  return candidates
    .filter((c, i) => i === 0 || (c.score >= top * 0.58 && c.fundamentalMag >= minPeak * 0.65))
    .slice(0, maxResults);
}
