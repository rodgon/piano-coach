import { buildHannWindow, computeMagnitudeSpectrum, detectPianoPitches } from '../../utils/fft';
import type { NoteInputCallbacks } from './types';

export interface MicSnapshot {
  supported: boolean;
  active: boolean;
  level: number;
  noiseFloor: number;
  error: string | null;
}

const TARGET_SAMPLE_RATE = 22050;
const FFT_SIZE = 4096;
const HOP_SIZE = 512; // ~23 ms hop at 22,050 Hz

/**
 * iPadOS-safe microphone pitch detector calibrated for digital pianos (Roland FP-10, A4 = 440 Hz).
 * - Disables echoCancellation, noiseSuppression, and autoGainControl so Safari keeps piano harmonics intact.
 * - Uses AudioWorklet downsampling + 4096-pt Hann FFT + harmonic salience with onset gating.
 * - Recovers cleanly if iPadOS interrupts AudioContext when switching apps.
 */
export class MicrophonePitchDetector {
  private callbacks: NoteInputCallbacks;
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;

  private ring = new Float32Array(FFT_SIZE);
  private ordered = new Float32Array(FFT_SIZE);
  private window = buildHannWindow(FFT_SIZE);
  private realBuf = new Float32Array(FFT_SIZE);
  private imagBuf = new Float32Array(FFT_SIZE);
  private magBuf = new Float32Array(FFT_SIZE >> 1);
  private ringWrite = 0;
  private samplesSinceAnalysis = 0;
  private prevRms = 0;
  private lastLevelEmit = 0;

  private expectedMidis: number[] = [];
  private sensitivity = 0.6; // 0..1 (higher = more sensitive)
  private noiseFloor = 0.008;
  private active = false;
  private paused = false;
  private error: string | null = null;
  private level = 0;

  // Debounce repeated triggers of the same ringing piano key
  private lastTriggerByMidi = new Map<number, number>();
  private lastAnyTriggerAt = 0;

  // Ambient calibration accumulator
  private calibratingUntil = 0;
  private calibrationPeaks: number[] = [];

  constructor(callbacks: NoteInputCallbacks) {
    this.callbacks = callbacks;
  }

  isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof AudioContext !== 'undefined'
    );
  }

  getSnapshot(): MicSnapshot {
    return {
      supported: this.isSupported(),
      active: this.active && !this.paused,
      level: this.level,
      noiseFloor: this.noiseFloor,
      error: this.error,
    };
  }

  setExpectedMidis(midis: number[]): void {
    this.expectedMidis = midis;
  }

  setSensitivity(value: number): void {
    this.sensitivity = Math.max(0.1, Math.min(1, value));
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.workletNode?.port.postMessage({ type: paused ? 'STOP' : 'START' });
    this.callbacks.onStatusChange?.();
  }

  calibrateAmbient(durationMs = 900): void {
    this.calibrationPeaks = [];
    this.calibratingUntil = performance.now() + durationMs;
  }

  async start(): Promise<MicSnapshot> {
    if (this.active) {
      this.setPaused(false);
      return this.getSnapshot();
    }
    if (!this.isSupported()) {
      this.error = 'Este navegador no permite acceso al micrófono. Usa Safari o Chrome en HTTPS.';
      this.callbacks.onStatusChange?.();
      return this.getSnapshot();
    }

    try {
      this.error = null;
      // Critical for piano: turn off voice DSP filters on iPadOS/Safari
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.audioCtx.onstatechange = () => {
        if (this.audioCtx && (this.audioCtx.state === 'suspended' || (this.audioCtx.state as string) === 'interrupted')) {
          void this.audioCtx.resume().catch(() => {});
        }
      };

      if (this.audioCtx.state !== 'running') {
        await this.audioCtx.resume();
      }

      const workletUrl = `${import.meta.env.BASE_URL}worklets/pitch-capture.js`;
      await this.audioCtx.audioWorklet.addModule(workletUrl);

      this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
      this.workletNode = new AudioWorkletNode(this.audioCtx, 'pitch-capture', {
        processorOptions: {
          targetSampleRate: TARGET_SAMPLE_RATE,
          hopSize: HOP_SIZE,
        },
      });

      // Keep audio graph alive without routing mic back to speakers (prevents feedback!)
      this.silentGain = this.audioCtx.createGain();
      this.silentGain.gain.value = 0;

      this.workletNode.port.onmessage = (event) => {
        if (event.data?.type === 'SAMPLES' && event.data.samples instanceof Float32Array) {
          this.ingestSamples(event.data.samples);
        }
      };

      this.sourceNode.connect(this.workletNode);
      this.workletNode.connect(this.silentGain);
      this.silentGain.connect(this.audioCtx.destination);

      this.active = true;
      this.paused = false;
      this.prevRms = 0;
      this.lastTriggerByMidi.clear();
      this.callbacks.onStatusChange?.();
    } catch (err) {
      this.stop();
      const raw = err instanceof Error ? err.message : String(err);
      if (/Permission|NotAllowed/i.test(raw)) {
        this.error = 'Permiso de micrófono denegado. Actívalo en Ajustes de Safari > Micrófono.';
      } else if (/secure|https/i.test(raw)) {
        this.error = 'El micrófono requiere HTTPS en iPad. Despliega la app en Cloudflare Pages o GitHub Pages.';
      } else {
        this.error = `No se pudo abrir el micrófono: ${raw}`;
      }
      this.callbacks.onStatusChange?.();
    }
    return this.getSnapshot();
  }

  private ingestSamples(chunk: Float32Array): void {
    if (this.paused) return;

    let sumSq = 0;
    for (let i = 0; i < chunk.length; i++) {
      const s = chunk[i];
      sumSq += s * s;
      this.ring[this.ringWrite] = s;
      this.ringWrite = (this.ringWrite + 1) % FFT_SIZE;
    }

    const rms = Math.sqrt(sumSq / chunk.length);
    const now = performance.now();

    // Update UI meter at ~12 Hz
    this.level = Math.min(1, rms * 10);
    if (now - this.lastLevelEmit > 85) {
      this.lastLevelEmit = now;
      this.callbacks.onStatusChange?.();
    }

    if (now < this.calibratingUntil) {
      this.calibrationPeaks.push(rms);
      this.prevRms = rms;
      return;
    } else if (this.calibrationPeaks.length > 0) {
      const avg = this.calibrationPeaks.reduce((a, b) => a + b, 0) / this.calibrationPeaks.length;
      this.noiseFloor = Math.max(0.004, Math.min(0.08, avg * 2.2));
      this.calibrationPeaks = [];
      this.callbacks.onStatusChange?.();
    }

    this.samplesSinceAnalysis += chunk.length;
    if (this.samplesSinceAnalysis < HOP_SIZE * 2) {
      this.prevRms = rms * 0.65 + this.prevRms * 0.35;
      return;
    }
    this.samplesSinceAnalysis = 0;

    // Sensitivity scales required RMS threshold
    const sensFactor = 1.45 - this.sensitivity * 0.95; // 0.5 .. 1.35
    const minRms = Math.max(0.007, this.noiseFloor * sensFactor * 1.4);
    const isOnset = rms > minRms && rms > this.prevRms * 1.18 + 0.003;
    const isClearSustainedAttack = rms > minRms * 1.55 && now - this.lastAnyTriggerAt > 240;

    this.prevRms = rms * 0.62 + this.prevRms * 0.38;
    if (!isOnset && !isClearSustainedAttack) return;

    // Copy ring buffer into contiguous frame
    const tailLen = FFT_SIZE - this.ringWrite;
    this.ordered.set(this.ring.subarray(this.ringWrite), 0);
    this.ordered.set(this.ring.subarray(0, this.ringWrite), tailLen);

    computeMagnitudeSpectrum(this.ordered, this.window, this.realBuf, this.imagBuf, this.magBuf);

    const minPeak = Math.max(0.004, minRms * 0.52);
    const detected = detectPianoPitches(this.magBuf, TARGET_SAMPLE_RATE, FFT_SIZE, {
      minMidi: 36,
      maxMidi: 96,
      expectedMidis: this.expectedMidis,
      minPeak,
      maxResults: Math.max(1, Math.min(4, this.expectedMidis.length || 2)),
    });

    if (detected.length === 0) return;

    let emitted = false;
    for (const d of detected) {
      const lastForPitch = this.lastTriggerByMidi.get(d.midi) ?? 0;
      // Avoid double-triggering the same ringing string/key
      const cooldown = this.expectedMidis.includes(d.midi) ? 260 : 380;
      if (now - lastForPitch < cooldown) continue;
      if (!isOnset && d.score < minPeak * 2.1) continue;

      this.lastTriggerByMidi.set(d.midi, now);
      emitted = true;
      this.callbacks.onNoteOn({
        midi: d.midi,
        velocity: Math.min(1, rms * 8),
        source: 'mic',
        confidence: Math.min(1, d.score / (minPeak * 3)),
        timestamp: now,
      });
    }
    if (emitted) {
      this.lastAnyTriggerAt = now;
    }
  }

  stop(): void {
    this.active = false;
    this.paused = false;
    this.level = 0;
    this.workletNode?.port.postMessage({ type: 'STOP' });
    this.sourceNode?.disconnect();
    this.workletNode?.disconnect();
    this.silentGain?.disconnect();
    this.sourceNode = null;
    this.workletNode = null;
    this.silentGain = null;

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.callbacks.onStatusChange?.();
  }
}
