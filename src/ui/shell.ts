/** Start screen (unlocks audio), install hint for iPhone, "turn your phone" screen and credits. */

const HINT_KEY = 'guitar-web:install-hint-dismissed';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

function h(tag: string, cls: string, html = ''): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
}

async function goFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* not allowed here: fine */
  }
}

export function mountShell(root: HTMLElement, onFirstTouch: () => Promise<void>): { showCredits: () => void } {
  const rotate = h('div', 'rotate', '<div class="phone"></div><p>Gira el móvil</p>');
  const start = h('div', 'start');
  const showHint = isIOS() && !isStandalone() && localStorage.getItem(HINT_KEY) !== '1';
  start.innerHTML = `
    <div class="start-card">
      <h1>Guitar</h1>
      <button class="start-btn">Toca para empezar</button>
      <p class="loading" hidden>Cargando sonidos…</p>
      ${showHint ? `<div class="hint">
          <p><b>Para pantalla completa</b>, instálala: pulsa <span class="share"></span> <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>.</p>
          <button class="later">Más tarde</button>
        </div>` : ''}
    </div>`;
  root.append(start, rotate);

  start.addEventListener('pointerdown', (e) => e.stopPropagation());
  start.querySelector('.later')?.addEventListener('click', (e) => {
    e.stopPropagation();
    localStorage.setItem(HINT_KEY, '1');
    start.querySelector('.hint')?.remove();
  });
  let busy = false;
  start.querySelector('.start-btn')!.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    if (!isIOS()) void goFullscreen();
    const loading = start.querySelector<HTMLElement>('.loading')!;
    loading.hidden = false;
    try {
      await onFirstTouch();
      start.remove();
    } catch {
      loading.textContent = 'No se pudieron cargar los sonidos. Toca para reintentar.';
      busy = false;
    }
  });

  const credits = h(
    'div',
    'credits',
    `<div class="credits-card">
      <h3>Créditos</h3>
      <p>Sonidos de guitarra: <a href="https://github.com/nbrosowsky/tonejs-instruments" target="_blank" rel="noopener">tonejs-instruments</a>
      de Nicholaus Brosowsky, con licencia <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC-BY 3.0</a>.
      La guitarra distorsionada es la eléctrica con un efecto de saturación propio.</p>
      <p>Mástil, texturas e iconos dibujados desde cero.</p>
      <button class="close">Cerrar</button>
    </div>`,
  );
  credits.hidden = true;
  credits.addEventListener('pointerdown', (e) => e.stopPropagation());
  credits.addEventListener('click', (e) => {
    if (e.target === credits || (e.target as HTMLElement).classList.contains('close')) credits.hidden = true;
  });
  root.append(credits);
  return { showCredits: () => (credits.hidden = false) };
}
