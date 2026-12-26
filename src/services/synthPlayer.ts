import { midiToFrequency } from '../utils/noteNames';

/**
 * Warm Web Audio piano-like synthesizer for playing example melodies,
 * subtle touch feedback on the virtual keyboard, and unlocking iPadOS AudioContext.
 */
class SynthPlayer {
  private ctx: AudioContext | null = null;
  private activeVoices: Set<{ osc1: OscillatorNode; osc2: OscillatorNode; gain: GainNode }> = new Set();
  private timers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  playNote(midi: number, durationSec = 0.6, velocity = 0.72): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const safeDur = Math.max(0.08, durationSec);
    const freq = midiToFrequency(midi);
    const gainLevel = Math.min(0.28, 0.08 + velocity * 0.16);
    const attackEnd = now + 0.012;
    const decayEnd = Math.max(attackEnd + 0.01, now + Math.min(0.18, safeDur * 0.4));
    const stopAt = Math.max(decayEnd + 0.08, now + safeDur + 0.3);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(gainLevel, attackEnd);
    masterGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainLevel * 0.42), decayEnd);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt - 0.02);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(6000, freq * 6), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(450, freq * 2.2), safeDur + now + 0.15);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.22, now);

    osc1.connect(filter);
    osc2.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    const voice = { osc1, osc2, gain: masterGain };
    this.activeVoices.add(voice);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);

    osc1.onended = () => {
      this.activeVoices.delete(voice);
      try {
        masterGain.disconnect();
      } catch {
        // ignore
      }
    };
  }

  playSoftErrorCue(): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + 0.15);
  }

  scheduleSequence(
    events: Array<{ timeSec: number; midis: number[]; durationSec: number }>,
    onStep?: (index: number) => void,
    onDone?: () => void,
  ): void {
    this.stopSequence();
    if (events.length === 0) {
      onDone?.();
      return;
    }
    events.forEach((ev, idx) => {
      const id = window.setTimeout(() => {
        onStep?.(idx);
        ev.midis.forEach((m) => this.playNote(m, ev.durationSec, 0.65));
      }, Math.max(0, ev.timeSec * 1000));
      this.timers.push(id);
    });
    const maxEnd = Math.max(...events.map((e) => e.timeSec + e.durationSec));
    const totalMs = (maxEnd + 0.25) * 1000;
    const doneId = window.setTimeout(() => {
      this.timers = [];
      onDone?.();
    }, totalMs);
    this.timers.push(doneId);
  }

  stopSequence(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
    for (const voice of this.activeVoices) {
      try {
        voice.osc1.stop();
        voice.osc2.stop();
      } catch {
        // already stopped
      }
      try {
        voice.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeVoices.clear();
  }
}

export const synthPlayer = new SynthPlayer();
