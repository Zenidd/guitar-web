import { describe, expect, it } from 'vitest';
import { fretX, hitTest, makeLayout, stringSpacing, stringY } from '../../src/fretboard/geometry';

const l = makeLayout(1000, 400, 6);

describe('geometry', () => {
  it('draws the lowest string at the bottom', () => {
    expect(stringY(l, 0)).toBeGreaterThan(stringY(l, 5));
  });
  it('fits 15 frets with the 15th at the right edge', () => {
    expect(fretX(l, 15)).toBeCloseTo(1000, 0);
  });
  it('spaces frets like a real guitar', () => {
    expect(fretX(l, 2) - fretX(l, 1)).toBeGreaterThan(fretX(l, 13) - fretX(l, 12));
  });
  it('maps the pickup area to strumming', () => {
    expect(hitTest(l, 30, stringY(l, 2))).toEqual({ kind: 'strum', string: 2 });
  });
  it('maps a fret space to that fret', () => {
    const x = (fretX(l, 4) + fretX(l, 5)) / 2;
    expect(hitTest(l, x, stringY(l, 3))).toEqual({ kind: 'string', string: 3, fret: 5 });
  });
  it('maps the nut area to the open string', () => {
    expect(hitTest(l, l.nutX + 1, stringY(l, 1))).toEqual({ kind: 'string', string: 1, fret: 0 });
  });
  it('resolves string boundaries deterministically', () => {
    const y = stringY(l, 3) + stringSpacing(l) / 2 - 0.01;
    expect(hitTest(l, 500, y)).toMatchObject({ string: 3 });
  });
  it('maps the bottom strip to scrolling and the top strip to nothing', () => {
    expect(hitTest(l, 500, 395)).toEqual({ kind: 'scroll' });
    expect(hitTest(l, 500, 5)).toEqual({ kind: 'none' });
  });
  it('shifts frets when scrolled', () => {
    const s = makeLayout(1000, 400, 6, 7);
    expect(hitTest(s, s.nutX + s.nutWidth + 1, stringY(s, 0))).toEqual({ kind: 'string', string: 0, fret: 8 });
    expect(fretX(s, 22)).toBeCloseTo(1000, 0);
  });
});

describe('safe area', () => {
  it('widens the pickup by the left inset so the notch never covers the strum zone', () => {
    const n = makeLayout(1000, 400, 6, 0, 47);
    expect(n.pickupWidth).toBe(makeLayout(1000, 400, 6).pickupWidth + 47);
    expect(hitTest(n, 60, stringY(n, 2))).toEqual({ kind: 'strum', string: 2 });
    expect(fretX(n, 15)).toBeCloseTo(1000, 0);
  });
});
