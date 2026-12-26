import { SQUAD_NAME } from '../../shared/limb.ts';
import { bulky } from './bulk.ts';
import { inert } from '../../shared/dummy.ts';
import { COMBO, comboDmg, comboGain, ORDER_IDS, ORDERS } from '../../shared/squad.ts';
import type { Order, Side } from '../../shared/squad.ts';
import { sfx } from './audio.ts';
import { keyName } from './binds.ts';
import type { Extra } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { touch } from './touch.ts';

/** 合擊能量：不同的人在幾秒內打中同一個目標就會累積 */
export class Combo implements Extra {
  energy = 0;
  private g: Game;
  private last = new Map<Enemy, Partial<Record<Side, number>>>();
  private now = 0;
  private play: { t: number; run: () => void }[] = [];
  constructor(g: Game) { this.g = g; }
  load() { this.last.clear(); this.play = []; }
  down(e: Enemy) { this.last.delete(e); }
  /** 現在能一起出手的同伴位置 */
  private get mates(): { side: Side; x: number; z: number }[] {
    const g = this.g, out: { side: Side; x: number; z: number }[] = [];
    if (g.pet && g.s.pet && g.s.pet.food > 0) out.push({ side: 'pet', x: g.pet.x, z: g.pet.z });
    for (const b of g.mates.list) if (b.active) out.push({ side: 'mate', x: b.x, z: b.z });
    if (!g.mates.active) { const u = g.p.zone === 'home' ? g.defense.units.find((c) => c.onDuty && Math.hypot(c.x - g.p.x, c.z - g.p.z) < COMBO.reach) : null; if (u) out.push({ side: 'mate', x: u.x, z: u.z }); }
    return out;
  }
  get able() { return this.mates.length > 0; }
  hit(e: Enemy, side: Side) {
    if (inert(e.id) || !this.able) return;
    const m = this.last.get(e) ?? {}; m[side] = this.now; this.last.set(e, m);
    const n = Object.values(m).filter((t) => this.now - t <= COMBO.link).length, was = this.energy;
    this.energy = Math.min(COMBO.full, was + comboGain(n));
    if (was < COMBO.full && this.energy >= COMBO.full) { sfx.charged(); this.g.ui.toast(touch.on ? '合擊準備好了！點「合擊」放出' : `合擊準備好了！按 ${keyName('BracketLeft')} 放出`, 'good'); }
  }
  /** 放出合體技：所有人同時攻擊目標與周圍的敵人 */
  unleash() {
    const g = this.g, p = g.p, no = (t: string) => { sfx.error(); g.ui.toast(t, 'bad'); };
    if (p.hp <= 0) return;
    const mates = this.mates;
    if (!mates.length) return no('要有寵物或夥伴在身邊才能合擊');
    if (this.energy < COMBO.full) return no(`合擊能量 ${Math.floor(this.energy)}%，和同伴打同一個目標會累積`);
    const near = g.enemies.filter((e) => e.hp > 0 && !inert(e.id) && e.mode !== 'flee' && e.seen >= 0.3 && Math.hypot(e.x - p.x, e.z - p.z) < COMBO.reach);
    const foe = g.lock && near.includes(g.lock) ? g.lock : near.filter((e) => e.mode !== 'idle').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!foe) return no('附近沒有正在交戰的敵人');
    this.energy = 0; const sides = mates.length + 1, dmg = comboDmg(p.level, sides), at = { x: foe.x, z: foe.z };
    foe.stun = Math.max(foe.stun, bulky(foe) ? COMBO.stun / 2 : COMBO.stun); sfx.dash();
    g.ui.float(sides > 2 ? '三位一體！' : '合擊！', p.x, p.z, 'crit');
    const color = { me: '#ffd27a', pet: '#8affc8', mate: '#7fc8ff' } as const, team = [{ side: 'me' as Side, x: p.x, z: p.z }, ...mates];
    team.forEach((m, i) => this.play.push({ t: 0.12 + i * 0.16, run: () => { g.powers.bolt(m.x, m.z, at.x, at.z, color[m.side]); g.moves.fx.line(m.x, m.z, at.x, at.z, 'sword'); g.powers.wave(color[m.side], 1.4 + i, at.x, at.z); sfx.slash(); } }));
    this.play.push({ t: 0.24 + team.length * 0.16, run: () => {
      sfx.boom(); g.view.shake = Math.max(g.view.shake, 1); g.powers.wave('#ffe9b0', COMBO.r, at.x, at.z); g.moves.fx.burst(at.x, at.z, COMBO.r * 0.7, 'star');
      for (const e of g.enemies.filter((o) => o.hp > 0 && !inert(o.id) && Math.hypot(o.x - at.x, o.z - at.z) < COMBO.r)) { const was = g.src; g.src = SQUAD_NAME; g.damage(e, dmg * (e === foe ? COMBO.main : 1), false, false, []); g.src = was; }
    } });
  }
  update(dt: number) {
    this.now += dt;
    for (const x of [...this.play]) if ((x.t -= dt) <= 0) { this.play.splice(this.play.indexOf(x), 1); x.run(); if (this.g.paused) return; }
    for (const [e] of this.last) if (!this.g.enemies.includes(e)) this.last.delete(e);
  }
}

/** 畫面上的合擊與夥伴指令列 */
export function squadBar(g: Game, el: HTMLElement, busy: boolean) {
  const mate = g.mates.active, on = !busy && (mate || (g.joint.able && g.joint.energy > 0)); el.hidden = !on; if (!on) return;
  const key = `${mate}:${touch.on}:${keyName('BracketLeft')}:${keyName('BracketRight')}`;
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = `<button class="cb" data-sq="combo" title="和寵物或夥伴打同一個目標會累積，滿了就能放出合體技"><i></i><b>💫</b><small>合擊${touch.on ? '' : `（${keyName('BracketLeft')}）`}</small></button>${mate ? ORDER_IDS.map((k) => `<button data-sq="${k}" title="${ORDERS[k].text}"><b>${ORDERS[k].icon}</b><small>${ORDERS[k].name}</small></button>`).join('') : ''}`;
    el.querySelectorAll<HTMLElement>('[data-sq]').forEach((b) => { b.onclick = () => { if (g.paused) return; const k = b.dataset.sq!; if (k === 'combo') el.dispatchEvent(new CustomEvent('combo')); else el.dispatchEvent(new CustomEvent('order', { detail: k })); }; });
  }
  const c = el.firstElementChild as HTMLElement, k = g.joint.energy / COMBO.full;
  (c.firstElementChild as HTMLElement).style.height = `${k * 100}%`; c.classList.toggle('full', k >= 1);
  el.querySelectorAll<HTMLElement>('[data-sq]').forEach((b) => { if (b.dataset.sq !== 'combo') b.classList.toggle('on', g.mates.order === (b.dataset.sq as Order)); });
}
