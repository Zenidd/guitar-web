import { describe, expect, it } from 'vitest';
import { computeMarks } from '../src/marks';
import { DEFAULT_SETTINGS } from '../src/settings';

const std = [40, 45, 50, 55, 59, 64];

describe('computeMarks', () => {
  it('marks nothing without scale or learn mode', () => {
    expect(computeMarks({ ...DEFAULT_SETTINGS }, std)).toEqual([]);
  });
  it('marks A minor pentatonic with A as root on the 5th fret of the low E', () => {
    const marks = computeMarks({ ...DEFAULT_SETTINGS, scale: { root: 9, id: 'pentaMinor' } }, std);
    expect(marks).toContainEqual(expect.objectContaining({ string: 0, fret: 5, root: true, inScale: true }));
    expect(marks.find((m) => m.string === 0 && m.fret === 1)).toBeUndefined(); // F not in scale
    expect(marks.every((m) => m.inScale)).toBe(true);
  });
  it('labels every position in learn mode, with the chosen notation', () => {
    const marks = computeMarks({ ...DEFAULT_SETTINGS, learn: true, notation: 'es' }, std);
    expect(marks).toHaveLength(6 * 23);
    expect(marks.find((m) => m.string === 0 && m.fret === 0)?.label).toBe('Mi');
    expect(marks.every((m) => !m.inScale)).toBe(true);
  });
  it('hides scale marks when the scale is switched off', () => {
    expect(computeMarks({ ...DEFAULT_SETTINGS, showScale: false, scale: { root: 0, id: 'major' } }, std)).toEqual([]);
  });
});
