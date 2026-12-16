/** Fretboard layout in CSS pixels. Proportions follow docs/superpowers/specs/referencia-garageband.png. */
export type Layout = {
  width: number;
  height: number;
  topStrip: number;
  bottomStrip: number;
  pickupWidth: number;
  nutX: number;
  nutWidth: number;
  stringCount: number;
  /** Fret wire at the left edge of the board (fractional while scrolling). The nut stays visible. */
  firstFret: number;
  visibleFrets: 15;
  maxFret: 22;
};

export type Zone =
  | { kind: 'string'; string: number; fret: number }
  | { kind: 'strum'; string: number }
  | { kind: 'scroll' }
  | { kind: 'none' };

export const VISIBLE_FRETS = 15;
export const MAX_FRET = 22;

/** insetLeft: safe-area inset (notch) on the left, added to the pickup so the strum zone stays visible. */
export function makeLayout(width: number, height: number, stringCount: number, firstFret = 0, insetLeft = 0): Layout {
  const pickupWidth = Math.round(width * 0.089 + insetLeft);
  return {
    width,
    height,
    topStrip: Math.round(height * 0.13),
    bottomStrip: Math.max(22, Math.round(height * 0.06)),
    pickupWidth,
    nutX: pickupWidth,
    nutWidth: Math.max(8, Math.round(width * 0.027)),
    stringCount,
    firstFret: Math.min(Math.max(firstFret, 0), MAX_FRET - VISIBLE_FRETS),
    visibleFrets: VISIBLE_FRETS,
    maxFret: MAX_FRET,
  };
}

const dist = (n: number) => 1 - 2 ** (-n / 12);

/** x of fret wire n (n ≥ firstFret). */
export function fretX(l: Layout, n: number): number {
  const left = l.nutX + l.nutWidth;
  const d0 = dist(l.firstFret);
  const span = dist(l.firstFret + l.visibleFrets) - d0;
  return left + ((dist(n) - d0) / span) * (l.width - left);
}

export function stringSpacing(l: Layout): number {
  return (l.height - l.topStrip - l.bottomStrip) / l.stringCount;
}

/** s = 0 is the lowest-pitched string, drawn at the bottom. */
export function stringY(l: Layout, s: number): number {
  return l.topStrip + (l.stringCount - 1 - s + 0.5) * stringSpacing(l);
}

export function stringAt(l: Layout, y: number): number {
  const band = Math.floor((y - l.topStrip) / stringSpacing(l));
  return Math.min(l.stringCount - 1, Math.max(0, l.stringCount - 1 - band));
}

export function fretAt(l: Layout, x: number): number {
  if (x < l.nutX + l.nutWidth) return 0;
  for (let n = Math.floor(l.firstFret) + 1; n <= l.maxFret; n++) {
    if (x < fretX(l, n)) return n;
  }
  return l.maxFret;
}

export function hitTest(l: Layout, x: number, y: number): Zone {
  if (y < l.topStrip) return { kind: 'none' };
  if (y >= l.height - l.bottomStrip) return { kind: 'scroll' };
  if (x < l.pickupWidth) return { kind: 'strum', string: stringAt(l, y) };
  return { kind: 'string', string: stringAt(l, y), fret: fretAt(l, x) };
}
