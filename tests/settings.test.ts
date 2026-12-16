import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, currentTuning, loadSettings, saveSettings } from '../src/settings';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
}
const store = (raw?: string) => {
  const s = new MemoryStorage();
  if (raw !== undefined) s.setItem('guitar-web:settings', raw);
  return s as unknown as Storage;
};

describe('settings', () => {
  it('falls back to defaults on garbage', () => {
    expect(loadSettings(store('{nope'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(store())).toEqual(DEFAULT_SETTINGS);
  });
  it('fixes a guitar tuning on the bass', () => {
    const s = loadSettings(store(JSON.stringify({ instrument: 'bass', tuningId: 'dadgad' })));
    expect(s.tuningId).toBe('standard');
    expect(currentTuning(s)).toHaveLength(4);
  });
  it('lets a custom tuning override the preset', () => {
    const s = { ...DEFAULT_SETTINGS, customTuning: [38, 45, 50, 55, 59, 64] };
    expect(currentTuning(s)).toEqual([38, 45, 50, 55, 59, 64]);
  });
  it('ignores a custom tuning with the wrong string count', () => {
    const s = loadSettings(store(JSON.stringify({ instrument: 'bass', customTuning: [40, 45, 50, 55, 59, 64] })));
    expect(s.customTuning).toBeNull();
  });
  it('round-trips', () => {
    const st = store();
    const s = { ...DEFAULT_SETTINGS, instrument: 'nylon' as const, learn: true, scale: { root: 9, id: 'pentaMinor' as const }, firstFret: 3 };
    saveSettings(st, s);
    expect(loadSettings(st)).toEqual(s);
  });
  it('drops unknown values field by field', () => {
    const s = loadSettings(store(JSON.stringify({ instrument: 'banjo', learn: true, notation: 'xx', firstFret: 99 })));
    expect(s.instrument).toBe('acoustic');
    expect(s.learn).toBe(true);
    expect(s.notation).toBe('es');
    expect(s.firstFret).toBe(7);
  });
});
