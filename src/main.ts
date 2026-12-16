import './styles.css';
import { AudioEngine } from './audio/engine';
import { makeLayout, hitTest, stringSpacing, type Layout } from './fretboard/geometry';
import { GestureTracker, type MusicEvent } from './fretboard/gestures';
import { FretboardRenderer, type RenderState } from './fretboard/render';
import { INSTRUMENTS } from './instruments';
import { TUNINGS } from './theory/tunings';

const canvas = document.createElement('canvas');
canvas.id = 'board';
document.body.append(canvas);

const engine = new AudioEngine();
const renderer = new FretboardRenderer(canvas);
const instrument = INSTRUMENTS.acoustic;
const tuning = TUNINGS.guitar[0].notes;

let layout: Layout = makeLayout(innerWidth, innerHeight, tuning.length);
const tracker = new GestureTracker(() => layout);
const state: RenderState = {
  layout, look: instrument.look, pressed: new Map(), plucked: new Map(), marks: [], labels: false,
};

function resize() {
  layout = makeLayout(innerWidth, innerHeight, tuning.length, layout.firstFret);
  state.layout = layout;
  renderer.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  requestDraw();
}

let frame = 0;
function requestDraw() {
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick() {
  frame = 0;
  if (renderer.draw(state)) requestDraw();
}

function apply(events: MusicEvent[]) {
  for (const e of events) {
    switch (e.type) {
      case 'noteOn':
        engine.noteOn(e.string, tuning[e.string] + e.fret, e.velocity);
        state.plucked.set(e.string, performance.now());
        break;
      case 'slide': engine.slideTo(e.string, tuning[e.string] + e.fret); break;
      case 'bend': engine.bend(e.string, e.semitones); break;
      case 'noteOff': engine.noteOff(e.string); break;
      case 'scroll':
        layout = makeLayout(layout.width, layout.height, layout.stringCount, layout.firstFret + e.deltaFrets);
        state.layout = layout;
        break;
    }
  }
  requestDraw();
}

// Finger drawing: which string each pointer presses, and how far it pulls it.
const fingers = new Map<number, { string: number; y0: number }>();
function updatePressed(id: number, x: number, y: number) {
  const f = fingers.get(id);
  if (!f) return;
  const max = stringSpacing(layout) * 1.5;
  state.pressed.set(f.string, { x, dy: Math.max(-max, Math.min(max, y - f.y0)) });
}
function releasePressed(id: number) {
  const f = fingers.get(id);
  fingers.delete(id);
  if (f && ![...fingers.values()].some((o) => o.string === f.string)) state.pressed.delete(f.string);
}

let started: Promise<void> | null = null;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  started ??= engine.unlock().then(() => engine.load('acoustic'));
  canvas.setPointerCapture(e.pointerId);
  const zone = hitTest(layout, e.clientX, e.clientY);
  if (zone.kind === 'string') {
    fingers.set(e.pointerId, { string: zone.string, y0: e.clientY });
    updatePressed(e.pointerId, e.clientX, e.clientY);
  }
  apply(tracker.down(e.pointerId, e.clientX, e.clientY, e.timeStamp));
});
canvas.addEventListener('pointermove', (e) => {
  updatePressed(e.pointerId, e.clientX, e.clientY);
  apply(tracker.move(e.pointerId, e.clientX, e.clientY, e.timeStamp));
});
canvas.addEventListener('pointerup', (e) => {
  releasePressed(e.pointerId);
  apply(tracker.up(e.pointerId));
});
canvas.addEventListener('pointercancel', (e) => {
  releasePressed(e.pointerId);
  apply(tracker.cancel(e.pointerId));
});
for (const ev of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) apply(tracker.cancelAll());
});

addEventListener('resize', resize);
resize();
