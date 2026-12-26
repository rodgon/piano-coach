import { Midi } from '@tonejs/midi';

const PITCH_STEPS: Array<{ step: string; alter: number }> = [
  { step: 'C', alter: 0 },
  { step: 'C', alter: 1 },
  { step: 'D', alter: 0 },
  { step: 'D', alter: 1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'F', alter: 1 },
  { step: 'G', alter: 0 },
  { step: 'G', alter: 1 },
  { step: 'A', alter: 0 },
  { step: 'A', alter: 1 },
  { step: 'B', alter: 0 },
];

const DUR_NAMES: Record<number, { type: string; dot: boolean }> = {
  16: { type: 'whole', dot: false },
  12: { type: 'half', dot: true },
  8: { type: 'half', dot: false },
  6: { type: 'quarter', dot: true },
  4: { type: 'quarter', dot: false },
  3: { type: 'eighth', dot: true },
  2: { type: 'eighth', dot: false },
  1: { type: '16th', dot: false },
};

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function splitDivisions(divs: number): number[] {
  if (DUR_NAMES[divs]) return [divs];
  const out: number[] = [];
  let left = divs;
  for (const cand of [16, 12, 8, 6, 4, 3, 2, 1]) {
    while (left >= cand) {
      out.push(cand);
      left -= cand;
    }
  }
  return out;
}

interface SimpleNote {
  midi: number;
  startDiv: number;
  durDiv: number;
}

function renderNote(midi: number | null, dur: number, staff: number, voice: number, isChord = false): string {
  const meta = DUR_NAMES[dur] ?? { type: '16th', dot: false };
  const parts = ['      <note>'];
  if (isChord) parts.push('        <chord/>');
  if (midi === null) {
    parts.push('        <rest/>');
  } else {
    const clamped = Math.max(21, Math.min(108, midi));
    const pc = ((clamped % 12) + 12) % 12;
    const oct = Math.floor(clamped / 12) - 1;
    const { step, alter } = PITCH_STEPS[pc];
    parts.push('        <pitch>');
    parts.push(`          <step>${step}</step>`);
    if (alter !== 0) parts.push(`          <alter>${alter}</alter>`);
    parts.push(`          <octave>${oct}</octave>`);
    parts.push('        </pitch>');
  }
  parts.push(`        <duration>${dur}</duration>`);
  parts.push(`        <voice>${voice}</voice>`);
  parts.push(`        <type>${meta.type}</type>`);
  if (meta.dot) parts.push('        <dot/>');
  parts.push(`        <staff>${staff}</staff>`);
  parts.push('      </note>');
  return parts.join('\n');
}

function renderMeasureVoice(
  notes: SimpleNote[],
  measureStartDiv: number,
  measureLenDiv: number,
  staff: number,
  voice: number,
): string {
  const byStart = new Map<number, SimpleNote[]>();
  for (const n of notes) {
    const s = Math.max(measureStartDiv, Math.min(measureStartDiv + measureLenDiv - 1, n.startDiv));
    const list = byStart.get(s) ?? [];
    list.push(n);
    byStart.set(s, list);
  }
  const starts = [...byStart.keys()].sort((a, b) => a - b);
  const lines: string[] = [];
  let cursor = measureStartDiv;
  const end = measureStartDiv + measureLenDiv;

  for (let i = 0; i < starts.length; i++) {
    const s = starts[i];
    if (s > cursor) {
      for (const chunk of splitDivisions(s - cursor)) {
        lines.push(renderNote(null, chunk, staff, voice));
      }
      cursor = s;
    }
    const nextStart = i + 1 < starts.length ? starts[i + 1] : end;
    const maxAllowed = Math.max(1, nextStart - cursor);
    const group = byStart.get(s)!;
    const seenMidis = new Set<number>();
    const uniqueGroup = group.filter((n) => {
      if (seenMidis.has(n.midi)) return false;
      seenMidis.add(n.midi);
      return true;
    });
    const maxDurInGroup = Math.max(...uniqueGroup.map((n) => n.durDiv));
    const rawDur = Math.max(1, Math.min(maxAllowed, maxDurInGroup));
    const chunks = splitDivisions(rawDur);
    const used = chunks[0];
    uniqueGroup.forEach((n, idx) => {
      lines.push(renderNote(n.midi, used, staff, voice, idx > 0));
    });
    cursor += used;
  }

  if (cursor < end) {
    for (const chunk of splitDivisions(end - cursor)) {
      lines.push(renderNote(null, chunk, staff, voice));
    }
  }
  return lines.join('\n');
}

export interface MidiImportResult {
  musicXml: string;
  title: string;
  tempo: number;
  timeSignature: string;
  measures: number;
  noteCount: number;
  rhNoteCount: number;
  lhNoteCount: number;
  minMidi: number;
  maxMidi: number;
  durationSec: number;
  hands: 'both' | 'right' | 'left';
}

/**
 * Converts a standard .mid file into a quantized MusicXML 3.1 grand-staff score
 * so imported MIDI files render natively in OpenSheetMusicDisplay.
 */
export function convertMidiBufferToMusicXml(buffer: ArrayBuffer, fallbackTitle: string): MidiImportResult {
  const midi = new Midi(buffer);
  const divisions = 4; // 16th-note quantization
  const rawBpm = midi.header.tempos[0]?.bpm;
  const tempo = Math.max(40, Math.min(200, Math.round(Number.isFinite(rawBpm) ? rawBpm! : 92)));
  const ts = midi.header.timeSignatures[0]?.timeSignature ?? [4, 4];
  const beats = Math.max(1, Math.round(ts[0] || 4));
  const beatType = Math.max(1, Math.round(ts[1] || 4));
  const measureLenDiv = Math.max(1, Math.round(divisions * beats * (4 / beatType)));
  const ppq = midi.header.ppq > 0 ? midi.header.ppq : 480;

  const rhAll: SimpleNote[] = [];
  const lhAll: SimpleNote[] = [];

  const allTracks = midi.tracks.filter((t) => t.notes.length > 0 && !t.instrument.percussion);
  if (allTracks.length === 0) {
    throw new Error('El archivo MIDI no contiene notas de piano reproducibles.');
  }

  let maxEndDiv = measureLenDiv;
  for (const track of allTracks) {
    for (const n of track.notes) {
      const clampedMidi = Math.max(21, Math.min(108, Math.round(n.midi)));
      const startDiv = Math.max(0, Math.round((n.ticks / ppq) * divisions));
      const durDiv = Math.max(1, Math.round((n.durationTicks / ppq) * divisions));
      const item: SimpleNote = { midi: clampedMidi, startDiv, durDiv };
      if (startDiv + durDiv > maxEndDiv) {
        maxEndDiv = startDiv + durDiv;
      }
      if (clampedMidi >= 60) rhAll.push(item);
      else lhAll.push(item);
    }
  }

  const measureCount = Math.min(120, Math.max(1, Math.ceil(maxEndDiv / measureLenDiv)));
  const maxAllowedStart = measureCount * measureLenDiv;
  const rhNotes = rhAll.filter((n) => n.startDiv < maxAllowedStart);
  const lhNotes = lhAll.filter((n) => n.startDiv < maxAllowedStart);

  let minMidi = Infinity;
  let maxMidi = -Infinity;
  for (const n of rhNotes) {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  }
  for (const n of lhNotes) {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  }
  if (!Number.isFinite(minMidi)) {
    minMidi = 60;
    maxMidi = 60;
  }

  const hasLh = lhNotes.length > 0;
  const hasRh = rhNotes.length > 0;
  const title = (midi.name || fallbackTitle || 'Partitura importada').trim();

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<score-partwise version="3.1">',
    '  <work>',
    `    <work-title>${escapeXml(title)}</work-title>`,
    '  </work>',
    '  <identification>',
    '    <creator type="composer">Importado (MIDI)</creator>',
    '  </identification>',
    '  <part-list>',
    '    <score-part id="P1">',
    '      <part-name>Piano</part-name>',
    '    </score-part>',
    '  </part-list>',
    '  <part id="P1">',
  ];

  for (let m = 0; m < measureCount; m++) {
    const startDiv = m * measureLenDiv;
    const endDiv = startDiv + measureLenDiv;
    lines.push(`    <measure number="${m + 1}">`);
    if (m === 0) {
      lines.push('      <attributes>');
      lines.push(`        <divisions>${divisions}</divisions>`);
      lines.push('        <key><fifths>0</fifths></key>');
      lines.push(`        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>`);
      lines.push(`        <staves>${hasLh ? 2 : 1}</staves>`);
      lines.push('        <clef number="1"><sign>G</sign><line>2</line></clef>');
      if (hasLh) lines.push('        <clef number="2"><sign>F</sign><line>4</line></clef>');
      lines.push('      </attributes>');
      lines.push(
        `      <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${tempo}</per-minute></metronome></direction-type><sound tempo="${tempo}"/></direction>`,
      );
    }

    const mRh = rhNotes.filter((n) => n.startDiv >= startDiv && n.startDiv < endDiv);
    lines.push(renderMeasureVoice(mRh, startDiv, measureLenDiv, 1, 1));

    if (hasLh) {
      lines.push(`      <backup><duration>${measureLenDiv}</duration></backup>`);
      const mLh = lhNotes.filter((n) => n.startDiv >= startDiv && n.startDiv < endDiv);
      lines.push(renderMeasureVoice(mLh, startDiv, measureLenDiv, 2, 2));
    }

    if (m === measureCount - 1) {
      lines.push('      <barline location="right"><bar-style>light-heavy</bar-style></barline>');
    }
    lines.push('    </measure>');
  }

  lines.push('  </part>');
  lines.push('</score-partwise>');

  const estDurationSec = Math.round(((measureCount * beats * (4 / beatType)) / tempo) * 60);
  return {
    musicXml: lines.join('\n'),
    title,
    tempo,
    timeSignature: `${beats}/${beatType}`,
    measures: measureCount,
    noteCount: rhNotes.length + lhNotes.length,
    rhNoteCount: rhNotes.length,
    lhNoteCount: lhNotes.length,
    minMidi,
    maxMidi,
    durationSec: estDurationSec,
    hands: hasRh && hasLh ? 'both' : hasLh ? 'left' : 'right',
  };
}
