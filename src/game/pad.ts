/** Botones del mando en la distribución estándar del navegador. */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

/** Palanca sin el temblor del centro y más fina cerca de él. */
export function stick(x: number, y: number, dead = 0.18): { x: number; y: number; len: number } {
  const d = Math.hypot(x, y);
  if (d <= dead) return { x: 0, y: 0, len: 0 };
  const len = Math.min(1, (d - dead) / (0.95 - dead));
  return { x: (x / d) * len, y: (y / d) * len, len };
}

/** Lo que cambió en los botones desde la vez pasada. */
export class PadButtons {
  private was: boolean[] = [];
  private now: boolean[] = [];

  read(buttons: ReadonlyArray<{ pressed: boolean; value: number }>) {
    this.was = this.now;
    this.now = buttons.map((b) => b.pressed || b.value > 0.5);
  }
  held = (i: number) => Boolean(this.now[i]);
  hit = (i: number) => Boolean(this.now[i] && !this.was[i]);
  up = (i: number) => Boolean(!this.now[i] && this.was[i]);
  get any() { return this.now.some((on, i) => on && !this.was[i]); }
}

export function firstPad(): Gamepad | null {
  const all = navigator.getGamepads?.() ?? [];
  return all.find((p) => p?.connected && p.mapping === 'standard') ?? all.find((p) => p?.connected && p.buttons.length >= 16 && p.axes.length >= 4) ?? null;
}

/** Cada tecla que nombran los avisos, con su botón. */
const KEY_BUTTON: Record<string, string> = {
  E: 'Y', F: 'Y', 'E/F': 'Y', 'Espacio / E / F': 'A', 'Espacio / E': 'A', Espacio: 'A', 'Clic / E': 'RT', 'Clic/E': 'RT', Clic: 'RT',
  LT: 'LT', RT: 'RT', C: 'B', Q: 'RB', R: 'X', U: 'LB + ▼', H: '▲', K: '▼', N: 'LB + ▶', B: 'LB + ◀', Z: 'LB + ▲', L: 'R3', Tab: 'Vista', Esc: 'Menú',
  T: 'LB + X', Y: 'LB + B', X: 'LB + A', G: 'LB + Y', I: 'LB + RB', V: 'LB + L3',
};
const SONY: Record<string, string> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', 'Menú': 'Options', Vista: 'Create' };

/** El aviso con los botones del mando en vez de las teclas. */
export function padText(text: string, sony = false): string {
  const name = (s: string) => (sony ? s.split(' + ').map((p) => SONY[p] ?? p).join(' + ') : s);
  return text
    .replace('[E] / [F]', '[E]')
    .replace('[B] Salir', `[${name('B')}]\u200b Salir`)
    .replace(/\[([^\]]+)\](?!\u200b)/g, (all, key: string) => (KEY_BUTTON[key] ? `[${name(KEY_BUTTON[key])}]` : all));
}

const CONTROLS = 'button:not([disabled]), input:not([disabled]):not([readonly]), select:not([disabled]), a[href], summary';

/** El menú que está encima de todo. */
function menuRoot(): ParentNode {
  const open = document.querySelectorAll('dialog[open], [role="dialog"], .z-30');
  return open[open.length - 1] ?? document;
}

function controls(): HTMLElement[] {
  return [...menuRoot().querySelectorAll<HTMLElement>(CONTROLS)].filter((el) => el.checkVisibility?.() ?? el.offsetParent !== null);
}

function focused(list: HTMLElement[]): HTMLElement | null {
  return list.find((el) => el === document.activeElement) ?? null;
}

/** Pasa al control más cercano en esa dirección; en una barra, izquierda y derecha cambian el valor. */
export function menuMove(dx: number, dy: number) {
  const list = controls();
  const from = focused(list);
  if (!from) return (list.find((el) => el.dataset.start) ?? list[0])?.focus();
  if (dx && from instanceof HTMLInputElement && from.type === 'range') {
    if (dx > 0) from.stepUp(); else from.stepDown();
    from.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const a = from.getBoundingClientRect();
  let best: HTMLElement | null = null;
  let bestAt = Infinity;
  for (const el of list) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    // Cuánto hay que avanzar y cuánto se desvía, entre bordes: así una fila ancha queda justo debajo.
    const ahead = dx ? dx * (b.x + b.width / 2 - a.x - a.width / 2) : dy * (b.y + b.height / 2 - a.y - a.height / 2);
    if (ahead < 4) continue;
    const aside = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
    const at = ahead + aside * 3 + (dx && aside > 0 ? 400 : 0);
    if (at < bestAt) { bestAt = at; best = el; }
  }
  best?.focus();
  best?.scrollIntoView({ block: 'nearest' });
}

export function menuPress() {
  const list = controls();
  (focused(list) ?? list.find((el) => el.dataset.start) ?? list[0])?.click();
}

/** Atrás: lo mismo que Esc y, si el menú no lo atiende, su botón de cerrar. */
export function menuBack() {
  const root = menuRoot();
  if (root instanceof HTMLDialogElement) return root.close();
  const close = root.querySelector<HTMLElement>('[data-back]');
  if (close) close.click();
  else (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
}
