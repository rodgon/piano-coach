import {
  ArrowLeft,
  Bluetooth,
  CheckCircle2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { OpenSheetMusicDisplay, type GraphicalNote, type Note } from 'opensheetmusicdisplay';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getImportedScoreData, recordCompletion } from '../services/scoreStorage';
import { synthPlayer } from '../services/synthPlayer';
import type {
  CatalogEntry,
  ConnectionStatus,
  HandMode,
  NoteEvent,
  PitchNotation,
  PracticeStats,
  StepFeedback,
} from '../types/music';
import { formatMidiList, formatMidiNote, osmdFundamentalToMidi, PC_KEY_TO_MIDI } from '../utils/noteNames';
import {
  computeAccuracy,
  createInitialFeedback,
  createInitialStats,
  evaluatePlayedNote,
} from '../utils/practiceEngine';
import { PianoKeyboard } from './PianoKeyboard';

interface PracticeViewProps {
  entry: CatalogEntry;
  nextEntry: CatalogEntry | null;
  connection: ConnectionStatus;
  activeMidis: number[];
  latestNoteEvent: NoteEvent | null;
  notation: PitchNotation;
  onToggleNotation: () => void;
  onBack: () => void;
  onOpenConnect: () => void;
  onSelectScore: (entry: CatalogEntry) => void;
  onExpectedMidisChange: (midis: number[]) => void;
  onPauseMicForPlayback: (paused: boolean) => void;
  onPressTouchNote: (midi: number) => void;
  onReleaseTouchNote: (midi: number) => void;
  onProgressSaved: () => void;
}

interface ActiveStepNote {
  midi: number;
  staff: number; // 1-indexed (1 = treble/RH, 2 = bass/LH)
  gNote: GraphicalNote;
}

const COLOR_OPTIONS = {
  applyToNoteheads: true,
  applyToStem: false,
  applyToBeams: false,
  applyToFlag: false,
  applyToModifiers: false,
  applyToLedgerLines: false,
};

function colorGraphicalNote(gn: GraphicalNote, color: string): void {
  try {
    gn.setColor(color, COLOR_OPTIONS);
  } catch {
    // Graceful no-op if a notehead SVG element isn't rendered
  }
}

export function PracticeView({
  entry,
  nextEntry,
  connection,
  activeMidis,
  latestNoteEvent,
  notation,
  onToggleNotation,
  onBack,
  onOpenConnect,
  onSelectScore,
  onExpectedMidisChange,
  onPauseMicForPlayback,
  onPressTouchNote,
  onReleaseTouchNote,
  onProgressSaved,
}: PracticeViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const osmdRef = useRef<OpenSheetMusicDisplay | null>(null);
  const activeStepNotesRef = useRef<ActiveStepNote[]>([]);
  const stepHadErrorRef = useRef(false);
  const lastEventIdRef = useRef<number>(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1.05);
  const [handMode, setHandMode] = useState<HandMode>('both');
  const [hasGrandStaff, setHasGrandStaff] = useState(entry.hands === 'both');
  const [showKeyNames, setShowKeyNames] = useState(true);
  const [allowAnyOctave, setAllowAnyOctave] = useState(false);
  const [isPlayingExample, setIsPlayingExample] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const [feedback, setFeedback] = useState<StepFeedback>(() => createInitialFeedback([]));
  const [stats, setStats] = useState<PracticeStats>(() => createInitialStats(0));
  const [flashWrong, setFlashWrong] = useState<number | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const feedbackRef = useRef(feedback);
  const statsRef = useRef(stats);
  feedbackRef.current = feedback;
  statsRef.current = stats;

  // Keep iPad screen awake while practicing
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    if ('wakeLock' in navigator) {
      navigator.wakeLock
        .request('screen')
        .then((s) => {
          lock = s;
        })
        .catch(() => {});
    }
    return () => {
      void lock?.release().catch(() => {});
    };
  }, []);

  const readCurrentCursorNotes = useCallback(
    (osmd: OpenSheetMusicDisplay, mode: HandMode, grand: boolean): ActiveStepNote[] => {
      const gNotes = osmd.cursor.GNotesUnderCursor() ?? [];
      const result: ActiveStepNote[] = [];
      for (const gn of gNotes) {
        const sn: Note | undefined = gn.sourceNote;
        if (!sn || sn.isRest()) continue;
        // Skip tied continuation notes so the player doesn't have to re-strike a tied note
        const tie = (sn as unknown as { NoteTie?: { StartNote?: Note } }).NoteTie;
        if (tie && tie.StartNote && tie.StartNote !== sn) continue;

        const staffIndex = (sn.ParentStaff?.idInMusicSheet ?? 0) + 1;
        if (grand && mode === 'right' && staffIndex !== 1) continue;
        if (grand && mode === 'left' && staffIndex !== 2) continue;

        const midi = osmdFundamentalToMidi(sn.halfTone);
        result.push({ midi, staff: staffIndex, gNote: gn });
      }
      return result;
    },
    [],
  );

  const scrollCursorIntoView = useCallback((osmd: OpenSheetMusicDisplay) => {
    const scroller = scrollRef.current;
    const cursorEl = osmd.cursor.cursorElement as HTMLElement | undefined;
    if (!scroller || !cursorEl) return;
    const top = cursorEl.offsetTop;
    const viewTop = scroller.scrollTop;
    const viewHeight = scroller.clientHeight;
    if (top < viewTop + 40 || top > viewTop + viewHeight - 110) {
      scroller.scrollTo({ top: Math.max(0, top - 70), behavior: 'smooth' });
    }
  }, []);

  const countPlayableSteps = useCallback(
    (osmd: OpenSheetMusicDisplay, mode: HandMode, grand: boolean): number => {
      let count = 0;
      osmd.cursor.reset();
      while (!osmd.cursor.Iterator.EndReached) {
        const notes = readCurrentCursorNotes(osmd, mode, grand);
        if (notes.length > 0) count++;
        osmd.cursor.next();
      }
      osmd.cursor.reset();
      return count;
    },
    [readCurrentCursorNotes],
  );

  const advanceToPlayableStep = useCallback(
    (osmd: OpenSheetMusicDisplay, mode: HandMode, grand: boolean): boolean => {
      while (!osmd.cursor.Iterator.EndReached) {
        const notes = readCurrentCursorNotes(osmd, mode, grand);
        if (notes.length > 0) {
          activeStepNotesRef.current = notes;
          stepHadErrorRef.current = false;
          notes.forEach((n) => colorGraphicalNote(n.gNote, '#0284c7'));
          const midis = [...new Set(notes.map((n) => n.midi))].sort((a, b) => a - b);
          setFeedback(createInitialFeedback(midis));
          onExpectedMidisChange(midis);
          scrollCursorIntoView(osmd);
          return true;
        }
        osmd.cursor.next();
      }
      activeStepNotesRef.current = [];
      onExpectedMidisChange([]);
      return false;
    },
    [onExpectedMidisChange, readCurrentCursorNotes, scrollCursorIntoView],
  );

  const resetPractice = useCallback(
    (modeOverride?: HandMode) => {
      const osmd = osmdRef.current;
      if (!osmd) return;
      synthPlayer.stopSequence();
      setIsPlayingExample(false);
      onPauseMicForPlayback(false);

      const mode = modeOverride ?? handMode;
      setIsFinished(false);
      setFlashWrong(null);

      // Re-render cleanly so all SVG noteheads revert to black ink
      osmd.zoom = zoom;
      osmd.render();
      osmd.cursor.reset();
      osmd.cursor.show();

      const totalSteps = countPlayableSteps(osmd, mode, hasGrandStaff);
      setStats(createInitialStats(totalSteps));

      const hasStep = advanceToPlayableStep(osmd, mode, hasGrandStaff);
      if (!hasStep) {
        setIsFinished(true);
      }
    },
    [advanceToPlayableStep, countPlayableSteps, handMode, hasGrandStaff, onPauseMicForPlayback, zoom],
  );

  // Load MusicXML / MXL into OSMD
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setIsFinished(false);
    synthPlayer.stopSequence();
    setIsPlayingExample(false);

    const loadScore = async () => {
      const container = containerRef.current;
      if (!container) return;
      container.innerHTML = '';

      const osmd = new OpenSheetMusicDisplay(container, {
        autoResize: true,
        backend: 'svg',
        drawTitle: true,
        drawSubtitle: false,
        drawComposer: true,
        drawPartNames: false,
        drawMeasureNumbers: true,
        drawingParameters: 'compacttight',
        followCursor: false,
        cursorsOptions: [
          {
            type: 0,
            color: '#0ea5e9',
            alpha: 0.35,
            follow: false,
          },
        ],
      });
      osmdRef.current = osmd;

      let data: string | Blob | ArrayBuffer;
      if (entry.isImported) {
        const stored = await getImportedScoreData(entry.id);
        if (!stored) throw new Error('No se encontró la partitura importada en este dispositivo.');
        data =
          stored.format === 'mxl'
            ? new Blob([stored.content as ArrayBuffer], { type: 'application/vnd.recordare.musicxml' })
            : (stored.content as string);
      } else {
        const res = await fetch(entry.file);
        if (!res.ok) throw new Error(`No se pudo cargar ${entry.title}.`);
        data = await res.text();
      }

      if (cancelled) return;
      await osmd.load(data);
      if (cancelled) return;

      const staffCount = osmd.Sheet.Staves.length;
      const grand = staffCount >= 2;
      setHasGrandStaff(grand);
      setHandMode('both');

      osmd.zoom = zoom;
      osmd.render();
      osmd.cursor.reset();
      osmd.cursor.show();

      const totalSteps = countPlayableSteps(osmd, 'both', grand);
      setStats(createInitialStats(totalSteps));
      advanceToPlayableStep(osmd, 'both', grand);
      setLoading(false);
    };

    loadScore().catch((err) => {
      if (!cancelled) {
        setLoadError(err instanceof Error ? err.message : 'Error al abrir la partitura.');
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      synthPlayer.stopSequence();
      onPauseMicForPlayback(false);
      onExpectedMidisChange([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  // Apply zoom smoothly without losing song
  const handleZoom = (delta: number) => {
    const next = Math.max(0.65, Math.min(1.65, Number((zoom + delta).toFixed(2))));
    setZoom(next);
    const osmd = osmdRef.current;
    if (osmd && !loading) {
      osmd.zoom = next;
      osmd.render();
      osmd.cursor.show();
      const activeNotes = readCurrentCursorNotes(osmd, handMode, hasGrandStaff);
      activeStepNotesRef.current = activeNotes;
      activeNotes.forEach((n) => colorGraphicalNote(n.gNote, stepHadErrorRef.current ? '#ef4444' : '#0284c7'));
    }
  };

  const handleChangeHand = (nextMode: HandMode) => {
    setHandMode(nextMode);
    resetPractice(nextMode);
  };

  // Evaluate incoming note events from Web MIDI, Microphone, or virtual keyboard
  useEffect(() => {
    if (!latestNoteEvent || loading || isFinished || isPlayingExample) return;
    if (latestNoteEvent.timestamp === lastEventIdRef.current) return;
    lastEventIdRef.current = latestNoteEvent.timestamp;

    const osmd = osmdRef.current;
    const activeNotes = activeStepNotesRef.current;
    if (!osmd || activeNotes.length === 0) return;

    const expectedMidis = [...new Set(activeNotes.map((n) => n.midi))].sort((a, b) => a - b);
    const result = evaluatePlayedNote(
      latestNoteEvent.midi,
      expectedMidis,
      feedbackRef.current,
      statsRef.current,
      { allowAnyOctave },
    );

    setFeedback(result.feedback);
    setStats(result.stats);

    if (result.feedback.status === 'wrong') {
      stepHadErrorRef.current = true;
      setFlashWrong(latestNoteEvent.midi);
      setShakeKey((k) => k + 1);
      // Paint expected noteheads RED right on the sheet music!
      activeNotes.forEach((n) => {
        if (!result.feedback.matchedMidis.includes(n.midi)) {
          colorGraphicalNote(n.gNote, '#ef4444');
        }
      });
      if (latestNoteEvent.source !== 'mic') {
        synthPlayer.playSoftErrorCue();
      }
      window.setTimeout(() => {
        setFlashWrong((prev) => (prev === latestNoteEvent.midi ? null : prev));
      }, 900);
      return;
    }

    // Correct / partial hit -> color matched noteheads green immediately
    activeNotes.forEach((n) => {
      if (result.feedback.matchedMidis.includes(n.midi)) {
        colorGraphicalNote(n.gNote, '#16a34a');
      }
    });

    if (result.stepCompleted) {
      setFlashWrong(null);
      osmd.cursor.next();
      const hasMore = advanceToPlayableStep(osmd, handMode, hasGrandStaff);
      if (!hasMore) {
        const finalStats = { ...result.stats, finishedAt: Date.now() };
        setStats(finalStats);
        setIsFinished(true);
        const acc = computeAccuracy(finalStats);
        void recordCompletion(entry.id, acc).then(() => onProgressSaved());
      }
    }
  }, [
    advanceToPlayableStep,
    allowAnyOctave,
    entry.id,
    handMode,
    hasGrandStaff,
    isFinished,
    isPlayingExample,
    latestNoteEvent,
    loading,
    onProgressSaved,
  ]);

  // Desktop keyboard shortcuts for testing without a piano
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const midi = PC_KEY_TO_MIDI[e.key.toLowerCase()];
      if (midi !== undefined) {
        onPressTouchNote(midi);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const midi = PC_KEY_TO_MIDI[e.key.toLowerCase()];
      if (midi !== undefined) {
        onReleaseTouchNote(midi);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onPressTouchNote, onReleaseTouchNote]);

  // Example playback ("Escuchar ejemplo") — pauses mic automatically to prevent echo
  const toggleExamplePlayback = () => {
    const osmd = osmdRef.current;
    if (!osmd) return;

    if (isPlayingExample) {
      synthPlayer.stopSequence();
      setIsPlayingExample(false);
      onPauseMicForPlayback(false);
      resetPractice();
      return;
    }

    synthPlayer.unlock();
    onPauseMicForPlayback(true);
    setIsPlayingExample(true);

    const events: Array<{ timeSec: number; midis: number[]; durationSec: number }> = [];
    const bpm = entry.tempo || 88;
    const secPerQuarter = 60 / bpm;

    osmd.cursor.reset();
    let tSec = 0.2;
    while (!osmd.cursor.Iterator.EndReached) {
      const stepNotes = readCurrentCursorNotes(osmd, handMode, hasGrandStaff);
      const allUnder = osmd.cursor.NotesUnderCursor() ?? [];
      const minLen = allUnder.reduce((acc, n) => {
        const rv = n.Length?.RealValue ?? 0.25;
        return rv > 0 ? Math.min(acc, rv) : acc;
      }, 0.25);
      // RealValue is fraction of a whole note -> *4 gives quarter beats
      const durSec = Math.max(0.14, minLen * 4 * secPerQuarter);
      if (stepNotes.length > 0) {
        events.push({
          timeSec: tSec,
          midis: [...new Set(stepNotes.map((n) => n.midi))],
          durationSec: Math.min(1.8, durSec * 0.92),
        });
      }
      tSec += durSec;
      osmd.cursor.next();
    }
    osmd.cursor.reset();
    osmd.cursor.show();

    synthPlayer.scheduleSequence(
      events,
      (idx) => {
        if (!osmdRef.current) return;
        // Advance visual cursor to the sounding step
        if (idx > 0) osmdRef.current.cursor.next();
        while (
          !osmdRef.current.cursor.Iterator.EndReached &&
          readCurrentCursorNotes(osmdRef.current, handMode, hasGrandStaff).length === 0
        ) {
          osmdRef.current.cursor.next();
        }
        scrollCursorIntoView(osmdRef.current);
      },
      () => {
        setIsPlayingExample(false);
        onPauseMicForPlayback(false);
        resetPractice();
      },
    );
  };

  const accuracy = computeAccuracy(stats);
  const progressPct =
    stats.totalSteps > 0 ? Math.min(100, Math.round((stats.completedSteps / stats.totalSteps) * 100)) : 0;

  const expectedLabels = useMemo(
    () => (feedback.expectedMidis.length > 0 ? formatMidiList(feedback.expectedMidis, notation, true) : '—'),
    [feedback.expectedMidis, notation],
  );

  const wrongKeysOnKeyboard = useMemo(() => {
    if (flashWrong !== null) return [flashWrong];
    return feedback.wrongMidis;
  }, [feedback.wrongMidis, flashWrong]);

  const statusTone =
    feedback.status === 'wrong'
      ? 'bg-rose-500/20 border-rose-500/60 text-rose-200 animate-shake-soft'
      : feedback.status === 'correct'
        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
        : 'bg-sky-500/15 border-sky-500/40 text-sky-200';

  return (
    <div
      className="flex h-full flex-col bg-slate-950"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingLeft: 'var(--safe-left)',
        paddingRight: 'var(--safe-right)',
      }}
    >
      {/* Top compact music-stand toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              synthPlayer.stopSequence();
              onPauseMicForPlayback(false);
              onBack();
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
            aria-label="Volver a la biblioteca"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-white sm:text-base">{entry.title}</h1>
            <p className="truncate text-[11px] text-slate-400">
              {entry.composer} · {entry.key} · {progressPct}% completado
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasGrandStaff && (
            <div className="flex overflow-hidden rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold">
              {(['both', 'right', 'left'] as HandMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleChangeHand(m)}
                  className={`px-2.5 py-2 transition-colors ${
                    handMode === m ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {m === 'both' ? '2 manos' : m === 'right' ? 'Der.' : 'Izq.'}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleNotation}
            className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            title="Cambiar entre Do-Re-Mi y C-D-E"
          >
            {notation === 'solfege' ? 'Do·Re·Mi' : 'C·D·E'}
          </button>

          <button
            type="button"
            onClick={() => setAllowAnyOctave((v) => !v)}
            className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
              allowAnyOctave
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
            title="Permite acertar la nota en cualquier octava (útil al empezar)"
          >
            {allowAnyOctave ? 'Octava libre' : 'Octava exacta'}
          </button>

          <button
            type="button"
            onClick={toggleExamplePlayback}
            disabled={loading}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              isPlayingExample
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-indigo-500 text-white hover:bg-indigo-400'
            }`}
          >
            {isPlayingExample ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlayingExample ? 'Parar' : 'Escuchar'}</span>
          </button>

          <button
            type="button"
            onClick={() => resetPractice()}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
            aria-label="Reiniciar canción"
            title="Reiniciar"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              onClick={() => handleZoom(-0.1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              aria-label="Alejar partitura"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(0.1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              aria-label="Acercar partitura"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenConnect}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              connection.midiConnected || connection.micActive
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-sky-500/50 bg-sky-500/15 text-sky-200'
            }`}
          >
            {connection.midiConnected ? (
              <>
                <Bluetooth className="h-4 w-4" />
                <span className="hidden sm:inline">MIDI</span>
              </>
            ) : connection.micActive ? (
              <>
                <Mic className="h-4 w-4" />
                <span className="hidden sm:inline">Mic</span>
              </>
            ) : (
              <>
                <Bluetooth className="h-4 w-4" />
                <span>Conectar</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Progress hairline */}
      <div className="h-1 w-full bg-slate-900">
        <div
          className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Live feedback strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 px-3 py-2">
        <div
          key={`${shakeKey}-${feedback.status}`}
          className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold sm:text-sm ${statusTone}`}
        >
          {feedback.status === 'wrong' && flashWrong !== null ? (
            <>
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span>
                ¡Ups! Tocaste <strong>{formatMidiNote(flashWrong, notation, true)}</strong> — toca{' '}
                <strong>{expectedLabels}</strong>
              </span>
            </>
          ) : feedback.status === 'correct' ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>¡Bien! Siguiente: {expectedLabels}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-sky-400" />
              <span>
                Toca: <strong className="text-white">{expectedLabels}</strong>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span>
            Aciertos: <strong className="text-emerald-400">{stats.correctHits}</strong>
          </span>
          <span>
            Fallos: <strong className="text-rose-400">{stats.wrongHits}</strong>
          </span>
          <span>
            Precisión: <strong className="text-white">{accuracy}%</strong>
          </span>
          <label className="hidden cursor-pointer items-center gap-1.5 sm:inline-flex">
            <input
              type="checkbox"
              checked={showKeyNames}
              onChange={(e) => setShowKeyNames(e.target.checked)}
              className="accent-sky-400"
            />
            <span>Teclas</span>
          </label>
        </div>
      </div>

      {/* Main sheet music area */}
      <div
        ref={scrollRef}
        className="score-scroll relative mx-2 mb-1 flex-1 overflow-auto rounded-2xl bg-[#fffdf7] shadow-inner sm:mx-3"
      >
        {loading && (
          <div className="flex h-full items-center justify-center p-8 text-slate-600">
            <div className="text-center">
              <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-sky-500 border-t-transparent" />
              <p className="text-sm font-medium">Cargando partitura…</p>
            </div>
          </div>
        )}

        {loadError && (
          <div className="flex h-full items-center justify-center p-8 text-center">
            <div className="max-w-md rounded-2xl border border-rose-300 bg-rose-50 p-5 text-rose-800">
              <p className="font-bold">No se pudo abrir esta partitura</p>
              <p className="mt-1 text-sm">{loadError}</p>
              <button
                type="button"
                onClick={onBack}
                className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Volver a la biblioteca
              </button>
            </div>
          </div>
        )}

        <div
          ref={containerRef}
          className="osmd-container min-h-[260px] w-full px-2 py-3 sm:px-4"
        />

        {/* Completion overlay */}
        {isFinished && !loading && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl border border-emerald-500/40 bg-slate-900 p-6 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                <Trophy className="h-9 w-9" />
              </div>
              <h2 className="text-2xl font-bold text-white">¡Canción completada!</h2>
              <p className="mt-1 text-sm text-slate-400">{entry.title}</p>

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-slate-800/70 p-3 text-center">
                <div>
                  <p className="text-lg font-bold text-emerald-400">{accuracy}%</p>
                  <p className="text-[11px] text-slate-400">Precisión</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-rose-400">{stats.wrongHits}</p>
                  <p className="text-[11px] text-slate-400">Fallos</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-sky-400">{stats.bestStreak}</p>
                  <p className="text-[11px] text-slate-400">Racha máx.</p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                {nextEntry && (
                  <button
                    type="button"
                    onClick={() => onSelectScore(nextEntry)}
                    className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Siguiente: {nextEntry.title}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetPractice()}
                  className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
                >
                  Tocar otra vez
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="w-full rounded-xl border border-slate-700 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Volver a la biblioteca
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom interactive piano keyboard */}
      <PianoKeyboard
        minMidi={entry.minMidi}
        maxMidi={entry.maxMidi}
        expectedMidis={isPlayingExample ? [] : feedback.expectedMidis}
        matchedMidis={isPlayingExample ? [] : feedback.matchedMidis}
        wrongMidis={isPlayingExample ? [] : wrongKeysOnKeyboard}
        activeMidis={activeMidis}
        showNoteNames={showKeyNames}
        notation={notation}
        onPressNote={onPressTouchNote}
        onReleaseNote={onReleaseTouchNote}
      />
    </div>
  );
}
