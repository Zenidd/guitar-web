/** Procedural materials, drawn once into offscreen canvases. Nothing here comes from an image file. */

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

export type WoodTone = { base: string; light: string; dark: string };

export const BOARD_TONES: Record<string, WoodTone> = {
  ebony: { base: '#17110e', light: 'rgba(120,80,55,0.10)', dark: 'rgba(0,0,0,0.35)' },
  rosewood: { base: '#2b1a12', light: 'rgba(150,95,60,0.12)', dark: 'rgba(0,0,0,0.30)' },
};

/** Dark fingerboard with fine horizontal grain. */
export function boardTexture(w: number, h: number, tone: WoodTone, seed = 7): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  const r = rng(seed);
  g.fillStyle = tone.base;
  g.fillRect(0, 0, c.width, c.height);
  const lines = Math.round(c.height / 1.6);
  for (let i = 0; i < lines; i++) {
    const y = r() * c.height;
    g.strokeStyle = r() < 0.55 ? tone.dark : tone.light;
    g.lineWidth = 0.4 + r() * 1.6;
    g.globalAlpha = 0.4 + r() * 0.6;
    g.beginPath();
    const amp = r() * 2;
    const freq = 0.002 + r() * 0.004;
    const phase = r() * 6.28;
    const x0 = r() * c.width * 0.3 - c.width * 0.1;
    const x1 = x0 + c.width * (0.4 + r() * 0.9);
    for (let x = x0; x <= x1; x += 12) g.lineTo(x, y + Math.sin(x * freq + phase) * amp);
    g.stroke();
  }
  g.globalAlpha = 1;
  // Soft edge shading, like a rounded board catching less light at the borders.
  const shade = g.createLinearGradient(0, 0, 0, c.height);
  shade.addColorStop(0, 'rgba(0,0,0,0.45)');
  shade.addColorStop(0.08, 'rgba(0,0,0,0)');
  shade.addColorStop(0.92, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = shade;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Flamed maple in warm orange: vertical flame figure over a horizontal grain. */
export function mapleTexture(w: number, h: number, seed = 3): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  const r = rng(seed);
  const base = g.createLinearGradient(0, 0, c.width, 0);
  base.addColorStop(0, '#a9480f');
  base.addColorStop(0.3, '#c8621a');
  base.addColorStop(0.5, '#d97424');
  base.addColorStop(0.75, '#c45d18');
  base.addColorStop(1, '#a3450f');
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  // Flame: narrow bright/dark vertical bands with a slow wobble.
  const p1 = r() * 10;
  const p2 = r() * 10;
  for (let x = 0; x < c.width; x++) {
    const v = Math.sin(x * 0.09 + Math.sin(x * 0.013 + p1) * 3) * 0.6 + Math.sin(x * 0.031 + p2) * 0.4;
    g.fillStyle = v > 0 ? `rgba(255,170,90,${v * 0.22})` : `rgba(70,18,0,${-v * 0.28})`;
    g.fillRect(x, 0, 1, c.height);
  }
  for (let i = 0; i < c.height * 0.8; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(90,30,5,0.08)' : 'rgba(255,220,170,0.06)';
    g.fillRect(0, r() * c.height, c.width, 0.6 + r());
  }
  const gloss = g.createLinearGradient(0, 0, 0, c.height);
  gloss.addColorStop(0, 'rgba(255,200,140,0.10)');
  gloss.addColorStop(0.45, 'rgba(255,240,210,0)');
  gloss.addColorStop(1, 'rgba(40,10,0,0.25)');
  g.fillStyle = gloss;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Mother-of-pearl: pale with soft iridescent patches. */
export function nacreTexture(w: number, h: number, seed = 11): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  const r = rng(seed);
  g.fillStyle = '#eee8dc';
  g.fillRect(0, 0, c.width, c.height);
  const tints = ['rgba(200,215,230,0.35)', 'rgba(235,215,200,0.35)', 'rgba(210,230,215,0.3)', 'rgba(255,250,240,0.3)'];
  for (let i = 0; i < 60; i++) {
    const x = r() * c.width;
    const y = r() * c.height;
    const rad = (0.1 + r() * 0.5) * Math.max(c.width, c.height);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    const tint = tints[i % tints.length];
    grd.addColorStop(0, tint);
    grd.addColorStop(1, tint.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = grd;
    g.fillRect(0, 0, c.width, c.height);
  }
  return c;
}
