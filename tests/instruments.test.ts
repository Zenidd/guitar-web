import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, sampleFile } from '../src/instruments';
import { parseNote } from '../src/theory/notes';

describe('instruments', () => {
  for (const [id, inst] of Object.entries(INSTRUMENTS)) {
    it(`${id}: samples are at most 3 semitones apart and exist on disk`, () => {
      const midi = inst.notes.map(parseNote);
      for (let i = 1; i < midi.length; i++) expect(midi[i] - midi[i - 1]).toBeLessThanOrEqual(3);
      for (const n of inst.notes) expect(existsSync(`public/${sampleFile(inst, n)}`)).toBe(true);
    });
  }
  it('distorted reuses the electric samples', () => {
    expect(INSTRUMENTS.distorted.samples).toBe(INSTRUMENTS.electric.samples);
    expect(INSTRUMENTS.distorted.notes).toBe(INSTRUMENTS.electric.notes);
  });
  it('has the five instruments in Spanish', () => {
    expect(Object.values(INSTRUMENTS).map((i) => i.name)).toEqual([
      'Acústica', 'Clásica', 'Eléctrica', 'Eléctrica distorsionada', 'Bajo',
    ]);
    expect(INSTRUMENTS.bass.family).toBe('bass');
  });
});
