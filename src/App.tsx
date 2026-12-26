import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConnectionModal } from './components/ConnectionModal';
import { ImportModal } from './components/ImportModal';
import { LibraryView } from './components/LibraryView';
import { PracticeView } from './components/PracticeView';
import { MicrophonePitchDetector } from './services/input/micDetector';
import { WebMidiInput } from './services/input/webMidi';
import {
  deleteImportedScore,
  listImportedScores,
  loadAllProgress,
  loadFavorites,
  setFavorite,
} from './services/scoreStorage';
import { synthPlayer } from './services/synthPlayer';
import type {
  CatalogData,
  CatalogEntry,
  ConnectionStatus,
  ExternalSource,
  InputMode,
  NoteEvent,
  PitchNotation,
  ScoreProgressRecord,
} from './types/music';

function detectIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export default function App() {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [externalSources, setExternalSources] = useState<ExternalSource[]>([]);
  const [importedScores, setImportedScores] = useState<CatalogEntry[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [progress, setProgress] = useState<Record<string, ScoreProgressRecord>>({});
  const [selectedScore, setSelectedScore] = useState<CatalogEntry | null>(null);

  const [notation, setNotation] = useState<PitchNotation>('solfege');
  const [activeInput, setActiveInput] = useState<InputMode>('touch');
  const [micSensitivity, setMicSensitivity] = useState(0.75);
  const [connectOpen, setConnectOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const [activeMidis, setActiveMidis] = useState<number[]>([]);

  const midiRef = useRef<WebMidiInput | null>(null);
  const micRef = useRef<MicrophonePitchDetector | null>(null);
  const pressedSetRef = useRef<Set<number>>(new Set());
  // Synchronous event bus so simultaneous chords/two-hand notes are NEVER dropped by React state batching
  const noteListenerRef = useRef<((evt: NoteEvent) => void) | null>(null);

  const [connection, setConnection] = useState<ConnectionStatus>(() => ({
    midiSupported: typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function',
    midiConnected: false,
    midiDevices: [],
    midiError: null,
    micSupported:
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof AudioContext !== 'undefined',
    micActive: false,
    micLevel: 0,
    micNoiseFloor: 0.004,
    micLastHeardMidi: null,
    micEngine: null,
    micError: null,
    isIOS: detectIOS(),
    isStandalone: detectStandalone(),
  }));

  const refreshConnectionState = useCallback(() => {
    const midiSnap = midiRef.current?.getSnapshot();
    const micSnap = micRef.current?.getSnapshot();
    setConnection((prev) => ({
      ...prev,
      midiSupported: midiSnap?.supported ?? prev.midiSupported,
      midiConnected: midiSnap?.connected ?? false,
      midiDevices: midiSnap?.devices ?? [],
      midiError: midiSnap?.error ?? null,
      micSupported: micSnap?.supported ?? prev.micSupported,
      micActive: micSnap?.active ?? false,
      micLevel: micSnap?.level ?? 0,
      micNoiseFloor: micSnap?.noiseFloor ?? prev.micNoiseFloor,
      micLastHeardMidi: micSnap?.lastHeardMidi ?? null,
      micEngine: micSnap?.engine ?? null,
      micError: micSnap?.error ?? null,
    }));
  }, []);

  const handleNoteOn = useCallback((evt: NoteEvent) => {
    pressedSetRef.current.add(evt.midi);
    setActiveMidis([...pressedSetRef.current]);
    // Deliver synchronously to PracticeView so rapid/simultaneous chord notes are never lost
    noteListenerRef.current?.({ ...evt, timestamp: performance.now() });
    if (evt.source === 'mic') {
      window.setTimeout(() => {
        pressedSetRef.current.delete(evt.midi);
        setActiveMidis([...pressedSetRef.current]);
      }, 280);
    }
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    pressedSetRef.current.delete(midi);
    setActiveMidis([...pressedSetRef.current]);
  }, []);

  // Initialize input providers
  useEffect(() => {
    const midi = new WebMidiInput({
      onNoteOn: handleNoteOn,
      onNoteOff: handleNoteOff,
      onStatusChange: () => {
        refreshConnectionState();
        if (midi.getSnapshot().connected) {
          setActiveInput('midi');
        }
      },
    });
    const mic = new MicrophonePitchDetector({
      onNoteOn: handleNoteOn,
      onStatusChange: refreshConnectionState,
    });
    midiRef.current = midi;
    micRef.current = mic;
    refreshConnectionState();

    // Auto-connect MIDI silently if browser supports it and user previously authorized
    if (midi.isSupported()) {
      void midi.connect();
    }

    return () => {
      midi.dispose();
      mic.stop();
    };
  }, [handleNoteOn, handleNoteOff, refreshConnectionState]);

  // Load built-in free catalog + IndexedDB data
  const refreshUserStores = useCallback(async () => {
    const [imp, favs, prog] = await Promise.all([
      listImportedScores(),
      loadFavorites(),
      loadAllProgress(),
    ]);
    setImportedScores(imp);
    setFavorites(favs);
    setProgress(prog);
  }, []);

  useEffect(() => {
    fetch('./scores/catalog.json')
      .then((res) => res.json())
      .then((data: CatalogData) => {
        setCatalog(data.scores ?? []);
        setExternalSources(data.externalSources ?? []);
      })
      .catch(() => {});
    void refreshUserStores();
  }, [refreshUserStores]);

  const handleConnectMidi = useCallback(async () => {
    synthPlayer.unlock();
    const snap = await midiRef.current?.connect();
    if (snap?.connected) {
      setActiveInput('midi');
      micRef.current?.stop();
    }
    refreshConnectionState();
  }, [refreshConnectionState]);

  const handleToggleMic = useCallback(async () => {
    synthPlayer.unlock();
    const mic = micRef.current;
    if (!mic) return;
    if (mic.getSnapshot().active) {
      mic.stop();
      setActiveInput(connection.midiConnected ? 'midi' : 'touch');
    } else {
      const snap = await mic.start();
      if (snap.active) {
        setActiveInput('mic');
      }
    }
    refreshConnectionState();
  }, [connection.midiConnected, refreshConnectionState]);

  const handleCalibrateMic = useCallback(() => {
    micRef.current?.calibrateAmbient(900);
  }, []);

  const handleResetMicCalibration = useCallback(() => {
    micRef.current?.resetCalibration();
  }, []);

  const handleChangeMicSensitivity = useCallback((val: number) => {
    setMicSensitivity(val);
    micRef.current?.setSensitivity(val);
  }, []);

  const handleToggleFavorite = useCallback(
    (scoreId: string) => {
      const nextActive = !favorites.has(scoreId);
      setFavorites((prev) => {
        const copy = new Set(prev);
        if (nextActive) copy.add(scoreId);
        else copy.delete(scoreId);
        return copy;
      });
      void setFavorite(scoreId, nextActive);
    },
    [favorites],
  );

  const handleDeleteImported = useCallback(
    (scoreId: string) => {
      void deleteImportedScore(scoreId).then(() => {
        if (selectedScore?.id === scoreId) setSelectedScore(null);
        void refreshUserStores();
      });
    },
    [refreshUserStores, selectedScore?.id],
  );

  const handlePressTouchNote = useCallback(
    (midi: number) => {
      synthPlayer.playNote(midi, 0.45, 0.65);
      handleNoteOn({
        midi,
        velocity: 0.75,
        source: 'touch',
        confidence: 1,
        timestamp: performance.now(),
      });
    },
    [handleNoteOn],
  );

  const allScores = useMemo(() => [...importedScores, ...catalog], [importedScores, catalog]);
  const nextEntry = useMemo(() => {
    if (!selectedScore) return null;
    const idx = allScores.findIndex((s) => s.id === selectedScore.id);
    if (idx === -1 || idx + 1 >= allScores.length) return null;
    return allScores[idx + 1];
  }, [allScores, selectedScore]);

  const registerNoteListener = useCallback((fn: ((evt: NoteEvent) => void) | null) => {
    noteListenerRef.current = fn;
  }, []);

  return (
    <div className="h-full w-full bg-[#f4f6fa] text-slate-900">
      {selectedScore ? (
        <PracticeView
          entry={selectedScore}
          nextEntry={nextEntry}
          connection={connection}
          activeMidis={activeMidis}
          registerNoteListener={registerNoteListener}
          notation={notation}
          onToggleNotation={() => setNotation((n) => (n === 'solfege' ? 'scientific' : 'solfege'))}
          onBack={() => setSelectedScore(null)}
          onOpenConnect={() => setConnectOpen(true)}
          onSelectScore={(entry) => setSelectedScore(entry)}
          onExpectedMidisChange={(midis) => micRef.current?.setExpectedMidis(midis)}
          onPauseMicForPlayback={(paused) => {
            if (micRef.current?.getSnapshot().active || !paused) {
              micRef.current?.setPaused(paused);
            }
          }}
          onPressTouchNote={handlePressTouchNote}
          onReleaseTouchNote={handleNoteOff}
          onProgressSaved={() => void refreshUserStores()}
        />
      ) : (
        <LibraryView
          scores={catalog}
          importedScores={importedScores}
          favorites={favorites}
          progress={progress}
          connection={connection}
          onOpenScore={(entry) => {
            synthPlayer.unlock();
            setSelectedScore(entry);
          }}
          onToggleFavorite={handleToggleFavorite}
          onDeleteImported={handleDeleteImported}
          onOpenConnect={() => setConnectOpen(true)}
          onOpenImport={() => setImportOpen(true)}
        />
      )}

      <ConnectionModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        status={connection}
        activeInput={activeInput}
        micSensitivity={micSensitivity}
        onChangeMicSensitivity={handleChangeMicSensitivity}
        onConnectMidi={() => void handleConnectMidi()}
        onToggleMic={() => void handleToggleMic()}
        onCalibrateMic={handleCalibrateMic}
        onResetMicCalibration={handleResetMicCalibration}
        onSelectTouch={() => setActiveInput('touch')}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        externalSources={externalSources}
        onImported={(entry) => {
          void refreshUserStores();
          setSelectedScore(entry);
        }}
      />
    </div>
  );
}
