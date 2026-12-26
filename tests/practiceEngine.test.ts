import { describe, expect, it } from 'vitest';
import {
  computeAccuracy,
  createInitialFeedback,
  createInitialStats,
  evaluatePlayedNote,
  filterNotesByHand,
} from '../src/utils/practiceEngine';

describe('practiceEngine', () => {
  it('marks correct single note and completes step', () => {
    const fb = createInitialFeedback([60]);
    const stats = createInitialStats(4);
    const res = evaluatePlayedNote(60, [60], fb, stats, { now: 1000 });

    expect(res.stepCompleted).toBe(true);
    expect(res.feedback.status).toBe('correct');
    expect(res.feedback.matchedMidis).toEqual([60]);
    expect(res.feedback.wrongMidis).toEqual([]);
    expect(res.stats.correctHits).toBe(1);
    expect(res.stats.completedSteps).toBe(1);
    expect(res.stats.streak).toBe(1);
  });

  it('marks wrong note in red without advancing and recovers on retry', () => {
    const fb = createInitialFeedback([64]); // E4
    const stats = createInitialStats(4);

    const wrong = evaluatePlayedNote(65, [64], fb, stats, { now: 1000 }); // played F4
    expect(wrong.stepCompleted).toBe(false);
    expect(wrong.feedback.status).toBe('wrong');
    expect(wrong.feedback.wrongMidis).toEqual([65]);
    expect(wrong.stats.wrongHits).toBe(1);
    expect(wrong.stats.streak).toBe(0);

    const retry = evaluatePlayedNote(64, [64], wrong.feedback, wrong.stats, { now: 1400 });
    expect(retry.stepCompleted).toBe(true);
    expect(retry.feedback.status).toBe('correct');
    expect(retry.feedback.wrongMidis).toEqual([]);
    expect(retry.stats.correctHits).toBe(1);
    expect(retry.stats.wrongHits).toBe(1);
    expect(computeAccuracy(retry.stats)).toBe(50);
  });

  it('supports chord matching across multiple key presses', () => {
    const chord = [60, 64, 67]; // C major
    let fb = createInitialFeedback(chord);
    let stats = createInitialStats(1);

    const r1 = evaluatePlayedNote(60, chord, fb, stats);
    expect(r1.stepCompleted).toBe(false);
    expect(r1.feedback.status).toBe('partial');

    // Repeating an already-matched note shouldn't penalize
    const dup = evaluatePlayedNote(60, chord, r1.feedback, r1.stats);
    expect(dup.stats.wrongHits).toBe(0);

    const r2 = evaluatePlayedNote(64, chord, dup.feedback, dup.stats);
    expect(r2.stepCompleted).toBe(false);

    const r3 = evaluatePlayedNote(67, chord, r2.feedback, r2.stats);
    expect(r3.stepCompleted).toBe(true);
    expect(r3.feedback.status).toBe('correct');
    expect(r3.stats.completedSteps).toBe(1);
  });

  it('supports optional octave-free matching for beginners', () => {
    const fb = createInitialFeedback([60]); // C4
    const stats = createInitialStats(1);
    const res = evaluatePlayedNote(72, [60], fb, stats, { allowAnyOctave: true }); // C5
    expect(res.stepCompleted).toBe(true);
    expect(res.feedback.status).toBe('correct');
  });

  it('handles simultaneous two-hand double notes without dropping either event', () => {
    // Simulates two MIDI/mic events firing in the exact same millisecond (C3 + E4)
    const expected = [48, 64];
    let fb = createInitialFeedback(expected);
    let stats = createInitialStats(2);

    const hit1 = evaluatePlayedNote(48, expected, fb, stats, { now: 2000 });
    fb = hit1.feedback;
    stats = hit1.stats;
    expect(hit1.stepCompleted).toBe(false);
    expect(fb.status).toBe('partial');

    const hit2 = evaluatePlayedNote(64, expected, fb, stats, { now: 2000 });
    expect(hit2.stepCompleted).toBe(true);
    expect(hit2.feedback.status).toBe('correct');
    expect(hit2.feedback.matchedMidis).toEqual([48, 64]);
    expect(hit2.stats.completedSteps).toBe(1);
    expect(hit2.stats.wrongHits).toBe(0);
  });

  it('does not let the same physical key satisfy an octave chord twice in octave-free mode', () => {
    const fb = createInitialFeedback([60, 72]); // C4 + C5
    const stats = createInitialStats(1);

    const first = evaluatePlayedNote(60, [60, 72], fb, stats, { allowAnyOctave: true });
    expect(first.stepCompleted).toBe(false);
    expect(first.feedback.status).toBe('partial');

    const repeated = evaluatePlayedNote(60, [60, 72], first.feedback, first.stats, { allowAnyOctave: true });
    expect(repeated.stepCompleted).toBe(false);

    const second = evaluatePlayedNote(72, [60, 72], repeated.feedback, repeated.stats, { allowAnyOctave: true });
    expect(second.stepCompleted).toBe(true);
    expect(second.feedback.status).toBe('correct');
  });

  it('preserves matchedInputMidis across a wrong note during partial octave-free chord', () => {
    const fb = createInitialFeedback([60, 72]);
    const stats = createInitialStats(1);

    const hit = evaluatePlayedNote(72, [60, 72], fb, stats, { allowAnyOctave: true });
    expect(hit.feedback.matchedMidis).toEqual([60]);
    expect(hit.feedback.matchedInputMidis).toEqual([72]);

    const wrong = evaluatePlayedNote(62, [60, 72], hit.feedback, hit.stats, { allowAnyOctave: true });
    expect(wrong.feedback.matchedInputMidis).toEqual([72]);

    // Same key (72) must still be ignored
    const repeat = evaluatePlayedNote(72, [60, 72], wrong.feedback, wrong.stats, { allowAnyOctave: true });
    expect(repeat.stepCompleted).toBe(false);

    // Distinct key (60) must complete the step
    const done = evaluatePlayedNote(60, [60, 72], repeat.feedback, repeat.stats, { allowAnyOctave: true });
    expect(done.stepCompleted).toBe(true);
    expect(done.feedback.status).toBe('correct');
  });

  it('filters notes cleanly by hand on grand staff', () => {
    const notes = [
      { midi: 64, staff: 1, id: 'a' },
      { midi: 48, staff: 2, id: 'b' },
    ];
    expect(filterNotesByHand(notes, 'right', true).map((n) => n.midi)).toEqual([64]);
    expect(filterNotesByHand(notes, 'left', true).map((n) => n.midi)).toEqual([48]);
    expect(filterNotesByHand(notes, 'both', true).map((n) => n.midi)).toEqual([64, 48]);
  });
});
