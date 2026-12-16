/** Picks the sample closest in pitch (ties → lower) and the playback rate that reaches `midi`. */
export function nearestSample(midi: number, available: number[]): { sample: number; rate: number } {
  let sample = available[0];
  for (const s of available) {
    if (Math.abs(s - midi) < Math.abs(sample - midi)) sample = s;
  }
  return { sample, rate: 2 ** ((midi - sample) / 12) };
}
