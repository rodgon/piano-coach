import { buildHannWindow, computeMagnitudeSpectrum, detectPianoPitches } from '../../utils/fft';
import type { NoteInputCallbacks } from './types';

export interface MicSnapshot {
  supported: boolean;
  active: boolean;
  level: number;
  noiseFloor: number;
  lastHeardMidi: number | null;
  engine: 'worklet' | 'processor' | null;
  error: string | null;
}

const TARGET_SAMPLE_RATE = 22050;
const FFT_SIZE = 4096;
const HOP_SIZE = 512; // ~23 ms hop at 22,050 Hz
const DEFAULT_NOISE_FLOOR = 0.004;

/**
 * iPadOS-safe microphone pitch detector calibrated for digital pianos (Roland FP-10, A4 = 440 Hz).
 * - Disables voice DSP filters so Safari preserves piano harmonics.
 * - Uses AudioWorklet downsampling with automatic ScriptProcessorNode fallback for iPadOS quirks.
 * - Caps ambient noise calibration safely so calibration never silences normal piano playing.
 */
export class MicrophonePitchDetector {
  private callbacks: NoteInputCallbacks;
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;
  private fallbackTimer: number | null = null;
  private gotWorkletSamples = false;

  // Resampler state for ScriptProcessor fallback
  private fbPhase = 0;
  private fbSum = 0;
  private fbCount = 0;
  private fbBuf = new Float32Array(HOP_SIZE);
  private fbWrite = 0;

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
  private sensitivity = 0.75; // 0.1..1 (higher = more sensitive)
  private noiseFloor = DEFAULT_NOISE_FLOOR;
  private active = false;
  private paused = false;
  private engine: 'worklet' | 'processor' | null = null;
  private error: string | null = null;
  private level = 0;
  private lastHeardMidi: number | null = null;
  private lastHeardAt = 0;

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
    const heardFresh = this.lastHeardMidi !== null && performance.now() - this.lastHeardAt < 1800;
    return {
      supported: this.isSupported(),
      active: this.active && !this.paused,
      level: this.level,
      noiseFloor: this.noiseFloor,
      lastHeardMidi: heardFresh ? this.lastHeardMidi : null,
      engine: this.engine,
      error: this.error,
    };
  }

  setExpectedMidis(midis: number[]): void {
    this.expectedMidis = midis;
  }

  setSensitivity(value: number): void {
    this.sensitivity = Math.max(0.1, Math.min(1, value));
  }

  resetCalibration(): void {
    this.noiseFloor = DEFAULT_NOISE_FLOOR;
    this.calibrationPeaks = [];
    this.calibratingUntil = 0;
    this.callbacks.onStatusChange?.();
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
      if (this.audioCtx && this.audioCtx.state !== 'running') {
        await this.audioCtx.resume().catch(() => {});
      }
      return this.getSnapshot();
    }
    if (!this.isSupported()) {
      this.error = 'Este navegador no permite acceso al micrófono. Usa Safari o Chrome en HTTPS.';
      this.callbacks.onStatusChange?.();
      return this.getSnapshot();
    }

    try {
      this.error = null;
      this.lastHeardMidi = null;
      // Avoid forcing channelCount on iPadOS (multi-mic beamforming can drop gain)
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } catch {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.audioCtx.onstatechange = () => {
        if (
          this.audioCtx &&
          (this.audioCtx.state === 'suspended' || (this.audioCtx.state as string) === 'interrupted')
        ) {
          void this.audioCtx.resume().catch(() => {});
        }
      };

      if (this.audioCtx.state !== 'running') {
        await this.audioCtx.resume();
      }

      this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
      this.silentGain = this.audioCtx.createGain();
      this.silentGain.gain.value = 0;
      this.silentGain.connect(this.audioCtx.destination);

      this.gotWorkletSamples = false;
      let workletAttached = false;

      if (this.audioCtx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
        try {
          const workletUrl = `${import.meta.env.BASE_URL}worklets/pitch-capture.js`;
          await this.audioCtx.audioWorklet.addModule(workletUrl);
          this.workletNode = new AudioWorkletNode(this.audioCtx, 'pitch-capture', {
            processorOptions: {
              targetSampleRate: TARGET_SAMPLE_RATE,
              hopSize: HOP_SIZE,
            },
          });
          this.workletNode.port.onmessage = (event) => {
            if (event.data?.type === 'SAMPLES' && event.data.samples instanceof Float32Array) {
              this.gotWorkletSamples = true;
              this.ingestSamples(event.data.samples);
            }
          };
          this.sourceNode.connect(this.workletNode);
          this.workletNode.connect(this.silentGain);
          this.engine = 'worklet';
          workletAttached = true;

          // Safety fallback: if iPadOS Safari loads the worklet silently without firing samples, switch to ScriptProcessor
          this.fallbackTimer = window.setTimeout(() => {
            if (this.active && !this.gotWorkletSamples) {
              this.attachScriptProcessorFallback();
            }
          }, 700);
        } catch {
          workletAttached = false;
        }
      }

      if (!workletAttached) {
        this.attachScriptProcessorFallback();
      }

      this.active = true;
      this.paused = false;
      this.prevRms = 0;
      this.noiseFloor = DEFAULT_NOISE_FLOOR;
      this.lastTriggerByMidi.clear();
      this.callbacks.onStatusChange?.();
    } catch (err) {
      this.stop();
      const raw = err instanceof Error ? err.message : String(err);
      if (/Permission|NotAllowed/i.test(raw)) {
        this.error = 'Permiso de micrófono denegado. Actívalo en Ajustes de Safari > Micrófono.';
      } else if (/secure|https/i.test(raw)) {
        this.error = 'El micrófono requiere HTTPS en iPad.';
      } else {
        this.error = `No se pudo abrir el micrófono: ${raw}`;
      }
      this.callbacks.onStatusChange?.();
    }
    return this.getSnapshot();
  }

  private attachScriptProcessorFallback(): void {
    if (!this.audioCtx || !this.sourceNode || !this.silentGain) return;
    if (this.processorNode) return;
    try {
      this.workletNode?.disconnect();
      this.workletNode = null;
      const ratio = this.audioCtx.sampleRate / TARGET_SAMPLE_RATE;
      const node = this.audioCtx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (event) => {
        if (this.paused) return;
        const input = event.inputBuffer.getChannelData(0);
        for (let i = 0; i < input.length; i++) {
          this.fbSum += input[i];
          this.fbCount += 1;
          this.fbPhase += 1;
          if (this.fbPhase >= ratio) {
            this.fbPhase -= ratio;
            this.fbBuf[this.fbWrite++] = this.fbSum / this.fbCount;
            this.fbSum = 0;
            this.fbCount = 0;
            if (this.fbWrite >= HOP_SIZE) {
              this.ingestSamples(new Float32Array(this.fbBuf));
              this.fbWrite = 0;
            }
          }
        }
      };
      this.sourceNode.connect(node);
      node.connect(this.silentGain);
      this.processorNode = node;
      this.engine = 'processor';
      this.callbacks.onStatusChange?.();
    } catch {
      // Nothing more we can attach
    }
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

    // Boosted visual meter so soft piano tones on iPad show clearly
    this.level = Math.min(1, rms * 18);
    if (now - this.lastLevelEmit > 85) {
      this.lastLevelEmit = now;
      this.callbacks.onStatusChange?.();
    }

    if (now < this.calibratingUntil) {
      this.calibrationPeaks.push(rms);
      this.prevRms = rms;
      return;
    } else if (this.calibrationPeaks.length > 0) {
      // Use median-like low percentile so an accidental voice/note doesn't ruin calibration
      const sorted = [...this.calibrationPeaks].sort((a, b) => a - b);
      const q60 = sorted[Math.floor(sorted.length * 0.6)] ?? DEFAULT_NOISE_FLOOR;
      // Safely cap noiseFloor so calibration can NEVER silence normal piano playing!
      this.noiseFloor = Math.max(0.002, Math.min(0.022, q60 * 1.55));
      this.calibrationPeaks = [];
      this.callbacks.onStatusChange?.();
    }

    this.samplesSinceAnalysis += chunk.length;
    if (this.samplesSinceAnalysis < HOP_SIZE * 2) {
      this.prevRms = rms * 0.6 + this.prevRms * 0.4;
      return;
    }
    this.samplesSinceAnalysis = 0;

    // Sensitivity 0.1 (strict) -> 1.0 (very sensitive for soft iPad mics)
    const sensFactor = 1.6 - this.sensitivity * 1.25; // 1.475 .. 0.35
    const minRms = Math.max(0.0028, this.noiseFloor * sensFactor * 1.15);
    const isOnset = rms > minRms && rms > this.prevRms * 1.1 + 0.0012;
    const isClearSustainedAttack = rms > minRms * 1.35 && now - this.lastAnyTriggerAt > 260;

    this.prevRms = rms * 0.55 + this.prevRms * 0.45;
    if (!isOnset && !isClearSustainedAttack) return;

    // Copy ring buffer into contiguous frame
    const tailLen = FFT_SIZE - this.ringWrite;
    this.ordered.set(this.ring.subarray(this.ringWrite), 0);
    this.ordered.set(this.ring.subarray(0, this.ringWrite), tailLen);

    computeMagnitudeSpectrum(this.ordered, this.window, this.realBuf, this.imagBuf, this.magBuf);

    // Lower peak threshold proportionally to Hann-corrected spectrum
    const minPeak = Math.max(0.002, minRms * 0.45);
    const detected = detectPianoPitches(this.magBuf, TARGET_SAMPLE_RATE, FFT_SIZE, {
      minMidi: 36,
      maxMidi: 96,
      expectedMidis: this.expectedMidis,
      minPeak,
      maxResults: Math.max(1, Math.min(4, this.expectedMidis.length || 2)),
    });

    if (detected.length === 0) return;

    this.lastHeardMidi = detected[0].midi;
    this.lastHeardAt = now;

    let emitted = false;
    for (const d of detected) {
      const lastForPitch = this.lastTriggerByMidi.get(d.midi) ?? 0;
      const cooldown = this.expectedMidis.includes(d.midi) ? 240 : 360;
      if (now - lastForPitch < cooldown) continue;
      if (!isOnset && d.score < minPeak * 1.65) continue;

      this.lastTriggerByMidi.set(d.midi, now);
      emitted = true;
      this.callbacks.onNoteOn({
        midi: d.midi,
        velocity: Math.min(1, rms * 14),
        source: 'mic',
        confidence: Math.min(1, d.score / (minPeak * 2.5)),
        timestamp: now,
      });
    }
    if (emitted) {
      this.lastAnyTriggerAt = now;
    }
    this.callbacks.onStatusChange?.();
  }

  stop(): void {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.active = false;
    this.paused = false;
    this.level = 0;
    this.engine = null;
    this.lastHeardMidi = null;
    this.workletNode?.port.postMessage({ type: 'STOP' });
    this.workletNode?.disconnect();
    this.processorNode?.disconnect();
    if (this.processorNode) this.processorNode.onaudioprocess = null;
    this.sourceNode?.disconnect();
    this.silentGain?.disconnect();
    this.workletNode = null;
    this.processorNode = null;
    this.sourceNode = null;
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
