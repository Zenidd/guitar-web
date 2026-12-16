import type { ChainKind } from '../instruments';

export type Chain = { input: AudioNode; output: AudioNode };

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, gain = 0, Q = 0.707) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.gain.value = gain;
  f.Q.value = Q;
  return f;
}

function gainNode(ctx: BaseAudioContext, value: number) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

function series(nodes: AudioNode[]): Chain {
  for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]);
  return { input: nodes[0], output: nodes[nodes.length - 1] };
}

function driveCurve(amount: number, n = 2048): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(n);
  const norm = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    // Slight asymmetry adds even harmonics, like a tube amp.
    curve[i] = Math.tanh(amount * (x + 0.08 * x * x)) / norm;
  }
  return curve;
}

/** Tone shaping per instrument. The distorted guitar is the clean electric through drive and a speaker simulation. */
export function buildChain(ctx: BaseAudioContext, kind: ChainKind): Chain {
  switch (kind) {
    case 'drive': {
      const shaper = ctx.createWaveShaper();
      shaper.curve = driveCurve(4);
      shaper.oversample = '4x';
      return series([
        filter(ctx, 'highpass', 90),
        gainNode(ctx, 7),
        shaper,
        filter(ctx, 'highpass', 80),
        filter(ctx, 'peaking', 700, -3, 1),
        filter(ctx, 'peaking', 2500, 4, 1.2),
        filter(ctx, 'lowpass', 4800, 0, 1.1),
        filter(ctx, 'lowpass', 6500),
        gainNode(ctx, 0.28),
      ]);
    }
    case 'acoustic':
      return series([filter(ctx, 'peaking', 220, -2, 1), filter(ctx, 'highshelf', 6000, 2), gainNode(ctx, 1)]);
    case 'bass':
      return series([filter(ctx, 'lowshelf', 110, 3), filter(ctx, 'lowpass', 5000), gainNode(ctx, 1)]);
    case 'clean':
    default:
      return series([filter(ctx, 'peaking', 3000, 1.5, 0.8), gainNode(ctx, 1)]);
  }
}
