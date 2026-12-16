import { describe, expect, it } from 'vitest';
import { nearestSample } from '../../src/audio/samples';

describe('nearestSample', () => {
  it('pitches the nearest sample', () => {
    expect(nearestSample(45, [43, 47])).toEqual({ sample: 43, rate: 2 ** (2 / 12) });
    expect(nearestSample(47, [43, 47]).rate).toBe(1);
  });
  it('pitches below and above the range', () => {
    expect(nearestSample(36, [38, 40])).toEqual({ sample: 38, rate: 2 ** (-2 / 12) });
    expect(nearestSample(90, [38, 86])).toEqual({ sample: 86, rate: 2 ** (4 / 12) });
  });
});
