import type { Look } from '../instruments';
import { fretX, stringSpacing, stringY, type Layout } from './geometry';
import { BOARD_TONES, boardTexture, mapleTexture, nacreTexture } from './textures';

export type Mark = { string: number; fret: number; label?: string; root: boolean; inScale: boolean };

export type RenderState = {
  layout: Layout;
  look: Look;
  /** Finger on a string: where it presses (x) and how far it pulls the string (dy, px). */
  pressed: Map<number, { x: number; dy: number }>;
  /** When each string was last plucked (performance.now() ms), for the vibration blur. */
  plucked: Map<number, number>;
  marks: Mark[];
  /** Show note labels on marks (learn mode). */
  labels: boolean;
};

type LookStyle = { board: keyof typeof BOARD_TONES; inlay: 'trapezoid' | 'dot' | 'smallDot'; strings: StringStyle[] };
type StringStyle = { wound: boolean; color: [string, string, string] };

const STEEL: [string, string, string] = ['#5d5f62', '#f6f7f8', '#7b7d80'];
const NICKEL: [string, string, string] = ['#56575a', '#e9eaeb', '#6e7073'];
const BRONZE: [string, string, string] = ['#6b4b26', '#f0d49a', '#8a6634'];
const SILVER: [string, string, string] = ['#5f6065', '#f1f1f3', '#7e8085'];
const NYLON: [string, string, string] = ['#8d8576', '#f3ecdd', '#a89f8e'];

function stringsFor(look: Look, n: number): StringStyle[] {
  return Array.from({ length: n }, (_, s) => {
    switch (look) {
      case 'rosewoodAcoustic': return { wound: s <= 3, color: s <= 3 ? BRONZE : STEEL };
      case 'ebonyClassical': return { wound: s <= 2, color: s <= 2 ? SILVER : NYLON };
      case 'bass': return { wound: true, color: NICKEL };
      default: return { wound: s <= 2, color: s <= 2 ? NICKEL : STEEL };
    }
  });
}

function styleFor(look: Look, n: number): LookStyle {
  const strings = stringsFor(look, n);
  switch (look) {
    case 'rosewoodAcoustic': return { board: 'rosewood', inlay: 'trapezoid', strings };
    case 'ebonyClassical': return { board: 'ebony', inlay: 'smallDot', strings };
    case 'bass': return { board: 'rosewood', inlay: 'trapezoid', strings };
    default: return { board: 'ebony', inlay: 'trapezoid', strings };
  }
}

const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21];

export class FretboardRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private w = 0;
  private h = 0;
  private layer: HTMLCanvasElement = document.createElement('canvas');
  private layerKey = '';
  private textures = new Map<string, HTMLCanvasElement>();
  private windPattern: CanvasPattern | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  resize(cssW: number, cssH: number, dpr: number): void {
    this.w = cssW;
    this.h = cssH;
    this.dpr = dpr;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.textures.clear();
    this.layerKey = '';
  }

  /** Draws a frame. Returns true while strings are still vibrating (call again next frame). */
  draw(state: RenderState, now = performance.now()): boolean {
    const { layout: l } = state;
    const style = styleFor(state.look, l.stringCount);
    const key = [this.w, this.h, this.dpr, l.firstFret.toFixed(3), state.look, l.stringCount].join('|');
    if (key !== this.layerKey) {
      this.drawLayer(l, style);
      this.layerKey = key;
    }
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.layer, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const vibrating = this.drawStrings(g, state, style, now);
    this.drawMarks(g, state);
    this.drawFingers(g, state);
    return vibrating;
  }

  private texture(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    let t = this.textures.get(key);
    if (!t) this.textures.set(key, (t = make()));
    return t;
  }

  private drawLayer(l: Layout, style: LookStyle): void {
    const d = this.dpr;
    this.layer.width = this.canvas.width;
    this.layer.height = this.canvas.height;
    const g = this.layer.getContext('2d')!;
    g.setTransform(d, 0, 0, d, 0, 0);
    const boardTop = l.topStrip;
    const boardBottom = l.height - l.bottomStrip;
    const boardH = boardBottom - boardTop;
    const boardLeft = l.nutX + l.nutWidth;

    // Maple strips.
    const maple = this.texture(`maple`, () => mapleTexture(l.width * d, Math.max(l.topStrip, l.bottomStrip) * d));
    g.drawImage(maple, 0, 0, l.width, l.topStrip);
    g.drawImage(maple, 0, 0, maple.width, l.bottomStrip * d, 0, boardBottom, l.width, l.bottomStrip);

    // Fingerboard.
    const board = this.texture(`board-${style.board}`, () => boardTexture(l.width * d, boardH * d, BOARD_TONES[style.board]));
    g.drawImage(board, 0, boardTop, l.width, boardH);

    // Inlays.
    for (const n of INLAYS) {
      if (n <= l.firstFret || n > l.firstFret + l.visibleFrets + 1) continue;
      const x0 = Math.max(fretX(l, n - 1), boardLeft);
      const x1 = fretX(l, n);
      if (x1 <= boardLeft) continue;
      this.drawInlay(g, style.inlay, (x0 + x1) / 2, (boardTop + boardBottom) / 2, boardH, l, n);
    }

    // Fret wires.
    const fw = Math.max(2, l.width * 0.0045);
    for (let n = Math.ceil(l.firstFret + 0.001); n <= Math.min(l.maxFret, l.firstFret + l.visibleFrets + 1); n++) {
      const x = fretX(l, n);
      if (x - fw < boardLeft) continue;
      this.drawFret(g, x, fw, boardTop, boardBottom);
    }

    // Shadow cast by the top strip, and the board's edges.
    const sh = g.createLinearGradient(0, boardTop, 0, boardTop + 6);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.fillRect(0, boardTop, l.width, 6);

    this.drawPickup(g, l, boardTop, boardH);
    this.drawNut(g, l, boardTop, boardH);
    this.drawScrollIndicator(g, l, boardBottom);
  }

  private drawInlay(g: CanvasRenderingContext2D, kind: LookStyle['inlay'], cx: number, cy: number, boardH: number, l: Layout, n: number) {
    const nacre = this.texture('nacre', () => nacreTexture(64 * this.dpr, 128 * this.dpr));
    g.save();
    g.beginPath();
    if (kind === 'trapezoid') {
      const w = l.width * 0.023;
      const hl = boardH * 0.275;
      const hr = boardH * 0.18;
      g.moveTo(cx - w / 2, cy - hl / 2);
      g.lineTo(cx + w / 2, cy - hr / 2);
      g.lineTo(cx + w / 2, cy + hr / 2);
      g.lineTo(cx - w / 2, cy + hl / 2);
      g.closePath();
    } else {
      const r = boardH * (kind === 'dot' ? 0.045 : 0.028);
      const ys = n === 12 ? [cy - boardH * 0.22, cy + boardH * 0.22] : [cy];
      for (const y of ys) {
        g.moveTo(cx + r, y);
        g.arc(cx, y, r, 0, Math.PI * 2);
      }
    }
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 2;
    g.fillStyle = '#ddd5c6';
    g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    g.drawImage(nacre, cx - 40, cy - boardH * 0.2, 80, boardH * 0.4);
    g.restore();
  }

  private drawFret(g: CanvasRenderingContext2D, x: number, fw: number, top: number, bottom: number) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(x + fw / 2, top, fw * 0.6, bottom - top);
    const grd = g.createLinearGradient(x - fw / 2, 0, x + fw / 2, 0);
    grd.addColorStop(0, '#4a4b4d');
    grd.addColorStop(0.35, '#d9dadb');
    grd.addColorStop(0.5, '#ffffff');
    grd.addColorStop(0.7, '#a9abad');
    grd.addColorStop(1, '#3c3d3f');
    g.fillStyle = grd;
    g.fillRect(x - fw / 2, top - 1, fw, bottom - top + 2);
    for (const y of [top, bottom]) {
      g.beginPath();
      g.arc(x, y, fw * 0.62, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawNut(g: CanvasRenderingContext2D, l: Layout, top: number, boardH: number) {
    const grd = g.createLinearGradient(l.nutX, 0, l.nutX + l.nutWidth, 0);
    grd.addColorStop(0, '#d9ccb0');
    grd.addColorStop(0.25, '#f6eedd');
    grd.addColorStop(0.75, '#efe5d0');
    grd.addColorStop(1, '#b9aa8c');
    g.fillStyle = grd;
    g.fillRect(l.nutX, top - 2, l.nutWidth, boardH + 4);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(l.nutX + l.nutWidth, top, 3, boardH);
    // String slots.
    g.fillStyle = 'rgba(60,45,25,0.35)';
    for (let s = 0; s < l.stringCount; s++) g.fillRect(l.nutX, stringY(l, s) - 2.5, l.nutWidth, 5);
  }

  private drawPickup(g: CanvasRenderingContext2D, l: Layout, top: number, boardH: number) {
    const pw = l.pickupWidth;
    const body = g.createLinearGradient(0, 0, pw, 0);
    body.addColorStop(0, '#0d0907');
    body.addColorStop(1, '#1b1310');
    g.fillStyle = body;
    g.fillRect(0, top, pw, boardH);
    // Cream binding arc.
    g.save();
    g.beginPath();
    g.rect(0, top, pw, boardH);
    g.clip();
    g.strokeStyle = 'rgba(225,215,195,0.85)';
    g.lineWidth = Math.max(2, boardH * 0.012);
    g.beginPath();
    g.ellipse(-pw * 0.35, top + boardH * 0.53, pw * 1.15, boardH * 0.27, 0, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.restore();
    // Black pill with a small amber light.
    const px = pw * 0.14;
    const pwid = pw * 0.44;
    const py = top + boardH * 0.13;
    const ph = boardH * 0.42;
    g.fillStyle = '#000';
    g.beginPath();
    g.roundRect(px, py, pwid, ph, pwid / 2);
    g.fill();
    g.fillStyle = '#ff8a1e';
    g.beginPath();
    g.arc(px + pwid / 2, py + ph * 0.32, Math.max(2, pwid * 0.09), 0, Math.PI * 2);
    g.fill();
    // Screws.
    for (const fy of [0.33, 0.66]) {
      const cx = pw * 0.72;
      const cy = top + boardH * fy;
      const r = Math.max(4, pw * 0.07);
      const sg = g.createRadialGradient(cx - r / 3, cy - r / 3, 1, cx, cy, r);
      sg.addColorStop(0, '#e9e9ea');
      sg.addColorStop(1, '#5b5c5e');
      g.fillStyle = sg;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2a2a2b';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(cx - r * 0.6, cy - r * 0.2);
      g.lineTo(cx + r * 0.6, cy + r * 0.2);
      g.moveTo(cx - r * 0.2, cy + r * 0.6);
      g.lineTo(cx + r * 0.2, cy - r * 0.6);
      g.stroke();
    }
  }

  private drawScrollIndicator(g: CanvasRenderingContext2D, l: Layout, boardBottom: number) {
    const range = l.maxFret - l.visibleFrets;
    if (range <= 0) return;
    const tw = l.width * 0.16;
    const tx = (l.width - tw) / 2;
    const ty = boardBottom + l.bottomStrip / 2 - 2;
    g.fillStyle = 'rgba(60,20,0,0.35)';
    g.beginPath();
    g.roundRect(tx, ty, tw, 4, 2);
    g.fill();
    const thumb = tw * (l.visibleFrets / l.maxFret);
    g.fillStyle = 'rgba(255,235,200,0.8)';
    g.beginPath();
    g.roundRect(tx + (tw - thumb) * (l.firstFret / range), ty, thumb, 4, 2);
    g.fill();
  }

  private markX(l: Layout, fret: number): number | null {
    if (fret === 0) return l.nutX + l.nutWidth / 2;
    if (fret <= l.firstFret || fret > l.firstFret + l.visibleFrets) return null;
    const x0 = Math.max(fretX(l, fret - 1), l.nutX + l.nutWidth);
    return (x0 + fretX(l, fret)) / 2;
  }

  private drawMarks(g: CanvasRenderingContext2D, s: RenderState) {
    const l = s.layout;
    const sp = stringSpacing(l);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const m of s.marks) {
      const x = this.markX(l, m.fret);
      if (x === null) continue;
      const y = stringY(l, m.string);
      const space = m.fret === 0 ? l.nutWidth * 2.2 : fretX(l, m.fret) - fretX(l, m.fret - 1);
      const full = Math.min(sp * 0.34, space * 0.4);
      if (m.inScale) {
        const r = s.labels ? full : full * 0.55;
        g.globalAlpha = s.labels ? 0.95 : 0.8;
        g.fillStyle = m.root ? '#ff8a1e' : 'rgba(245,240,230,0.92)';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      if (s.labels && m.label) {
        g.globalAlpha = m.inScale ? 1 : 0.5;
        g.fillStyle = m.inScale ? (m.root ? '#2a1203' : '#1d1612') : '#e8dccb';
        g.font = `600 ${Math.round(Math.min(full * 0.85, 13))}px -apple-system, system-ui, sans-serif`;
        g.fillText(m.label, x, y + 0.5);
      }
      g.globalAlpha = 1;
    }
  }

  private windingPattern(g: CanvasRenderingContext2D): CanvasPattern {
    if (!this.windPattern) {
      const c = document.createElement('canvas');
      c.width = 3;
      c.height = 8;
      const p = c.getContext('2d')!;
      p.strokeStyle = 'rgba(0,0,0,0.35)';
      p.lineWidth = 1;
      p.beginPath();
      p.moveTo(0, 8);
      p.lineTo(3, 0);
      p.stroke();
      this.windPattern = g.createPattern(c, 'repeat');
    }
    return this.windPattern!;
  }

  private drawStrings(g: CanvasRenderingContext2D, s: RenderState, style: LookStyle, now: number): boolean {
    const l = s.layout;
    const n = l.stringCount;
    const bass = s.look === 'bass';
    let vibrating = false;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1);
      const thick = l.height * (bass ? 0.0125 - 0.0035 * t : 0.0095 - 0.0052 * t);
      const y = stringY(l, i);
      const press = s.pressed.get(i);
      const since = s.plucked.has(i) ? (now - s.plucked.get(i)!) / 1000 : Infinity;
      const amp = since < 1.2 ? thick * 1.1 * Math.exp(-since * 4) : 0;
      if (amp > 0.15) vibrating = true;
      const st = style.strings[i];

      const path = (dy: number) => {
        g.beginPath();
        g.moveTo(0, y + dy);
        if (press && press.dy !== 0) {
          g.lineTo(press.x, y + press.dy + dy);
        }
        g.lineTo(l.width, y + dy);
      };

      // Shadow on the board.
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,0.55)';
      g.lineWidth = thick * 1.1;
      path(thick * 0.9 + 1.5);
      g.stroke();

      // Vibration blur.
      if (amp > 0.15) {
        g.globalAlpha = 0.35;
        g.strokeStyle = st.color[1];
        g.lineWidth = thick + amp * 2 * Math.abs(Math.sin(now / 9));
        path(0);
        g.stroke();
        g.globalAlpha = 1;
      }

      // Body: dark edges, bright core.
      g.lineWidth = thick;
      g.strokeStyle = st.color[2];
      path(0);
      g.stroke();
      g.lineWidth = thick * 0.45;
      g.strokeStyle = st.color[1];
      path(-thick * 0.15);
      g.stroke();
      g.lineWidth = Math.max(0.6, thick * 0.18);
      g.strokeStyle = st.color[0];
      path(thick * 0.38);
      g.stroke();
      if (st.wound) {
        g.lineWidth = thick;
        g.strokeStyle = this.windingPattern(g);
        path(0);
        g.stroke();
      }
    }
    return vibrating;
  }

  private drawFingers(g: CanvasRenderingContext2D, s: RenderState) {
    for (const [string, p] of s.pressed) {
      const y = stringY(s.layout, string) + p.dy;
      const r = stringSpacing(s.layout) * 0.45;
      const grd = g.createRadialGradient(p.x, y, 0, p.x, y, r);
      grd.addColorStop(0, 'rgba(255,240,215,0.28)');
      grd.addColorStop(1, 'rgba(255,240,215,0)');
      g.fillStyle = grd;
      g.fillRect(p.x - r, y - r, r * 2, r * 2);
    }
  }
}
