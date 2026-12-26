import { ambushes, bandageEscort, ESCORT, escortHp, escortLock, escortOffers, ESCORTS, finishEscort } from '../../shared/escort.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { usedToday } from '../../shared/village.ts';
import { arrival, openSpot, rng } from '../../shared/worldgen.ts';
import { ZONES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Extra, Lure, Mark, Spot } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, mesh, nameTag, wagonGeo } from './models.ts';
import { Nav } from './nav.ts';
import { blocked, resolve } from './physics.ts';

const AMBUSH = 'night_escort';
/** 護送現場：隊伍沿路線前進，玩家離太遠就停下來等 */
export class Convoy implements Extra {
  going = false;
  x = 0; z = 0;
  private body: Actor | null = null; private way: { x: number; z: number; nav: Nav }[] = []; private leg = 0; private seg: number[] = []; private done = 0;
  private traps: ReturnType<typeof ambushes> = []; private foeNav: Nav | null = null; private tick = 0; private stuck = 0; /** 被伏擊者擋下的時間；太久就繼續走，避免有敵人卡在障礙後面時永遠停住 */ private held = 0; private far = false; private seq = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  private get run() { const s = this.g.s; return s.week === undefined && !s.visit && s.escort?.z === this.g.p.zone ? s.escort : undefined; }
  private clear() { this.body?.dispose(); this.body = null; this.going = false; this.way = []; }
  load() {
    const g = this.g;
    if (this.going && g.s.escort) { delete g.s.escort; this.clear(); sfx.error(); g.ui.toast('你離開了護送對象，任務失敗', 'bad'); }
    this.clear(); this.done = 0; this.leg = 0;
    const r = this.run; if (!r) return;
    const at = arrival(r.z), q = openSpot(r.z, g.world, r.seed, 1) ?? at, d = ESCORTS[r.k];
    const near = resolve(g.world.walls.map((w) => ({ ...w, tall: true })), at.x + 3, at.z - 1, 0.8);
    this.x = near.x; this.z = near.z; void q;
    this.body = new Actor(r.k === 'doctor' ? 'clinic' : 'crew1'); g.view.world.add(this.body.root); this.body.root.add(nameTag(d.name, '#8fe0a8'));
    if (d.cart) g.put('wagon', mesh(wagonGeo()), this.x, this.z + 1.8, 0);
    this.body.root.position.set(this.x, 0, this.z);
  }
  /** 出發時才規劃路線，避開當下的障礙 */
  private start() {
    const g = this.g, r = this.run!, h = g.def.half - 3, R = rng(r.seed), nav = (x: number, z: number) => { const n = new Nav(g.def.half, g.cs); n.update(x, z); return n; };
    this.x = resolve(g.cs, this.x, this.z, 0.5).x;
    const ok = (p: { x: number; z: number }) => { const n = nav(p.x, p.z); return n.dir(this.x, this.z) === null && Math.hypot(p.x - this.x, p.z - this.z) > 2 ? null : { ...p, nav: n }; };
    const ends = [...Array(14)].map(() => { const t = (R() * 2 - 1) * h, k = Math.floor(R() * 3); return resolve(g.cs, k === 0 ? t : k === 1 ? -h : h, k === 0 ? -h : -Math.abs(t), 0.6); });
    const end = ends.sort((a, b) => Math.hypot(b.x - this.x, b.z - this.z) - Math.hypot(a.x - this.x, a.z - this.z)).slice(0, 8).map(ok).find(Boolean);
    if (!end) { sfx.error(); g.ui.toast('這裡找不到能走的路，請重新進入這個地區', 'bad'); return; }
    const mid = [0, 1].map((i) => openSpot(r.z, g.world, r.seed + 31 * i + 7, 1)).filter((p) => !!p).map((p) => ok(p!)).filter((p) => !!p).sort((a, b) => b!.z - a!.z);
    this.way = [...mid as typeof this.way, end]; this.leg = 0; this.done = 0;
    let px = this.x, pz = this.z; this.seg = this.way.map((w) => { const l = Math.hypot(w.x - px, w.z - pz); px = w.x; pz = w.z; return l; });
    this.traps = ambushes(r, g.p.level); this.foeNav = new Nav(g.def.half, g.cs); this.going = true; this.stuck = 0; this.held = 0;
    sfx.horn(); g.ui.toast('出發！走在隊伍附近，離太遠他們會停下來', 'good');
  }
  get progress() { return this.seg.length ? Math.min(1, this.done / this.seg.reduce((a, b) => a + b, 0)) : 0; }
  get spots(): Spot[] {
    const r = this.run; if (!r || !this.body) return [];
    const n = stock(this.g.s, 'bandage');
    if (!this.going) return [{ x: this.x, z: this.z, r: 1.5, hint: `E 護送${ESCORTS[r.k].name}出發`, use: () => this.start() }];
    if (r.hp >= 0.98) return [];
    return [{ x: this.x, z: this.z, r: 1.3, hint: `E 用繃帶包紮（剩 ${n}）`, use: () => { const err = bandageEscort(this.g.s); if (err) { sfx.error(); this.g.ui.toast(err, 'bad'); } else { sfx.heal(); this.g.powers.wave('#8fe0a8', 1.2, this.x, this.z); this.g.ui.dirty(); } } }];
  }
  get marks(): Mark[] {
    const r = this.run; if (!r || !this.body) return [];
    const to = this.way[this.leg], end = this.way.at(-1);
    return [{ x: this.x, z: this.z, name: '護送對象', color: '#8fe0a8' }, ...(to && end ? [{ x: end.x, z: end.z, name: '目的地', color: '#ffd76a' }] : [])];
  }
  get hud() {
    const r = this.run; if (!r || !this.body) return '';
    const d = ESCORTS[r.k], hp = Math.round(r.hp * 100);
    return `<small>護送${d.name}</small>${this.going ? `路程 ${Math.round(this.progress * 100)}%` : '在入口旁等你'}<div class="meter"><i style="width:${hp}%;background:${hp < 35 ? '#ff5a48' : '#7fd08a'}"></i></div><div class="quests">${this.far ? '<b class="no">隊伍停下來等你了</b>' : `隊伍狀態 ${hp}%${hp < 98 ? '，靠近可以包紮' : ''}`}</div>`;
  }
  get lock() { return this.going ? '護送途中不能丟下隊伍' : null; }
  goal(e: Enemy, foe: { x: number; z: number }): Lure | null {
    if (!this.going || !this.run) return null;
    const d = Math.hypot(this.x - e.x, this.z - e.z), you = Math.hypot(foe.x - e.x, foe.z - e.z), mine = e.id.startsWith(AMBUSH);
    if (d > you * 1.1 || (!mine && d > ESCORT.lure)) return null;
    const see = !blocked(this.g.cs, e.x, e.z, this.x, this.z);
    if (!see && !mine) return null;
    return { x: this.x, z: this.z, dir: see ? null : this.foeNav?.dir(e.x, e.z) ?? null, hit: (n) => this.hurtBy(n) };
  }
  private hurtBy(n: number) {
    const g = this.g, r = this.run; if (!r) return;
    const was = r.hp, hp = r.hp - n / escortHp(g.s, r.k); this.body?.hit(); sfx.thud(); g.ui.float(`-${Math.round(n)}`, this.x, this.z, 'hurt');
    if (hp > 0) { r.hp = hp; if (was > 0.35 && hp <= 0.35) { sfx.warn(); g.ui.toast('護送對象快撐不住了！', 'bad'); } return; }
    delete g.s.escort; this.clear(); g.drop('wagon'); g.powers.smoke({ x: this.x, z: this.z }, '#8a8a8a'); sfx.death(); g.ui.toast('護送失敗，對方沒能撐到最後……', 'bad'); g.ui.save();
  }
  update(dt: number) {
    const g = this.g, r = this.run; if (!r || !this.body) return;
    let speed = 0;
    if (this.going) {
      const to = this.way[this.leg], gap = Math.hypot(g.p.x - this.x, g.p.z - this.z), d = ESCORTS[r.k];
      this.far = gap > ESCORT.near;
      if ((this.tick -= dt) <= 0) { this.tick = 0.4; this.foeNav!.update(this.x, this.z); }
      const threat = g.enemies.some((e) => e.id.startsWith(AMBUSH) && Math.hypot(e.x - this.x, e.z - this.z) < 5);
      this.held = threat ? this.held + dt : Math.max(0, this.held - dt * 2);
      if (!this.far && (!threat || this.held > 14)) {
        const left = Math.hypot(to.x - this.x, to.z - this.z), dir = left < 1.6 ? Math.atan2(to.x - this.x, to.z - this.z) : to.nav.dir(this.x, this.z) ?? Math.atan2(to.x - this.x, to.z - this.z);
        speed = d.speed; const step = speed * dt, q = resolve(g.cs, this.x + Math.sin(dir) * step, this.z + Math.cos(dir) * step, 0.35);
        this.stuck = Math.hypot(q.x - this.x, q.z - this.z) < step * 0.3 ? this.stuck + dt : 0;
        if (this.stuck > 2.5) { q.x = this.x + Math.sin(dir) * 1.2; q.z = this.z + Math.cos(dir) * 1.2; this.stuck = 0; }
        this.x = q.x; this.z = q.z; this.body.root.rotation.y = dir;
        this.done = Math.max(this.done, this.seg.slice(0, this.leg).reduce((a, b) => a + b, 0) + Math.max(0, this.seg[this.leg] - left));
        if (d.cart) g.put('wagon', mesh(wagonGeo()), this.x - Math.sin(dir) * 1.9, this.z - Math.cos(dir) * 1.9, dir);
        if (left < 1.2 && ++this.leg >= this.way.length) return this.arrive();
      }
      while (this.traps.length && this.progress >= this.traps[0].at) this.spring(this.traps.shift()!);
    }
    this.body.root.position.set(this.x, 0, this.z); this.body.update(dt, speed);
  }
  private spring(t: ReturnType<typeof ambushes>[number]) {
    const g = this.g, h = g.def.half - 2; sfx.warn(); g.ui.toast('伏擊！保護隊伍', 'bad'); g.powers.wave('#ff5a48', 3, this.x, this.z);
    t.foes.forEach((k, i) => { const a = t.side + (i % 2 ? Math.PI * 0.7 : 0) + i * 0.16, c = (v: number) => Math.max(-h, Math.min(h, v)), q = resolve(g.cs, c(this.x + Math.sin(a) * 12), c(this.z + Math.cos(a) * 12), 0.5); g.spawnFoe(k, q.x, q.z, `${AMBUSH}${this.seq++}`); });
  }
  private arrive() {
    const g = this.g, p = finishEscort(g.s); if (!p) return;
    g.quest({ k: 'escort' });
    this.clear(); g.drop('wagon'); sfx.victory(); g.powers.wave('#ffd76a', 3, this.x, this.z);
    g.give('token', p.token); for (const [id, n] of p.items) g.give(id, n); g.gain(p.xp);
    g.ui.toast(`平安抵達！獲得金幣 ×${p.token}、聲望 +${p.rep}${p.safe ? '，隊伍毫髮無傷，報酬 +50%' : ''}`, 'good');
    if (p.rank) g.ui.toast(`河谷村把你視為「${p.rank}」了`, 'good');
    g.checkCodex(); g.ui.dirty(); g.ui.save();
  }
}
/** 村長面板的護送委託 */
export function escortRows(s: SaveData): string {
  const lock = escortLock(s); if (lock) return `<p>${lock}。</p>`;
  const r = s.escort, gift = (k: keyof typeof ESCORTS) => { const d = ESCORTS[k]; return `報酬：🪙×${d.token} 起・${d.items.map(([id, n]) => `${item(id).icon}×${n}`).join('・')}・聲望 +${d.rep}（隊伍剩七成以上再加成）`; };
  const row = (o: { k: keyof typeof ESCORTS; z: keyof typeof ZONES }, btn: string, off = false) => `<div class="recipe ${off ? 'locked' : ''}"><div class="ic">${ESCORTS[o.k].icon}</div><div>${ESCORTS[o.k].name}<span class="bench">${ZONES[o.z].name}・危險 ${ZONES[o.z].danger}</span><small>${ESCORTS[o.k].text}</small><small>${gift(o.k)}</small></div>${btn}</div>`;
  if (r) return `<p class="note">對方在${ZONES[r.z].name}的入口等你。途中不能離開地圖，隊伍倒下或你走遠了都算失敗。</p>${row(r, '<button data-act="escdrop">放棄</button>')}`;
  return escortOffers(s).map((o, i) => { const used = !!usedToday(s, `escort:${i}`); return row(o, `<button data-act="escort" data-v="${i}" ${used ? 'disabled' : ''}>${used ? '今天已接' : '接下'}</button>`, used); }).join('');
}
