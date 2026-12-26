export type HandMode = 'both' | 'right' | 'left';
export type InputMode = 'midi' | 'mic' | 'touch';
export type PracticeMode = 'wait' | 'free';
export type PitchNotation = 'solfege' | 'scientific';

export interface ExternalSource {
  name: string;
  url: string;
  description: string;
}

export interface CatalogEntry {
  id: string;
  title: string;
  composer: string;
  category: string;
  difficulty: number;
  difficultyLabel: string;
  key: string;
  timeSignature: string;
  tempo: number;
  description: string;
  file: string;
  license: string;
  source: string;
  tags: string[];
  measures: number;
  noteCount: number;
  rhNoteCount: number;
  lhNoteCount: number;
  minMidi: number;
  maxMidi: number;
  durationSec: number;
  hands: 'both' | 'right' | 'left';
  isImported?: boolean;
  importedAt?: number;
}

export interface CatalogData {
  version: number;
  title: string;
  count: number;
  externalSources: ExternalSource[];
  scores: CatalogEntry[];
}

export interface ExpectedNote {
  /** MIDI pitch number (21-108) */
  midi: number;
  /** MusicXML staff index (1 = treble/RH usually, 2 = bass/LH usually) */
  staff: number;
  /** Optional unique id for linking back to OSMD graphical notehead */
  id: string;
}

export interface NoteEvent {
  midi: number;
  velocity: number;
  source: InputMode;
  confidence?: number;
  timestamp: number;
}

export interface StepFeedback {
  status: 'idle' | 'correct' | 'wrong' | 'partial';
  matchedMidis: number[];
  /** Physical MIDI pitches already used to match notes in this step (prevents same key satisfying octave chords in octave-free mode). */
  matchedInputMidis?: number[];
  wrongMidis: number[];
  expectedMidis: number[];
  lastPlayedMidi: number | null;
}

export interface PracticeStats {
  totalSteps: number;
  completedSteps: number;
  correctHits: number;
  wrongHits: number;
  streak: number;
  bestStreak: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface ScoreProgressRecord {
  scoreId: string;
  bestAccuracy: number;
  completions: number;
  lastPracticedAt: number;
}

export interface ConnectionStatus {
  midiSupported: boolean;
  midiConnected: boolean;
  midiDevices: string[];
  midiError: string | null;
  micSupported: boolean;
  micActive: boolean;
  micLevel: number;
  micNoiseFloor: number;
  micLastHeardMidi: number | null;
  micEngine: 'worklet' | 'processor' | null;
  micError: string | null;
  isIOS: boolean;
  isStandalone: boolean;
}
