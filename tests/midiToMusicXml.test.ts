import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { convertMidiBufferToMusicXml } from '../src/utils/midiToMusicXml';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

describe('midiToMusicXml', () => {
  it('converts a basic piano MIDI into valid MusicXML with deduplicated chords', () => {
    const midi = new Midi();
    midi.name = 'Test\u0000Song & <Demo>';
    const track = midi.addTrack();
    track.addNote({ midi: 60, time: 0, duration: 0.5 });
    track.addNote({ midi: 60, time: 0, duration: 0.5 }); // duplicate
    track.addNote({ midi: 64, time: 0, duration: 0.5 });
    track.addNote({ midi: 48, time: 0.5, duration: 0.5 });

    const res = convertMidiBufferToMusicXml(toArrayBuffer(midi.toArray()), 'Fallback');

    expect(res.title).toContain('Test');
    expect(res.musicXml).not.toContain('\u0000');
    expect(res.musicXml).toContain('&amp;');
    expect(res.hands).toBe('both');
    expect(res.minMidi).toBe(48);
    expect(res.maxMidi).toBe(64);
    expect(res.measures).toBeGreaterThanOrEqual(1);
    expect(res.musicXml).toContain('<score-partwise');
  });

  it('reports left hand when all notes are below middle C', () => {
    const midi = new Midi();
    const track = midi.addTrack();
    track.addNote({ midi: 48, time: 0, duration: 0.5 });
    track.addNote({ midi: 52, time: 0.5, duration: 0.5 });
    const res = convertMidiBufferToMusicXml(toArrayBuffer(midi.toArray()), 'Bass');
    expect(res.hands).toBe('left');
    expect(res.lhNoteCount).toBe(2);
    expect(res.rhNoteCount).toBe(0);
  });

  it('handles 3/16 time signature without overflowing bar duration', () => {
    const midi = new Midi();
    midi.header.timeSignatures.push({ ticks: 0, timeSignature: [3, 16] });
    const track = midi.addTrack();
    track.addNote({ midi: 60, time: 0, duration: 0.1 });
    const res = convertMidiBufferToMusicXml(toArrayBuffer(midi.toArray()), 'ShortBar');
    expect(res.timeSignature).toBe('3/16');
    expect(res.musicXml).toContain('<beats>3</beats><beat-type>16</beat-type>');
  });
});
