import { describe, expect, it } from 'vitest';
import { GestureTracker, type MusicEvent } from '../../src/fretboard/gestures';
import { fretX, makeLayout, stringSpacing, stringY } from '../../src/fretboard/geometry';

const l = makeLayout(1000, 400, 6);
const mid = (f: number) => (fretX(l, f - 1) + fretX(l, f)) / 2;
const sp = stringSpacing(l);
const tracker = () => new GestureTracker(() => l);
const types = (ev: MusicEvent[]) => ev.map((e) => e.type);

describe('GestureTracker', () => {
  it('tap plays a note and lifting stops it', () => {
    const g = tracker();
    const on = g.down(1, mid(3), stringY(l, 2), 0);
    expect(on).toEqual([{ type: 'noteOn', string: 2, fret: 3, velocity: expect.any(Number) }]);
    expect(g.up(1)).toEqual([{ type: 'noteOff', string: 2 }]);
  });

  it('two fingers on two strings are independent', () => {
    const g = tracker();
    g.down(1, mid(2), stringY(l, 1), 0);
    g.down(2, mid(2), stringY(l, 3), 0);
    expect(g.up(1)).toEqual([{ type: 'noteOff', string: 1 }]);
    expect(g.up(2)).toEqual([{ type: 'noteOff', string: 3 }]);
  });

  it('bends up to one whole tone, then clamps', () => {
    const g = tracker();
    const y = stringY(l, 2);
    g.down(1, mid(7), y, 0);
    expect(g.move(1, mid(7), y - 1.5 * sp, 10)).toEqual([{ type: 'bend', string: 2, semitones: 2 }]);
    const far = g.move(1, mid(7), y - 3 * sp, 20);
    expect(far.every((e) => e.type !== 'bend' || e.semitones === 2)).toBe(true);
    expect(types(far)).not.toContain('noteOff');
  });

  it('bends the same way pushing or pulling', () => {
    const g = tracker();
    const y = stringY(l, 2);
    g.down(1, mid(7), y, 0);
    expect(g.move(1, mid(7), y + 0.75 * sp, 10)).toEqual([{ type: 'bend', string: 2, semitones: 1 }]);
  });

  it('slides to a new fret without stopping the note', () => {
    const g = tracker();
    g.down(1, mid(5), stringY(l, 4), 0);
    const ev = g.move(1, mid(7), stringY(l, 4), 10);
    expect(ev).toEqual([{ type: 'slide', string: 4, fret: 7 }]);
  });

  it('hands the string to a finger still holding it when the top finger lifts', () => {
    const g = tracker();
    g.down(1, mid(3), stringY(l, 2), 0);
    g.down(2, mid(5), stringY(l, 2), 0);
    expect(g.up(2)).toEqual([{ type: 'slide', string: 2, fret: 3 }, { type: 'bend', string: 2, semitones: 0 }]);
    expect(g.up(1)).toEqual([{ type: 'noteOff', string: 2 }]);
  });

  it('strums every string crossed, in order, using held frets', () => {
    const g = tracker();
    g.down(9, mid(3), stringY(l, 1), 0); // hold fret 3 on string 1
    const ev: MusicEvent[] = [];
    ev.push(...g.down(1, 30, stringY(l, 5), 0));
    for (let s = 4; s >= 0; s--) ev.push(...g.move(1, 30, stringY(l, s), 5 - s));
    const ons = ev.filter((e) => e.type === 'noteOn');
    expect(ons.map((e) => (e as { string: number }).string)).toEqual([5, 4, 3, 2, 1, 0]);
    expect(ons.find((e) => e.type === 'noteOn' && e.string === 1)).toMatchObject({ fret: 3 });
    expect(ons.find((e) => e.type === 'noteOn' && e.string === 0)).toMatchObject({ fret: 0 });
  });

  it('keeps the fretting finger in control after a strum re-attacks its string', () => {
    const g = tracker();
    g.down(9, mid(3), stringY(l, 1), 0);
    g.down(1, 30, stringY(l, 1), 0);
    g.up(1);
    expect(g.move(9, mid(5), stringY(l, 1), 10)).toEqual([{ type: 'slide', string: 1, fret: 5 }]);
  });

  it('a strum re-attack keeps the held finger\'s bend', () => {
    const g = tracker();
    const y = stringY(l, 1);
    g.down(9, mid(7), y, 0);
    g.move(9, mid(7), y - 0.75 * sp, 5); // bend 1 semitone
    const ev = g.down(1, 30, y, 10);
    expect(ev).toEqual([
      { type: 'noteOn', string: 1, fret: 7, velocity: expect.any(Number) },
      { type: 'bend', string: 1, semitones: 1 },
    ]);
  });

  it('faster strums are louder', () => {
    const slow = tracker().down(1, 30, stringY(l, 5), 0);
    const gs = tracker();
    gs.down(1, 30, stringY(l, 5), 0);
    const s = gs.move(1, 30, stringY(l, 4), 100)[0] as { velocity: number };
    const gf = tracker();
    gf.down(1, 30, stringY(l, 5), 0);
    const f = gf.move(1, 30, stringY(l, 4), 5)[0] as { velocity: number };
    expect(f.velocity).toBeGreaterThan(s.velocity);
    expect(slow.length).toBe(1);
  });

  it('pointercancel stops that finger', () => {
    const g = tracker();
    g.down(1, mid(3), stringY(l, 2), 0);
    expect(g.cancel(1)).toEqual([{ type: 'noteOff', string: 2 }]);
  });

  it('cancelAll stops every sounding string, strummed ones included', () => {
    const g = tracker();
    g.down(1, mid(3), stringY(l, 2), 0);
    g.down(2, 30, stringY(l, 4), 0);
    g.up(2);
    const ev = g.cancelAll();
    expect(ev).toEqual(expect.arrayContaining([{ type: 'noteOff', string: 2 }, { type: 'noteOff', string: 4 }]));
    expect(ev).toHaveLength(2);
  });

  it('scroll strip scrolls and never plays', () => {
    const g = tracker();
    expect(g.down(1, 500, 395, 0)).toEqual([]);
    const ev = g.move(1, 400, 395, 10);
    expect(types(ev)).toEqual(['scroll']);
    expect((ev[0] as { deltaFrets: number }).deltaFrets).toBeGreaterThan(0);
  });

  it('top strip does nothing', () => {
    const g = tracker();
    expect(g.down(1, 500, 5, 0)).toEqual([]);
    expect(g.move(1, 500, 100, 10)).toEqual([]);
    expect(g.up(1)).toEqual([]);
  });
});
