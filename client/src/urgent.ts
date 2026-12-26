import { ENEMIES } from '../../shared/zones.ts';
import { item } from '../../shared/items.ts';
import { URGENT, urgentFoes, urgentNow, URGENTS, winUrgent } from '../../shared/urgent.ts';
import { sfx } from './audio.ts';
import type { Extra } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { blocked, resolve } from './physics.ts';

/** 緊急委託的現場：趕到地點後守住三波；離開再回來時從同一波重新開始 */
export class UrgentRun implements Extra {
  private g: Game; private foes: Enemy[] = []; private wait = 0; private on = false; private seq = 0;
  constructor(g: Game) { this.g = g; }
  load() {
    const g = this.g, u = urgentNow(g.s); this.foes = []; this.on = !!u && u.z === g.p.zone && !g.s.visit && g.s.week === undefined; this.wait = 5;
    if (this.on) { sfx.horn(); g.ui.toast(`${URGENTS[u!.k].name}：${URGENTS[u!.k].here}`, 'bad'); }
  }
  update(dt: number) {
    if (!this.on) return;
    const g = this.g, u = urgentNow(g.s); if (!u) { this.on = false; return; }
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.send(); return; }
    this.foes = this.foes.filter((e) => e.hp > 0 && g.enemies.includes(e)); if (this.foes.length) return;
    u.wave++; if (u.wave < URGENT.waves) { this.wait = 4; sfx.quest(); g.ui.toast(`守住第 ${u.wave} 波！下一波 4 秒後到`, 'good'); g.ui.save(); return; }
    const d = URGENTS[u.k], p = winUrgent(g.s)!; this.on = false;
    g.give('token', p.token); for (const [id, n] of p.items) g.give(id, n); g.gain(p.xp); sfx.fanfare(); g.powers.wave('#ffd27a', 6);
    g.ui.toast(`${d.win}！金幣 ×${p.token}、功勳 +${p.merit}、${p.items.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}、經驗 +${p.xp}`, 'good'); g.goals(); g.ui.save();
  }
  private send() {
    const g = this.g, u = urgentNow(g.s)!, list = urgentFoes(u), base = Math.random() * 6.28; sfx.roar();
    list.forEach((t, i) => {
      const a = base + (i / list.length - 0.5) * 2.4, r = 11 + (i % 3) * 1.5; let q = resolve(g.cs, g.p.x + Math.sin(a) * r, g.p.z + Math.cos(a) * r, 0.6); const h = g.def.half - 2;
      if (Math.abs(q.x) > h || Math.abs(q.z) > h || blocked(g.cs, q.x, q.z, q.x + 0.01, q.z)) q = resolve(g.cs, Math.max(-h, Math.min(h, g.p.x - Math.sin(a) * r)), Math.max(-h, Math.min(h, g.p.z - Math.cos(a) * r)), 0.6);
      g.spawnFoe(t, q.x, q.z, `nighturg${this.seq++}`); this.foes.push(g.enemies.at(-1)!);
    });
    g.ui.toast(`第 ${u.wave + 1}/${URGENT.waves} 波！${u.wave === URGENT.waves - 1 ? `${ENEMIES[URGENTS[u.k].boss].name}帶隊來了` : `${list.length} 個敵人逼近`}`, 'bad');
  }
  get hud() { if (!this.on) return ''; const u = urgentNow(this.g.s); return u ? `${URGENTS[u.k].icon} ${URGENTS[u.k].name}<br>第 ${Math.min(URGENT.waves, u.wave + 1)}/${URGENT.waves} 波・${this.wait > 0 ? '準備迎戰' : `剩 ${this.foes.length} 個`}` : ''; }
}
