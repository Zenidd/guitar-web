import { describe, expect, it } from 'vitest';
import { noteName, parseNote, pitchClass } from '../../src/theory/notes';

describe('notes', () => {
  it('parses scientific pitch names to MIDI', () => {
    expect(parseNote('E2')).toBe(40);
    expect(parseNote('C#3')).toBe(49);
    expect(parseNote('A4')).toBe(69);
  });
  it('names notes in English and Spanish', () => {
    expect(noteName(60, 'en')).toBe('C');
    expect(noteName(61, 'es')).toBe('Do#');
    expect(noteName(67, 'es')).toBe('Sol');
    expect(noteName(71, 'es')).toBe('Si');
  });
  it('computes pitch class', () => {
    expect(pitchClass(40)).toBe(4);
    expect(pitchClass(69)).toBe(9);
  });
});
