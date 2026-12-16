import { pitchClass } from './notes';

export type ScaleId =
  | 'major' | 'minor' | 'pentaMajor' | 'pentaMinor' | 'blues' | 'harmonicMinor'
  | 'melodicMinor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'locrian';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const mode = (n: number) => MAJOR.map((_, i) => (MAJOR[(i + n) % 7] - MAJOR[n] + 12) % 12);

export const SCALES: Record<ScaleId, { name: string; intervals: number[] }> = {
  major: { name: 'Mayor', intervals: MAJOR },
  minor: { name: 'Menor natural', intervals: mode(5) },
  pentaMajor: { name: 'Pentatónica mayor', intervals: [0, 2, 4, 7, 9] },
  pentaMinor: { name: 'Pentatónica menor', intervals: [0, 3, 5, 7, 10] },
  blues: { name: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
  harmonicMinor: { name: 'Menor armónica', intervals: [0, 2, 3, 5, 7, 8, 11] },
  melodicMinor: { name: 'Menor melódica', intervals: [0, 2, 3, 5, 7, 9, 11] },
  dorian: { name: 'Dórico', intervals: mode(1) },
  phrygian: { name: 'Frigio', intervals: mode(2) },
  lydian: { name: 'Lidio', intervals: mode(3) },
  mixolydian: { name: 'Mixolidio', intervals: mode(4) },
  locrian: { name: 'Locrio', intervals: mode(6) },
};

export function inScale(midi: number, root: number, scale: ScaleId): boolean {
  return SCALES[scale].intervals.includes(pitchClass(midi - root));
}
