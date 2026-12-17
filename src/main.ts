import './styles.css';
import { AudioEngine } from './audio/engine';
import { makeLayout, hitTest, stringSpacing, MAX_FRET, VISIBLE_FRETS, type Layout } from './fretboard/geometry';
import { GestureTracker, type MusicEvent } from './fretboard/gestures';
import { FretboardRenderer, type RenderState } from './fretboard/render';
import { INSTRUMENTS } from './instruments';
import { computeMarks } from './marks';
import { currentTuning, loadSettings, saveSettings, type Settings } from './settings';
import { mountShell } from './ui/shell';
import { mountTopBar } from './ui/topbar';
import { stageFor, stageTransform, toStage, type Stage } from './ui/orientation';

const canvas = document.createElement('canvas');
canvas.id = 'board';
const ui = document.createElement('div');
ui.id = 'ui';
const stageEl = document.createElement('div');
stageEl.id = 'stage';
stageEl.append(canvas, ui);
document.body.append(stageEl);
let stage: Stage = stageFor(innerWidth, innerHeight);

const engine = new AudioEngine();
const renderer = new FretboardRenderer(canvas);
let settings: Settings = loadSettings(localStorage);
let tuning = currentTuning(settings);

let layout: Layout = makeLayout(stage.width, stage.height, tuning.length, settings.firstFret);
const tracker = new GestureTracker(() => layout);
const state: RenderState = {
  layout,
  look: INSTRUMENTS[settings.instrument].look,
  pressed: new Map(),
  plucked: new Map(),
  marks: computeMarks(settings, tuning),
  labels: settings.learn,
};

// Safe-area inset on the stage's left (the notch), measured from CSS env(). When the app is drawn
// rotated on a portrait screen, the screen's top edge is the stage's left.
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 0 env(safe-area-inset-left)';
document.body.append(probe);
const insetLeft = () => parseFloat(stage.rotated ? getComputedStyle(probe).paddingTop : getComputedStyle(probe).paddingLeft) || 0;

function relayout(firstFret = layout.firstFret) {
  layout = makeLayout(stage.width, stage.height, tuning.length, firstFret, insetLeft());
  state.layout = layout;
  document.documentElement.style.setProperty('--top-strip', `${layout.topStrip}px`);
  document.documentElement.style.setProperty('--board-left', `${layout.nutX + layout.nutWidth}px`);
  requestDraw();
}

function resize() {
  const next = stageFor(innerWidth, innerHeight);
  if (next.rotated !== stage.rotated) stopEverything();
  stage = next;
  stageEl.style.width = `${stage.width}px`;
  stageEl.style.height = `${stage.height}px`;
  stageEl.style.transform = stageTransform(stage);
  document.documentElement.classList.toggle('rotated', stage.rotated);
  renderer.resize(stage.width, stage.height, devicePixelRatio || 1);
  relayout();
}

let frame = 0;
function requestDraw() {
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick() {
  frame = 0;
  if (renderer.draw(state)) requestDraw();
}

function stopEverything() {
  apply(tracker.cancelAll());
  engine.stopAll();
  fingers.clear();
  state.pressed.clear();
}

function update(patch: Partial<Settings>) {
  const prev = settings;
  settings = { ...settings, ...patch };
  if (patch.instrument && INSTRUMENTS[patch.instrument].family !== INSTRUMENTS[prev.instrument].family) {
    settings.tuningId = 'standard';
    settings.customTuning = null;
  }
  const next = currentTuning(settings);
  const soundChanged = settings.instrument !== prev.instrument;
  if (soundChanged || next.join() !== tuning.join()) stopEverything();
  tuning = next;
  if (soundChanged && started) {
    const wanted = settings.instrument;
    started = started.then(() =>
      engine.load(wanted).catch(() => {
        // Could not load (e.g. offline and not cached yet): go back to the instrument that is still loaded.
        toast(`No se pudo cargar ${INSTRUMENTS[wanted].name}. Comprueba la conexión.`);
        if (settings.instrument === wanted) update({ instrument: prev.instrument, tuningId: prev.tuningId, customTuning: prev.customTuning });
      }),
    );
  }
  state.look = INSTRUMENTS[settings.instrument].look;
  state.marks = computeMarks(settings, tuning);
  state.labels = settings.learn;
  saveSettings(localStorage, settings);
  relayout(settings.firstFret);
  bar.refresh();
}

function toast(text: string) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  ui.append(t);
  setTimeout(() => t.remove(), 3500);
}

function setFirstFret(f: number) {
  const ff = Math.min(Math.max(f, 0), MAX_FRET - VISIBLE_FRETS);
  settings.firstFret = ff;
  relayout(ff);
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
      case 'scroll': setFirstFret(layout.firstFret + e.deltaFrets); break;
    }
  }
  requestDraw();
}

// Smoothly move the neck by a few frets (◀ ▶ buttons).
let anim = 0;
function scrollBy(frets: number) {
  cancelAnimationFrame(anim);
  const from = layout.firstFret;
  const to = Math.round(Math.min(Math.max(from + frets, 0), MAX_FRET - VISIBLE_FRETS));
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / 220);
    setFirstFret(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) anim = requestAnimationFrame(step);
    else saveSettings(localStorage, settings);
  };
  anim = requestAnimationFrame(step);
}
const arrow = (label: string, d: number) => {
  const b = document.createElement('button');
  b.className = 'tab arrow';
  b.textContent = label;
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  if (d) b.addEventListener('click', () => scrollBy(d));
  return b;
};
let started: Promise<void> | null = null;
const shell = mountShell(ui, async () => {
  await engine.unlock();
  started = engine.load(settings.instrument);
  await started;
});
const info = arrow('i', 0);
info.addEventListener('click', () => shell.showCredits());
const bar = mountTopBar(ui, () => settings, update, [arrow('◀', -3), arrow('▶', 3), info]);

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

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  void engine.unlock();
  canvas.setPointerCapture(e.pointerId);
  const { x, y } = toStage(stage, e.clientX, e.clientY);
  const zone = hitTest(layout, x, y);
  if (zone.kind === 'string') {
    fingers.set(e.pointerId, { string: zone.string, y0: y });
    updatePressed(e.pointerId, x, y);
  }
  apply(tracker.down(e.pointerId, x, y, e.timeStamp));
});
canvas.addEventListener('pointermove', (e) => {
  const { x, y } = toStage(stage, e.clientX, e.clientY);
  updatePressed(e.pointerId, x, y);
  apply(tracker.move(e.pointerId, x, y, e.timeStamp));
});
canvas.addEventListener('pointerup', (e) => {
  releasePressed(e.pointerId);
  apply(tracker.up(e.pointerId));
  saveSettings(localStorage, settings);
});
canvas.addEventListener('pointercancel', (e) => {
  releasePressed(e.pointerId);
  apply(tracker.cancel(e.pointerId));
});
for (const ev of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopEverything();
});

addEventListener('resize', resize);
resize();
