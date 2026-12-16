import { INSTRUMENTS, type InstrumentId } from './instruments';
import { MAX_FRET, VISIBLE_FRETS } from './fretboard/geometry';
import type { Notation } from './theory/notes';
import { SCALES, type ScaleId } from './theory/scales';
import { TUNINGS } from './theory/tunings';

export type Settings = {
  instrument: InstrumentId;
  tuningId: string;
  customTuning: number[] | null;
  scale: { root: number; id: ScaleId } | null;
  showScale: boolean;
  learn: boolean;
  notation: Notation;
  firstFret: number;
};

export const DEFAULT_SETTINGS: Settings = {
  instrument: 'acoustic',
  tuningId: 'standard',
  customTuning: null,
  scale: null,
  showScale: true,
  learn: false,
  notation: 'es',
  firstFret: 0,
};

const KEY = 'guitar-web:settings';
const MAX_FIRST = MAX_FRET - VISIBLE_FRETS;

export function presetsFor(instrument: InstrumentId) {
  return TUNINGS[INSTRUMENTS[instrument].family];
}

export function currentTuning(s: Settings): number[] {
  return s.customTuning ?? (presetsFor(s.instrument).find((t) => t.id === s.tuningId) ?? presetsFor(s.instrument)[0]).notes;
}

/** Reads settings, keeping each valid field and falling back to the default for the rest. */
export function loadSettings(storage: Storage): Settings {
  let raw: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? '{}');
    if (parsed && typeof parsed === 'object') raw = parsed;
  } catch {
    /* defaults */
  }
  const d = DEFAULT_SETTINGS;
  const instrument = typeof raw.instrument === 'string' && raw.instrument in INSTRUMENTS ? (raw.instrument as InstrumentId) : d.instrument;
  const presets = presetsFor(instrument);
  const tuningId = presets.some((t) => t.id === raw.tuningId) ? (raw.tuningId as string) : presets[0].id;
  const strings = presets[0].notes.length;
  const ct = raw.customTuning;
  const customTuning =
    Array.isArray(ct) && ct.length === strings && ct.every((n) => Number.isInteger(n) && n >= 12 && n <= 96) ? (ct as number[]) : null;
  const sc = raw.scale as { root?: unknown; id?: unknown } | null | undefined;
  const scale =
    sc && Number.isInteger(sc.root) && (sc.root as number) >= 0 && (sc.root as number) < 12 && typeof sc.id === 'string' && sc.id in SCALES
      ? { root: sc.root as number, id: sc.id as ScaleId }
      : null;
  const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  const ff = typeof raw.firstFret === 'number' && Number.isFinite(raw.firstFret) ? Math.min(Math.max(raw.firstFret, 0), MAX_FIRST) : d.firstFret;
  return {
    instrument,
    tuningId,
    customTuning,
    scale,
    showScale: bool(raw.showScale, d.showScale),
    learn: bool(raw.learn, d.learn),
    notation: raw.notation === 'en' || raw.notation === 'es' ? raw.notation : d.notation,
    firstFret: ff,
  };
}

export function saveSettings(storage: Storage, s: Settings): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode or full: settings just won't persist */
  }
}
