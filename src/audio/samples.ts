/** Picks the sample closest in pitch (ties → lower) and the playback rate that reaches `midi`. */
export function nearestSample(midi: number, available: number[]): { sample: number; rate: number } {
  let sample = available[0];
  for (const s of available) {
    if (Math.abs(s - midi) < Math.abs(sample - midi)) sample = s;
  }
  return { sample, rate: 2 ** ((midi - sample) / 12) };
}

const MIN_RATE = 0.7;
const MAX_RATE = 1.45;

export type SlidePlan = { kind: 'ramp'; rate: number } | { kind: 'switch'; sample: number; rate: number };

/**
 * How a sounding voice reaches a new note: keep ramping its own sample (legato, no re-attack) unless the
 * rate leaves a natural-sounding range AND another sample is closer.
 */
export function slidePlan(currentSample: number, midi: number, bend: number, available: number[]): SlidePlan {
  const rate = 2 ** ((midi + bend - currentSample) / 12);
  if (rate >= MIN_RATE && rate <= MAX_RATE) return { kind: 'ramp', rate };
  const best = nearestSample(midi, available).sample;
  if (best === currentSample) return { kind: 'ramp', rate };
  return { kind: 'switch', sample: best, rate: 2 ** ((midi + bend - best) / 12) };
}
