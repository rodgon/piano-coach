import type { MidiDeviceSnapshot, NoteInputCallbacks } from './types';

/**
 * Web MIDI API adapter designed specifically for Roland FP-10 (Bluetooth MIDI & USB-MIDI).
 * Parses multi-message BLE-MIDI / CoreMIDI packets and running status cleanly so
 * simultaneous chord notes are never dropped on iPadOS Web MIDI Browser.
 */
export class WebMidiInput {
  private access: MIDIAccess | null = null;
  private callbacks: NoteInputCallbacks;
  private activeInputs: MIDIInput[] = [];
  private disposed = false;
  private connectEpoch = 0;
  private snapshot: MidiDeviceSnapshot = {
    supported: typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function',
    connected: false,
    devices: [],
    error: null,
  };

  constructor(callbacks: NoteInputCallbacks) {
    this.callbacks = callbacks;
  }

  getSnapshot(): MidiDeviceSnapshot {
    return { ...this.snapshot, devices: [...this.snapshot.devices] };
  }

  isSupported(): boolean {
    return this.snapshot.supported;
  }

  async connect(): Promise<MidiDeviceSnapshot> {
    if (!this.snapshot.supported) {
      this.snapshot = {
        supported: false,
        connected: false,
        devices: [],
        error:
          'Este navegador no soporta Web MIDI de forma nativa. En iPad puedes usar el micrófono en Safari o abrir esta web desde "Web MIDI Browser" para conectar tu Roland FP-10 por Bluetooth MIDI.',
      };
      this.callbacks.onStatusChange?.();
      return this.getSnapshot();
    }

    this.disposed = false;
    const epoch = ++this.connectEpoch;

    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      if (this.disposed || epoch !== this.connectEpoch) {
        return this.getSnapshot();
      }
      if (this.access) {
        this.access.onstatechange = null;
      }
      this.access = access;
      this.bindInputs();
      this.access.onstatechange = () => {
        if (!this.disposed) {
          this.bindInputs();
        }
      };
    } catch (err) {
      if (this.disposed || epoch !== this.connectEpoch) {
        return this.getSnapshot();
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.snapshot = {
        supported: true,
        connected: false,
        devices: [],
        error: `No se pudo iniciar Web MIDI: ${msg}`,
      };
      this.callbacks.onStatusChange?.();
    }

    return this.getSnapshot();
  }

  private bindInputs(): void {
    for (const input of this.activeInputs) {
      input.onmidimessage = null;
    }
    this.activeInputs = [];

    if (!this.access) return;

    const names: string[] = [];
    this.access.inputs.forEach((input) => {
      if (input.state === 'connected') {
        input.onmidimessage = (evt) => this.handleMidiMessage(evt);
        this.activeInputs.push(input);
        names.push(input.name || 'Teclado MIDI');
      }
    });

    this.snapshot = {
      supported: true,
      connected: names.length > 0,
      devices: names,
      error: null,
    };
    this.callbacks.onStatusChange?.();
  }

  private handleMidiMessage(event: MIDIMessageEvent): void {
    const data = event.data;
    if (!data || data.length === 0) return;

    let i = 0;
    let runningStatus = 0;

    while (i < data.length) {
      const byte = data[i];

      // System realtime messages (1 byte, can appear anywhere; do not affect running status)
      if (byte >= 0xf8) {
        i += 1;
        continue;
      }

      // SysEx start: skip until 0xf7
      if (byte === 0xf0) {
        runningStatus = 0;
        i += 1;
        while (i < data.length && data[i] !== 0xf7) i += 1;
        i += 1;
        continue;
      }

      let status = runningStatus;
      if (byte & 0x80) {
        status = byte;
        runningStatus = status < 0xf0 ? status : 0;
        i += 1;
      }

      if (status === 0) {
        i += 1;
        continue;
      }

      const msgType = status & 0xf0;

      // Helper to read the next data byte while skipping interleaved system realtime bytes (e.g. Roland Active Sensing 0xFE)
      const readDataByte = (): { value: number; interrupted: boolean } | null => {
        while (i < data.length && data[i] >= 0xf8) {
          i += 1;
        }
        if (i >= data.length) return null;
        if (data[i] & 0x80) {
          // Premature non-realtime status byte: leave i pointing at it so outer loop resyncs
          return { value: 0, interrupted: true };
        }
        return { value: data[i++], interrupted: false };
      };

      // 2-byte messages (Program Change, Channel Pressure, MTC Quarter Frame, Song Select)
      if (msgType === 0xc0 || msgType === 0xd0 || status === 0xf1 || status === 0xf3) {
        const b1 = readDataByte();
        if (!b1) break;
        if (b1.interrupted) continue;
        continue;
      }

      // 1-byte common messages (Tune Request, End of Exclusive)
      if (status === 0xf6 || status === 0xf7) {
        continue;
      }

      // 3-byte messages (Note Off, Note On, Poly Pressure, CC, Pitch Bend, Song Pos)
      const b1 = readDataByte();
      if (!b1) break;
      if (b1.interrupted) continue;
      const b2 = readDataByte();
      if (!b2) break;
      if (b2.interrupted) continue;

      const d1 = b1.value;
      const d2 = b2.value;

      if (msgType === 0x90 && d2 > 0) {
        this.callbacks.onNoteOn({
          midi: d1,
          velocity: d2 / 127,
          source: 'midi',
          confidence: 1,
          timestamp: performance.now(),
        });
      } else if (msgType === 0x80 || (msgType === 0x90 && d2 === 0)) {
        this.callbacks.onNoteOff?.(d1);
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    this.connectEpoch += 1;
    for (const input of this.activeInputs) {
      input.onmidimessage = null;
    }
    this.activeInputs = [];
    if (this.access) {
      this.access.onstatechange = null;
      this.access = null;
    }
  }
}
