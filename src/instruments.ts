import type { TuningFamily } from './theory/tunings';

export type InstrumentId = 'acoustic' | 'nylon' | 'electric' | 'distorted' | 'bass';
export type Look = 'rosewoodAcoustic' | 'ebonyClassical' | 'ebonyElectric' | 'bass';
export type ChainKind = 'clean' | 'acoustic' | 'drive' | 'bass';

export type Instrument = {
  name: string;
  family: TuningFamily;
  /** Folder under public/samples/ */
  samples: string;
  /** Sample note names, ascending ('A#2' is stored as As2.mp3) */
  notes: string[];
  chain: ChainKind;
  look: Look;
  /** Release time in seconds when a finger lifts */
  release: number;
};

const split = (s: string) => s.split(' ');
const ELECTRIC_NOTES = split('C#2 E2 F#2 A2 C3 D#3 F#3 A3 C4 D#4 F#4 A4 C5 D#5 F#5 A5 C6');

export const INSTRUMENTS: Record<InstrumentId, Instrument> = {
  acoustic: {
    name: 'Acústica', family: 'guitar', samples: 'acoustic', chain: 'acoustic', look: 'rosewoodAcoustic', release: 0.25,
    notes: split('D2 E2 F#2 G#2 A#2 C3 D3 E3 F#3 G#3 A#3 C4 D4 E4 F#4 G#4 A#4 C5 D5'),
  },
  nylon: {
    name: 'Clásica', family: 'guitar', samples: 'nylon', chain: 'acoustic', look: 'ebonyClassical', release: 0.3,
    notes: split('B1 D2 E2 F#2 G#2 B2 C#3 E3 G3 A3 B3 C#4 E4 F#4 A4 B4 C#5 E5 G5 A#5'),
  },
  electric: {
    name: 'Eléctrica', family: 'guitar', samples: 'electric', chain: 'clean', look: 'ebonyElectric', release: 0.12,
    notes: ELECTRIC_NOTES,
  },
  distorted: {
    name: 'Eléctrica distorsionada', family: 'guitar', samples: 'electric', chain: 'drive', look: 'ebonyElectric', release: 0.1,
    notes: ELECTRIC_NOTES,
  },
  bass: {
    name: 'Bajo', family: 'bass', samples: 'bass', chain: 'bass', look: 'bass', release: 0.12,
    notes: split('E1 G1 A#1 C#2 E2 G2 A#2 C#3 E3 G3 A#3 C#4 E4 G4 A#4 C#5'),
  },
};

/** Path relative to the site root, e.g. samples/acoustic/As2.mp3 */
export function sampleFile(inst: Instrument, note: string): string {
  return `samples/${inst.samples}/${note.replace('#', 's')}.mp3`;
}
