import { bulky } from './bulk.ts';
import { inert } from '../../shared/dummy.ts';
import * as THREE from 'three';
import { elderCast } from '../../shared/elders.ts';
import { count1 } from '../../shared/codex.ts';
import { MAGE, METEOR, NOVA, ORBS, STASIS, ARISE, ARRAY, ASCEND, LEGION, MYRIAD, BARRAGE, BASTION, BONES, BREATH, CRUSH, DASH, DMG, DRONE, FIELD, firstAid, FLURRY, FREEZE, GAS, JOBS4, MEND, POWERS, PULSE, RESCUE, ROAR, SHADOW, SIPHON, SNIPE, SOULS, SWORDS, TRAP, TURRET, VANISH, VOLLEY, WHIRL } from '../../shared/job.ts';
import type { PowerId } from '../../shared/job.ts';
import { coolOf, extraOf, powerMul, practice } from '../../shared/mastery.ts';
import { artOf, BRANCHES, RISE, branchesOf, branchLv, TRAIT } from '../../shared/branch.ts';
import { PHASES } from '../../shared/phase.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { inside } from '../../shared/moves.ts';
import { armyOf, extract, lordDmg, SHADE, shadeRank, shadesOf, SQUAD, squadOf } from '../../shared/shadow.ts';
import { foeName } from '../../shared/world.ts';
import { maxHp } from '../../shared/rules.ts';
import { bonus } from '../../shared/skills.ts';
import { sfx } from './audio.ts';
import { aimAt, foeNear } from './crew.ts';
import { ENEMIES, isMeek, isBoss } from '../../shared/zones.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, bombGeo, droneGeo, heldGeo, mesh, trapGeo, turretGeo } from './models.ts';
import { blocked, resolve } from './physics.ts';
import { targets } from './kin.ts';
import { hasKey, KV } from '../../shared/jobtree.ts';
import { learnWeak, WEAK, weakOf, weakText } from '../../shared/weak.ts';

type Kind = 'trap' | 'field' | 'turret' | 'gas' | 'shell' | 'drone' | 'bomb' | 'blade' | 'array' | 'soul' | 'bone' | 'shade' | 'fx' | 'bolt' | 'rider';
interface Placed { k: Kind; x: number; z: number; t: number; cd: number; o: THREE.Object3D; dmg?: number; /** 召喚物的角色與隊形位置 */ actor?: Actor; i?: number; /** 影子將軍出手次數；一般影子省略 */ hits?: number; /** 影子將軍的種類與招牌技冷卻 */ lord?: EnemyType; art?: number; /** 衝鋒的騎兵：速度與同一波打中過的敵人 */ v?: { x: number; z: number }; seen?: Set<Enemy> }
const ringGeo = new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const puffGeo = new THREE.IcosahedronGeometry(0.8, 1);
/** 音波用的寬圈，中間亮、兩側淡出 */
const cryGeo = (() => {
  const g = new THREE.RingGeometry(0.8, 1, 56, 4).rotateX(-Math.PI / 2), p = g.getAttribute('position'), c = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) c[i * 4 + 3] = Math.sin(Math.PI * Math.min(1, Math.max(0, (Math.hypot(p.getX(i), p.getZ(i)) - 0.8) / 0.2)));
  return g.setAttribute('color', new THREE.BufferAttribute(c, 4));
})();
/** 魔法陣：雙圈、六芒星與外圍的符文 */
const runeGeo = (() => {
  const out: number[] = [], tri = (a: number[], b: number[], c: number[]) => out.push(a[0], 0, a[1], b[0], 0, b[1], c[0], 0, c[1]), at = (r: number, a: number) => [Math.sin(a) * r, Math.cos(a) * r];
  const strip = (r0: number, a0: number, r1: number, a1: number, w: number) => { const [x, z] = at(r0, a0), [u, v] = at(r1, a1), d = Math.hypot(u - x, v - z) || 1, nx = (v - z) / d * w, nz = -(u - x) / d * w; tri([x + nx, z + nz], [u + nx, v + nz], [x - nx, z - nz]); tri([u + nx, v + nz], [u - nx, v - nz], [x - nx, z - nz]); };
  for (const r of [1, 0.8, 0.42]) for (let i = 0; i < 48; i++) strip(r, i / 48 * 6.2832, r, (i + 1) / 48 * 6.2832, r === 1 ? 0.016 : 0.009);
  for (const o of [0, Math.PI]) for (let i = 0; i < 3; i++) strip(0.8, o + i * 2.0944, 0.8, o + (i + 1) * 2.0944, 0.012);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; strip(0.85, a - 0.05, 0.95, a + (i % 3 - 1) * 0.07, 0.01); strip(0.95, a - 0.06, i % 2 ? 0.86 : 0.9, a + 0.08, 0.01); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
})();
/** 元素的屬性、顏色與特效 */
export const ELEM = [{ el: 'flame', icon: '🔥', name: '火', color: '#ff7a3a', look: 'fire', mark: 'burn' }, { el: 'frost', icon: '❄️', name: '冰', color: '#8fe0ff', look: 'ice', mark: 'slow' }, { el: 'thunder', icon: '⚡', name: '雷', color: '#ffe05a', look: 'shock', mark: 'shock' }] as const;
const flat = (g: THREE.BufferGeometry, color: string, opacity: number) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
/** 體型大的敵人暈眩時間減半 */
const stunOf = (e: Enemy, sec: number) => (bulky(e) ? sec / 2 : sec);

/** 職業的主動技能：冷卻、衝刺、陷阱、治療圈與臨時砲塔 */
export class Powers {
  cd = [0, 0, 0];
  /** 戰吼剩餘秒數 */
  roar = 0;
  /** 旋風斬、不動堡壘、隱身、起死回生的剩餘秒數 */
  whirl = 0;
  bastion = 0;
  hidden = 0;
  rescue = 0;
  /** 吸取生命與龍息的剩餘秒數 */
  siphon = 0;
  breath = 0;
  /** 百裂拳剩餘秒數；fadeCd 為暗殺者下次可以再隱身的秒數 */
  flurry = 0;
  /** 萬劍歸宗與化身為龍的剩餘秒數 */
  myriad = 0;
  ascend = 0;
  /** 稍後才發生的事：連環落下的劍、影子將軍的招牌技 */
  private later: { t: number; run: () => void }[] = [];
  /** 延後執行；由玩家的技能排進來的，執行時仍算玩家親手 */
  private after(t: number, run: () => void) { const own = this.g.owning; this.later.push({ t, run: own ? () => this.g.act(run) : run }); }
  /** 魔法術士：下一發飛彈的元素、元素過載、奧術護盾的剩餘秒數 */
  elem = 0; over = false; barrier = 0; private bubble: THREE.Mesh | null = null;
  /** 地上慢慢轉動的魔法陣 */
  private circle(x: number, z: number, r: number, color: string, sec: number) { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), o = new THREE.Mesh(runeGeo, m); o.scale.setScalar(r); o.position.y = 0.1; this.place('fx', x, z, sec, o); this.put.at(-1)!.i = -1; }
  /** 元素過載：回傳這次施放的傷害倍率 */
  private surge() { if (!this.over) return 1; this.over = false; sfx.charged(); this.wave('#ffffff', 2.4); this.g.ui.float('元素過載！', this.g.p.x, this.g.p.z, 'crit'); return 1 + KV.surge; }
  /** 帶屬性的命中：打中弱點屬性時加成，並記進圖鑑 */
  private zap(e: Enemy, dmg: number, n: number, name: string) {
    const g = this.g, q = ELEM[n], hit = !inert(e.id) && weakOf(e.t).elem === q.el, was = g.src; g.src = name;
    if (hit) { dmg *= 1 + WEAK.elem + (g.s.branch === 'elementalist' ? MAGE.weak : 0); g.ui.float('弱點！', e.x, e.z, 'crit'); if (learnWeak(g.s, e.t)) { sfx.secret(); g.ui.toast(`摸清${foeName(e.t)}的弱點：${weakText(e.t)}`, 'good'); } }
    g.damage(e, dmg, false, false, [q.mark]); g.src = was;
  }
  /** 元素飛彈命中；雷會跳到附近的敵人 */
  private orb(e: Enemy, dmg: number, n: number) {
    const g = this.g, q = ELEM[n], { x, z } = e; g.moves.fx.burst(x, z, 0.9, q.look); this.wave(q.color, 1, x, z); if (n === 0) sfx.flame(); else if (n === 1) sfx.frost(); else sfx.zap();
    this.zap(e, dmg, n, POWERS.orbs.name); if (n !== 2) return;
    let from = { x, z };
    for (const o of targets(g, { x, z }, ORBS.chainR, true).filter((o) => o !== e).slice(0, ORBS.chain)) { this.bolt(from.x, from.z, o.x, o.z, q.color); from = { x: o.x, z: o.z }; this.zap(o, dmg * ORBS.chainDmg, n, POWERS.orbs.name); }
  }
  /** 職業進階帶來的減傷 */
  get ward() { return this.barrier > 0 ? NOVA.guard : this.ascend > 0 ? ASCEND.guard : this.g.s.branch === 'overking' && this.put.some((p) => p.k === 'soul') ? RISE.ward : 0; }
  private fadeCd = 0;
  /** 暗殺者：打倒敵人後短暫隱身 */
  prowl() { if (this.g.s.branch !== 'assassin' || this.fadeCd > 0 || this.hidden > 0) return; this.fadeCd = TRAIT.wait; this.hidden = TRAIT.fade; this.g.actor.fade(0.3); this.wave('#6a5a8a', 1.6); }
  private spin = 0;
  private tick = 0;
  private haze = 0;
  private g: Game;
  private rush: { x: number; z: number; left: number; hit: Set<Enemy> } | null = null;
  private put: Placed[] = [];
  private waves: { o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; r: number; /** 音波擴散所需秒數；t 為負時還沒出現 */ cry?: number }[] = [];
  private bolts: { o: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; t: number }[] = [];
  private aura = flat(ringGeo, '#ff9a48', 0.7);
  private shield = flat(ringGeo, '#8fd8ff', 0.8);
  constructor(g: Game) { this.g = g; this.aura.scale.setScalar(0.9); }
  get list(): PowerId[] { const { job, branch } = this.g.s; return job ? [...JOBS4[job].powers, ...(branch ? [BRANCHES[branch].power] : [])] : []; }
  /** 技能傷害，計入等級與熟練度 */
  private hit(id: keyof typeof DMG) { this.g.src = POWERS[id].name; return Math.round(DMG[id](this.g.p.level) * powerMul(this.g.s, id) * (1 + artOf(this.g.s, id)) * this.g.perks.art); }
  /** 特化增加的數量、範圍或秒數 */
  private ex(id: PowerId) { return extraOf(this.g.s, id); }
  private swapped = false;
  private mend = 0;
  /** 暗影君王：打倒敵人時抽取影子 */
  reap(e: Enemy) { const g = this.g; if (g.s.branch === 'swordlord' && !isMeek(e.t) && this.put.filter((p) => p.k === 'blade').length < RISE.blades) { this.blade(e.x, e.z, 0, 0.35); this.wave('#8ff0e0', 1.2, e.x, e.z); } if (!extract(g.s, e.t)) return; this.wave('#8a5aff', 1.8, e.x, e.z); this.column(e.x, e.z); g.ui.float(`影子・${foeName(e.t)}`, e.x, e.z, 'crit'); if (shadeRank(e.t)) { sfx.rare(); g.ui.toast(`${foeName(e.t)}加入了影子軍團（${shadesOf(g.s).length}/${SHADE.max}）`, 'good'); } }
  /** 暗影君王：打倒首領就收服成將軍；在記入圖鑑之前呼叫 */
  claim(e: Enemy) {
    const g = this.g; if (g.s.branch !== 'monarch') return;
    const n = g.s.codex.kills[e.t] ?? 0, star = SQUAD.stars.indexOf(n + 1) + 1; if (!star) return;
    if (star === 1 && g.s.squad && squadOf(g.s).length < SQUAD.max) g.s.squad = [...squadOf(g.s), e.t];
    this.wave('#ffd76a', 3, e.x, e.z); this.wave('#8a5aff', 5, e.x, e.z); this.column(e.x, e.z); sfx.rare(); g.ui.float(star === 1 ? '起來吧！' : `${'★'.repeat(star)}`, e.x, e.z, 'crit');
    g.ui.toast(star === 1 ? `${foeName(e.t)}成為你的影子將軍！按 G 安排出戰` : `影子將軍${foeName(e.t)}升到 ${star} 星`, 'good');
  }
  /** 影子升起時的紫色煙柱 */
  private column(x: number, z: number) { for (let i = 0; i < 3; i++) { const o = flat(discGeo, i ? '#5a2ac0' : '#1a0c30', 0.55 - i * 0.12); o.scale.setScalar(0.9 - i * 0.2); o.position.y = 0.06 + i * 0.02; this.place('fx', x, z, 0.5 + i * 0.15, o); } }
  get dashing() { return !!this.rush; }
  /** 換區時清掉場上的東西，冷卻保留 */
  clear() {
    for (const p of this.put) this.gone(p);
    for (const w of this.waves) { w.o.removeFromParent(); w.o.material.dispose(); }
    this.smoke(null);
    for (const b of this.bolts) this.unbolt(b);
    this.bolts = []; this.put = []; this.waves = []; this.rush = null; this.aura.removeFromParent(); this.shield.removeFromParent(); this.whirl = this.mend = this.siphon = this.breath = this.flurry = this.myriad = 0; this.barrier = 0; this.bubble?.removeFromParent(); this.later = []; this.land(); this.reveal(true); this.g.perks?.clear();
  }
  reset() { this.clear(); this.elem = 0; this.over = false; this.cd = [0, 0, 0]; this.roar = this.bastion = this.rescue = 0; }
  /** 出手後現身 */
  reveal(hit: boolean) { if (hit && this.hidden) { this.hidden = 0; this.g.actor.fade(1); } }
  /** 起死回生：倒下時站起來並震退周圍 */
  revive(): boolean {
    const g = this.g;
    if (this.rescue <= 0) return false;
    this.rescue = 0; g.p.hp = Math.round(maxHp(g.s) * RESCUE.hp * powerMul(g.s, 'rescue')); sfx.revive(); this.wave('#7dffa0', 5); g.ui.toast('起死回生！', 'good');
    for (const e of g.enemies) if (Math.hypot(e.x - g.p.x, e.z - g.p.z) < 5) e.stun = Math.max(e.stun, 2);
    g.ui.save(); return true;
  }
  cast(i: number) { this.g.exam.shot(() => this.g.act(() => this.use(i))); }
  private use(i: number) {
    const g = this.g, id = this.list[i], no = (m: string) => { sfx.error(); g.ui.toast(m, 'bad'); };
    if (!id) { const next = g.s.job && branchesOf(g.s.job)[0]; return no(!g.s.job ? '還沒有職業，按 G 選擇' : next ? g.p.level < branchLv(next) ? `等級 ${branchLv(next)} 可以進階，得到第三個技能` : '按 G 選擇進階，得到第三個技能' : '這個職業只有兩個技能'); }
    if (id === 'arise' && !g.exam.on && this.exchange()) return;
    if (this.cd[i] > 0) return no(`${POWERS[id].name}還要 ${Math.ceil(this.cd[i])} 秒`);
    const test = g.exam.bar(id); if (test) return no(test);
    if (test === undefined && g.p.zone === 'village' && !g.siege && id !== 'aid' && id !== 'field' && id !== 'rescue') return no('村莊裡不能動武');
    const { x, z } = g.p, k = powerMul(g.s, id), near = (r: number) => g.enemies.filter((e) => Math.hypot(e.x - x, e.z - z) < r);
    let done = false;
    // 附近有敵人才累積熟練度；急救要真的補到血才會走到最後，一律計入
    const fight = id === 'aid' || near(14).some((e) => !isMeek(e.t));
    if (id === 'aid') {
      const n = firstAid(g.s, k);
      if (n < 1 && test !== null) return no('生命已滿');
      sfx.eat(); if (this.ex('aid')) this.mend = MEND; g.ui.float(`+${n}`, x, z, 'gain'); this.wave('#7dffa0', 1.8);
    } else if (id === 'dash') {
      const d = g.heading();
      this.rush = { x: d.x, z: d.z, left: DASH.range + this.ex('dash'), hit: new Set() }; sfx.swing(); sfx.snort();
    } else if (id === 'roar') {
      this.roar = ROAR.sec + this.ex('roar'); sfx.roar(); g.view.shake = 0.5; this.wave('#ff9a48', ROAR.slow);
      for (const e of near(ROAR.slow)) { e.slow = 4; g.wake(e); }
    } else if (id === 'pulse') {
      sfx.shot(); sfx.mine(); g.view.shake = 0.6; this.wave('#8fd8ff', PULSE.r + this.ex('pulse'));
      for (const e of near(PULSE.r + this.ex('pulse'))) { e.stun = Math.max(e.stun, stunOf(e, PULSE.stun)); g.damage(e, this.hit('pulse'), false, false, []); }
    } else if (id === 'volley') {
      const a = g.aimAngle(VOLLEY.range); sfx.bow();
      const n = VOLLEY.n + this.ex('volley'); for (let k = 0; k < n; k++) { const b = a + (k / (n - 1) - 0.5) * 0.9; g.shoot(x + Math.sin(b) * 0.5, z + Math.cos(b) * 0.5, b, 24, VOLLEY.range / 24, this.hit('volley'), true, 'arrow', false, ['slow']); }
    } else if (id === 'trap') {
      const old = this.put.filter((p) => p.k === 'trap');
      if (old.length >= TRAP.max + this.ex('trap')) this.remove(old[0]);
      this.place('trap', x, z, TRAP.sec, mesh(trapGeo())); sfx.build();
    } else if (id === 'field') {
      const o = new THREE.Group(); o.add(flat(discGeo, '#54e08a', 0.16), flat(ringGeo, '#8dffb0', 0.8)); const r = FIELD.r + this.ex('field'); o.scale.set(r, 1, r); o.position.y = 0.06;
      this.place('field', x, z, FIELD.sec, o); sfx.magic();
    } else if (id === 'whirl') {
      this.whirl = WHIRL.sec; this.spin = 0; sfx.swing();
    } else if (id === 'bastion') {
      this.bastion = BASTION.sec * k; sfx.build(); this.wave('#8fd8ff', 3);
    } else if (id === 'snipe') {
      const a = g.aimAngle(SNIPE.range); sfx.shot(); g.view.shake = 0.9;
      g.shoot(x + Math.sin(a) * 0.5, z + Math.cos(a) * 0.5, a, 55, SNIPE.range / 55, this.hit('snipe'), true, 'bullet', this.hidden > 0, []).pierce = new Set();
      for (let k = 1; k <= this.ex('snipe'); k++) { const b = a + (k % 2 ? 0.05 : -0.05); g.shoot(x + Math.sin(b) * 0.5, z + Math.cos(b) * 0.5, b, 50, SNIPE.range / 50, this.hit('snipe') * 0.25, true, 'bullet', false, []).pierce = new Set(); }
    } else if (id === 'vanish') {
      this.hidden = VANISH.sec * k; if (this.ex('vanish')) g.p.hp = Math.min(maxHp(g.s), g.p.hp + maxHp(g.s) * this.ex('vanish')); g.actor.fade(0.3); sfx.swing(); this.wave('#6a5a8a', 2.5);
    } else if (id === 'rescue') {
      this.rescue = RESCUE.sec + this.ex('rescue'); sfx.magic(); this.wave('#7dffa0', 2);
    } else if (id === 'gas') {
      const q = g.aimSpot(GAS.range), o = new THREE.Group(); o.add(flat(discGeo, '#9ad83a', 0.3), flat(ringGeo, '#c8f06a', 0.8)); const r = GAS.r + this.ex('gas'); o.scale.set(r, 1, r); o.position.y = 0.07;
      this.place('gas', q.x, q.z, GAS.sec, o); sfx.break();
    } else if (id === 'barrage') {
      const q = g.aimSpot(BARRAGE.range); sfx.horn();
      for (let k = 0; k < BARRAGE.n + this.ex('barrage'); k++) {
        const a = k * 2.4, r = k ? 1.6 : 0, o = flat(ringGeo, '#ff5a3a', 0.9); o.scale.setScalar(BARRAGE.r); o.position.y = 0.1;
        this.place('shell', q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, 0.8 + k * BARRAGE.gap, o);
      }
    } else if (id === 'orbs') {
      const a = g.aimAngle(ORBS.range), n = ORBS.n + this.ex('orbs'), q = ELEM[this.elem], el = this.elem, dmg = this.hit('orbs') * this.surge(), l = targets(g, g.p, ORBS.range, true).filter((e) => !blocked(g.cs, x, z, e.x, e.z, false)); g.lock && l.includes(g.lock) && l.unshift(...l.splice(l.indexOf(g.lock), 1));
      this.circle(x, z, 1.5, q.color, 0.8); g.actor.attack(); if (el === 0) sfx.flame(); else if (el === 1) sfx.frost(); else sfx.zap();
      for (let i = 0; i < n; i++) this.after(i * 0.08, () => { const b = a + (i - (n - 1) / 2) * 0.5; g.kin.fire.fire(g.p.x + Math.sin(b) * 0.6, g.p.z + Math.cos(b) * 0.6, b, l[i % Math.max(1, Math.min(l.length, 3))] ?? null, q.look, (e) => this.orb(e, dmg, el), 14); });
      this.elem = (el + 1) % 3; if (el === 2 && hasKey(g.s, 'mage')) { this.over = true; g.ui.float('🌈 元素過載就緒', x, z, 'gain'); }
    } else if (id === 'nova') {
      const R = NOVA.r + this.ex('nova'), dmg = this.hit('nova') * this.surge(); this.circle(x, z, R, '#b48aff', 0.9); this.circle(x, z, R * 0.55, '#8fe0ff', 0.6); this.wave('#d8b8ff', R); g.moves.fx.burst(x, z, R * 0.6, 'star'); sfx.warp(); sfx.boom(); g.view.shake = Math.max(g.view.shake, 0.6); this.barrier = NOVA.sec;
      for (const e of near(R)) { if (!bulky(e) && !inert(e.id)) { const d = Math.hypot(e.x - x, e.z - z) || 1, q = resolve(g.cs, e.x + (e.x - x) / d * NOVA.push, e.z + (e.z - z) / d * NOVA.push, 0.4); e.x = q.x; e.z = q.z; e.stun = Math.max(e.stun, 0.5); } g.damage(e, dmg, false, false, []); }
    } else if (id === 'meteor') {
      const q = g.aimSpot(METEOR.range), R = METEOR.r + this.ex('meteor'), dmg = this.hit('meteor') * this.surge(); this.circle(q.x, q.z, R, '#ff7a3a', METEOR.wait + 0.3); this.circle(x, z, 1.3, '#ff7a3a', 0.8); sfx.magic(); g.moves.fx.drop(q.x, q.z, R * 1.3, 'fire', METEOR.wait);
      this.after(METEOR.wait, () => { sfx.boom(); sfx.quake(); g.view.shake = 1; g.moves.fx.land(q.x, q.z, R, 'fire'); this.wave('#ffb04a', R * 1.2, q.x, q.z); this.disc(q.x, q.z, R, '#ff5a1e', METEOR.sec); for (const e of g.enemies.filter((e) => Math.hypot(e.x - q.x, e.z - q.z) < R)) this.zap(e, dmg, 0, POWERS.meteor.name); });
      for (let t = METEOR.tick; t <= METEOR.sec; t += METEOR.tick) this.after(METEOR.wait + t, () => { const was = g.src; g.src = POWERS.meteor.name; g.moves.fx.spark(q.x + (Math.random() - 0.5) * R, q.z + (Math.random() - 0.5) * R, '#ff9a3a', 8); for (const e of g.enemies.filter((e) => Math.hypot(e.x - q.x, e.z - q.z) < R)) g.damage(e, dmg * METEOR.burn, false, false, []); g.src = was; });
    } else if (id === 'stasis') {
      const R = STASIS.r + this.ex('stasis'), T = STASIS.sec * k; this.circle(x, z, R, '#a8b8ff', T); this.circle(x, z, R * 0.5, '#ffffff', T); this.disc(x, z, R, '#7a8aff', T); this.wave('#d8e0ff', R); sfx.stopclock();
      for (const e of near(R)) if (!inert(e.id)) { if (isBoss(e.t)) { e.stun = Math.max(e.stun, 0.6); e.slow = Math.max(e.slow, STASIS.slow * k); } else { e.stun = Math.max(e.stun, T); g.wake(e); } g.ui.float('⏳', e.x, e.z, 'gain'); }
    } else if (id === 'swords') {
      sfx.swing(); this.wave('#8ff0e0', 2.5);
      const n = SWORDS.n + this.ex('swords'); for (let k = 0; k < n; k++) { const a = k * 6.28 / n; this.blade(x + Math.sin(a) * 1.2, z + Math.cos(a) * 1.2, k, 0.25 + k * 0.08); }
    } else if (id === 'array') {
      const R = ARRAY.r + this.ex('array'), q = g.aimSpot(ARRAY.range), o = new THREE.Group(), ring = [flat(discGeo, '#5fd8c4', 0.22), flat(ringGeo, '#b8fff0', 0.9), flat(ringGeo, '#8ff0e0', 0.6)];
      ring.forEach((m, i) => { m.scale.setScalar(i === 2 ? R * 0.6 : R); o.add(m); });
      for (let k = 0; k < 8; k++) { const a = k * 0.785, b = mesh(heldGeo('azure_sword')!); b.rotation.x = Math.PI / 2; b.position.set(Math.sin(a) * R * 0.85, 1.5, Math.cos(a) * R * 0.85); o.add(b); }
      o.position.y = 0.07; this.place('array', q.x, q.z, ARRAY.sec, o); sfx.magic();
    } else if (id === 'crush') {
      const R = CRUSH.r + this.ex('crush'), a = g.aimAngle(R); sfx.swing(); sfx.mine(); g.actor.attack(); g.view.shake = 0.7; this.sector(a, CRUSH.half, R, '#ffb04a', 0.3);
      for (const e of this.cone(a, CRUSH.half, R)) { e.stun = Math.max(e.stun, stunOf(e, CRUSH.stun)); g.damage(e, this.hit('crush'), false, false, ['knock']); }
    } else if (id === 'souls' || id === 'bones') {
      const bone = id === 'bones', kind = bone ? 'bone' : 'soul', n = bone ? BONES.n + this.ex('bones') : SOULS.n + this.ex('souls') + (g.s.branch === 'overking' ? RISE.souls : 0), king = bone && g.s.branch === 'monarch';
      for (const p of this.put.filter((p) => p.k === kind)) this.remove(p);
      sfx.horn(); this.wave(bone ? '#8fffc8' : '#ffcf6a', 3);
      for (let k = 0; k < n; k++) {
        const a = k * 6.28 / n + 0.5, q = resolve(g.cs, x + Math.sin(a) * 1.8, z + Math.cos(a) * 1.8, 0.4), actor = new Actor(bone ? 'skeleton' : 'terracotta');
        actor.hold(bone ? 'iron_sword' : 'iron_spear'); if (!bone) actor.fade(0.6); else if (king) actor.shade();
        this.place(kind, q.x, q.z, bone ? BONES.sec : SOULS.sec, actor.root); const p = this.put.at(-1)!; p.actor = actor; p.i = k;
      }
    } else if (id === 'arise') {
      const army = armyOf(g.s, ARISE.n + this.ex('arise')); if (!army.length) return no('影子軍團還沒有人，先打倒敵人');
      for (const p of this.put.filter((p) => p.k === 'shade')) this.remove(p);
      this.swapped = false; sfx.horn(); sfx.magic(); g.view.shake = 0.5; this.wave('#8a5aff', 4); g.ui.float('起來吧！', x, z, 'crit');
      army.forEach((t, k) => {
        const a = k * 6.28 / army.length + 0.5, q = resolve(g.cs, x + Math.sin(a) * 2.2, z + Math.cos(a) * 2.2, 0.4), actor = new Actor(t); actor.shade(); actor.root.scale.setScalar(t === 'roc' || t === 'wyrm' ? 0.9 : Math.min(shadeRank(t) === 2 ? 1.8 : 1.5, ENEMIES[t].scale)); this.column(q.x, q.z);
        this.place('shade', q.x, q.z, ARISE.sec, actor.root); const p = this.put.at(-1)!; p.actor = actor; p.i = k; const lord = shadeRank(t) === 2; p.dmg = lord ? lordDmg(g.s, t) : SHADE.dmg[shadeRank(t)]; if (lord) { p.hits = 0; p.lord = t; p.art = 1.5 + k; }
      });
    } else if (id === 'myriad') {
      this.myriad = MYRIAD.sec + this.ex('myriad'); this.tick = 0; sfx.magic(); sfx.horn(); g.view.shake = 0.5; this.wave('#8ff0e0', MYRIAD.range); this.wave('#ffffff', 3); g.ui.float('萬劍歸宗！', x, z, 'crit');
    } else if (id === 'legion') {
      const a = g.aimAngle(LEGION.range), dmg = this.hit('legion'), name = g.src; sfx.horn(); g.view.shake = 0.6; this.wave('#ffcf6a', 5); g.ui.float('千軍萬馬！', x, z, 'crit');
      for (let w = 0; w < LEGION.n + this.ex('legion'); w++) this.after(w * LEGION.gap, () => { g.src = name; this.ride(x, z, a, dmg); g.src = null; });
    } else if (id === 'ascend') {
      this.ascend = ASCEND.sec + this.ex('ascend'); this.tick = 0; g.actor.rise('#ff9a3a', true); sfx.evolve(); sfx.roar(); g.view.shake = 1; this.wave('#ff8a2a', 7); this.wave('#8ae0ff', 4.5); g.ui.float('化身為龍！', x, z, 'crit');
      for (const e of near(5)) { e.stun = Math.max(e.stun, stunOf(e, 1.2)); g.damage(e, this.hit('ascend') * 2, false, false, ['knock']); }
    } else if (id === 'siphon') {
      this.siphon = SIPHON.sec; this.tick = 0; sfx.groan(); this.wave('#d2465a', SIPHON.r);
    } else if (id === 'breath') {
      this.breath = BREATH.sec; this.tick = 0; sfx.roar();
    } else if (id === 'flurry') {
      this.flurry = FLURRY.sec; this.tick = 0; sfx.swing(); this.wave('#ffcf8a', 2);
    } else if (id === 'shadow') {
      const R = SHADOW.range + this.ex('shadow'), e = g.lock && near(R).includes(g.lock) ? g.lock : g.lockable(true, R); if (!e || blocked(g.cs, x, z, e.x, e.z)) return no(`${R} 公尺內沒有可以襲擊的目標`);
      const q = resolve(g.cs, e.x - Math.sin(e.dir) * 1.2, e.z - Math.cos(e.dir) * 1.2, 0.36), at = blocked(g.cs, e.x, e.z, q.x, q.z) ? resolve(g.cs, x + (e.x - x) * 0.85, z + (e.z - z) * 0.85, 0.36) : q;
      this.wave('#6a5a8a', 2); g.moves.fx.line(x, z, at.x, at.z, 'sword'); g.p.x = at.x; g.p.z = at.z; g.face = Math.atan2(e.x - at.x, e.z - at.z); g.actor.attack(3); sfx.slash();
      g.damage(e, this.hit('shadow') * (1 + bonus(g.s, 'assassin')), false, false, []); if (e.hp <= 0) { this.cd[i] = SHADOW.refund; done = true; }
    } else if (id === 'freeze') {
      sfx.break(); g.view.shake = 0.5; const R = FREEZE.r + this.ex('freeze'); this.wave('#bfeaff', R);
      const o = flat(discGeo, '#bfeaff', 0.4); o.scale.setScalar(R); o.position.y = 0.08; this.place('fx', x, z, 0.6, o);
      for (const e of near(R)) if (!blocked(g.cs, x, z, e.x, e.z)) { e.stun = Math.max(e.stun, stunOf(e, FREEZE.sec)); g.damage(e, this.hit('freeze'), false, false, ['slow']); }
    } else if (id === 'drone') {
      for (const p of this.put.filter((p) => p.k === 'drone')) this.remove(p);
      for (let k = 0; k <= this.ex('drone'); k++) { const o = mesh(droneGeo()); o.position.y = 2.3; this.place('drone', x, z, DRONE.sec, o); this.put.at(-1)!.i = k; } sfx.build();
    } else {
      const d = g.heading(), n = this.ex('turret');
      for (const p of this.put.filter((p) => p.k === 'turret')) this.remove(p);
      for (let k = 0; k <= n; k++) { const side = n ? (k - n / 2) * 1.6 : 0, q = resolve(g.cs, x + d.x * 1.2 + d.z * side, z + d.z * 1.2 - d.x * side, 0.5), o = mesh(turretGeo()); o.position.y = 0.45; this.place('turret', q.x, q.z, TURRET.sec, o); }
      sfx.build();
    }
    if (id !== 'vanish' && id !== 'aid' && id !== 'field' && id !== 'rescue') this.reveal(true);
    g.src = null; const spare = g.perks.cast(id, i) || (!done && g.charms.spin()); if (!done) this.cd[i] = spare ? 0.5 : coolOf(g.s, id); if (g.exam.on) g.exam.cast(id); else { if (fight) this.train(id); count1(g.s, 'power'); } g.ui.dirty();
  }
  private blade(x: number, z: number, i: number, wait: number) { const o = mesh(heldGeo('azure_sword')!); o.position.y = 1.5; this.place('blade', x, z, 5, o); const b = this.put.at(-1)!; b.i = i; b.cd = wait; }
  /** 一波騎兵，從身後往前衝 */
  private ride(x: number, z: number, a: number, dmg: number) {
    const g = this.g, seen = new Set<Enemy>(), sx = Math.sin(a), sz = Math.cos(a); sfx.snort();
    for (let i = 0; i < LEGION.wide; i++) {
      const o = (i - (LEGION.wide - 1) / 2) * 1.9, actor = new Actor('cavalry', true); actor.fade(0.62); actor.mat.color.set('#ffd98a'); actor.root.rotation.y = a;
      this.place('rider', x - sx * 3 + sz * o, z - sz * 3 - sx * o, LEGION.range / LEGION.speed, actor.root); const p = this.put.at(-1)!; p.actor = actor; p.v = { x: sx * LEGION.speed, z: sz * LEGION.speed }; p.seen = seen; p.dmg = dmg;
    }
    g.view.shake = Math.max(g.view.shake, 0.3);
  }
  /** 變回人形 */
  private land() { if (this.ascend || this.g.actor.risen) this.g.actor.calm(); this.ascend = 0; }
  /** 影子將軍的招牌技：和牠活著時變身後的招式相同，傷害只對敵人 */
  private art(s: Placed, foe: Enemy) {
    const g = this.g, ph = PHASES[s.lord!]!, m = ph.move, dmg = this.hit('arise') * (s.dmg ?? 1) * SQUAD.power, fx = g.moves.fx, seen = new Set<Enemy>(), a = aimAt(s.x, s.z, foe), { x, z } = s, fxz = { x: foe.x, z: foe.z };
    const hit = (cx: number, cz: number, r: number, k = 1) => { g.src = m.name; for (const e of [...g.enemies]) if (!seen.has(e) && !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - cx, e.z - cz) < r + 0.4 && !blocked(g.cs, cx, cz, e.x, e.z)) { seen.add(e); g.damage(e, dmg * k, false, false, []); } g.src = null; };
    s.art = SQUAD.art; s.actor!.attack(3); g.ui.float(`${m.name}！`, x, z, 'gain'); this.wave(ph.color, 2.6, x, z); sfx.magic();
    if (m.k === 'star') this.after(0.35, () => {
      sfx.boom(); fx.burst(x, z, 2.4, ph.look); g.src = m.name;
      for (let i = 0; i < m.n!; i++) { const b = a + i / m.n! * Math.PI * 2; fx.line(x, z, x + Math.sin(b) * 8, z + Math.cos(b) * 8, ph.look); for (const e of [...g.enemies]) if (!seen.has(e) && !inert(e.id) && !isMeek(e.t) && inside({ k: 'line', x, z, a: b, r: 8 }, e.x, e.z) && !blocked(g.cs, x, z, e.x, e.z)) { seen.add(e); g.damage(e, dmg, false, false, []); } }
      g.src = null;
    });
    else if (m.k === 'march') for (let i = 0; i < 5; i++) this.after(0.25 + i * 0.11, () => { const cx = x + Math.sin(a) * (1.4 + i * 1.9), cz = z + Math.cos(a) * (1.4 + i * 1.9); sfx.mine(); fx.burst(cx, cz, 1.9, ph.look); hit(cx, cz, 1.9); });
    else {
      for (let i = 0; i < 6; i++) { const b = i / 6 * Math.PI * 2; fx.drop(fxz.x + Math.sin(b) * 2.6, fxz.z + Math.cos(b) * 2.6, 1.3, ph.look, 0.4); }
      this.after(0.4, () => { sfx.mine(); for (let i = 0; i < 6; i++) { const b = i / 6 * Math.PI * 2; fx.land(fxz.x + Math.sin(b) * 2.6, fxz.z + Math.cos(b) * 2.6, 1.3, ph.look); } });
      this.after(0.75, () => { sfx.boom(); fx.burst(fxz.x, fxz.z, 3.6, ph.look); hit(fxz.x, fxz.z, 3.6); });
    }
  }
  private train(id: PowerId) {
    this.g.elder.note(elderCast(this.g.s));
    const up = practice(this.g.s, id);
    if (up) { sfx.level(); this.g.ui.toast(`${POWERS[id].name}熟練度升到 ${up} 級！職業點數 +1，按 K 到職業樹分配`, 'good'); this.g.ui.save(); }
  }
  private place(k: Kind, x: number, z: number, t: number, o: THREE.Object3D) {
    o.position.x = x; o.position.z = z; this.g.view.world.add(o); this.put.push({ k, x, z, t, cd: 0, o });
  }
  /** 前方扇形內、沒有被牆擋住的敵人 */
  private cone(a: number, half: number, r: number) {
    const g = this.g, { x, z } = g.p;
    return g.enemies.filter((e) => { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz); return d < r && (d < 1 || (Math.sin(a) * dx + Math.cos(a) * dz) / d > Math.cos(half)) && !blocked(g.cs, x, z, e.x, e.z); });
  }
  /** 一閃而過的扇形光 */
  sector(a: number, half: number, r: number, color: string, sec: number) {
    const o = flat(new THREE.CircleGeometry(1, 20, Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2), color, 0.5);
    o.scale.setScalar(r); o.rotation.y = a + Math.PI; o.position.y = 0.12; this.place('fx', this.g.p.x, this.g.p.z, sec, o);
  }
  private gone(p: Placed) { if (p.actor) p.actor.dispose(); else p.o.removeFromParent(); if (p.k === 'fx') { const m = p.o as THREE.Mesh; if (m.geometry !== discGeo && m.geometry !== runeGeo) m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
  private remove(p: Placed) { this.gone(p); this.put.splice(this.put.indexOf(p), 1); }
  private puffs: THREE.Group | null = null;
  /** 事件地點上升的煙霧；傳 null 收掉 */
  smoke(at: { x: number; z: number } | null, color = '#ff4a3a') {
    if (this.puffs) { this.puffs.removeFromParent(); this.puffs.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose()); this.puffs = null; }
    if (!at) return;
    this.puffs = new THREE.Group(); this.puffs.position.set(at.x + 1.6, 0, at.z - 1.2);
    for (let i = 0; i < 9; i++) this.puffs.add(new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })));
    this.g.view.world.add(this.puffs);
  }
  private unbolt(b: { o: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> }) { b.o.removeFromParent(); b.o.geometry.dispose(); b.o.material.dispose(); }
  /** 從天上打下來的閃電 */
  private strike(x: number, z: number) {
    const n = 9, o = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(x + (i === n ? 0 : (Math.random() - 0.5) * 1.1), 12 * (1 - i / n), z + (i === n ? 0 : (Math.random() - 0.5) * 1.1)))), new THREE.LineBasicMaterial({ color: '#eaf6ff', transparent: true }));
    this.g.view.world.add(o); this.bolts.push({ o, t: 0.35 });
  }
  /** 兩點間一閃而過的電弧 */
  bolt(x1: number, z1: number, x2: number, z2: number, color = '#bfe6ff') {
    const n = 7, j = (i: number) => (i && i < n ? (Math.random() - 0.5) * 0.6 : 0);
    const o = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(x1 + (x2 - x1) * i / n + j(i), 1.1 + j(i), z1 + (z2 - z1) * i / n + j(i)))), new THREE.LineBasicMaterial({ color, transparent: true }));
    this.g.view.world.add(o); this.bolts.push({ o, t: 0.25 });
  }
  /** 縮短冷卻；but 為不縮短的那一格 */
  cool(sec: number, but = -1) { this.cd = this.cd.map((c, i) => (i === but ? c : Math.max(0, c - sec))); }
  /** 地上的圓形區域，過一段時間消失 */
  disc(x: number, z: number, r: number, color: string, sec: number) { const o = flat(discGeo, color, 0.35); o.scale.setScalar(r); o.position.y = 0.09; this.place('fx', x, z, sec, o); }
  /** 向外擴散的光圈 */
  wave(color: string, r: number, x = this.g.p.x, z = this.g.p.z) {
    const o = flat(ringGeo, color, 0.9); o.position.set(x, 0.15, z);
    this.g.view.world.add(o); this.waves.push({ o, t: 0, r });
  }
  /** 尖叫的白色音波：一圈接一圈從嘴邊往外擴散，高低交錯 */
  cry(x: number, z: number, y: number, r: number) {
    for (let i = 0; i < 8; i++) {
      const o = flat(cryGeo, '#ffffff', 0); o.material.vertexColors = true; o.material.side = THREE.DoubleSide; o.material.toneMapped = false; o.material.fog = false;
      o.position.set(x, i % 2 ? 0.16 : y, z); o.scale.setScalar(0.01); o.renderOrder = 4;
      this.g.view.world.add(o); this.waves.push({ o, t: -Math.floor(i / 2) * 0.2, r: i % 2 ? r : r * 0.6, cry: 0.95 });
    }
  }
  update(dt: number) {
    const g = this.g, p = g.p;
    this.cd = this.cd.map((c) => Math.max(0, c - dt)); this.roar = Math.max(0, this.roar - dt); this.fadeCd = Math.max(0, this.fadeCd - dt);
    if (this.roar > 0) { if (!this.aura.parent) g.view.world.add(this.aura); this.aura.position.set(p.x, 0.08, p.z); } else if (this.aura.parent) this.aura.removeFromParent();
    if (this.rush) { const r = this.rush; g.act(() => this.dash(r, dt)); }
    this.barrier = Math.max(0, this.barrier - dt);
    if (this.barrier > 0) { this.bubble ??= new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), new THREE.MeshBasicMaterial({ color: '#b48aff', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })); if (!this.bubble.parent) g.view.world.add(this.bubble); this.bubble.position.set(p.x, 1, p.z); this.bubble.rotation.y += dt; (this.bubble.material as THREE.MeshBasicMaterial).opacity = Math.min(0.2, this.barrier * 0.2); } else if (this.bubble?.parent) this.bubble.removeFromParent();
    g.act(() => this.states(dt)); g.perks.update(dt); g.charms.update(dt);
    for (const l of [...this.later]) if ((l.t -= dt) <= 0) { const i = this.later.indexOf(l); if (i < 0) break; this.later.splice(i, 1); l.run(); }
    for (const s of [...this.put]) {
      g.owning = s.k === 'blade' || s.k === 'trap' || s.k === 'shell' || s.k === 'bolt'; // 飛劍、陷阱、砲擊與落雷算玩家親手；召喚物、砲塔與持續傷害不算
      if ((s.t -= dt) <= 0) { this.remove(s); if (s.k === 'bone') { sfx.crack(); this.wave('#8fffc8', BONES.r, s.x, s.z); g.blast(s.x, s.z, BONES.r, this.hit('bones') * BONES.boom); } else if (s.k === 'shell') this.boom(s.x, s.z); else if (s.k === 'bolt') { sfx.thunder(); g.view.shake = Math.max(g.view.shake, 0.7); this.wave('#dff0ff', 2.4, s.x, s.z); for (let i = 0; i < 3; i++) this.strike(s.x, s.z); g.blast(s.x, s.z, 1.8, (s.dmg ?? 0) * 2); g.blastMe(s.x, s.z, 1.8, s.dmg ?? 0); if (g.paused) return; } else if (s.k === 'bomb') { sfx.shot(); g.view.shake = Math.max(g.view.shake, 0.6); g.moves.fx.land(s.x, s.z, 1.9, 'firework'); g.blastMe(s.x, s.z, 1.9, s.dmg ?? 0); if (g.paused) return; } continue; }
      if (s.k === 'fx' && s.i === -1) { s.o.rotation.y += dt * 1.1; ((s.o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.min(0.9, s.t * 2.5); }
      if (s.k === 'shell' || s.k === 'bomb' || s.k === 'fx' || s.k === 'bolt') continue;
      if (s.k === 'blade') { this.fly(s, dt); continue; }
      if (s.k === 'rider') {
        s.x += s.v!.x * dt; s.z += s.v!.z * dt; s.o.position.set(s.x, 0, s.z); s.actor!.update(dt, 9); g.moves.fx.dust(s.x, s.z, dt); g.src = POWERS.legion.name;
        for (const e of [...g.enemies]) if (!s.seen!.has(e) && !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - s.x, e.z - s.z) < 1.5 && !blocked(g.cs, p.x, p.z, e.x, e.z)) { s.seen!.add(e); e.stun = Math.max(e.stun, stunOf(e, LEGION.stun)); g.damage(e, s.dmg!, false, false, ['knock']); }
        continue;
      }
      if (s.k === 'soul' || s.k === 'bone' || s.k === 'shade') { this.march(s, dt); continue; }
      if (s.k === 'array') {
        s.o.rotation.y += dt * 1.2; s.cd -= dt; const tick = s.cd <= 0; if (tick) s.cd = ARRAY.tick;
        for (const e of [...g.enemies]) if (Math.hypot(e.x - s.x, e.z - s.z) < ARRAY.r + this.ex('array')) { e.slow = Math.max(e.slow, 0.6); if (tick) g.damage(e, this.hit('array'), false, false, []); }
        continue;
      }
      if (s.k === 'gas') {
        s.cd -= dt; const tick = s.cd <= 0; if (tick) s.cd = 0.5;
        for (const e of [...g.enemies]) if (Math.hypot(e.x - s.x, e.z - s.z) < GAS.r + this.ex('gas')) { e.slow = Math.max(e.slow, 0.6); if (tick) g.damage(e, this.hit('gas') / 2, false, false, []); }
        continue;
      }
      if (s.k === 'trap') {
        const e = g.enemies.find((e) => Math.hypot(e.x - s.x, e.z - s.z) < 1.5); // 比敵人的攻擊距離略大，站在陷阱上也抓得到
        if (e) { this.remove(s); e.stun = Math.max(e.stun, stunOf(e, TRAP.stun)); sfx.unlock(); g.damage(e, this.hit('trap'), false, false, []); }
      } else if (s.k === 'field') {
        if (Math.hypot(p.x - s.x, p.z - s.z) < FIELD.r + this.ex('field') && p.hp > 0) p.hp = Math.min(maxHp(g.s), p.hp + maxHp(g.s) * FIELD.heal * powerMul(g.s, 'field') * dt);
        for (const e of g.enemies) if (Math.hypot(e.x - s.x, e.z - s.z) < FIELD.r + this.ex('field')) e.slow = Math.max(e.slow, 0.3);
      } else {
        const fly = s.k === 'drone', def = fly ? DRONE : TURRET, dmg = fly ? this.hit('drone') : this.hit('turret');
        if (fly) { const k = Math.min(1, dt * 4); s.x += (p.x + (s.i ? -1.1 : 1.1) - s.x) * k; s.z += (p.z - 0.8 - s.z) * k; s.o.position.set(s.x, 2.3 + Math.sin(s.t * 4) * 0.1, s.z); }
        const foe = foeNear(g, s.x, s.z, def.range); s.cd -= dt;
        if (!foe) { s.o.rotation.y += dt * 0.4; continue; }
        const a = aimAt(s.x, s.z, foe); s.o.rotation.y = a;
        if (s.cd > 0) continue;
        s.cd = def.cd; sfx.turret();
        if (Math.hypot(foe.x - s.x, foe.z - s.z) < 1.6) g.damage(foe, dmg, false, false, []);
        else g.shoot(s.x + Math.sin(a) * 0.7, s.z + Math.cos(a) * 0.7, a, 42, def.range / 40, dmg, true, 'bullet', false, []);
      }
    }
    g.owning = false;
    g.src = null; this.haze = (this.haze + dt * 0.16) % 1;
    this.puffs?.children.forEach((c, i) => { const k = (this.haze + i / 9) % 1; c.position.set(Math.sin(i * 2 + k * 3) * k * 0.9, 0.2 + k * 6, Math.cos(i * 3) * k * 0.6); c.scale.setScalar(0.3 + k * 1.1); ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k); });
    for (const b of [...this.bolts]) { b.t -= dt; b.o.material.opacity = Math.max(0, b.t * 4); if (b.t <= 0) { this.unbolt(b); this.bolts.splice(this.bolts.indexOf(b), 1); } }
    for (const w of [...this.waves]) {
      if (w.cry) {
        w.t += dt; const f = Math.min(1, Math.max(0, w.t / w.cry));
        w.o.scale.setScalar(Math.max(0.01, w.r * (1 - (1 - f) ** 1.6))); w.o.material.opacity = f > 0 ? 0.85 * (1 - f) : 0;
        if (f >= 1) { w.o.removeFromParent(); w.o.material.dispose(); this.waves.splice(this.waves.indexOf(w), 1); }
        continue;
      }
      w.t += dt * 2.6; w.o.scale.setScalar(Math.max(0.01, w.r * Math.min(1, w.t))); w.o.material.opacity = Math.max(0, 0.9 * (1.3 - w.t));
      if (w.t >= 1.3) { w.o.removeFromParent(); w.o.material.dispose(); this.waves.splice(this.waves.indexOf(w), 1); }
    }
  }
  /** 飛劍：先繞著身邊，再各自追向敵人 */
  private fly(s: Placed, dt: number) {
    const g = this.g, p = g.p; s.cd -= dt;
    const foes = s.cd > 0 ? [] : g.enemies.filter((e) => e.hp > 0 && !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - p.x, e.z - p.z) < SWORDS.range).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), e = foes[s.i! % Math.max(1, foes.length)];
    if (!e) { const a = s.i! * 6.28 / (SWORDS.n + this.ex('swords')) + s.t * 3; s.x = p.x + Math.sin(a) * 1.3; s.z = p.z + Math.cos(a) * 1.3; s.o.rotation.y = a + 1.57; } else {
      const a = aimAt(s.x, s.z, e), d = Math.hypot(e.x - s.x, e.z - s.z), go = Math.min(d, 20 * dt);
      s.x += Math.sin(a) * go; s.z += Math.cos(a) * go; s.o.rotation.y = a;
      if (d < 0.8) { this.remove(s); this.wave('#8ff0e0', 1.1, e.x, e.z); g.damage(e, this.hit('swords'), false, false, []); return; }
    }
    s.o.position.set(s.x, e ? 1.1 : 1.5, s.z);
  }
  /** 兵魂與骷髏：追打附近的敵人，沒有敵人時跟在身後 */
  private march(s: Placed, dt: number) {
    const g = this.g, p = g.p, id = s.k === 'bone' ? 'bones' : s.k === 'shade' ? 'arise' : 'souls', def = { bones: BONES, souls: SOULS, arise: ARISE }[id], size = s.k === 'shade' ? s.o.scale.x : 1, foe = foeNear(g, s.x, s.z, 11), a0 = s.i! * 6.28 / (def.n + this.ex(id) + (id === 'souls' && g.s.branch === 'overking' ? RISE.souls : 0)) + (id === 'arise' ? 1.1 : 0.5), wide = id === 'arise' ? 2.6 : 1.9;
    if (Math.hypot(p.x - s.x, p.z - s.z) > 14) { const q = resolve(g.cs, p.x + Math.sin(a0) * 1.6, p.z + Math.cos(a0) * 1.6, 0.4); s.x = q.x; s.z = q.z; }
    const to = foe ?? { x: p.x + Math.sin(a0) * wide, z: p.z + Math.cos(a0) * wide }, dx = to.x - s.x, dz = to.z - s.z, d = Math.hypot(dx, dz), stop = foe ? 1.4 * size : 0.3; s.cd -= dt;
    if (s.lord && foe && (s.art! -= dt) <= 0) { this.art(s, foe); s.cd = Math.max(s.cd, 0.6); }
    let speed = 0;
    if (d > stop) { speed = 5.2; const q = resolve(g.cs, s.x + dx / d * Math.min(d, speed * dt), s.z + dz / d * Math.min(d, speed * dt), 0.35); s.x = q.x; s.z = q.z; }
    if (d > 0.1) s.o.rotation.y = Math.atan2(dx, dz);
    s.o.position.set(s.x, 0, s.z); s.actor!.update(dt, speed);
    if (foe && d < 1.8 * size && s.cd <= 0) { s.cd = def.cd; s.actor!.attack(); if (id === 'arise') this.wave('#8a5aff', 1.2, foe.x, foe.z); g.damage(foe, this.hit(id) * (s.dmg ?? 1), false, false, []);
      if (s.hits !== undefined && ++s.hits % SQUAD.every === 0) { sfx.mine(); this.wave('#ffd76a', SQUAD.r, s.x, s.z); g.blast(s.x, s.z, SQUAD.r, this.hit(id) * (s.dmg ?? 1) * SQUAD.slam); } }
  }
  /** 影子交換：和最遠的影子互換位置，每次召喚只能用一次 */
  private exchange(): boolean {
    const g = this.g, p = g.p, all = this.put.filter((s) => s.k === 'shade'); if (!all.length || this.swapped) return false;
    const s = all.sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z))[0], { x, z } = p, q = resolve(g.cs, s.x, s.z, 0.36);
    this.swapped = true; this.column(x, z); this.column(q.x, q.z); this.wave('#8a5aff', 2.4, x, z); g.moves.fx.line(x, z, q.x, q.z, 'sword'); p.x = q.x; p.z = q.z; s.x = x; s.z = z; this.wave('#8a5aff', 2.4, q.x, q.z); sfx.swing(); return true;
  }
  /** 進階技能的持續狀態 */
  private states(dt: number) {
    const g = this.g, p = g.p;
    if (this.mend > 0) { this.mend -= dt; if (p.hp > 0) p.hp = Math.min(maxHp(g.s), p.hp + maxHp(g.s) * this.ex('aid') / MEND * dt); }
    if (this.whirl > 0) {
      this.whirl -= dt; this.spin -= dt; g.face += dt * 16;
      if (this.spin <= 0) { this.spin = WHIRL.tick; const R = WHIRL.r + this.ex('whirl'); sfx.swing(); g.actor.attack(); this.wave('#ffd0a0', R); g.blast(p.x, p.z, R, this.hit('whirl')); }
    }
    if (this.flurry > 0) {
      this.flurry -= dt; this.tick -= dt; const last = this.flurry <= 0;
      if (this.tick <= 0 || last) {
        this.tick = FLURRY.tick; const a = g.aimAngle(FLURRY.r), dmg = this.hit('flurry'); g.actor.attack(last ? 3 : 1 + Math.round(this.flurry / FLURRY.tick) % 2); if (last) sfx.heavy(); else sfx.swing();
        const near = this.cone(a, 0.95, FLURRY.r).filter((e) => !inert(e.id)).sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z)).slice(0, FLURRY.max + this.ex('flurry'));
        this.sector(a, 0.75, FLURRY.r * (last ? 1.2 : 0.6 + Math.random() * 0.4), last ? '#ffb04a' : '#ffe2b0', last ? 0.3 : 0.1); if (last) g.view.shake = 0.7;
        for (const e of near) { if (last) e.stun = Math.max(e.stun, stunOf(e, 1.2)); g.damage(e, dmg * (last ? FLURRY.end : 1), false, false, last ? ['knock'] : []); }
      }
    }
    if (this.myriad > 0) {
      this.myriad -= dt; this.tick -= dt; const fx = g.moves.fx;
      if (this.myriad <= 0) {
        const foe = foeNear(g, p.x, p.z, MYRIAD.range), x = foe?.x ?? p.x + Math.sin(g.face) * 3, z = foe?.z ?? p.z + Math.cos(g.face) * 3, dmg = this.hit('myriad') * MYRIAD.end;
        for (let i = 0; i < 5; i++) fx.drop(x + (i ? Math.sin(i * 1.57) * 1.6 : 0), z + (i ? Math.cos(i * 1.57) * 1.6 : 0), i ? 1.6 : MYRIAD.big, 'sword', 0.5);
        this.after(0.5, () => { sfx.boom(); g.view.shake = 1; this.wave('#ffffff', MYRIAD.big, x, z); fx.burst(x, z, MYRIAD.big, 'sword'); g.src = POWERS.myriad.name; g.blast(x, z, MYRIAD.big, dmg); g.src = null; });
      } else if (this.tick <= 0) {
        this.tick = MYRIAD.tick; const near = g.enemies.filter((e) => !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - p.x, e.z - p.z) < MYRIAD.range), e = near[Math.floor(Math.random() * near.length)], b = Math.random() * 6.28, r = Math.random() * 6;
        const x = e ? e.x : p.x + Math.sin(b) * r, z = e ? e.z : p.z + Math.cos(b) * r, dmg = this.hit('myriad'); fx.drop(x, z, MYRIAD.r, 'sword', 0.3);
        this.after(0.3, () => { sfx.slash(); fx.land(x, z, MYRIAD.r, 'sword'); g.src = POWERS.myriad.name; g.blast(x, z, MYRIAD.r, dmg); g.src = null; });
      }
    }
    if (this.ascend > 0) {
      this.ascend -= dt; this.tick -= dt; for (const i of [0, 1]) this.cd[i] = Math.max(0, this.cd[i] - dt);
      if (this.tick <= 0) {
        this.tick = ASCEND.tick; const foe = foeNear(g, p.x, p.z, ASCEND.range);
        if (foe) { const ice = Math.floor(this.ascend / ASCEND.tick) % 2 === 0, { x, z } = foe; this.bolt(p.x, p.z, x, z, ice ? '#8ae0ff' : '#ff8a2a'); g.moves.fx.land(x, z, ASCEND.r, ice ? 'ice' : 'fire'); if (ice) sfx.break(); else sfx.flame(); g.blast(x, z, ASCEND.r, this.hit('ascend'), [ice ? 'slow' : 'burn']); }
      }
      if (this.ascend <= 0) { this.land(); this.wave('#ff8a2a', 3); }
    }
    if (this.siphon > 0) {
      this.siphon -= dt; this.tick -= dt;
      if (this.tick <= 0) {
        this.tick = SIPHON.tick; const dmg = this.hit('siphon');
        const near = g.enemies.filter((e) => !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - p.x, e.z - p.z) < SIPHON.r && !blocked(g.cs, p.x, p.z, e.x, e.z)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, SIPHON.max + this.ex('siphon'));
        for (const e of near) { this.bolt(e.x, e.z, p.x, p.z, '#ff5a7a'); g.damage(e, dmg, false, false, []); if (p.hp > 0) p.hp = Math.min(maxHp(g.s), p.hp + dmg * SIPHON.heal); }
      }
    }
    if (this.breath > 0) {
      this.breath -= dt; this.tick -= dt;
      if (this.tick <= 0) {
        this.tick = BREATH.tick; const R = BREATH.r + this.ex('breath'), a = g.aimAngle(R); this.sector(a, BREATH.half, R * (0.8 + Math.random() * 0.2), this.breath % 0.4 < 0.2 ? '#ff8a2a' : '#ffd04a', BREATH.tick);
        for (const e of this.cone(a, BREATH.half, R)) g.damage(e, this.hit('breath') * (g.s.branch === 'dragonking' && (e.slow > 0 || e.stun > 0) ? RISE.melt : 1), false, false, ['burn']);
      }
    }
    this.bastion = Math.max(0, this.bastion - dt);
    if (this.hidden > 0 && (this.hidden -= dt) <= 0) { this.hidden = 0.001; this.reveal(true); }
    if (this.rescue > 0 && (this.rescue -= dt) <= 0) { const n = Math.min(maxHp(g.s) - p.hp, maxHp(g.s) * RESCUE.end * powerMul(g.s, 'rescue')); if (n >= 1 && p.hp > 0) { p.hp += n; g.ui.float(`+${Math.round(n)}`, p.x, p.z, 'gain'); } }
    const on = this.bastion > 0 || this.rescue > 0;
    if (on) {
      if (!this.shield.parent) g.view.world.add(this.shield);
      this.shield.position.set(p.x, 0.1, p.z); this.shield.scale.setScalar(1.1); (this.shield.material as THREE.MeshBasicMaterial).color.set(this.bastion > 0 ? '#8fd8ff' : '#7dffa0');
    } else if (this.shield.parent) this.shield.removeFromParent();
  }
  /** 小丑的炸彈：紅圈提示落點，時間到就爆炸 */
  bomb(x: number, z: number, dmg: number, sec: number) {
    const o = new THREE.Group(), ring = flat(ringGeo, '#ff3a5a', 0.9), disc = flat(discGeo, '#ff3a5a', 0.25), ball = mesh(bombGeo());
    ring.scale.setScalar(1.9); disc.scale.setScalar(1.9); o.add(ring, disc, ball); o.position.y = 0.09; this.place('bomb', x, z, sec, o); this.put.at(-1)!.dmg = dmg;
  }
  /** 暴風雨的閃電：紅圈提示後打在地上 */
  lightning(x: number, z: number, dmg: number) {
    const o = new THREE.Group(), ring = flat(ringGeo, '#bfe0ff', 0.95), disc = flat(discGeo, '#ff5a5a', 0.3);
    ring.scale.setScalar(1.8); disc.scale.setScalar(1.8); o.add(ring, disc); o.position.y = 0.09; this.place('bolt', x, z, 1.1, o); this.put.at(-1)!.dmg = dmg;
  }
  private boom(x: number, z: number) {
    const g = this.g;
    sfx.boom(); g.view.shake = Math.max(g.view.shake, 0.8); this.wave('#ffb04a', BARRAGE.r, x, z); g.blast(x, z, BARRAGE.r, this.hit('barrage'));
  }
  /** 分小步移動，才不會穿牆；停在地圖邊緣前，避免誤開世界地圖 */
  private dash(r: NonNullable<Powers['rush']>, dt: number) {
    const g = this.g, p = g.p, lim = Math.max(g.exam.on ? 1e4 : g.def.half - 1.8, Math.abs(p.x), Math.abs(p.z));
    for (let go = Math.min(r.left, 26 * dt); go > 0; go -= 0.2) {
      const step = Math.min(0.2, go), q = resolve(g.cs, p.x + r.x * step, p.z + r.z * step, 0.36), moved = Math.hypot(q.x - p.x, q.z - p.z);
      p.x = Math.max(-lim, Math.min(lim, q.x)); p.z = Math.max(-lim, Math.min(lim, q.z)); r.left -= step;
      if (moved < step * 0.4) r.left = 0;
      for (const e of [...g.enemies]) if (!r.hit.has(e) && Math.hypot(e.x - p.x, e.z - p.z) < 1.3) {
        r.hit.add(e); e.stun = Math.max(e.stun, stunOf(e, DASH.stun)); g.damage(e, this.hit('dash'), false, false, ['knock']);
      }
      if (r.left <= 0) break;
    }
    if (r.left <= 0.001) this.rush = null;
  }
}
