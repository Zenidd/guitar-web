import { INSTRUMENTS, sampleFile, type InstrumentId } from '../instruments';
import { parseNote } from '../theory/notes';
import { buildChain, type Chain } from './chain';
import { nearestSample, slidePlan } from './samples';

type Voice = { src: AudioBufferSourceNode; gain: GainNode; sample: number; midi: number; bend: number; t0: number; offset: number };

const ATTACK = 0.003;
const CUT = 0.012;
const SLIDE = 0.015;

const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

/** Plays real guitar samples: one voice per string; pitch moves with playbackRate (bend, vibrato, slide). */
export class AudioEngine {
  readonly ctx: AudioContext;
  private master: DynamicsCompressorNode;
  private chain: Chain | null = null;
  private buffers = new Map<InstrumentId, Map<number, AudioBuffer>>();
  private current: InstrumentId | null = null;
  private voices = new Map<number, Voice>();
  private silentAudio: HTMLAudioElement | null = null;

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createDynamicsCompressor();
    this.master.threshold.value = -14;
    this.master.knee.value = 10;
    this.master.ratio.value = 4;
    this.master.attack.value = 0.003;
    this.master.release.value = 0.15;
    this.master.connect(this.ctx.destination);
  }

  /** Call from a user gesture. Makes audio play even with the iPhone's silent switch on. */
  async unlock(): Promise<void> {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) {
      session.type = 'playback';
    } else if (!this.silentAudio) {
      this.silentAudio = new Audio(silentWavUrl());
      this.silentAudio.loop = true;
      this.silentAudio.setAttribute('playsinline', '');
      void this.silentAudio.play().catch(() => undefined);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  /** Loads (once) and activates an instrument. */
  async load(id: InstrumentId): Promise<void> {
    if (!this.buffers.has(id)) {
      const inst = INSTRUMENTS[id];
      const entries = await Promise.all(
        inst.notes.map(async (n) => {
          const res = await fetch(import.meta.env.BASE_URL + sampleFile(inst, n));
          if (!res.ok) throw new Error(`No se pudo cargar ${n}`);
          return [parseNote(n), await this.ctx.decodeAudioData(await res.arrayBuffer())] as const;
        }),
      );
      this.buffers.set(id, new Map(entries));
    }
    this.stopAll();
    this.chain?.output.disconnect();
    this.chain = buildChain(this.ctx, INSTRUMENTS[id].chain);
    this.chain.output.connect(this.master);
    this.current = id;
  }

  noteOn(string: number, midi: number, velocity: number): void {
    const old = this.voices.get(string);
    if (old) this.fadeOut(old, CUT);
    const v = this.startVoice(midi, 0, velocity);
    if (v) this.voices.set(string, v);
    if (debug) console.log('noteOn', string, midi, velocity.toFixed(2), this.ctx.baseLatency, this.ctx.outputLatency);
  }

  slideTo(string: number, midi: number): void {
    const v = this.voices.get(string);
    const bufs = this.current && this.buffers.get(this.current);
    if (!v || !bufs) return;
    const plan = slidePlan(v.sample, midi, v.bend, [...bufs.keys()]);
    v.midi = midi;
    if (plan.kind === 'ramp') {
      this.rampRate(v, plan.rate, SLIDE);
      return;
    }
    // A much closer sample exists: cross-fade to it, continuing from the same point of the note's decay
    // (not from its pluck) and at the current level, so the slide is not heard as a new attack.
    const elapsed = (this.ctx.currentTime - v.t0) * v.src.playbackRate.value + v.offset;
    const nv = this.startVoice(midi, v.bend, v.gain.gain.value, false, elapsed);
    this.fadeOut(v, SLIDE * 2);
    if (nv) this.voices.set(string, nv);
  }

  bend(string: number, semitones: number): void {
    const v = this.voices.get(string);
    if (!v) return;
    v.bend = semitones;
    const p = v.src.playbackRate;
    const now = this.ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(2 ** ((v.midi + semitones - v.sample) / 12), now, 0.01);
  }

  noteOff(string: number): void {
    const v = this.voices.get(string);
    if (!v || !this.current) return;
    this.voices.delete(string);
    this.fadeOut(v, INSTRUMENTS[this.current].release);
  }

  stopAll(): void {
    for (const v of this.voices.values()) this.fadeOut(v, CUT);
    this.voices.clear();
  }

  private startVoice(midi: number, bend: number, level: number, attack = true, offset = 0): Voice | null {
    const bufs = this.current && this.buffers.get(this.current);
    if (!bufs || !this.chain) return null;
    const { sample } = nearestSample(midi, [...bufs.keys()]);
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = bufs.get(sample)!;
    const from = Math.min(offset, Math.max(0, src.buffer.duration - 0.05));
    src.playbackRate.value = 2 ** ((midi + bend - sample) / 12);
    const gain = this.ctx.createGain();
    const peak = attack ? 0.15 + 0.85 * level : level;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + (attack ? ATTACK : SLIDE));
    src.connect(gain).connect(this.chain.input);
    src.start(now, from);
    src.onended = () => gain.disconnect();
    return { src, gain, sample, midi, bend, t0: now, offset: from };
  }

  private rampRate(v: Voice, rate: number, time: number) {
    const p = v.src.playbackRate;
    const now = this.ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(rate, now + time);
  }

  private fadeOut(v: Voice, time: number) {
    const now = this.ctx.currentTime;
    const g = v.gain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.setTargetAtTime(0, now, time / 3);
    v.src.stop(now + time * 2 + 0.05);
  }
}

/** A 0.1 s silent WAV, looped by an <audio> element so iOS < 17 plays Web Audio with the mute switch on. */
function silentWavUrl(): string {
  const rate = 8000;
  const n = rate / 10;
  const buf = new DataView(new ArrayBuffer(44 + n));
  const str = (o: number, s: string) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); buf.setUint32(4, 36 + n, true); str(8, 'WAVEfmt ');
  buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
  buf.setUint32(24, rate, true); buf.setUint32(28, rate, true); buf.setUint16(32, 1, true); buf.setUint16(34, 8, true);
  str(36, 'data'); buf.setUint32(40, n, true);
  for (let i = 0; i < n; i++) buf.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
