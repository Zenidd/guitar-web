import { INSTRUMENTS, type InstrumentId } from '../instruments';
import { currentTuning, presetsFor, type Settings } from '../settings';
import { noteName } from '../theory/notes';
import { SCALES, type ScaleId } from '../theory/scales';

type Get = () => Settings;
type Set = (patch: Partial<Settings>) => void;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** Pointer handlers on buttons: act on pointerup so a tap never reaches the fretboard. */
function onTap(e: HTMLElement, fn: () => void) {
  e.addEventListener('pointerdown', (ev) => ev.stopPropagation());
  e.addEventListener('click', (ev) => {
    ev.stopPropagation();
    fn();
  });
}

const withOctave = (midi: number, s: Settings) => `${noteName(midi, s.notation)}${Math.floor(midi / 12) - 1}`;

/** Tabs on the top maple strip (guitar, tuning, scale, learn) and their popovers. */
export function mountTopBar(root: HTMLElement, get: Get, set: Set, extra: HTMLElement[] = []): { refresh: () => void } {
  const bar = el('div', 'topbar');
  const backdrop = el('div', 'backdrop');
  const pop = el('div', 'popover');
  root.append(backdrop, pop, bar);
  let open: string | null = null;

  const close = () => {
    open = null;
    backdrop.hidden = pop.hidden = true;
    render();
  };
  backdrop.hidden = pop.hidden = true;
  backdrop.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    close();
  });

  const toggle = (id: string) => {
    open = open === id ? null : id;
    render();
  };

  const tab = (id: string, label: string, active = false) => {
    const b = el('button', `tab${open === id ? ' open' : ''}${active ? ' active' : ''}`, label);
    onTap(b, () => toggle(id));
    return b;
  };

  function render() {
    const s = get();
    bar.replaceChildren(
      ...extra,
      el('div', 'spacer'),
      tab('guitar', INSTRUMENTS[s.instrument].name),
      tab('tuning', s.customTuning ? 'Afinación propia' : presetsFor(s.instrument).find((t) => t.id === s.tuningId)!.name),
      tab('scale', s.scale && s.showScale ? `${noteName(s.scale.root, s.notation)} ${SCALES[s.scale.id].name}` : 'Escala', !!(s.scale && s.showScale)),
      tab('learn', 'Aprender', s.learn),
    );
    if (!open) {
      backdrop.hidden = pop.hidden = true;
      return;
    }
    backdrop.hidden = pop.hidden = false;
    pop.replaceChildren(...content(open, s));
  }

  function item(label: string, selected: boolean, fn: () => void) {
    const b = el('button', `item${selected ? ' selected' : ''}`, label);
    onTap(b, () => {
      fn();
      render();
    });
    return b;
  }

  function content(id: string, s: Settings): HTMLElement[] {
    switch (id) {
      case 'guitar':
        return [
          el('h3', '', 'Guitarra'),
          ...(Object.keys(INSTRUMENTS) as InstrumentId[]).map((k) =>
            item(INSTRUMENTS[k].name, s.instrument === k, () => set({ instrument: k })),
          ),
        ];
      case 'tuning': {
        const tuning = currentTuning(s);
        const editor = el('div', 'tuner');
        // Highest string first, as on the screen.
        for (let i = tuning.length - 1; i >= 0; i--) {
          const row = el('div', 'tuner-row');
          const shift = (d: number) => () => {
            const next = [...tuning];
            next[i] = Math.min(96, Math.max(12, next[i] + d));
            set({ customTuning: next });
          };
          const minus = el('button', 'round', '−');
          const plus = el('button', 'round', '+');
          onTap(minus, () => { shift(-1)(); render(); });
          onTap(plus, () => { shift(1)(); render(); });
          row.append(el('span', 'string-no', `${tuning.length - i}ª`), minus, el('span', 'note', withOctave(tuning[i], s)), plus);
          editor.append(row);
        }
        const presets = el('div', 'col');
        presets.append(
          ...presetsFor(s.instrument).map((t) =>
            item(t.name, !s.customTuning && s.tuningId === t.id, () => set({ tuningId: t.id, customTuning: null })),
          ),
        );
        const right = el('div', 'col');
        right.append(el('h4', '', 'Cuerda a cuerda'), editor);
        const cols = el('div', 'columns');
        cols.append(presets, right);
        return [el('h3', '', 'Afinación'), cols];
      }
      case 'scale': {
        const roots = el('div', 'roots');
        for (let r = 0; r < 12; r++) {
          roots.append(item(noteName(r, s.notation), s.scale?.root === r, () => set({ scale: { root: r, id: s.scale?.id ?? 'major' }, showScale: true })));
        }
        const list = el('div', 'col');
        list.append(
          item('Ninguna', !s.scale, () => set({ scale: null })),
          ...(Object.keys(SCALES) as ScaleId[]).map((k) =>
            item(SCALES[k].name, s.scale?.id === k, () => set({ scale: { root: s.scale?.root ?? 0, id: k }, showScale: true })),
          ),
        );
        const left = el('div', 'col');
        left.append(el('h4', '', 'Tónica'), roots, item(s.showScale ? 'Ocultar en el mástil' : 'Mostrar en el mástil', false, () => set({ showScale: !s.showScale })));
        const cols = el('div', 'columns');
        cols.append(left, list);
        return [el('h3', '', 'Escala'), cols];
      }
      case 'learn':
      default:
        return [
          el('h3', '', 'Modo aprendizaje'),
          item(s.learn ? 'Activado' : 'Desactivado', s.learn, () => set({ learn: !s.learn })),
          el('h4', '', 'Nombres de las notas'),
          item('Do, Re, Mi…', s.notation === 'es', () => set({ notation: 'es' })),
          item('C, D, E…', s.notation === 'en', () => set({ notation: 'en' })),
        ];
    }
  }

  render();
  return { refresh: render };
}
