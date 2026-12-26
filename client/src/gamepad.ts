import { keyOf } from './binds.ts';
import type { Game } from './game.ts';

/** 藍牙或 USB 手把：遊戲中直接操作角色，選單與面板則移動畫面上的游標 */
export interface GamepadHost {
  game(): Game | null;
  /** play 操作角色；build 放置建築；rogue 噩夢試煉；menu 選單、面板或防衛戰 */
  mode(): 'play' | 'build' | 'rogue' | 'menu';
  turn(dx: number, dy: number): void; keepTurn(): void; resetTurn(): void;
  told(on: boolean): void;
}
/** 操作說明；按鈕名稱以 Xbox 手把為準 */
export const GAMEPAD_HELP: [string, string][] = [
  ['左搖桿', '移動；按下奔跑'], ['右搖桿', '轉動視角；按下潛行'], ['A', '互動、採集'], ['B', '翻滾；選單中為返回'], ['X／RT', '攻擊'], ['LT', '按住蓄力重擊'], ['Y', '自動採集'], ['RB', '鎖定目標'],
  ['LB＋X／Y／B', '主動技能 1／2／3'], ['LB＋A', '裝水'], ['LB＋LT', '舉盾格擋'], ['LB＋RB', '合擊'], ['LB＋RT', '切換夥伴指令'], ['LB＋按下右搖桿', '切換召喚物指令'], ['十字鍵', '快捷欄 1～4（上、右、下、左）'], ['LB＋十字鍵', '快捷欄 5、6、寵物、坐騎'], ['View', '背包；加 LB 為地圖'], ['Menu', '選單；加 LB 為建造'],
  ['選單中', '左搖桿移動游標、右搖桿捲動、A 點選、X 快速移動物品'], ['建造中', '右搖桿移動游標、A 放置、X 旋轉、B 離開'],
];
const DEAD = 0.25, PUSH = 0.5;
/** 按鈕編號（標準配置）對應的功能；第二欄為按住 LB 時 */
const MAP: Record<number, [string, string?]> = {
  0: ['KeyE', 'Semicolon'], 1: ['ShiftLeft', 'KeyV'], 2: ['Space', 'KeyZ'], 3: ['KeyQ', 'KeyX'], 5: ['Backquote', 'BracketLeft'], 6: ['KeyU', 'KeyP'], 7: ['Space', 'BracketRight'], 8: ['Tab', 'KeyM'], 9: ['Escape', 'KeyB'],
  11: ['KeyC', 'Quote'], 12: ['Digit1', 'Digit5'], 13: ['Digit3', 'KeyF'], 14: ['Digit4', 'KeyR'], 15: ['Digit2', 'Digit6'],
};
const WASD: [string, number, number][] = [['KeyW', 1, -1], ['KeyS', 1, 1], ['KeyA', 0, -1], ['KeyD', 0, 1]];

/** 去掉搖桿中央的誤差，回傳方向與 0～1 的力道 */
export function stick(x: number, y: number): { x: number; y: number; d: number } {
  const d = Math.min(1, Math.hypot(x, y)); if (d < DEAD) return { x: 0, y: 0, d: 0 };
  const k = Math.hypot(x, y); return { x: x / k, y: y / k, d: (d - DEAD) / (1 - DEAD) };
}

export function initGamepad(host: GamepadHost) {
  const cur = document.createElement('div'); cur.id = 'padcur'; cur.hidden = true; document.body.append(cur);
  let x = innerWidth / 2, y = innerHeight / 2, last = 0, running = false, mode: ReturnType<GamepadHost['mode']> = 'menu', turned = false, was: boolean[] = [], steering = false;
  /** 按住的按鈕對應到按下當時的功能，放開時才不會對錯 */
  const held = new Map<number | string, string>();
  const key = (type: 'keydown' | 'keyup', code: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code: keyOf(code), key: code, bubbles: true, cancelable: true }));
  const down = (id: number | string, code: string) => { held.set(id, code); key('keydown', code); };
  const up = (id: number | string) => { const c = held.get(id); if (c) { held.delete(id); key('keyup', c); } };
  const letGo = () => { for (const id of [...held.keys()]) up(id); const g = host.game(); if (g && steering) g.keys.axis = null; steering = false; };
  const at = () => document.elementFromPoint(x, y) as HTMLElement | null;
  const fire = (el: Element, type: string, button = 0, buttons = 0) => el.dispatchEvent(type.startsWith('pointer') ? new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button, buttons, pointerType: 'mouse', pointerId: 1 }) : new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button, buttons }));
  const click = () => {
    const el = at(); if (!el) return;
    fire(el, 'pointerdown', 0, 1); fire(el, 'mousedown', 0, 1);
    const f = el.closest<HTMLElement>('input,textarea,select'); f?.focus();
    fire(el, 'pointerup'); fire(el, 'mouseup');
    if (f instanceof HTMLSelectElement) { f.selectedIndex = (f.selectedIndex + 1) % f.options.length; f.dispatchEvent(new Event('change', { bubbles: true })); return; } // 下拉選單無法由程式展開，改為切換到下一項
    if (f instanceof HTMLInputElement && f.type === 'range') { const b = f.getBoundingClientRect(), lo = Number(f.min || 0), hi = Number(f.max || 100); f.value = String(lo + (hi - lo) * Math.max(0, Math.min(1, (x - b.left) / b.width))); f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return; }
    (at() ?? el).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  };
  const scroll = (dx: number, dy: number) => { for (let el = at(); el; el = el.parentElement) { const s = getComputedStyle(el); if ((/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) || (/auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1)) { el.scrollBy(dx, dy); return; } } };
  const place = () => { cur.style.translate = `${x}px ${y}px`; };
  const slide = (s: ReturnType<typeof stick>, dt: number) => {
    if (!s.d) return; const v = (180 + 900 * s.d * s.d) * dt;
    x = Math.max(2, Math.min(innerWidth - 3, x + s.x * v)); y = Math.max(2, Math.min(innerHeight - 3, y + s.y * v)); place(); cur.hidden = false;
    const g = host.game(); if (g) g.mouse = { x, y }; const el = at(); if (el) fire(el, 'mousemove');
  };
  addEventListener('mousemove', (e) => { if (e.isTrusted && (e.movementX || e.movementY)) cur.hidden = true; }); // 改用滑鼠時收起游標

  const frame = (now: number) => {
    const p = [...navigator.getGamepads()].find((o) => o?.connected);
    if (!p) { letGo(); running = false; cur.hidden = true; was = []; host.told(false); return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!document.hasFocus()) { letGo(); was = p.buttons.map((b) => b.pressed || b.value > PUSH); return; }
    const m = host.mode(); if (m !== mode) { letGo(); mode = m; if (m === 'menu' || m === 'build') { x = innerWidth / 2; y = innerHeight / 2; place(); cur.hidden = false; } else cur.hidden = true; }
    const L = stick(p.axes[0] ?? 0, p.axes[1] ?? 0), R = stick(p.axes[2] ?? 0, p.axes[3] ?? 0), on = p.buttons.map((b) => b.pressed || b.value > PUSH), lb = !!on[4], g = host.game();
    if (mode === 'menu') { slide(L, dt); if (R.d) scroll(R.x * R.d * 900 * dt, R.y * R.d * 900 * dt); }
    else if (mode === 'rogue') { for (const [c, axis, sign] of WASD) { const want = L.d > 0 && (axis ? L.y : L.x) * sign > 0.38; if (want !== held.has(c)) { if (want) down(c, c); else up(c); } } }
    else if (g) {
      if (L.d) { g.keys.axis = [L.x, L.y]; steering = true; if (mode === 'play') g.mouse = { x: innerWidth / 2 + L.x * 160, y: innerHeight / 2 + L.y * 160 }; }
      else if (steering) { g.keys.axis = null; g.keys.run = false; steering = false; }
      if (mode === 'build') slide(R, dt); else if (R.d) { host.turn(-R.x * R.d * 2.4 * dt, R.y * R.d * 1.4 * dt); turned = true; } else if (turned) { turned = false; host.keepTurn(); }
    }
    on.forEach((b, i) => {
      if (b === !!was[i]) return;
      if (!b) return up(i);
      if (mode === 'menu') { if (i === 0) click(); else if (i === 2) { const el = at(); if (el) fire(el, 'contextmenu', 2); } else if (i === 1 || i === 9) down(i, 'Escape'); else if (i === 8 && g && !g.paused) down(i, 'Tab'); return; }
      if (mode === 'build') { if (i === 0) { const v = document.getElementById('view')!, el = at() ?? v; if (el === v || v.contains(el)) { fire(el, 'mousedown', 0, 1); fire(el, 'mouseup'); } else click(); return; } if (i === 1) return down(i, 'Escape'); if (i === 2) return down(i, 'KeyR'); }
      if (i === 10) { if (g && mode === 'play') g.keys.run = true; return; }
      if (i === 11 && lb) return host.resetTurn();
      const a = MAP[i], c = a && ((lb && a[1]) || a[0]); if (c) down(i, c);
    });
    was = on;
  };
  const start = () => { if (running) return; running = true; last = performance.now(); mode = host.mode(); place(); cur.hidden = mode === 'play' || mode === 'rogue'; host.told(true); requestAnimationFrame(frame); };
  addEventListener('gamepadconnected', start);
  if ([...(navigator.getGamepads?.() ?? [])].some((o) => o?.connected)) start();
}
