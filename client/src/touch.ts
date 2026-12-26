import { rideable } from '../../shared/mount.ts';
import { campOf } from '../../shared/camp.ts';
import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { Game } from './game.ts';
import { bindText } from './binds.ts';
import { touchText } from './keys.ts';
import { buzz, pad } from './pad.ts';

/** on：目前以觸控操作。最後一次是用手指點就切成觸控，用滑鼠點則切回鍵盤滑鼠 */
export const touch = { on: typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches };
/** 觸控時把按鍵說明換成畫面上的按鈕名稱 */
export const hint = (s: string) => (touch.on ? touchText(s) : bindText(s));

export interface PadHost {
  game(): Game | null;
  /** 對話框、視窗或防衛戰開啟中，不處理移動與攻擊 */
  busy(): boolean;
  command(code: string): void;
  more(): void;
  zoom(ratio: number): void;
  /** 兩指一起拖曳轉動鏡頭；放開後記住角度 */
  orbit(dx: number, dy: number): void;
  settled(): void;
  /** 切換觸控與鍵盤滑鼠時重畫介面 */
  changed(): void;
}
const $ = (id: string) => document.getElementById(id)!;
/** 放大過的元素，位移量也會被放大，要先除回來 */
const zoomOf = (el: HTMLElement) => (el as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
/** 搖桿半徑；推到 RUN 倍以外開始奔跑，縮回 WALK 倍以內恢復步行 */
const R = 52, DEAD = 9, RUN = 1.3, WALK = 1.05;
/** 按住畫面多久才開始攻擊；這段時間內第二根手指按下則視為縮放 */
const WAIT = 140;
interface Finger { kind: 'stick' | 'aim' | 'build' | 'pinch'; x: number; y: number; ox: number; oy: number; at: number; timer: number; out: boolean }

export function initTouch(canvas: HTMLElement, host: PadHost) {
  const fingers = new Map<number, Finger>(), held = new Map<number, { code: string; el: HTMLElement }>();
  const stick = $('stick'), knob = stick.firstElementChild as HTMLElement;
  let gap = 0;
  const set = (on: boolean) => { document.body.classList.toggle('touch', on); if (on !== touch.on) { touch.on = on; host.changed(); } };
  set(touch.on);
  addEventListener('pointerdown', (e) => set(e.pointerType !== 'mouse'), true);
  addEventListener('contextmenu', (e) => { if (touch.on && (e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault(); });

  const rest = () => { stick.classList.remove('live', 'run'); stick.style.translate = knob.style.translate = ''; };
  const aimAt = (f: Finger) => { const g = host.game(); if (g) g.mouse = { x: f.x, y: f.y }; };
  const onStick = (x: number, y: number, building: boolean) => {
    const b = stick.getBoundingClientRect(), near = Math.hypot(x - b.left - b.width / 2, y - b.top - b.height / 2) < R * 1.7;
    return near || (!building && (pad.left ? innerWidth - x : x) < innerWidth * 0.45 && y > innerHeight * 0.38);
  };
  const steer = (f: Finger) => {
    const k = host.game()!.keys, dx = f.x - f.ox, dy = f.y - f.oy, d = Math.hypot(dx, dy), s = Math.min(1, R / (d || 1));
    const z = zoomOf(stick); knob.style.translate = `${dx * s / z}px ${dy * s / z}px`;
    k.axis = d > DEAD ? [dx / d, dy / d] : null;
    if (!f.out && d > R * RUN) f.out = k.run = true;
    else if (f.out && d < R * WALK) f.out = k.run = false;
    stick.classList.toggle('run', f.out);
  };
  const spread = () => { const [a, b] = [...fingers.values()].filter((f) => f.kind === 'pinch'); return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  /** 兩指的中點 */
  const middle = (): [number, number] => { const l = [...fingers.values()].filter((f) => f.kind === 'pinch'); return [l.reduce((a, f) => a + f.x, 0) / l.length, l.reduce((a, f) => a + f.y, 0) / l.length]; };
  let mid: [number, number] = [0, 0];
  const toPinch = (f: Finger) => {
    clearTimeout(f.timer);
    const g = host.game()!;
    if (f.kind === 'stick') { g.keys.axis = null; g.keys.run = false; rest(); } else if (f.kind === 'aim') g.keys.release('Mouse');
    f.kind = 'pinch';
  };

  canvas.addEventListener('pointerdown', (e) => {
    const g = host.game();
    if (e.pointerType === 'mouse' || !g || host.busy()) return;
    const now = performance.now(), all = [...fingers.values()], building = !!g.buildTool;
    const f: Finger = { kind: 'aim', x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, at: now, timer: 0, out: false };
    // 兩指幾乎同時按下，或畫面上已有一根非搖桿的手指，就是縮放
    const mate = all.find((o) => o.kind !== 'pinch' && now - o.at < 250 && Math.hypot(o.x - o.ox, o.y - o.oy) < 12);
    const free = !all.some((o) => o.kind === 'stick');
    if (mate && all.length === 1) { toPinch(mate); f.kind = 'pinch'; }
    else if (free && onStick(f.x, f.y, building)) f.kind = 'stick';
    else if (building) f.kind = 'build';
    else if (all.some((o) => o.kind === 'aim')) return;
    fingers.set(e.pointerId, f);
    if (f.kind === 'pinch') { gap = spread(); mid = middle(); }
    else if (f.kind === 'stick') {
      stick.style.translate = ''; const b = stick.getBoundingClientRect();
      const z = zoomOf(stick); stick.style.translate = `${(f.x - b.left - b.width / 2) / z}px ${(f.y - b.top - b.height / 2) / z}px`; stick.classList.add('live');
    } else {
      aimAt(f);
      if (f.kind === 'aim') f.timer = window.setTimeout(() => { if (!host.busy()) host.game()?.keys.press('Mouse'); }, WAIT);
    }
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (!host.game() || host.busy()) return;
    if (f.kind === 'stick') steer(f);
    else if (f.kind === 'pinch') { const d = spread(); if (d && gap) { host.zoom(gap / d); const m = middle(); host.orbit(m[0] - mid[0], m[1] - mid[1]); mid = m; } gap = d; }
    else aimAt(f);
  });
  const lift = (e: PointerEvent) => {
    const g = host.game(), h = held.get(e.pointerId), f = fingers.get(e.pointerId);
    if (h) { held.delete(e.pointerId); h.el.classList.remove('down'); g?.keys.release(h.code); }
    if (!f) return;
    fingers.delete(e.pointerId); clearTimeout(f.timer);
    if (f.kind === 'pinch') { gap = 0; host.settled(); }
    if (f.kind === 'stick') { if (g) { g.keys.axis = null; g.keys.run = false; } rest(); }
    else if (f.kind === 'aim' && g) {
      if (e.type === 'pointerup' && performance.now() - f.at < WAIT && !host.busy()) g.keys.press('Mouse'); // 短按攻擊一次
      g.keys.release('Mouse');
    }
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

  // 投擲鈕：按住拖曳決定方向與距離，拖回原位取消，點一下自動瞄準
  const FAR = 78, NEAR = 16, tossBtn = $('ptoss');
  let throwing: { id: number; x: number; y: number; out: boolean } | null = null;
  tossBtn.addEventListener('pointerdown', (e) => {
    const g = host.game();
    if (!g || host.busy() || !touch.on || throwing) return;
    e.preventDefault(); buzz(8);
    if (g.toss.begin('pad')) { throwing = { id: e.pointerId, x: e.clientX, y: e.clientY, out: false }; tossBtn.classList.add('down'); }
  });
  addEventListener('pointermove', (e) => {
    const t = throwing, g = host.game();
    if (!t || t.id !== e.pointerId || !g) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y, d = Math.hypot(dx, dy), on = d > NEAR;
    if (on) t.out = true;
    tossBtn.classList.toggle('off', t.out && !on); g.toss.drag(dx / (d || 1), dy / (d || 1), on ? Math.min(1, d / FAR) : 0);
  });
  const toss = (e: PointerEvent) => {
    const t = throwing, g = host.game();
    if (!t || t.id !== e.pointerId) return;
    throwing = null; tossBtn.classList.remove('down', 'off');
    if (e.type === 'pointercancel' || (t.out && !g?.toss.aim?.pad)) g?.toss.cancel(); else g?.toss.release('pad');
  };
  addEventListener('pointerup', toss); addEventListener('pointercancel', toss);

  // 按住型按鈕（攻擊、互動）與單次指令
  $('hud').addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-hold],[data-now]'), g = host.game();
    if (!el || !g || host.busy() || !touch.on) return;
    buzz(8);
    if (el.dataset.now) return host.command(el.dataset.now);
    held.set(e.pointerId, { code: el.dataset.hold!, el }); el.classList.add('down'); g.keys.press(el.dataset.hold!);
  });
  $('hud').addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-cmd]'), g = host.game();
    if (!el || !g || g.paused) return;
    const c = el.dataset.cmd!;
    if (c === 'more') host.more(); else if (c === 'place') g.buildClick(); else host.command(c);
  });
}

/** 依目前狀態更新觸控按鈕；news 為選單裡有可領或可選的項目 */
export function padFrame(g: Game, news: boolean) {
  document.body.classList.toggle('building', !!g.buildTool);
  if (!touch.on) return;
  const on = (id: string, v: boolean) => $(id).classList.toggle('on', v);
  on('psneak', g.sneak); on('pauto', g.auto.on); on('puse', !!g.target); on('pmore', news);
  const id = g.toss.current, b = $('ptoss'), key = id ? `${id}:${count(g.s.inv, id)}` : '';
  b.hidden = !id;
  if (id && b.dataset.key !== key) { b.dataset.key = key; b.innerHTML = `${item(id).icon}<small>投擲 ${count(g.s.inv, id)}</small>`; }
  const camp = g.campable; $('phome').hidden = g.p.zone !== 'home' && (!camp || !!campOf(g.s));
  const icon = camp ? '🔥' : '🔨'; if ($('phome').textContent !== icon) { $('phome').textContent = icon; $('phome').setAttribute('aria-label', camp ? '架營火' : '建造'); }
  const fill = g.target?.k === 'pond' && !g.target.sea; $('pfill').hidden = !fill;
  const st = g.s.stable; $('pride').hidden = !st?.sel || (!st.on && !rideable(g.s)); on('pride', !!st?.on);
  $('pguard').hidden = !g.canGuard; document.body.classList.toggle('shielded', g.canGuard); on('pguard', g.guardT >= 0);
  $('pheavy').hidden = fill || !g.canHeavy; on('plock', !!g.lock); $('plock').hidden = !g.lock && !g.lockable();
  $('pturn').hidden = !g.canTurn;
}
