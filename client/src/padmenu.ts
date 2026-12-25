import { buzz, canBuzz, facing, MOVABLE, pad, resetPad, savePad, SIZES, TEXTS } from './pad.ts';
import { touch } from './touch.ts';
import { modal } from './ui.ts';
import { binds, BINDS, keyLabel, keyName, keyOf, rebind, setBinds, usable } from './binds.ts';
import { codeOf } from './keys.ts';
import { GAMEPAD_HELP } from './gamepad.ts';

/** 操作與字體設定；live 表示遊戲中，才能看著按鈕調整位置 */
export function padMenu(back: () => void, live: boolean, cls = '') {
  const opts = (k: string, l: [unknown, string][], now: unknown) => `<div class="opts">${l.map(([v, n]) => `<button data-set="${k}" data-v="${v}" class="${v === now ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const m = modal(`<div class="card padcard"><h2>🎮 操作與字體</h2><h3>字體大小</h3>${opts('text', TEXTS, pad.text)}${touch.on ? `<h3>慣用手</h3>${opts('left', [[false, '右手（搖桿在左）'], [true, '左手（搖桿在右）']], pad.left)}<h3>按鈕大小</h3>${opts('size', SIZES, pad.size)}${canBuzz ? `<h3>震動</h3>${opts('buzz', [[true, '開'], [false, '關']], pad.buzz)}` : ''}` : '<p>慣用手、按鈕大小與位置，請在手機或平板上設定。</p>'}
    <details class="padhelp"><summary>手把操作說明</summary><p>接上藍牙或 USB 手把，按任一按鈕就能使用。</p><dl>${GAMEPAD_HELP.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></details>
    <div class="row"><button id="pdkeys">⌨️ 自訂鍵盤按鍵</button>${touch.on && live ? '<button id="pdmove">移動按鈕位置</button>' : ''}<button class="main" id="pdok">返回</button></div></div>`, cls);
  m.querySelectorAll<HTMLElement>('[data-set]').forEach((b) => { b.onclick = () => {
    Object.assign(pad, { [b.dataset.set!]: JSON.parse(b.dataset.v!) }); savePad(); buzz(20); padMenu(back, live, cls);
  }; });
  m.querySelector<HTMLElement>('#pdok')!.onclick = back;
  m.querySelector<HTMLElement>('#pdkeys')!.onclick = () => keyMenu(() => padMenu(back, live, cls), cls);
  const mv = m.querySelector<HTMLElement>('#pdmove'); if (mv) mv.onclick = () => arrange(() => padMenu(back, live, cls));
}

/** 自訂鍵盤按鍵：點一個功能，再按想用的鍵 */
function keyMenu(back: () => void, cls = '', say = '') {
  const now = binds(), m = modal(`<div class="card padcard keycard"><h2>⌨️ 自訂按鍵</h2><p>點一個功能，再按下想用的鍵。按鍵重複時兩個功能會互換；方向鍵與 Esc 固定不變。</p><p class="err good" role="status"></p>${BINDS.map(([t, l]) => `<h3>${t}</h3><div class="keygrid">${l.map(([c, n]) => `<button data-k="${c}" class="${keyOf(c) === c ? '' : 'on'}"><span>${n}</span><kbd></kbd></button>`).join('')}</div>`).join('')}<div class="row"><button id="kdef" ${Object.keys(now).length ? '' : 'disabled'}>全部還原</button><button class="main" id="kok">返回</button></div></div>`, cls);
  const out = m.querySelector<HTMLElement>('.err')!, apply = (b: Record<string, string>, t: string) => { const top = m.querySelector('.card')!.scrollTop; setBinds(b); dispatchEvent(new Event('ldid:keys')); keyMenu(back, cls, t); document.querySelector('.keycard')!.scrollTop = top; };
  out.textContent = say;
  let wait: HTMLElement | null = null;
  const stop = () => { wait?.classList.remove('wait'); if (wait) wait.querySelector('kbd')!.textContent = keyName(wait.dataset.k!); wait = null; removeEventListener('keydown', press, true); };
  const press = (e: KeyboardEvent) => {
    if (!wait?.isConnected) return stop();
    e.preventDefault(); e.stopImmediatePropagation();
    const raw = codeOf(e), c = raw === 'ShiftRight' ? 'ShiftLeft' : raw, id = wait.dataset.k!, name = wait.querySelector('span')!.textContent!;
    if (c === 'Escape') return stop();
    if (!usable(c)) { out.textContent = c ? '這個鍵不能使用，換一個試試' : '按鍵被輸入法攔截，請先切換成英文輸入'; return; }
    stop(); apply(rebind(binds(), id, c), `${name} 改為 ${keyLabel(c)}`);
  };
  m.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => { b.querySelector('kbd')!.textContent = keyName(b.dataset.k!); b.onclick = () => { stop(); wait = b; b.classList.add('wait'); b.querySelector('kbd')!.textContent = '按鍵…'; b.blur(); addEventListener('keydown', press, true); }; });
  m.querySelector<HTMLElement>('#kdef')!.onclick = () => { stop(); apply({}, '已還原成預設按鍵'); };
  m.querySelector<HTMLElement>('#kok')!.onclick = () => { stop(); back(); };
}

/** 拖曳按鈕到想要的位置；直向與橫向分開記錄 */
function arrange(done: () => void) {
  const m = modal('<div class="padbar"><b>拖曳按鈕調整位置</b><small>直向與橫向分開記錄</small><div class="row"><button class="main" id="pdend">完成</button><button id="pdreset">全部還原</button></div></div>', 'clear');
  document.body.classList.add('padedit');
  let cur: { el: HTMLElement; id: string; pid: number; x: number; y: number; from: [number, number]; box: DOMRect } | null = null;
  const down = (e: PointerEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('.padbar')) return;
    e.preventDefault(); e.stopPropagation();
    // 搖桿本身不接收觸控，改用座標判斷
    const hit = MOVABLE.map((id) => [id, document.querySelector<HTMLElement>(id)] as const).find(([, el]) => { const b = el?.getBoundingClientRect(); return b && b.width && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; });
    if (hit && !cur) { cur = { id: hit[0], el: hit[1]!, pid: e.pointerId, x: e.clientX, y: e.clientY, from: pad.pos[facing()][hit[0]] ?? [0, 0], box: hit[1]!.getBoundingClientRect() }; hit[1]!.classList.add('moving'); }
  };
  const move = (e: PointerEvent) => {
    if (!cur || e.pointerId !== cur.pid) return;
    const b = cur.box, lim = (d: number, lo: number, hi: number) => Math.max(Math.min(lo, 0), Math.min(Math.max(hi, 0), d));
    const dx = lim(e.clientX - cur.x, 2 - b.left, innerWidth - 2 - b.right), dy = lim(e.clientY - cur.y, 2 - b.top, innerHeight - 2 - b.bottom);
    pad.pos[facing()][cur.id] = [cur.from[0] + dx / innerWidth, cur.from[1] + dy / innerHeight];
    savePad();
  };
  const up = (e: PointerEvent) => { if (cur?.pid === e.pointerId) { cur.el.classList.remove('moving'); cur = null; buzz(12); } };
  const stop = (e: Event) => { if (!(e.target as HTMLElement).closest?.('.padbar')) { e.preventDefault(); e.stopPropagation(); } };
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('click', stop, true);
  m.querySelector<HTMLElement>('#pdreset')!.onclick = resetPad;
  m.querySelector<HTMLElement>('#pdend')!.onclick = () => {
    removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('click', stop, true);
    document.body.classList.remove('padedit'); done();
  };
}
