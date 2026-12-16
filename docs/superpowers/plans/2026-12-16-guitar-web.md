# guitar-web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A touch guitar fretboard web app for iPhone landscape (feel of GarageBand's notes mode), deployed at `guitar.jpypc.com`.

**Architecture:** Vite + TypeScript, no UI framework. Pure modules (music theory, geometry, gesture state machine, sample selection) are unit-tested; a canvas renderer draws the fretboard; a Web Audio engine plays real guitar samples with one voice per string, pitch moved by `playbackRate` (bend/vibrato/slide). Built to static files and served by nginx from `jpypc-infra/static/guitar/`.

**Tech Stack:** TypeScript 5, Vite 6, Vitest, vite-plugin-pwa (Workbox), Web Audio API, Canvas 2D, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-16-guitar-web-design.md` (reference image: `docs/superpowers/specs/referencia-garageband.png`). The UI copy is in Spanish.

## Global Constraints

- Repo `Zenidd/guitar-web`, public; local path `~/Documents/guitar-web`.
- Target iPhone landscape, iOS 16.4+ Safari; 15 frets visible, scroll to fret 22.
- No transport/recording, no chords mode, no accounts or server.
- Nothing taken from GarageBand/Apple: all drawing, textures and icons are original.
- Samples: free licence only (default tonejs-instruments, CC-BY 3.0), credited in-app; ≤ 5 MB per instrument; samples every ≤ 3 semitones.
- Every touch on the strings sounds; it never scrolls. Scrolling only on the bottom maple strip or ◀ ▶.
- Page never zooms, scrolls, selects text or opens context menus.
- Settings persist in `localStorage` key `guitar-web:settings`.
- Deployed as static site `guitar` in `jpypc-infra`, `noindex: true`, no auth.

## Review Focus

- Finger lands exactly on a string boundary or fret wire → it resolves to one string/fret deterministically (nearest string centre; fret = space the x falls in, fret 0 left of the nut's right edge).
- Finger moves off the fretboard vertically during a big bend → bend clamps at +2 semitones and the note keeps sounding (no noteOff until pointerup/pointercancel).
- `pointercancel` (iOS system gesture, notification pull) → every voice of that pointer stops; no stuck notes.
- Changing instrument or tuning while notes sound → all voices stop cleanly before switching.
- Settings in `localStorage` are corrupt or from an older shape → app starts with defaults instead of crashing.

---

## File Structure

```
guitar-web/
  index.html                  canvas + overlay containers, viewport meta
  vite.config.ts              base './', PWA plugin
  public/samples/<inst>/<Note><oct>.mp3   downloaded samples
  public/icons/…              original app icons
  scripts/fetch-samples.sh    downloads & trims sample sets
  src/
    main.ts                   wires everything
    theory/notes.ts           midi ↔ names/freq
    theory/scales.ts          scale catalogue + membership
    theory/tunings.ts         tuning presets per instrument family
    instruments.ts            instrument catalogue (samples, chain, strings, look)
    settings.ts               load/save settings
    fretboard/geometry.ts     layout + hit testing
    fretboard/gestures.ts     pointer state machine → musical events
    fretboard/render.ts       canvas drawing
    fretboard/textures.ts     procedural ebony/maple/nacre textures
    audio/samples.ts          nearest-sample selection
    audio/engine.ts           AudioEngine (voices, unlock, loading)
    audio/chain.ts            per-instrument effect chain
    ui/topbar.ts              tabs + popovers (guitar, tuning, scale, learn)
    ui/shell.ts               fullscreen, rotate prompt, install hint, credits
    styles.css
  tests/…                     vitest, mirrors src/
```

---

### Task 1: Repo scaffold + music theory

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `README.md`
- Create: `src/theory/notes.ts`, `src/theory/scales.ts`, `src/theory/tunings.ts`
- Test: `tests/theory/notes.test.ts`, `tests/theory/scales.test.ts`, `tests/theory/tunings.test.ts`

**Interfaces:**
- Produces:
  - `type Notation = 'es' | 'en'`
  - `noteName(midi: number, notation: Notation): string` (sharps; es: `Do Do# Re Re# Mi Fa Fa# Sol Sol# La La# Si`)
  - `pitchClass(midi: number): number` (0–11)
  - `parseNote(s: string): number` (`'E2'` → 40, `'C#3'` → 49)
  - `type ScaleId = 'major'|'minor'|'pentaMajor'|'pentaMinor'|'blues'|'harmonicMinor'|'melodicMinor'|'dorian'|'phrygian'|'lydian'|'mixolydian'|'locrian'`
  - `SCALES: Record<ScaleId, { name: string; intervals: number[] }>` (Spanish names)
  - `inScale(midi: number, root: number /*0–11*/, scale: ScaleId): boolean`
  - `type TuningFamily = 'guitar' | 'bass'`
  - `type Tuning = { id: string; name: string; notes: number[] }` — notes low→high as MIDI
  - `TUNINGS: Record<TuningFamily, Tuning[]>`

- [ ] **Step 1:** `git init` in `~/Documents/guitar-web` (spec already there), `pnpm init`, add `vite typescript vitest` dev deps, `"test": "vitest run"`, `"build": "tsc --noEmit && vite build"`. Create the GitHub repo: `gh repo create Zenidd/guitar-web --public --source . --remote origin`.
- [ ] **Step 2: Write failing tests**

```ts
expect(parseNote('E2')).toBe(40); expect(parseNote('C#3')).toBe(49);
expect(noteName(60,'en')).toBe('C'); expect(noteName(61,'es')).toBe('Do#'); expect(noteName(67,'es')).toBe('Sol');
expect(inScale(64, 9, 'pentaMinor')).toBe(true);  // E in A minor penta
expect(inScale(65, 9, 'pentaMinor')).toBe(false); // F
expect(SCALES.blues.intervals).toEqual([0,3,5,6,7,10]);
expect(SCALES.harmonicMinor.intervals).toEqual([0,2,3,5,7,8,11]);
const std = TUNINGS.guitar.find(t => t.id === 'standard')!; expect(std.notes).toEqual([40,45,50,55,59,64]);
expect(TUNINGS.guitar.find(t=>t.id==='dropD')!.notes).toEqual([38,45,50,55,59,64]);
expect(TUNINGS.guitar.find(t=>t.id==='dadgad')!.notes).toEqual([38,45,50,55,57,62]);
expect(TUNINGS.guitar.find(t=>t.id==='openG')!.notes).toEqual([38,43,50,55,59,62]);
expect(TUNINGS.guitar.find(t=>t.id==='openD')!.notes).toEqual([38,45,50,54,57,62]);
expect(TUNINGS.guitar.find(t=>t.id==='openE')!.notes).toEqual([40,47,52,56,59,64]);
expect(TUNINGS.guitar.find(t=>t.id==='halfDown')!.notes).toEqual([39,44,49,54,58,63]);
expect(TUNINGS.guitar.find(t=>t.id==='wholeDown')!.notes).toEqual([38,43,48,53,57,62]);
expect(TUNINGS.guitar.find(t=>t.id==='dropC')!.notes).toEqual([36,43,48,53,57,62]);
expect(TUNINGS.bass.map(t=>t.id)).toEqual(['standard','dropD','halfDown']);
expect(TUNINGS.bass[0].notes).toEqual([28,33,38,43]);
```
- [ ] **Step 3:** Run `pnpm test` → FAIL (modules missing).
- [ ] **Step 4:** Implement the three modules. Scale intervals: major `0,2,4,5,7,9,11`, minor `0,2,3,5,7,8,10`, pentaMajor `0,2,4,7,9`, pentaMinor `0,3,5,7,10`, melodicMinor `0,2,3,5,7,9,11`, modes by rotation of major.
- [ ] **Step 5:** `pnpm test` → PASS.
- [ ] **Step 6:** Commit `feat: scaffold and music theory`, push.

### Task 2: Fretboard geometry and hit testing

**Files:** Create `src/fretboard/geometry.ts`; Test `tests/fretboard/geometry.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `type Layout = { width: number; height: number; topStrip: number; bottomStrip: number; pickupWidth: number; nutX: number; nutWidth: number; stringCount: number; firstFret: number /*scroll, in frets, fractional*/; visibleFrets: 15; maxFret: 22 }`
  - `makeLayout(width: number, height: number, stringCount: number, firstFret = 0): Layout` — proportions from the reference image: topStrip ≈ 0.13·h (below the app's own top edge, no transport bar), bottomStrip ≈ 0.05·h, pickupWidth ≈ 0.09·w, nutWidth ≈ 0.027·w.
  - `fretX(layout, n: number): number` — x of fret wire n, real spacing (`1 - 2^(-n/12)`), scaled so fret `firstFret+15` lands at the right edge.
  - `stringY(layout, s: number): number` — s=0 is the lowest-pitched string, drawn at the bottom.
  - `type Zone = { kind: 'string'; string: number; fret: number } | { kind: 'strum'; string: number } | { kind: 'scroll' } | { kind: 'none' }`
  - `hitTest(layout, x: number, y: number): Zone` — x < nutX+nutWidth and ≥ pickupWidth → fret 0; x < pickupWidth → strum; y in bottom strip → scroll; top strip → none.
  - `stringSpacing(layout): number`
- [ ] **Step 1: Failing tests** — with `makeLayout(1000, 400, 6)`: `stringY(l,0) > stringY(l,5)`; `fretX(l,15)` ≈ 1000 (±1); `fretX(l,2)-fretX(l,1) > fretX(l,13)-fretX(l,12)`; `hitTest(l, 30, stringY(l,2))` → `{kind:'strum',string:2}`; a point midway between fretX 4 and 5 on string 3 → `{kind:'string',string:3,fret:5}`; point exactly on `stringY(l,3)+stringSpacing(l)/2 - 0.01` → string 3; `y = 395` → scroll; `y = 5` → none; with `firstFret = 7`, the left of the visible board maps to fret 8.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat: fretboard geometry`.

### Task 3: Gesture state machine

**Files:** Create `src/fretboard/gestures.ts`; Test `tests/fretboard/gestures.test.ts`

**Interfaces:**
- Consumes: `Layout`, `hitTest`, `stringSpacing` from Task 2.
- Produces:
  - `type MusicEvent = { type: 'noteOn'; string: number; fret: number; velocity: number } | { type: 'slide'; string: number; fret: number } | { type: 'bend'; string: number; semitones: number } | { type: 'noteOff'; string: number } | { type: 'scroll'; deltaFrets: number }`
  - `class GestureTracker { constructor(getLayout: () => Layout); down(id: number, x: number, y: number, t: number): MusicEvent[]; move(id, x, y, t): MusicEvent[]; up(id): MusicEvent[]; cancel(id): MusicEvent[]; cancelAll(): MusicEvent[] }`
- Rules (from spec): one sounding owner per string. The most recent finger on a string owns it, so a new finger on the same string emits `noteOn` (the engine cuts the old voice). When the owner lifts and another finger still holds that string, emit `slide` to that finger's fret. Otherwise emit `noteOff`. Bend = `min(2, |Δy| / (1.5·spacing) · 2)` semitones, measured from the touch-down y, and it stays with the finger even off its string. A horizontal move into another fret space on the same owned string emits `slide`. A strum finger emits `noteOn` for each string centre it crosses, fretted at the highest fret held on that string or 0. Velocity is `clamp(0.35 + speed_px_per_ms·0.4, 0.35, 1)`. A string held by a fretting finger is re-attacked, and that finger stays owner for bend and slide. A scroll finger emits `scroll` with `Δx / fretWidthAtCentre`.
- [ ] **Step 1: Failing tests** covering: tap → noteOn/noteOff; two fingers on two strings → two noteOns, lift one → only its noteOff; vertical drag 1.5 spacings → `bend 2`, 3 spacings → still `2`; horizontal drag across a fret wire → `slide` with new fret and no noteOff; strum from top to bottom across 6 strings → six noteOns in crossing order, string with a held finger at fret 3 uses fret 3; `cancel(id)` → noteOff for that pointer's string; `cancelAll()` → noteOff for every sounding string; finger in scroll strip never emits noteOn.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat: gesture tracker`.

### Task 4: Samples and audio engine

**Files:** Create `scripts/fetch-samples.sh`, `public/samples/**`, `src/instruments.ts`, `src/audio/samples.ts`, `src/audio/chain.ts`, `src/audio/engine.ts`, `CREDITS.md`; Test `tests/audio/samples.test.ts`, `tests/instruments.test.ts`

**Interfaces:**
- Consumes: `parseNote` (Task 1).
- Produces:
  - `type InstrumentId = 'acoustic' | 'nylon' | 'electric' | 'distorted' | 'bass'`
  - `INSTRUMENTS: Record<InstrumentId, { name: string; family: TuningFamily; samples: string /*folder*/; notes: string[] /*sample note names*/; chain: 'clean' | 'acoustic' | 'drive' | 'bass'; look: 'rosewoodAcoustic' | 'ebonyClassical' | 'ebonyElectric' | 'bass'; release: number }>` — Spanish names: Acústica, Clásica, Eléctrica, Eléctrica distorsionada, Bajo.
  - `nearestSample(midi: number, available: number[]): { sample: number; rate: number }` (rate = `2^((midi-sample)/12)`; ties → lower sample)
  - `class AudioEngine { unlock(): Promise<void>; load(id: InstrumentId): Promise<void>; noteOn(string: number, midi: number, velocity: number): void; slideTo(string: number, midi: number): void; bend(string: number, semitones: number): void; noteOff(string: number): void; stopAll(): void }`
- [ ] **Step 1:** Write `scripts/fetch-samples.sh`. It downloads from `https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples/{guitar-acoustic,guitar-nylon,guitar-electric,bass-electric}/` into its own new download directory, then copies only the needed notes into `public/samples/<inst>/`. It keeps every note ≤ 3 semitones apart and covers 2 semitones below the lowest tuning (Drop C, MIDI 36; bass halfDown 27) up to fret 22 + 2 on the top string. Check each set's real file list and licence first. Record the source and the licence in `CREDITS.md`. Verify the result with `du -sh public/samples/*` ≤ 5 MB each. If a set is missing range, pitch-shift it from the nearest sample and note this.
- [ ] **Step 2: Failing tests** — `nearestSample(45,[43,47])` → `{sample:43, rate: 2**(2/12)}`; `nearestSample(47,[43,47]).rate === 1`; every instrument's sample notes, parsed, have consecutive gaps ≤ 3; `INSTRUMENTS.distorted.samples === INSTRUMENTS.electric.samples`.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement `samples.ts` and `instruments.ts` → PASS.
- [ ] **Step 5:** Implement `chain.ts` with `buildChain(ctx, kind): { input: AudioNode; output: AudioNode }`. `drive` is pre-gain → `WaveShaperNode` (tanh curve, 4× oversample) → highpass 80 Hz → peaking 2.5 kHz → lowpass 5 kHz (speaker sim) → output gain. `acoustic`, `clean` and `bass` use light EQ. Add a light compressor before the destination to stop clipping with 6 strings.
- [ ] **Step 6:** Implement `engine.ts`. Each string has one voice: `AudioBufferSourceNode` → `GainNode` → chain. `noteOn` cuts the existing voice of that string (12 ms fade) and starts a new one with a 3 ms attack. `slideTo` ramps `playbackRate` over 15 ms to the new pitch, re-selecting the sample only if the rate would leave [0.7, 1.45]; if so, it crossfades to a new voice. `bend` uses `setTargetAtTime` with τ 0.01 on `playbackRate` (base rate × 2^(st/12)). `noteOff` releases with the instrument's `release`. `unlock()` resumes the context on the first touch and sets `navigator.audioSession.type = 'playback'` where available, otherwise it plays a looping silent `<audio>` element. Create the `AudioContext` with `latencyHint: 'interactive'`. `load` decodes all samples of the instrument in parallel and caches them per id.
- [ ] **Step 7:** `pnpm test` → PASS; `pnpm build` → no type errors.
- [ ] **Step 8:** Commit `feat: samples and audio engine` (samples included).

### Task 5: Canvas fretboard renderer

**Files:** Create `src/fretboard/textures.ts`, `src/fretboard/render.ts`, minimal `src/main.ts` wiring geometry + gestures + engine (acoustic, standard tuning); Modify `index.html`, `src/styles.css`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - `type RenderState = { layout: Layout; look: Look; tuning: number[]; pressed: Map<number /*string*/, { fret: number; bend: number }>; marks: { string: number; fret: number; label?: string; root: boolean }[] }`
  - `class FretboardRenderer { constructor(canvas: HTMLCanvasElement); resize(cssW: number, cssH: number, dpr: number): void; draw(state: RenderState): void }`
- Visual target is `docs/superpowers/specs/referencia-garageband.png`, without the black transport bar. The board is dark ebony with fine horizontal grain. The nickel fret wires have a highlight and a shadow. The nut is bone coloured. Trapezoid nacre inlays sit at 3/5/7/9/12/15/17/19/21. The strings get thicker towards the bottom: the bottom 3 (or all 4 on bass) are wound with a subtle repeating texture, the top 3 are plain, and all have a metallic gradient. Flamed orange maple runs on the top and bottom strips. The pickup area has a dark body, a black pill and two screws. The `look` variants change the board and inlay colours. Textures are generated once into offscreen canvases. A pressed string shows a subtle highlight, and a bent string is drawn displaced, following the finger. Redraw only on change, inside `requestAnimationFrame`.
- [ ] **Step 1:** Implement the renderer and wire `main.ts`. Pointer events on the canvas feed `GestureTracker`, and its events go to `AudioEngine` and the render state. Set `touch-action:none`, `user-select:none`, `-webkit-touch-callout:none`, and prevent `contextmenu` and `gesturestart`.
- [ ] **Step 2:** Run `pnpm dev`, open in the browser pane at 844×390 (iPhone landscape), take a screenshot, and compare it side by side with the reference image. Iterate on proportions and materials until it matches. Check that 15 frets are visible, the inlays are at 3, 5, 7, 9, 12 and 15, and string 0 is at the bottom.
- [ ] **Step 3:** Click strings in the pane and check the console for no errors and audio playing (`engine` debug log behind `?debug`).
- [ ] **Step 4:** Commit `feat: fretboard renderer`.

### Task 6: Top bar, learn mode, settings

**Files:** Create `src/settings.ts`, `src/ui/topbar.ts`; Modify `src/main.ts`, `src/styles.css`; Test `tests/settings.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 4, 5.
- Produces:
  - `type Settings = { instrument: InstrumentId; tuningId: string; customTuning: number[] | null; scale: { root: number; id: ScaleId } | null; showScale: boolean; learn: boolean; notation: Notation; firstFret: number }`
  - `DEFAULT_SETTINGS: Settings` (acoustic, standard, scale null, learn false, notation 'es', firstFret 0)
  - `loadSettings(storage: Storage): Settings` (invalid JSON or invalid fields → defaults merged field by field; switching to bass with a guitar tuning id → bass standard)
  - `saveSettings(storage: Storage, s: Settings): void`
  - `currentTuning(s: Settings): number[]`
  - `mountTopBar(root: HTMLElement, get: () => Settings, set: (patch: Partial<Settings>) => void): void`
- [ ] **Step 1: Failing tests** — garbage JSON → defaults; `{instrument:'bass', tuningId:'dadgad'}` → `tuningId 'standard'` and `currentTuning` length 4; `customTuning` overrides the preset; round-trip save/load is equal; unknown `instrument` → `'acoustic'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `settings.ts` → PASS.
- [ ] **Step 4:** Implement the top bar as tabs on the top maple strip, right-aligned, styled like the reference «Escala» tab. The tabs are: guitar name (popover listing the 5 instruments), tuning (preset list plus a per-string ± semitone editor with note names), «Escala» (root picker with 12 notes, scale list, and an on/off toggle) and «Aprender» (toggle plus Do/C notation). When learn is on, every position shows its note name. When a scale is set, its notes are marked on the board, in both modes: discreet dots with learn off, labelled with learn on, and the root gets an accent colour. Any instrument or tuning change calls `engine.stopAll()` first. Scrolling (the bottom strip and ◀ ▶ placed on it) clamps `firstFret` to [0, 7] and persists it. Popovers close on an outside tap, and that tap never sounds a note.
- [ ] **Step 5:** In the browser pane, check that switching to the bass gives 4 strings, Drop D changes the bottom string label, the A minor pentatonic marks are correct (spot-check A on fret 5 of the 6th string as root), and reloading keeps the settings.
- [ ] **Step 6:** Commit `feat: top bar, scales, learn mode, settings`.

### Task 7: Fullscreen, PWA, iOS shell, credits

**Files:** Create `src/ui/shell.ts`, `public/icons/*` (original icon: a stylised fretboard), `public/manifest` via plugin; Modify `vite.config.ts`, `index.html`, `src/main.ts`

**Interfaces:**
- Consumes: `AudioEngine.unlock` (Task 4).
- Produces: `mountShell(root: HTMLElement, onFirstTouch: () => void): void`
- Behaviour: on first load, a «Toca para empezar» overlay. Its tap calls `engine.unlock()` and loads the instrument; on non-iOS it also calls `requestFullscreen()` and `screen.orientation.lock('landscape')` (ignoring errors). On iPhone Safari not in standalone mode (`!navigator.standalone`), the overlay also shows how to add it to the home screen (Compartir → Añadir a pantalla de inicio), with a «Más tarde» option remembered in localStorage. Portrait orientation shows a «Gira el móvil» screen. A small «i» in the top strip opens the credits from `CREDITS.md`. Viewport: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`; respect `env(safe-area-inset-*)` so the notch never covers the strings. `apple-mobile-web-app-capable`, status bar `black-translucent`.
- Manifest via `vite-plugin-pwa`: name «Guitar», `display: 'fullscreen'`, `orientation: 'landscape'`, background `#1a0f0a`. Workbox precaches the app shell. Samples use a `CacheFirst` runtime cache, so each instrument works offline after first use.
- [ ] **Step 1:** Implement. **Step 2:** `pnpm build && pnpm preview`. In the browser pane, check the overlay, the portrait prompt (resize to 390×844) and the manifest in DevTools via `javascript_tool` (`navigator.serviceWorker.controller` after reload). **Step 3:** Commit `feat: fullscreen, PWA and iOS shell`, push.

### Task 8: Deploy to guitar.jpypc.com

**Files (in `~/Documents/jpypc-infra`):** Modify `ansible/host_vars/jpyp-node.yml`, `Makefile`, `docs/arquitectura.md`; Create `static/guitar/` (build output)

- [ ] **Step 1:** Add a `guitar` target next to `patron`. It refuses if `$(GUITAR_DIR)` (default `../guitar-web`) has uncommitted changes, runs `pnpm -C $(GUITAR_DIR) install --frozen-lockfile && pnpm -C $(GUITAR_DIR) build`, then `rsync -a --delete $(GUITAR_DIR)/dist/ static/guitar/` and echoes the commit.
- [ ] **Step 2:** Add a site entry after `patron`, with a Spanish comment like the others: `name: guitar`, `domains: [guitar.jpypc.com]`, `static: true`, `noindex: true`. Add a row to the table in `docs/arquitectura.md`.
- [ ] **Step 3:** Run `make guitar`, then `make check`. Expected: only the guitar vhost, cert and static files change.
- [ ] **Step 4:** Ask the user before running `make deploy SITE=guitar` (it changes the live server). After deploying, `curl -sI https://guitar.jpypc.com` → 200 with security headers; `curl -s https://guitar.jpypc.com/manifest.webmanifest` → JSON.
- [ ] **Step 5:** Commit in jpypc-infra `feat(guitar): web estática guitar.jpypc.com`. Ask the user before `git push` (shared repo).
- [ ] **Step 6:** Hand the user the URL to test on their iPhone (add to home screen, try every gesture, tune sound by ear). Their feedback drives a tuning pass.
