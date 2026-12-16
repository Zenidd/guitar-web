import { describe, expect, it } from 'vitest';
import { SCALES, inScale } from '../../src/theory/scales';

describe('scales', () => {
  it('knows membership in A minor pentatonic', () => {
    expect(inScale(64, 9, 'pentaMinor')).toBe(true);
    expect(inScale(65, 9, 'pentaMinor')).toBe(false);
  });
  it('has the right intervals', () => {
    expect(SCALES.blues.intervals).toEqual([0, 3, 5, 6, 7, 10]);
    expect(SCALES.harmonicMinor.intervals).toEqual([0, 2, 3, 5, 7, 8, 11]);
    expect(SCALES.dorian.intervals).toEqual([0, 2, 3, 5, 7, 9, 10]);
    expect(SCALES.lydian.intervals).toEqual([0, 2, 4, 6, 7, 9, 11]);
    expect(SCALES.locrian.intervals).toEqual([0, 1, 3, 5, 6, 8, 10]);
    expect(Object.keys(SCALES)).toHaveLength(12);
  });
});
