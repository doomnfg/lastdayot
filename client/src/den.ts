import { DEN, DEN_KEY, denToken, denWave } from '../../shared/den.ts';
import { count1 } from '../../shared/codex.ts';
import { CAVE_CELL } from '../../shared/worldgen.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { denGateGeo, mercyRing, mesh } from './models.ts';
import type { Collider } from './physics.ts';
import { resolve } from './physics.ts';

const FOE = 'dfoe';
/** 怪物屋的戰鬥：封門、兩波怪物、清光後開門 */
export class DenFight {
  on = false;
  private wave = 0; private wait = 0; private seq = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  private get den() { return this.g.p.zone === 'maze' ? this.g.world.den : undefined; }
  get cleared() { return this.g.zone.gone.includes(DEN_KEY); }
  get left() { return this.g.enemies.filter((e) => e.id.startsWith(FOE)).length; }
  /** 載入樓層時畫出地上的標記 */
  load() { this.on = false; const d = this.den; if (d && !this.cleared) { this.g.put('denring', mercyRing('#ff5a3a'), d.x, d.z, 0, 5); } }
  get colliders(): Collider[] { return this.on && this.den ? this.den.gates.map((q) => ({ ...q, w: CAVE_CELL, d: CAVE_CELL, tall: true })) : []; }
  private spawn() {
    const g = this.g, d = this.den!;
    for (const t of denWave(g.s.maze.d, this.wave)) {
      let x = d.x, z = d.z;
      for (let i = 0; i < 12; i++) { x = d.x + (Math.random() - 0.5) * (d.r * 2 - 2); z = d.z + (Math.random() - 0.5) * (d.r * 2 - 2); if (Math.hypot(x - g.p.x, z - g.p.z) > 3.2) break; }
      const q = resolve(g.cs, x, z, 0.5); g.spawnFoe(t, q.x, q.z, `${FOE}${this.seq++}`); g.powers.wave('#ff3a2a', 1, q.x, q.z);
    }
  }
  update(dt: number) {
    const g = this.g, d = this.den;
    if (!d || this.cleared || g.p.hp <= 0) return;
    if (!this.on) {
      if (Math.max(Math.abs(g.p.x - d.x), Math.abs(g.p.z - d.z)) > d.r - 1.3) return;
      this.on = true; this.wave = 0; this.wait = 0.9; g.auto.stop();
      d.gates.forEach((q, i) => g.put(`dgate${i}`, mesh(denGateGeo()), q.x, q.z, Math.abs(q.x - d.x) > d.r ? Math.PI / 2 : 0));
      g.rebuild(); sfx.denshut(); g.view.shake = 1; g.ui.toast('怪物屋！出入口被封死了，清光怪物才能離開', 'bad'); return;
    }
    if ((this.wait -= dt) > 0) return;
    if (this.wave < DEN.waves && !this.left) { this.spawn(); this.wave++; sfx.warn(); this.wait = 1.2; g.ui.toast(`第 ${this.wave}/${DEN.waves} 波`, 'bad'); return; }
    if (this.wave >= DEN.waves && !this.left) this.win();
  }
  private win() {
    const g = this.g, d = this.den!, n = denToken(g.s.maze.d);
    this.on = false; g.zone.gone.push(DEN_KEY); d.gates.forEach((_, i) => g.drop(`dgate${i}`)); g.drop('denring'); g.rebuild();
    for (const b of g.world.boxes) if (b.id.startsWith(DEN_KEY)) g.drawBox(b);
    sfx.denopen(); g.powers.wave('#ffd23a', 6, d.x, d.z); g.give('token', n); g.gain(40 + g.s.maze.d * 12);
    count1(g.s, 'den');
    g.ui.toast(`清光怪物屋！寶箱解鎖了，另外獲得代幣 ×${n}`, 'good'); g.ui.save();
  }
}
