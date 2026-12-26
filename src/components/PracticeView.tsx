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
  modalOpen: boolean;
  registerNoteListener: (fn: ((evt: NoteEvent) => void) | null) => void;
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
  staff: number;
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
  modalOpen,
  registerNoteListener,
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
  const wrongTimerRef = useRef<number | null>(null);
  const loadingRef = useRef(true);
  const isFinishedRef = useRef(false);
  const isPlayingExampleRef = useRef(false);
  const handModeRef = useRef<HandMode>('both');
  const hasGrandStaffRef = useRef(entry.hands === 'both');
  const allowAnyOctaveRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1.05);
  const [handMode, setHandMode] = useState<HandMode>('both');
  const [hasGrandStaff, setHasGrandStaff] = useState(entry.hands === 'both');
  const [scoreRange, setScoreRange] = useState<{ min: number; max: number }>({
    min: entry.minMidi,
    max: entry.maxMidi,
  });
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
  loadingRef.current = loading;
  isFinishedRef.current = isFinished;
  isPlayingExampleRef.current = isPlayingExample;
  handModeRef.current = handMode;
  hasGrandStaffRef.current = hasGrandStaff;
  allowAnyOctaveRef.current = allowAnyOctave;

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
        const tie = (sn as unknown as { NoteTie?: { StartNote?: Note } }).NoteTie;
        if (tie && tie.StartNote && tie.StartNote !== sn) continue;

        const staffIndex = (sn.ParentStaff?.idInMusicSheet ?? 0) + 1;
        if (grand && mode === 'right' && staffIndex !== 1) continue;
        if (grand && mode === 'left' && staffIndex !== 2) continue;

        // Read sounding pitch (immune to 8va/8vb visual octave-shift rewriting of sn.halfTone)
        const baseHalfTone = sn.Pitch?.getHalfTone() ?? sn.halfTone;
        const transposeOffset = osmd.Sheet?.Transpose ?? 0;
        const midi = osmdFundamentalToMidi(baseHalfTone + transposeOffset);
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
          const nextFb = createInitialFeedback(midis);
          // Sync ref IMMEDIATELY so simultaneous double notes on the next step evaluate cleanly
          feedbackRef.current = nextFb;
          setFeedback(nextFb);
          onExpectedMidisChange(midis);
          scrollCursorIntoView(osmd);
          return true;
        }
        osmd.cursor.next();
      }
      activeStepNotesRef.current = [];
      feedbackRef.current = createInitialFeedback([]);
      onExpectedMidisChange([]);
      return false;
    },
    [onExpectedMidisChange, readCurrentCursorNotes, scrollCursorIntoView],
  );

  const resetPractice = useCallback(
    (modeOverride?: HandMode) => {
      const osmd = osmdRef.current;
      if (!osmd || loadingRef.current || loadError) return;
      synthPlayer.stopSequence();
      setIsPlayingExample(false);
      onPauseMicForPlayback(false);

      const mode = modeOverride ?? handMode;
      setIsFinished(false);
      setFlashWrong(null);

      osmd.zoom = zoom;
      osmd.render();
      osmd.cursor.reset();
      osmd.cursor.show();
      // Only expose osmdRef once load() and initial render() have succeeded
      osmdRef.current = osmd;

      const totalSteps = countPlayableSteps(osmd, mode, hasGrandStaff);
      const freshStats = createInitialStats(totalSteps);
      statsRef.current = freshStats;
      setStats(freshStats);

      const hasStep = advanceToPlayableStep(osmd, mode, hasGrandStaff);
      if (!hasStep) {
        isFinishedRef.current = true;
        setIsFinished(true);
      }
    },
    [advanceToPlayableStep, countPlayableSteps, handMode, hasGrandStaff, loadError, onPauseMicForPlayback, zoom],
  );

  useEffect(() => {
    let cancelled = false;
    // Synchronously lock out incoming MIDI/mic events during score transition
    loadingRef.current = true;
    isFinishedRef.current = false;
    isPlayingExampleRef.current = false;
    activeStepNotesRef.current = [];
    stepHadErrorRef.current = false;
    setLoading(true);
    setLoadError(null);
    setIsFinished(false);
    setFlashWrong(null);
    setScoreRange({ min: entry.minMidi, max: entry.maxMidi });
    synthPlayer.stopSequence();
    setIsPlayingExample(false);

    let localOsmd: OpenSheetMusicDisplay | null = null;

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
      localOsmd = osmd;
      osmdRef.current = null;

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

      if (!osmd.Sheet?.SourceMeasures || osmd.Sheet.SourceMeasures.length === 0) {
        throw new Error('La partitura no contiene compases reproducibles.');
      }

      const staffCount = osmd.Sheet.Staves.length;
      const grand = staffCount >= 2;
      hasGrandStaffRef.current = grand;
      handModeRef.current = 'both';
      setHasGrandStaff(grand);
      setHandMode('both');

      osmd.zoom = zoom;
      osmd.render();
      osmd.cursor.reset();
      osmd.cursor.show();
      // Only expose osmdRef once load() and initial render() have succeeded
      osmdRef.current = osmd;

      // Compute exact MIDI range from the loaded sheet so imported MXL/MusicXML scores fit PianoKeyboard
      let minM = Infinity;
      let maxM = -Infinity;
      let totalSteps = 0;
      while (!osmd.cursor.Iterator.EndReached) {
        const notes = readCurrentCursorNotes(osmd, 'both', grand);
        if (notes.length > 0) {
          totalSteps += 1;
          for (const n of notes) {
            if (n.midi < minM) minM = n.midi;
            if (n.midi > maxM) maxM = n.midi;
          }
        }
        osmd.cursor.next();
      }
      osmd.cursor.reset();
      if (Number.isFinite(minM) && Number.isFinite(maxM)) {
        setScoreRange({ min: minM, max: maxM });
      }

      const freshStats = createInitialStats(totalSteps);
      statsRef.current = freshStats;
      setStats(freshStats);

      const hasStep = advanceToPlayableStep(osmd, 'both', grand);
      if (!hasStep) {
        throw new Error('Esta partitura solo contiene silencios o no tiene notas legibles.');
      }
      loadingRef.current = false;
      setLoading(false);
    };

    loadScore().catch((err) => {
      if (!cancelled) {
        if (localOsmd) localOsmd.AutoResizeEnabled = false;
        osmdRef.current = null;
        setLoadError(err instanceof Error ? err.message : 'Error al abrir la partitura.');
        loadingRef.current = false;
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      if (localOsmd) {
        localOsmd.AutoResizeEnabled = false;
      }
      osmdRef.current = null;
      synthPlayer.stopSequence();
      onPauseMicForPlayback(false);
      onExpectedMidisChange([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  const handleZoom = (delta: number) => {
    const osmd = osmdRef.current;
    if (!osmd || loading || loadError || isPlayingExample) return;
    const next = Math.max(0.65, Math.min(1.65, Number((zoom + delta).toFixed(2))));
    setZoom(next);
    osmd.zoom = next;
    osmd.render();
    osmd.cursor.show();
    const activeNotes = readCurrentCursorNotes(osmd, handMode, hasGrandStaff);
    activeStepNotesRef.current = activeNotes;
    const matched = feedbackRef.current.matchedMidis;
    activeNotes.forEach((n) => {
      if (matched.includes(n.midi)) colorGraphicalNote(n.gNote, '#059669');
      else if (stepHadErrorRef.current) colorGraphicalNote(n.gNote, '#e11d48');
      else colorGraphicalNote(n.gNote, '#0284c7');
    });
    scrollCursorIntoView(osmd);
  };

  const handleChangeHand = (nextMode: HandMode) => {
    setHandMode(nextMode);
    resetPractice(nextMode);
  };

  // Clean up wrong-note flash timer strictly on unmount (not on every parent re-render)
  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
    };
  }, []);

  // Register synchronous note listener so simultaneous chords / double notes NEVER get dropped by React batching
  useEffect(() => {
    const handleIncomingNote = (evt: NoteEvent) => {
      if (loadingRef.current || isFinishedRef.current || isPlayingExampleRef.current) return;
      const osmd = osmdRef.current;
      const activeNotes = activeStepNotesRef.current;
      if (!osmd || activeNotes.length === 0) return;

      const expectedMidis = [...new Set(activeNotes.map((n) => n.midi))].sort((a, b) => a - b);
      const result = evaluatePlayedNote(
        evt.midi,
        expectedMidis,
        feedbackRef.current,
        statsRef.current,
        { allowAnyOctave: allowAnyOctaveRef.current },
      );

      // Update refs synchronously BEFORE React re-renders so the 2nd note of a chord sees the 1st!
      feedbackRef.current = result.feedback;
      statsRef.current = result.stats;
      setFeedback(result.feedback);
      setStats(result.stats);

      if (result.feedback.status === 'wrong') {
        stepHadErrorRef.current = true;
        setFlashWrong(evt.midi);
        setShakeKey((k) => k + 1);
        activeNotes.forEach((n) => {
          if (!result.feedback.matchedMidis.includes(n.midi)) {
            colorGraphicalNote(n.gNote, '#e11d48');
          }
        });
        if (evt.source !== 'mic') {
          synthPlayer.playSoftErrorCue();
        }
        if (wrongTimerRef.current !== null) {
          window.clearTimeout(wrongTimerRef.current);
        }
        wrongTimerRef.current = window.setTimeout(() => {
          setFlashWrong((prev) => (prev === evt.midi ? null : prev));
        }, 950);
        return;
      }

      activeNotes.forEach((n) => {
        if (result.feedback.matchedMidis.includes(n.midi)) {
          colorGraphicalNote(n.gNote, '#059669');
        }
      });

      if (result.stepCompleted) {
        setFlashWrong(null);
        osmd.cursor.next();
        const hasMore = advanceToPlayableStep(osmd, handModeRef.current, hasGrandStaffRef.current);
        if (!hasMore) {
          const finalStats = { ...result.stats, finishedAt: Date.now() };
          statsRef.current = finalStats;
          isFinishedRef.current = true;
          setStats(finalStats);
          setIsFinished(true);
          const acc = computeAccuracy(finalStats);
          void recordCompletion(entry.id, acc).then(() => onProgressSaved());
        }
      }
    };

    registerNoteListener(handleIncomingNote);
    return () => {
      registerNoteListener(null);
    };
  }, [advanceToPlayableStep, entry.id, onProgressSaved, registerNoteListener]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const midi = PC_KEY_TO_MIDI[e.key.toLowerCase()];
      if (midi !== undefined) onPressTouchNote(midi);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const midi = PC_KEY_TO_MIDI[e.key.toLowerCase()];
      if (midi !== undefined) onReleaseTouchNote(midi);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [modalOpen, onPressTouchNote, onReleaseTouchNote]);

  const toggleExamplePlayback = () => {
    const osmd = osmdRef.current;
    if (!osmd || loadingRef.current || loadError) return;

    if (isPlayingExample) {
      synthPlayer.stopSequence();
      isPlayingExampleRef.current = false;
      setIsPlayingExample(false);
      onPauseMicForPlayback(false);
      resetPractice();
      return;
    }

    synthPlayer.unlock();
    onPauseMicForPlayback(true);
    isPlayingExampleRef.current = true;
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
        const rv = n.Length?.RealValue ?? 0;
        return rv > 0 ? Math.min(acc, rv) : acc;
      }, Infinity);
      const effectiveLen = Number.isFinite(minLen) ? minLen : 0.25;
      const durSec = Math.max(0.14, effectiveLen * 4 * secPerQuarter);
      if (stepNotes.length > 0) {
        events.push({
          timeSec: tSec,
          midis: [...new Set(stepNotes.map((n) => n.midi))],
          durationSec: Math.min(2.6, durSec * 0.92),
        });
      }
      tSec += durSec;
      osmd.cursor.next();
    }
    osmd.cursor.reset();
    osmd.cursor.show();

    if (events.length === 0) {
      isPlayingExampleRef.current = false;
      setIsPlayingExample(false);
      onPauseMicForPlayback(false);
      return;
    }

    synthPlayer.scheduleSequence(
      events,
      (idx) => {
        if (!osmdRef.current) return;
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
      ? 'bg-rose-50 border-rose-300 text-rose-800 animate-shake-soft shadow-xs'
      : feedback.status === 'correct'
        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-xs'
        : 'bg-sky-50 border-sky-200 text-sky-900 shadow-xs';

  return (
    <div
      className="studio-bg flex h-full flex-col"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingLeft: 'var(--safe-left)',
        paddingRight: 'var(--safe-right)',
      }}
    >
      {/* Clean White Studio Music-Stand Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-3 py-2 shadow-xs backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              synthPlayer.stopSequence();
              onPauseMicForPlayback(false);
              onBack();
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100"
            aria-label="Volver a la biblioteca"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
              {entry.title}
            </h1>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {entry.composer} · {entry.key} · {progressPct}%
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasGrandStaff && (
            <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
              {(['both', 'right', 'left'] as HandMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={loading || Boolean(loadError)}
                  onClick={() => handleChangeHand(m)}
                  className={`rounded-lg px-2.5 py-1.5 transition-all disabled:opacity-40 ${
                    handMode === m
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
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
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50"
            title="Cambiar entre Do-Re-Mi y C-D-E"
          >
            {notation === 'solfege' ? 'Do·Re·Mi' : 'C·D·E'}
          </button>

          <button
            type="button"
            onClick={() => setAllowAnyOctave((v) => !v)}
            className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
              allowAnyOctave
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title="Permite acertar la nota en cualquier octava"
          >
            {allowAnyOctave ? 'Octava libre' : 'Octava exacta'}
          </button>

          <button
            type="button"
            onClick={toggleExamplePlayback}
            disabled={loading || Boolean(loadError)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold shadow-xs transition-colors disabled:opacity-40 ${
              isPlayingExample
                ? 'bg-amber-500 text-white hover:bg-amber-600'
                : 'bg-indigo-500 text-white hover:bg-indigo-600'
            }`}
          >
            {isPlayingExample ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            <span>{isPlayingExample ? 'Parar' : 'Escuchar'}</span>
          </button>

          <button
            type="button"
            disabled={loading || Boolean(loadError)}
            onClick={() => resetPractice()}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50 disabled:opacity-40"
            aria-label="Reiniciar canción"
            title="Reiniciar"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              disabled={loading || Boolean(loadError)}
              onClick={() => handleZoom(-0.1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50 disabled:opacity-40"
              aria-label="Alejar partitura"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={loading || Boolean(loadError)}
              onClick={() => handleZoom(0.1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50 disabled:opacity-40"
              aria-label="Acercar partitura"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenConnect}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
              connection.midiConnected || connection.micActive
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-sky-300 bg-sky-500 text-white hover:bg-sky-600'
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

      {/* Progress Hairline */}
      <div className="h-1.5 w-full bg-slate-200/80">
        <div
          className="h-full rounded-r-full bg-gradient-to-r from-sky-500 via-teal-400 to-emerald-400 transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Live Encouraging Feedback Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div
          key={`${shakeKey}-${feedback.status}`}
          className={`flex items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-xs font-bold sm:text-sm ${statusTone}`}
        >
          {feedback.status === 'wrong' && flashWrong !== null ? (
            <>
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span>
                ¡Ups! Tocaste <strong>{formatMidiNote(flashWrong, notation, true)}</strong> — toca{' '}
                <strong>{expectedLabels}</strong>
              </span>
            </>
          ) : feedback.status === 'correct' ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>¡Muy bien, Camy! Ahora: {expectedLabels}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-sky-500" />
              <span>
                Toca: <strong className="text-slate-900">{expectedLabels}</strong>
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {connection.micActive && (
            <button
              type="button"
              onClick={onOpenConnect}
              className="flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 shadow-xs"
              title="Ajustar micrófono"
            >
              <Mic className="h-3.5 w-3.5 text-indigo-500" />
              <div className="h-2 w-12 overflow-hidden rounded-full bg-indigo-200/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-75"
                  style={{ width: `${Math.round(connection.micLevel * 100)}%` }}
                />
              </div>
              <span className="hidden sm:inline">
                {connection.micLastHeardMidi !== null
                  ? `Oído: ${formatMidiNote(connection.micLastHeardMidi, notation, true)}`
                  : 'Escuchando'}
              </span>
            </button>
          )}
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/85 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-xs">
          <span>
            Aciertos: <strong className="text-emerald-600">{stats.correctHits}</strong>
          </span>
          <span>
            Fallos: <strong className="text-rose-500">{stats.wrongHits}</strong>
          </span>
          <span>
            Precisión: <strong className="text-slate-900">{accuracy}%</strong>
          </span>
          <label className="hidden cursor-pointer items-center gap-1.5 border-l border-slate-200 pl-3 sm:inline-flex">
            <input
              type="checkbox"
              checked={showKeyNames}
              onChange={(e) => setShowKeyNames(e.target.checked)}
              className="accent-sky-500"
            />
            <span>Teclas</span>
          </label>
          </div>
        </div>
      </div>

      {/* Main Warm-Paper Sheet Music Frame */}
      <div
        ref={scrollRef}
        className="score-scroll relative mx-2.5 mb-2 flex-1 overflow-auto rounded-3xl border border-slate-200/90 bg-[#fffdf8] shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:mx-4"
      >
        {loading && (
          <div className="flex h-full items-center justify-center p-8 text-slate-500">
            <div className="text-center">
              <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-sky-500 border-t-transparent" />
              <p className="text-sm font-semibold">Preparando la partitura…</p>
            </div>
          </div>
        )}

        {loadError && (
          <div className="flex h-full items-center justify-center p-8 text-center">
            <div className="max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
              <p className="font-bold">No se pudo abrir esta partitura</p>
              <p className="mt-1 text-sm">{loadError}</p>
              <button
                type="button"
                onClick={onBack}
                className="mt-4 rounded-xl bg-rose-500 px-4 py-2 text-sm font-bold text-white"
              >
                Volver a la biblioteca
              </button>
            </div>
          </div>
        )}

        <div
          ref={containerRef}
          className="osmd-container min-h-[260px] w-full px-2 py-3 sm:px-5"
        />

        {/* Fresh Celebration Overlay */}
        {isFinished && !loading && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Canción completada"
          >
            <div className="w-full max-w-sm rounded-3xl border border-white bg-white p-6 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-emerald-400 text-white shadow-lg shadow-emerald-200">
                <Trophy className="h-9 w-9" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                ¡Bravo, Camy!
              </h2>
              <p className="mt-0.5 text-sm font-medium text-slate-500">
                Completaste <strong>{entry.title}</strong>
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center ring-1 ring-slate-100">
                <div>
                  <p className="text-lg font-extrabold text-emerald-600">{accuracy}%</p>
                  <p className="text-[11px] font-medium text-slate-500">Precisión</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-rose-500">{stats.wrongHits}</p>
                  <p className="text-[11px] font-medium text-slate-500">Fallos</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-sky-600">{stats.bestStreak}</p>
                  <p className="text-[11px] font-medium text-slate-500">Racha máx.</p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                {nextEntry && (
                  <button
                    type="button"
                    onClick={() => onSelectScore(nextEntry)}
                    className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3 text-sm font-bold text-white shadow-md shadow-emerald-200 hover:from-emerald-600 hover:to-teal-600"
                  >
                    Siguiente: {nextEntry.title}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetPractice()}
                  className="w-full rounded-2xl bg-sky-500 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
                >
                  Tocar otra vez
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Volver a la biblioteca
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tactile 3D Interactive Piano Keyboard */}
      <PianoKeyboard
        minMidi={scoreRange.min}
        maxMidi={scoreRange.max}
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
