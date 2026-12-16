import { MAX_FRET } from './fretboard/geometry';
import type { Mark } from './fretboard/render';
import type { Settings } from './settings';
import { noteName, pitchClass } from './theory/notes';
import { inScale } from './theory/scales';

/** Scale dots and, in learn mode, a note name on every position. */
export function computeMarks(s: Settings, tuning: number[]): Mark[] {
  const scale = s.showScale ? s.scale : null;
  if (!scale && !s.learn) return [];
  const marks: Mark[] = [];
  tuning.forEach((open, string) => {
    for (let fret = 0; fret <= MAX_FRET; fret++) {
      const midi = open + fret;
      const member = scale ? inScale(midi, scale.root, scale.id) : false;
      if (!member && !s.learn) continue;
      marks.push({
        string,
        fret,
        inScale: member,
        root: member && pitchClass(midi) === scale!.root,
        label: s.learn ? noteName(midi, s.notation) : undefined,
      });
    }
  });
  return marks;
}
