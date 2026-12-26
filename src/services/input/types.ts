import type { NoteEvent } from '../../types/music';

export interface NoteInputCallbacks {
  onNoteOn: (event: NoteEvent) => void;
  onNoteOff?: (midi: number) => void;
  onStatusChange?: () => void;
}

export interface MidiDeviceSnapshot {
  supported: boolean;
  connected: boolean;
  devices: string[];
  error: string | null;
}
