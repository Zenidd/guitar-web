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

import { slidePlan } from '../../src/audio/samples';

describe('slidePlan', () => {
  it('ramps the same voice when the new pitch stays close to its sample', () => {
    expect(slidePlan(74, 76, 0, [70, 74])).toEqual({ kind: 'ramp', rate: 2 ** (2 / 12) });
  });
  it('keeps ramping past the comfort range when no better sample exists (no re-attack)', () => {
    expect(slidePlan(74, 82, 0, [70, 74])).toEqual({ kind: 'ramp', rate: 2 ** (8 / 12) });
  });
  it('switches sample only when a better one exists', () => {
    expect(slidePlan(40, 52, 0, [40, 52])).toEqual({ kind: 'switch', sample: 52, rate: 1 });
  });
  it('includes the current bend', () => {
    expect(slidePlan(74, 74, 2, [74])).toEqual({ kind: 'ramp', rate: 2 ** (2 / 12) });
  });
});
