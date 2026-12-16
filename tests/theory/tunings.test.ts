import { describe, expect, it } from 'vitest';
import { TUNINGS } from '../../src/theory/tunings';

const g = (id: string) => TUNINGS.guitar.find((t) => t.id === id)!.notes;

describe('tunings', () => {
  it('has the guitar presets', () => {
    expect(g('standard')).toEqual([40, 45, 50, 55, 59, 64]);
    expect(g('dropD')).toEqual([38, 45, 50, 55, 59, 64]);
    expect(g('dadgad')).toEqual([38, 45, 50, 55, 57, 62]);
    expect(g('openG')).toEqual([38, 43, 50, 55, 59, 62]);
    expect(g('openD')).toEqual([38, 45, 50, 54, 57, 62]);
    expect(g('openE')).toEqual([40, 47, 52, 56, 59, 64]);
    expect(g('halfDown')).toEqual([39, 44, 49, 54, 58, 63]);
    expect(g('wholeDown')).toEqual([38, 43, 48, 53, 57, 62]);
    expect(g('dropC')).toEqual([36, 43, 48, 53, 57, 62]);
  });
  it('has the bass presets', () => {
    expect(TUNINGS.bass.map((t) => t.id)).toEqual(['standard', 'dropD', 'halfDown']);
    expect(TUNINGS.bass[0].notes).toEqual([28, 33, 38, 43]);
  });
});
