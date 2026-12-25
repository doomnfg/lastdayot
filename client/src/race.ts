import { ghostAt, leadAt, mark, newTrace } from '../../shared/ghost.ts';
import type { GhostRun, Trace } from '../../shared/ghost.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { Actor, nameTag } from './models.ts';

/** 每週挑戰的幽靈：記錄自己的走法，並重現對手的 */
export class Race {
  trace: Trace = newTrace();
  rival: GhostRun | null;
  private actor: Actor | null = null; private g: Game; private seen = 1; private at = { x: 0, z: 0 };
  constructor(g: Game, rival: GhostRun | null) { this.g = g; this.rival = rival; }
  /** 對手目前的樓層；超過紀錄範圍時停在最後一層 */
  get floor() { return this.rival ? ghostAt(this.rival.data, this.g.trial.sec)?.floor ?? 1 : 0; }
  update(dt: number) {
    const g = this.g, d = g.s.maze.d, sec = g.trial.sec;
    if (g.p.zone !== 'maze') return;
    mark(this.trace, d, sec, g.p.x, g.p.z);
    if (!this.rival) return;
    if (d > this.seen) {
      this.seen = d; const k = leadAt(this.rival.data, d, sec);
      if (k === null) g.ui.toast(`第 ${d} 層：${this.rival.name}沒有到過這裡！`, 'good');
      else { g.ui.toast(`第 ${d} 層：${k >= 0 ? '領先' : '落後'}${this.rival.name} ${Math.abs(k).toFixed(1)} 秒`, k >= 0 ? 'good' : 'bad'); if (k >= 0) sfx.chime(2); }
    }
    const q = ghostAt(this.rival.data, sec), here = q?.floor === d;
    if (!here) { if (this.actor) this.actor.root.visible = false; return; }
    if (!this.actor) { const a = this.actor = new Actor('player'), tag = nameTag(this.rival.name, '#9fe8ff'); a.fade(0.42); a.mat.color.set('#8fe0ff'); a.mat.depthWrite = false; tag.position.y = 2.5; a.root.add(tag); this.at = { x: q.x, z: q.z }; }
    const r = this.actor.root, dx = q.x - this.at.x, dz = q.z - this.at.z, v = Math.hypot(dx, dz) / Math.max(dt, 0.001);
    if (r.parent !== g.view.world) { g.view.world.add(r); sfx.ghost(); }
    if (v > 0.4 && v < 30) r.rotation.y = Math.atan2(dx, dz);
    this.at = { x: q.x, z: q.z }; r.visible = true; r.position.set(q.x, 0, q.z); this.actor.update(dt, Math.min(6, v < 30 ? v : 0));
  }
  /** 畫面上的一行狀態 */
  get text(): string {
    if (!this.rival) return '';
    const f = this.floor, d = this.g.s.maze.d;
    return f === d ? '在同一層' : f > d ? `在前面 ${f - d} 層` : `在後面 ${d - f} 層`;
  }
  dispose() { this.actor?.dispose(); this.actor = null; }
}
