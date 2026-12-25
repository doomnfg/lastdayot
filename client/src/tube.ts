import { addNoise, MOUTHS, TRACKS, TUBE, tubeSwarm } from '../../shared/tube.ts';
import { heard, sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Game } from './game.ts';
import { mesh, mouthGeo, subwayGeo } from './models.ts';
import { resolve } from './physics.ts';

/** 地鐵隧道：隧道口、會累積的聲響與定時通過的列車 */
export class Tube implements Extra {
  /** 0–100，滿了就引來怪群 */
  loud = 0;
  private next = 12; private track = 0; private way = 1; private x = 0; private live = false; private hitYou = false; private seq = 0; private calm = 0; private warned = false; private dark = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  private get here() { return this.g.p.zone === 'tunnel'; }
  private get mouth() { const z = this.g.p.zone; return z === 'subway' || z === 'tunnel' ? MOUTHS[z] : null; }
  load() {
    this.loud = 0; this.next = 14; this.live = false; this.calm = 0; this.warned = false; this.dark = 0;
    const m = this.mouth; if (m) this.g.put('mouth', mesh(mouthGeo()), m.x, m.z, this.here ? Math.PI : Math.PI / 2);
  }
  get spots(): Spot[] {
    const m = this.mouth; if (!m) return [];
    return [{ x: m.x, z: m.z, r: 1.6, hint: this.here ? 'E 走回地鐵站' : 'E 走進地鐵隧道（建議等級 13，要帶光源）', use: () => this.g.walkTo(m.to, this.here ? { x: -26.5, z: 0 } : { x: 0, z: 28 }) }];
  }
  get marks(): Mark[] { const m = this.mouth; return m ? [{ x: m.x, z: m.z, name: this.here ? '出口' : '隧道口', color: '#8fe0ff' }] : []; }
  get hud() {
    if (!this.here) return '';
    const n = Math.round(this.loud), col = n > 75 ? '#ff5a48' : n > 45 ? '#ffb84a' : '#7fd08a';
    return `<small>地鐵隧道</small>聲響 ${n}<div class="meter"><i style="width:${n}%;background:${col}"></i></div><div class="quests">${this.live || this.warned ? '<b class="no">列車通過中，離開軌道！</b>' : n > 75 ? '<b class="no">再吵下去會引來一整群</b>' : '潛行不會發出聲響'}</div>`;
  }
  noise(r: number) { if (!this.here) return r; this.loud = addNoise(this.loud, r); return r * TUBE.echo; }
  update(dt: number, speed: number) {
    const g = this.g; if (!this.here || g.p.hp <= 0) return;
    if (speed > 0.5 && !g.sneak) this.loud = Math.min(TUBE.max, this.loud + (g.running ? TUBE.run : TUBE.walk) * dt);
    this.loud = Math.max(0, this.loud - TUBE.fade * dt); this.calm -= dt;
    if (!g.lit && (this.dark -= dt) <= 0) { this.dark = 25; g.ui.toast('太暗了！把火把或手電筒拿在左手，或戴上頭燈', 'bad'); }
    if (this.loud >= TUBE.max - 0.5 && this.calm <= 0) this.swarm();
    this.train(dt);
  }
  private swarm() {
    const g = this.g; this.loud = 30; this.calm = 12;
    if (g.enemies.length > 42) return;
    const t = TRACKS.reduce((a, b) => (Math.abs(b - g.p.z) < Math.abs(a - g.p.z) ? b : a)), side = g.p.x > 0 ? -1 : 1;
    tubeSwarm(g.p.level).forEach((k, i) => { const q = resolve(g.cs, side * (30 - i * 1.3), t + (i % 3 - 1) * 1.3, 0.5); g.spawnFoe(k, q.x, q.z, `night_tube${this.seq++}`); });
    sfx.scream(); g.view.shake = 0.6; g.ui.toast('聲響太大了！黑暗中湧出一群怪物', 'bad');
  }
  private train(dt: number) {
    const g = this.g;
    if (!this.live) {
      this.next -= dt;
      if (this.next <= TUBE.warn && !this.warned) { this.warned = true; const near = [...TRACKS].sort((a, b) => Math.abs(a - g.p.z) - Math.abs(b - g.p.z)); this.track = near[Math.random() < 0.7 ? 0 : 1]; this.way = Math.random() < 0.5 ? -1 : 1; sfx.horn(); g.ui.toast(`${this.track > 0 ? '南側' : '北側'}軌道有列車接近！`, 'bad'); }
      if (this.next > 0) { if (this.warned && Math.floor(this.next * 3) !== Math.floor((this.next + dt) * 3)) g.powers.wave('#ff4a3a', 1.6, this.way * -28, this.track); return; }
      this.live = true; this.warned = false; this.hitYou = false; this.x = this.way * -(g.def.half + 14);
    }
    const from = this.x; this.x += this.way * TUBE.speed * dt;
    g.put('train', mesh(subwayGeo()), this.x, this.track, this.way > 0 ? 0 : Math.PI);
    const lo = Math.min(from, this.x) - TUBE.half, hi = Math.max(from, this.x) + TUBE.half, on = (o: { x: number; z: number }) => o.x > lo && o.x < hi && Math.abs(o.z - this.track) < TUBE.wide;
    if (Math.abs(g.p.x - this.x) < 16) g.view.shake = Math.max(g.view.shake, 0.35 * (1 - Math.min(1, Math.abs(g.p.z - this.track) / 16)));
    if (Math.floor(this.x / 6) !== Math.floor(from / 6)) heard(this.x - g.p.x, this.track - g.p.z, sfx.quake);
    for (const e of [...g.enemies]) if (on(e)) { g.damage(e, TUBE.foe * (e.max > 1200 ? 0.35 : 1), false); e.z += e.z > this.track ? 1 : -1; }
    if (!this.hitYou && on(g.p) && !g.rollMove) {
      this.hitYou = true; g.view.shake = 1; const q = resolve(g.cs, g.p.x, this.track + (g.p.z >= this.track ? 3 : -3), 0.4); g.p.x = q.x; g.p.z = q.z;
      g.trainHit(TUBE.hurt); if (g.paused) return;
    }
    if (Math.abs(this.x) > g.def.half + 16) { this.live = false; g.drop('train'); this.next = TUBE.every * (0.75 + Math.random() * 0.5); }
  }
}
