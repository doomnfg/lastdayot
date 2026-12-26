import * as THREE from 'three';
import { depthText, CAR, CAR_IDS, CAR_MAX, carGun, CARS, EXPRESS, expressPower, rideWave, ROUTES, routesAfter, stopFoes } from '../../shared/modes.ts';
import type { CarId, RouteId } from '../../shared/modes.ts';
import { maxHp } from '../../shared/rules.ts';
import type { Weather } from '../../shared/weather.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { heard, sfx } from './audio.ts';
import type { Extra, Lure, Mark, Spot } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { aimAt, foeNear } from './crew.ts';
import { carGeo, coalGeo, depotGeo, locoGeo, mesh, PLAIN, railGeo, turretGeo } from './models.ts';
import { resolve } from './physics.ts';
import { Roadside } from './roadside.ts';

const D = EXPRESS.deck, N = EXPRESS.engine, FIRE = { x: 8.1, z: 0 };
/** 末日列車：靠站搜煤 → 夜間行車防守，重複五次後在終點打首領；贏了可以再開進遠荒 */
export class ExpressRun implements Extra {
  /** 已抵達的站數；打倒終點首領再加一 */
  score = 0; coal = EXPRESS.start; hp = EXPRESS.hp; phase: 'stop' | 'ride' | 'final' = 'stop';
  private t = 0; private prog = 0; private carry = 0; private piles: { x: number; z: number; id: number }[] = []; private queue: EnemyType[] = []; private wait = 0; private seq = 0; private road: Roadside | null = null; /** 畫面上的車速，起步與進站時漸漸改變 */ private speed = 0; private chug = 0; private won = 0; private warned = false; private g: Game;
  /** 各種車廂的等級、走過的路與這一段的路 */
  cars: Record<CarId, number> = { gun: 0, med: 0, tender: 0 }; route: RouteId | null = null; past: RouteId[] = [];
  private guns: { o: THREE.Object3D; x: number; z: number; cd: number }[] = [];
  private get leg() { return EXPRESS.leg * (this.route ? ROUTES[this.route].len : 1); }
  get sky(): Weather | undefined { return this.on ? this.route === 'snow' ? 'snow' : 'clear' : undefined; }
  constructor(g: Game) { this.g = g; }
  get on() { return this.g.s.mode === 'express'; }
  load() {
    if (!this.on) return; const g = this.g;
    g.put('loco', mesh(locoGeo()), 0, 0); g.put('rails', mesh(railGeo()), 0, 0);
    this.road = new Roadside(g); this.speed = 0; this.guns = []; this.cars = { gun: 0, med: 0, tender: 0 }; this.route = null; this.past = [];
    this.stop();
  }
  get colliders() { return !this.on ? [] : [{ ...N, tall: true }, ...(this.phase === 'stop' ? [{ x: -3, z: -10.5, w: 12, d: 3, tall: true }] : [])]; }
  get pace() { return this.on ? 1 - this.carry * EXPRESS.slow : 1; }
  power(id: string) { return expressPower(this.score + 1, id === 'night_final'); }
  get spots(): Spot[] {
    if (!this.on) return [];
    const out: Spot[] = this.piles.map((p) => ({ x: p.x, z: p.z, r: 1.3, hint: this.carry >= EXPRESS.carry ? '扛不動了，先搬回車頭' : `E 扛起煤炭（${this.carry}/${EXPRESS.carry}）`, use: () => this.pick(p) }));
    if (this.phase !== 'final') out.push(this.carry ? { ...FIRE, r: 1.5, hint: `E 把 ${this.carry} 份煤投進爐膛`, use: () => this.stoke() }
      : this.hp < EXPRESS.hp * 0.95 ? { ...FIRE, r: 1.5, hint: `E 用蒸汽修理車頭（煤 ${EXPRESS.load}）`, use: () => this.fix() }
      : this.phase === 'stop' ? { ...FIRE, r: 1.5, hint: this.coal >= EXPRESS.need ? 'E 拉汽笛出發' : `煤還不夠出發（${Math.round(this.coal)}/${EXPRESS.need}）`, use: () => this.go() } : { ...FIRE, r: 0, hint: '', use: () => {} });
    if (this.phase === 'stop' && !this.carry && this.hp < EXPRESS.hp * 0.95) out.push({ x: FIRE.x, z: 2.6, r: 1, hint: this.coal >= EXPRESS.need ? 'E 拉汽笛出發' : `煤還不夠出發（${Math.round(this.coal)}/${EXPRESS.need}）`, use: () => this.go() });
    return out;
  }
  get marks(): Mark[] { return !this.on ? [] : [{ x: N.x, z: 0, name: '車頭', color: '#ffb04a' }, ...this.piles.map((p) => ({ x: p.x, z: p.z, name: '', color: '#c8c8c8' }))]; }
  get hud() {
    if (!this.on) return '';
    const hp = Math.round(this.hp / EXPRESS.hp * 100), c = Math.round(this.coal), bar = (v: number, col: string) => `<div class="meter"><i style="width:${v}%;background:${col}"></i></div>`;
    const top = this.phase === 'final' ? '終點決戰' : this.phase === 'ride' ? `${this.route ? `${ROUTES[this.route].icon} ${ROUTES[this.route].name}・` : ''}駛向${this.score < 6 ? `第 ${this.score + 1} 站` : `遠荒第 ${this.score - 5} 站`} ${Math.round(this.prog / this.leg * 100)}%` : `第 ${this.score + 1} 段路・停靠中`;
    return `<small>末日列車・${this.score > EXPRESS.stops ? `遠荒 ${Math.min(this.score, EXPRESS.far) - EXPRESS.stops - 1}/${EXPRESS.far - EXPRESS.stops - 1} 站` : `已抵達 ${this.score}/${EXPRESS.stops} 站`}</small>${top}<div class="quests">車頭 ${hp}%</div>${bar(hp, hp < 35 ? '#ff5a48' : '#7fd08a')}<div class="quests">煤 ${c}${this.phase === 'stop' ? `（出發需要 ${EXPRESS.need}）` : c ? '' : '<b class="no">　沒煤了，列車變慢</b>'}${this.carry ? `・扛著 ${this.carry} 份` : ''}</div>${bar(c, '#c9a25c')}${CAR_IDS.some((k) => this.cars[k]) ? `<div class="quests">${CAR_IDS.filter((k) => this.cars[k]).map((k) => `${CARS[k].icon} ${this.cars[k]} 級`).join('　')}</div>` : ''}`;
  }
  private pick(p: { x: number; z: number; id: number }) {
    if (this.carry >= EXPRESS.carry) { sfx.error(); return; }
    this.carry++; this.piles.splice(this.piles.indexOf(p), 1); this.g.drop(`coal${p.id}`); sfx.mine(); this.g.ui.float('煤炭', p.x, p.z, 'gain');
  }
  private stoke() { const n = this.carry * EXPRESS.load; this.coal = Math.min(EXPRESS.coal, this.coal + n); this.carry = 0; sfx.flame(); this.g.ui.float(`煤 +${n}`, FIRE.x, FIRE.z, 'gain'); this.g.powers.wave('#ffa63a', 1.2, FIRE.x, FIRE.z); }
  private fix() {
    if (this.coal < EXPRESS.load) { sfx.error(); this.g.ui.toast('煤不夠修理', 'bad'); return; }
    this.coal -= EXPRESS.load; this.hp = Math.min(EXPRESS.hp, this.hp + EXPRESS.fix); sfx.forge(); this.g.ui.float(`車頭 +${EXPRESS.fix}`, N.x, 0, 'gain');
  }
  /** 靠站：散落的煤堆、木箱與零星的怪物 */
  private stop() {
    const g = this.g, w = g.world; this.phase = 'stop'; this.speed = 0; this.t = 0; this.prog = 0; this.warned = false;
    g.put('depot', mesh(depotGeo()), -3, -10.5); this.piles = [];
    const at = () => { const side = Math.random() < 0.5 ? -1 : 1; return { x: Math.random() * 50 - 25, z: side * (side < 0 ? 14 : 7) + side * Math.random() * 11 }; };
    for (let i = 0; i < EXPRESS.piles + (this.route === 'snow' ? 4 : 0); i++) { const p = { ...at(), id: this.seq++ }; this.piles.push(p); g.put(`coal${p.id}`, mesh(coalGeo()), p.x, p.z); }
    for (let i = 0; i < EXPRESS.crates + (this.route === 'tunnel' ? 1 : 0); i++) { const b = { id: `eb${this.score}_${i}`, t: i === EXPRESS.crates ? 'military' as const : i ? 'crate' as const : this.score % 2 ? 'military' as const : 'luggage' as const, ...at(), rot: 0 }; w.boxes.push(b); g.drawBox(b); }
    g.rebuild(); g.give('ammo_9mm', 40); g.give('bandage', 2);
    for (const k of stopFoes(this.score + 1)) { const p = at(); if (Math.hypot(p.x, p.z) < 9) p.x += p.x < 0 ? -9 : 9; const q = resolve(g.cs, p.x, p.z, 0.5); g.spawnFoe(k, q.x, q.z, `stop${this.seq++}`); g.enemies.at(-1)!.mode = 'idle'; }
  }
  /** 到站後三選一：加掛或升級一節車廂 */
  private pickCar() {
    const g = this.g, open = CAR_IDS.filter((k) => this.cars[k] < CAR_MAX); if (!open.length) return;
    g.ui.openPick(this.phase === 'final' ? '終點前的最後改裝' : `抵達${depthText('express', this.score)}：加掛一節車廂`, '選同一種車廂會升級，效果持續到這趟結束。', open.map((k) => { const lv = this.cars[k]; return { icon: CARS[k].icon, name: CARS[k].name, text: CARS[k].text(lv + 1), note: lv ? `升到 ${lv + 1} 級` : '新車廂', color: CARS[k].color }; }), (i) => {
      const k = open[i]; this.cars[k]++; this.fit(); sfx.forge(); g.powers.wave(CARS[k].color, 4, k === 'gun' ? -12 : k === 'med' ? -5 : 3, 0); g.ui.toast(`${CARS[k].name}${this.cars[k] > 1 ? `升到 ${this.cars[k]} 級` : '掛好了'}：${CARS[k].text(this.cars[k])}`, 'good');
    });
  }
  /** 把車廂的設備畫到平板車上；靠兩側擺放，不擋路 */
  private fit() {
    const g = this.g; for (const t of this.guns) t.o.removeFromParent(); this.guns = [];
    for (const k of CAR_IDS) if (this.cars[k]) g.put(`car_${k}`, mesh(carGeo(k, this.cars[k]), PLAIN), k === 'gun' ? -12 : k === 'med' ? -5.4 : 3.4, 0);
    for (let i = 0; i < this.cars.gun; i++) { const x = -14 + i * 2.2, z = i % 2 ? 1.85 : -1.85, o = mesh(turretGeo()); o.position.set(x, 1.12, z); g.view.world.add(o); this.guns.push({ o, x, z, cd: i * 0.2 }); }
  }
  private carTick(dt: number) {
    const g = this.g, p = g.p;
    for (const t of this.guns) {
      const e = foeNear(g, t.x, t.z, CAR.gun.range); t.cd -= dt; if (!e) { t.o.rotation.y += dt * 0.5; continue; }
      const a = aimAt(t.x, t.z, e); t.o.rotation.y = a; if (t.cd > 0) continue;
      t.cd = CAR.gun.cd; sfx.turret(); g.src = CARS.gun.name; g.shoot(t.x + Math.sin(a) * 0.7, t.z + Math.cos(a) * 0.7, a, 42, CAR.gun.range / 40, carGun(this.cars.gun), true, 'bullet', false, []); g.src = null;
    }
    if (this.cars.med && p.hp > 0 && Math.abs(p.z) < 3 && p.x > D.x0 - 1 && p.x < D.x1 + 1) p.hp = Math.min(maxHp(g.s), p.hp + maxHp(g.s) * CAR.med.heal * this.cars.med * dt);
  }
  /** 出發前選下一段路 */
  private go() {
    const g = this.g; if (this.coal < EXPRESS.need) { sfx.error(); g.ui.toast('煤還不夠，去搜搜附近', 'bad'); return; }
    const l = routesAfter(this.route);
    g.ui.openPick('選下一段路', '剛走過的路不會連續出現。', l.map((r) => { const d = ROUTES[r]; return { icon: d.icon, name: d.name, text: `${d.foes}。${d.road}。`, note: d.prize, color: d.color }; }), (i) => { this.route = l[i]; this.past.push(l[i]); this.depart(); }, true);
  }
  private depart() {
    const g = this.g, r = this.route!; this.road?.remove(); this.road = new Roadside(g, r); this.speed = 0; g.view.paintGround(r === 'snow' ? 3 : 0);
    this.phase = 'ride'; this.t = 0; this.queue = rideWave(this.score + 1, Math.random, r); this.many = this.queue.length; this.wait = 3; this.clearStop();
    for (const e of [...g.enemies]) if (Math.hypot(e.x, e.z) > 14) g.removeEnemy(e);
    g.p.x = Math.max(D.x0, Math.min(D.x1 - 0.8, g.p.x)); g.p.z = Math.max(-D.z, Math.min(D.z, g.p.z));
    sfx.horn(); g.view.shake = 0.7; g.ui.toast(`列車開進${ROUTES[r].name}！守住車頭，直到下一站`, 'good');
  }
  /** 這一段總共會來幾個敵人，用來平均分配 */
  private many = 0;
  private clearStop() {
    const g = this.g; for (const p of this.piles) g.drop(`coal${p.id}`); this.piles = []; g.drop('depot');
    for (const b of g.world.boxes) g.drop(`x${b.id}`); g.world.boxes = []; for (const b of [...g.s.zones[g.p.zone]?.gone ?? []]) void b; g.rebuild();
  }
  goal(e: Enemy, foe: { x: number; z: number }): Lure | null {
    if (!this.on || this.phase === 'final' || e.id.startsWith('stop') || Math.hypot(foe.x - e.x, foe.z - e.z) < 3.6) return null;
    const x = Math.max(N.x - N.w / 2, Math.min(N.x + N.w / 2, e.x)), z = Math.max(-N.d / 2, Math.min(N.d / 2, e.z));
    return { x, z, dir: null, hit: (n) => this.hurtBy(n, x, z) };
  }
  private hurtBy(n: number, x: number, z: number) {
    const g = this.g, was = this.hp; this.hp -= n; sfx.thud(); g.ui.float(`-${Math.round(n)}`, x, z, 'hurt');
    if (was > EXPRESS.hp * 0.35 && this.hp <= EXPRESS.hp * 0.35) { sfx.alarm(); g.ui.toast('車頭快解體了！用煤修理', 'bad'); }
    if (this.hp <= 0 && !g.paused) { this.hp = 0; sfx.boom(); g.paused = true; g.ui.closePanel(); g.trial.end(); }
  }
  private raid(k: EnemyType) {
    const g = this.g, side = Math.random() < 0.5 ? -1 : 1, x = -14 + Math.random() * 30; g.spawnFoe(k, x, side * ((this.phase === 'ride' && this.route !== 'snow' ? 10 : 15) + Math.random() * 2.5), `night_ride${this.seq++}`); g.enemies.at(-1)!.fast = this.phase === 'ride' ? 1.35 : 1;
  }
  update(dt: number) {
    if (!this.on) return;
    const g = this.g; this.t += dt; g.p.food = g.p.water = 100; g.p.warm = 100;
    const day = this.score * 1440; this.carTick(dt);
    if (this.phase === 'stop') {
      g.s.time = day + 480 + Math.min(1, this.t / 90) * 660;
      if (this.t > EXPRESS.calm) {
        if (!this.warned) { this.warned = true; sfx.warn(); g.ui.toast('怪物被動靜引來了，煤夠了就快出發！', 'bad'); }
        if ((this.wait -= dt) <= 0 && g.enemies.length < EXPRESS.alive) { this.wait = Math.max(1.6, 4 - (this.t - EXPRESS.calm) * 0.02); this.raid(Math.random() < 0.7 ? 'walker' : 'runner'); }
      }
    } else if (this.phase === 'ride') {
      g.s.time = day + 1200 + this.prog / this.leg * 560;
      this.coal = Math.max(0, this.coal - EXPRESS.burn * (this.route ? ROUTES[this.route].burn : 1) * (1 - CAR.tender.save * this.cars.tender) * dt); const v = this.coal > 0 ? EXPRESS.fast : EXPRESS.crawl; this.prog += v * dt;
      g.p.x = Math.max(D.x0, Math.min(D.x1, g.p.x)); g.p.z = Math.max(-D.z, Math.min(D.z, g.p.z));
      const near = Math.min(1, 0.2 + (this.leg - this.prog) / 9); this.speed += (v * 9 * near - this.speed) * Math.min(1, dt * 1.6); this.road?.move(this.speed * dt);
      if ((this.chug -= dt) <= 0) { this.chug = 0.9 / v; heard(N.x - g.p.x, -g.p.z, sfx.thud); g.powers.smoke({ x: 15, z: 0 }, '#4a4a48'); g.view.shake = Math.max(g.view.shake, 0.06); }
      if ((this.wait -= dt) <= 0 && this.queue.length && g.enemies.length < EXPRESS.alive) { this.wait = this.leg / EXPRESS.fast * 0.8 / this.many; this.raid(this.queue.shift()!); }
      if (this.prog >= this.leg) this.arrive();
    } else {
      g.s.time = day + 1290;
      if (this.won) { this.won -= dt; if (this.won <= 0) { this.won = 0; if (this.score <= EXPRESS.stops + 1) this.crossroad(); else { g.paused = true; g.ui.closePanel(); g.trial.end(); } } }
    }
  }
  private arrive() {
    const g = this.g; this.score++; g.trial.at = g.trial.sec; for (const e of [...g.enemies]) { g.powers.smoke({ x: e.x, z: e.z }, '#8a7a6a'); g.removeEnemy(e); }
    if (this.cars.tender) { const n = CAR.tender.coal * this.cars.tender; this.coal = Math.min(EXPRESS.coal, this.coal + n); g.ui.float(`煤 +${n}`, FIRE.x, FIRE.z, 'gain'); }
    if (this.cars.med) g.give('medkit', this.cars.med);
    if (this.route === 'city') { g.give('ammo_9mm', 60); g.give('medkit', 2); }
    if (this.score !== EXPRESS.stops && this.score !== EXPRESS.far) { sfx.victory(); g.ui.toast(`抵達${depthText('express', this.score)}！趁白天搜煤和補給`, 'good'); this.stop(); this.pickCar(); return; }
    this.phase = 'final'; g.rebuild(); g.spawnFoe('conductor', -6, 11, 'night_final'); g.give('medkit', 2);
    sfx.boss(); g.view.shake = 1; g.ui.toast(this.score === EXPRESS.far ? '遠荒的盡頭，末班車長換上重甲追來了！' : '終點站到了，末班車長擋在月台上！打倒他', 'bad'); this.pickCar();
  }
  down(e: Enemy) { if (this.on && e.id === 'night_final') { this.score++; this.won = 2.2; sfx.fanfare(); this.g.trial.at = this.g.trial.sec; this.g.ui.toast(this.score > EXPRESS.far ? '遠荒也被你走完了，旅程結束！' : '列車抵達終點！', 'good'); } }
  /** 打倒末班車長後：下車領獎，或繼續開進更難的遠荒 */
  private crossroad() {
    const g = this.g;
    g.ui.openPick('終點站之後，鐵軌還沒有斷', '成績已經算到終點獲勝；之後倒下也不會失去。', [
      { icon: '🏁', name: '在這裡下車', text: '結束旅程，領取目前的成績。', note: '抵達終點', color: '#ffd76a' },
      { icon: '🌌', name: '繼續開進遠荒', text: `再走 ${EXPRESS.far - EXPRESS.stops - 1} 站，敵人更強，最後還有一場決戰。`, note: '車頭修復一半，煤與車廂保留', color: '#8a9aff' },
    ], (i) => {
      if (!i) { g.paused = true; g.ui.closePanel(); g.trial.end(); return; }
      this.hp = Math.min(EXPRESS.hp, this.hp + EXPRESS.hp / 2); for (const e of [...g.enemies]) g.removeEnemy(e); g.p.hp = maxHp(g.s); sfx.horn(); this.stop(); g.ui.toast('列車開進遠荒。先搜煤，準備好再出發', 'good');
    });
  }
}
