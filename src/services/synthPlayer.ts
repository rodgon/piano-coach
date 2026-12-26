import { midiToFrequency } from '../utils/noteNames';

/**
 * Warm Web Audio piano-like synthesizer for playing example melodies,
 * subtle touch feedback on the virtual keyboard, and unlocking iPadOS AudioContext.
 */
class SynthPlayer {
  private ctx: AudioContext | null = null;
  private activeNodes: Set<OscillatorNode> = new Set();
  private timers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  playNote(midi: number, durationSec = 0.6, velocity = 0.72): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);
    const gainLevel = Math.min(0.28, 0.08 + velocity * 0.16);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    masterGain.gain.exponentialRampToValueAtTime(gainLevel * 0.42, now + Math.min(0.18, durationSec * 0.4));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.18, durationSec + 0.28));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(6000, freq * 6), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(450, freq * 2.2), now + durationSec + 0.15);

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

    this.activeNodes.add(osc1);
    this.activeNodes.add(osc2);

    const stopAt = now + Math.max(0.22, durationSec + 0.34);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);

    osc1.onended = () => {
      this.activeNodes.delete(osc1);
      this.activeNodes.delete(osc2);
      masterGain.disconnect();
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
    osc.start(now);
    osc.stop(now + 0.15);
  }

  scheduleSequence(
    events: Array<{ timeSec: number; midis: number[]; durationSec: number }>,
    onStep?: (index: number) => void,
    onDone?: () => void,
  ): void {
    this.stopSequence();
    events.forEach((ev, idx) => {
      const id = window.setTimeout(() => {
        onStep?.(idx);
        ev.midis.forEach((m) => this.playNote(m, ev.durationSec, 0.65));
      }, Math.max(0, ev.timeSec * 1000));
      this.timers.push(id);
    });
    const last = events[events.length - 1];
    const totalMs = last ? (last.timeSec + last.durationSec + 0.25) * 1000 : 100;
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
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // already stopped
      }
    }
    this.activeNodes.clear();
  }
}

export const synthPlayer = new SynthPlayer();
