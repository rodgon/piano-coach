import type { ExpectedNote, HandMode, PracticeStats, StepFeedback } from '../types/music';
import { midiToPitchClass } from './noteNames';

export interface EvaluationResult {
  feedback: StepFeedback;
  stepCompleted: boolean;
  stats: PracticeStats;
}

export function filterNotesByHand(notes: ExpectedNote[], hand: HandMode, hasGrandStaff: boolean): ExpectedNote[] {
  if (hand === 'both' || !hasGrandStaff) return notes;
  const targetStaff = hand === 'right' ? 1 : 2;
  return notes.filter((n) => n.staff === targetStaff);
}

export function createInitialFeedback(expectedMidis: number[] = []): StepFeedback {
  return {
    status: 'idle',
    matchedMidis: [],
    matchedInputMidis: [],
    wrongMidis: [],
    expectedMidis: uniqueSorted(expectedMidis),
    lastPlayedMidi: null,
  };
}

export function createInitialStats(totalSteps = 0): PracticeStats {
  return {
    totalSteps,
    completedSteps: 0,
    correctHits: 0,
    wrongHits: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: null,
    finishedAt: null,
  };
}

function uniqueSorted(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

export function pitchesMatch(playedMidi: number, expectedMidi: number, allowAnyOctave: boolean): boolean {
  if (allowAnyOctave) {
    return midiToPitchClass(playedMidi) === midiToPitchClass(expectedMidi);
  }
  return playedMidi === expectedMidi;
}

/**
 * Pure Wait-for-me evaluator.
 * - Matches each played MIDI pitch against expected pitches at the current cursor step.
 * - Marks wrong pitches immediately in red without advancing.
 * - Marks matched chord notes in green and advances only once all expected notes at this step are satisfied.
 */
export function evaluatePlayedNote(
  playedMidi: number,
  expectedMidisRaw: number[],
  prevFeedback: StepFeedback,
  prevStats: PracticeStats,
  options: { allowAnyOctave?: boolean; now?: number } = {},
): EvaluationResult {
  const allowAnyOctave = options.allowAnyOctave ?? false;
  const now = options.now ?? Date.now();
  const expectedMidis = uniqueSorted(expectedMidisRaw);

  if (expectedMidis.length === 0) {
    return {
      feedback: prevFeedback,
      stepCompleted: true,
      stats: prevStats,
    };
  }

  const startedAt = prevStats.startedAt ?? now;
  const matchedSet = new Set(prevFeedback.matchedMidis);
  const matchedInputSet = new Set(prevFeedback.matchedInputMidis ?? prevFeedback.matchedMidis);
  const wrongSet = new Set(prevFeedback.wrongMidis);

  // If allowAnyOctave is true, don't let the exact same physical key satisfy two octave-equivalent targets
  const inputAlreadyUsed = allowAnyOctave && matchedInputSet.has(playedMidi);

  // Find an unmatched expected note that matches the played key
  const matchedTarget = inputAlreadyUsed
    ? undefined
    : expectedMidis.find((exp) => !matchedSet.has(exp) && pitchesMatch(playedMidi, exp, allowAnyOctave));
  // Or if it matches an already-matched note in a chord, ignore without penalizing
  const alreadyMatched =
    matchedTarget === undefined &&
    (inputAlreadyUsed ||
      expectedMidis.some((exp) => matchedSet.has(exp) && pitchesMatch(playedMidi, exp, allowAnyOctave)));

  if (matchedTarget !== undefined) {
    matchedSet.add(matchedTarget);
    matchedInputSet.add(playedMidi);
    const newCorrect = prevStats.correctHits + 1;
    const newStreak = prevStats.streak + 1;
    const bestStreak = Math.max(prevStats.bestStreak, newStreak);
    const allMatched = expectedMidis.every((exp) => matchedSet.has(exp));

    return {
      stepCompleted: allMatched,
      feedback: {
        status: allMatched ? 'correct' : 'partial',
        matchedMidis: uniqueSorted([...matchedSet]),
        matchedInputMidis: uniqueSorted([...matchedInputSet]),
        wrongMidis: allMatched ? [] : uniqueSorted([...wrongSet]),
        expectedMidis,
        lastPlayedMidi: playedMidi,
      },
      stats: {
        ...prevStats,
        startedAt,
        correctHits: newCorrect,
        streak: newStreak,
        bestStreak,
        completedSteps: prevStats.completedSteps + (allMatched ? 1 : 0),
      },
    };
  }

  if (alreadyMatched) {
    return {
      stepCompleted: false,
      feedback: {
        ...prevFeedback,
        expectedMidis,
        lastPlayedMidi: playedMidi,
      },
      stats: {
        ...prevStats,
        startedAt,
      },
    };
  }

  // Wrong note! Mark in red immediately.
  wrongSet.add(playedMidi);
  return {
    stepCompleted: false,
    feedback: {
      status: 'wrong',
      matchedMidis: uniqueSorted([...matchedSet]),
      matchedInputMidis: uniqueSorted([...matchedInputSet]),
      wrongMidis: uniqueSorted([...wrongSet]),
      expectedMidis,
      lastPlayedMidi: playedMidi,
    },
    stats: {
      ...prevStats,
      startedAt,
      wrongHits: prevStats.wrongHits + 1,
      streak: 0,
    },
  };
}

export function computeAccuracy(stats: PracticeStats): number {
  const total = stats.correctHits + stats.wrongHits;
  if (total === 0) return 100;
  return Math.round((stats.correctHits / total) * 100);
}
