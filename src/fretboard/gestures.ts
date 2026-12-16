import { fretAt, fretX, hitTest, stringAt, stringSpacing, type Layout } from './geometry';

export type MusicEvent =
  | { type: 'noteOn'; string: number; fret: number; velocity: number }
  | { type: 'slide'; string: number; fret: number }
  | { type: 'bend'; string: number; semitones: number }
  | { type: 'noteOff'; string: number }
  | { type: 'scroll'; deltaFrets: number };

type Pointer =
  | { kind: 'fret'; string: number; fret: number; y0: number; bend: number }
  | { kind: 'strum'; band: number; y: number; t: number }
  | { kind: 'scroll'; x: number }
  | { kind: 'none' };

const TAP_VELOCITY = 0.85;
const PLUCK_VELOCITY = 0.6;
const MAX_BEND = 2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Turns pointer input into musical events. Each string has at most one sounding owner:
 * the most recent finger fretting it. Strummed strings without a finger ring on their own.
 */
export class GestureTracker {
  private pointers = new Map<number, Pointer>();
  private owner = new Map<number, number>();
  private ringing = new Set<number>();

  constructor(private getLayout: () => Layout) {}

  down(id: number, x: number, y: number, t: number): MusicEvent[] {
    const l = this.getLayout();
    const zone = hitTest(l, x, y);
    if (zone.kind === 'string') {
      this.pointers.set(id, { kind: 'fret', string: zone.string, fret: zone.fret, y0: y, bend: 0 });
      this.owner.set(zone.string, id);
      this.ringing.delete(zone.string);
      return [{ type: 'noteOn', string: zone.string, fret: zone.fret, velocity: TAP_VELOCITY }];
    }
    if (zone.kind === 'strum') {
      this.pointers.set(id, { kind: 'strum', band: zone.string, y, t });
      return this.pluck(zone.string, PLUCK_VELOCITY);
    }
    this.pointers.set(id, zone.kind === 'scroll' ? { kind: 'scroll', x } : { kind: 'none' });
    return [];
  }

  move(id: number, x: number, y: number, t: number): MusicEvent[] {
    const p = this.pointers.get(id);
    if (!p) return [];
    const l = this.getLayout();
    const out: MusicEvent[] = [];

    if (p.kind === 'fret') {
      const fret = fretAt(l, x);
      const bend = clamp((Math.abs(y - p.y0) / (1.5 * stringSpacing(l))) * MAX_BEND, 0, MAX_BEND);
      const owns = this.owner.get(p.string) === id;
      if (fret !== p.fret) {
        p.fret = fret;
        if (owns) out.push({ type: 'slide', string: p.string, fret });
      }
      if (Math.abs(bend - p.bend) > 0.01) {
        p.bend = bend;
        if (owns) out.push({ type: 'bend', string: p.string, semitones: bend });
      }
    } else if (p.kind === 'strum') {
      const band = stringAt(l, y);
      if (band !== p.band) {
        const speed = Math.abs(y - p.y) / Math.max(t - p.t, 1);
        const velocity = clamp(0.35 + speed * 0.4, 0.35, 1);
        const step = band > p.band ? 1 : -1;
        for (let s = p.band + step; s !== band + step; s += step) out.push(...this.pluck(s, velocity));
        p.band = band;
      }
      p.y = y;
      p.t = t;
    } else if (p.kind === 'scroll') {
      const f = l.firstFret;
      const fretWidth = fretX(l, f + 8) - fretX(l, f + 7);
      out.push({ type: 'scroll', deltaFrets: (p.x - x) / fretWidth });
      p.x = x;
    }
    return out;
  }

  up(id: number): MusicEvent[] {
    return this.release(id, true);
  }

  cancel(id: number): MusicEvent[] {
    return this.release(id, false);
  }

  cancelAll(): MusicEvent[] {
    const strings = new Set([...this.owner.keys(), ...this.ringing]);
    this.pointers.clear();
    this.owner.clear();
    this.ringing.clear();
    return [...strings].map((s) => ({ type: 'noteOff', string: s }));
  }

  private release(id: number, handOff: boolean): MusicEvent[] {
    const p = this.pointers.get(id);
    this.pointers.delete(id);
    if (!p || p.kind !== 'fret' || this.owner.get(p.string) !== id) return [];
    const next = handOff ? this.topFingerOn(p.string) : undefined;
    if (next) {
      const [nid, np] = next;
      this.owner.set(p.string, nid);
      return [
        { type: 'slide', string: p.string, fret: np.fret },
        { type: 'bend', string: p.string, semitones: np.bend },
      ];
    }
    this.owner.delete(p.string);
    return [{ type: 'noteOff', string: p.string }];
  }

  /** The finger on the highest fret of a string, as on a real guitar. */
  private topFingerOn(string: number): [number, Extract<Pointer, { kind: 'fret' }>] | undefined {
    let best: [number, Extract<Pointer, { kind: 'fret' }>] | undefined;
    for (const [id, p] of this.pointers) {
      if (p.kind === 'fret' && p.string === string && (!best || p.fret > best[1].fret)) best = [id, p];
    }
    return best;
  }

  /** Strikes a string with whatever is fretted on it; a held finger keeps its bend. */
  private pluck(string: number, velocity: number): MusicEvent[] {
    const held = this.topFingerOn(string);
    if (!held) {
      this.ringing.add(string);
      return [{ type: 'noteOn', string, fret: 0, velocity }];
    }
    this.owner.set(string, held[0]);
    const out: MusicEvent[] = [{ type: 'noteOn', string, fret: held[1].fret, velocity }];
    if (held[1].bend > 0) out.push({ type: 'bend', string, semitones: held[1].bend });
    return out;
  }
}
