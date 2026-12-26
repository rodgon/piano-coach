import type { MidiDeviceSnapshot, NoteInputCallbacks } from './types';

/**
 * Web MIDI API adapter designed specifically for Roland FP-10 (Bluetooth MIDI & USB-MIDI).
 * Works directly in Chrome/Edge on desktop and inside Web MIDI Browser on iPadOS.
 */
export class WebMidiInput {
  private access: MIDIAccess | null = null;
  private callbacks: NoteInputCallbacks;
  private activeInputs: MIDIInput[] = [];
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

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.bindInputs();
      this.access.onstatechange = () => {
        this.bindInputs();
      };
    } catch (err) {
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
    // Detach previous listeners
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
    if (!data || data.length < 3) return;
    const status = data[0] & 0xf0;
    const note = data[1];
    const velocity = data[2];

    if (status === 0x90 && velocity > 0) {
      this.callbacks.onNoteOn({
        midi: note,
        velocity: velocity / 127,
        source: 'midi',
        confidence: 1,
        timestamp: performance.now(),
      });
    } else if (status === 0x80 || (status === 0x90 && velocity === 0)) {
      this.callbacks.onNoteOff?.(note);
    }
  }

  dispose(): void {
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
