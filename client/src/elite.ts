import * as THREE from 'three';
import { count1 } from '../../shared/codex.ts';
import { rollGem } from '../../shared/gem.ts';
import { ELITE, ELITES, ELITE_LOOT, eliteOf, eliteToken } from '../../shared/elite.ts';
import type { EliteId } from '../../shared/elite.ts';
import { tierOf } from '../../shared/tier.ts';
import { maxHp } from '../../shared/rules.ts';
import { ENEMIES, isAnimal, isBig, isBoss, isMeek } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark } from './extra.ts';
import { rareArms } from '../../shared/guns.ts';
import type { Enemy, Game } from './game.ts';
import { mercyRing, nameTag } from './models.ts';
import { blocked, resolve } from './physics.ts';

interface Unit { e: Enemy; el: EliteId[]; tag: THREE.Object3D; bubble: THREE.Mesh | null; call: number; ward: number; on: number; jump: number; tell: number; kin: Enemy[]; told: boolean }
const NOT = ['home', 'village', 'maze', 'realm', 'abyss', 'pit', 'festhall'];
const shell = new THREE.IcosahedronGeometry(1, 2);
/** 野外的菁英怪：標記、特殊能力與掉落 */
export class EliteRun implements Extra {
  private g: Game; private units: Unit[] = []; private seq = 0;
  constructor(g: Game) { this.g = g; }
  load() { for (const u of this.units) u.bubble?.removeFromParent(); this.units = []; }
  has(e: Enemy) { return this.units.find((u) => u.e === e); }
  /** 區域原本的敵人生成時判斷是否為菁英 */
  mark(e: Enemy) {
    const g = this.g, s = g.s, z = g.p.zone;
    if (NOT.includes(z) || s.mode || s.rush || s.arena || s.visit || s.week !== undefined || !e.id.startsWith(e.t) || isBoss(e.t) || isBig(e.t) || isAnimal(e.t) || isMeek(e.t) || e.t === 'stalker' || e.t === 'mannequin' || this.units.length >= ELITE.max) return;
    const el = eliteOf(g.zone.seed, e.id, g.p.level, tierOf(s, z)); if (el.length) this.make(e, el);
  }
  make(e: Enemy, el: EliteId[]) {
    const c = ELITES[el[0]].color, tag = nameTag(`${el.map((k) => ELITES[k].icon).join('')} ${el.map((k) => ELITES[k].name).join('・')}`, c);
    e.max = Math.round(e.max * ELITE.hp); e.hp = e.max; e.pow *= ELITE.dmg; e.title ??= `菁英・${el.map((k) => ELITES[k].name).join('與')}${ENEMIES[e.t].name}`;
    e.actor.root.scale.multiplyScalar(ELITE.size); tag.position.y = 2.6; e.actor.root.add(tag, mercyRing(c));
    let bubble: THREE.Mesh | null = null;
    if (el.includes('ward')) { bubble = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ color: ELITES.ward.color, transparent: true, opacity: 0.3, depthWrite: false })); bubble.visible = false; bubble.position.y = 1; bubble.scale.setScalar(1.15); e.actor.root.add(bubble); }
    this.units.push({ e, el, tag, bubble, call: 3, ward: 2, on: 0, jump: 3, tell: 0, kin: [], told: false });
  }
  /** 護盾張開時受到的傷害倍率 */
  take(e: Enemy) { const u = this.has(e); return u && u.on > 0 ? ELITE.ward.take : 1; }
  /** 近戰打中帶反傷的敵人 */
  prick(e: Enemy, real: number) { const g = this.g; if (this.has(e)?.el.includes('thorns') && g.p.hp > 0) { g.ui.float('反傷', g.p.x, g.p.z, 'hurt'); g.strike(Math.min(real * ELITE.thorns, maxHp(g.s) * ELITE.thornsMax), e); } }
  update(dt: number) {
    const g = this.g, p = g.p;
    for (const u of this.units) {
      const { e, el } = u, d = Math.hypot(e.x - p.x, e.z - p.z);
      if (!u.told && d < 13 && e.seen >= 0.3) { u.told = true; sfx.warn(); g.ui.toast(`菁英怪！${el.map((k) => `${ELITES[k].icon} ${ELITES[k].name}：${ELITES[k].text}`).join('；')}`, 'bad'); }
      if (e.mode === 'idle' || e.mode === 'flee' || e.stun > 0) { if (u.bubble) u.bubble.visible = u.on > 0; continue; }
      if (el.includes('summon') && (u.call -= dt) <= 0) {
        u.call = ELITE.summon.every; u.kin = u.kin.filter((k) => k.hp > 0 && g.enemies.includes(k));
        const n = Math.min(ELITE.summon.n, ELITE.summon.max - u.kin.length);
        if (n > 0) { sfx.groan(); g.powers.wave(ELITES.summon.color, 3, e.x, e.z); g.ui.float('召喚！', e.x, e.z, 'crit'); for (let i = 0; i < n; i++) u.kin.push(this.kin(e, i * 3.1 + Math.random(), 2.4)); }
      }
      if (u.bubble) {
        if (u.on > 0) { u.on -= dt; (u.bubble.material as THREE.MeshBasicMaterial).opacity = 0.24 + Math.sin(u.on * 8) * 0.08; }
        else if ((u.ward -= dt) <= 0) { u.ward = ELITE.ward.every - ELITE.ward.sec; u.on = ELITE.ward.sec; sfx.magic(); g.ui.float('護盾！', e.x, e.z, 'crit'); }
        u.bubble.visible = u.on > 0;
      }
      if (el.includes('blink')) {
        if (u.tell > 0) { if ((u.tell -= dt) <= 0) this.jump(e); }
        else if ((u.jump -= dt) <= 0 && d > ELITE.blink.min && d < ELITE.blink.max && e.mode === 'chase') { u.jump = ELITE.blink.every; u.tell = ELITE.blink.tell; g.powers.wave(ELITES.blink.color, 1.8, e.x, e.z); }
      }
    }
  }
  private jump(e: Enemy) {
    const g = this.g, p = g.p, a = Math.random() * 6.28, q = resolve(g.cs, p.x + Math.sin(a) * 1.7, p.z + Math.cos(a) * 1.7, 0.5);
    if (blocked(g.cs, p.x, p.z, q.x, q.z)) return;
    e.x = q.x; e.z = q.z; e.cd = Math.max(e.cd, 0.5); sfx.portal(); g.powers.wave(ELITES.blink.color, 1.8, q.x, q.z);
  }
  private kin(e: Enemy, a: number, r: number) {
    const g = this.g, at = resolve(g.cs, e.x + Math.sin(a) * r, e.z + Math.cos(a) * r, 0.5), q = blocked(g.cs, e.x, e.z, at.x, at.z) ? e : at;
    g.spawnFoe(e.t, q.x, q.z, `nightel${this.seq++}`); const k = g.enemies.at(-1)!; k.mode = 'chase'; return k;
  }
  down(e: Enemy) {
    const g = this.g, i = this.units.findIndex((u) => u.e === e); if (i < 0) return;
    const { el } = this.units[i]; this.units.splice(i, 1); const c = ELITES[el[0]].color;
    if (el.includes('split')) for (const k of [0, 1]) { const o = this.kin(e, k * 3.14 + 1, 1.3); o.max = Math.max(1, Math.round(e.max * ELITE.split / ELITE.hp * 1.5)); o.hp = o.max; o.fast *= 1.2; o.actor.root.scale.multiplyScalar(0.72); }
    if (el.includes('blast')) { g.powers.bomb(e.x, e.z, ENEMIES[e.t].dmg * e.pow * ELITE.blast.dmg, ELITE.blast.sec); g.ui.float('快退開！', e.x, e.z, 'crit'); }
    count1(g.s, 'elite'); sfx.rare(); g.powers.wave(c, 4, e.x, e.z);
    g.give('token', eliteToken(g.p.level, el.length), e.x, e.z);
    const n = el.length, hit = (p: number) => Math.random() < p * n;
    for (let k = 1; k < ELITE.drop; k++) for (const [id, lo, hi, p] of ENEMIES[e.t].drops) if (Math.random() < p) g.give(id, lo + Math.floor(Math.random() * (hi - lo + 1)), e.x, e.z);
    if (hit(ELITE_LOOT.gem)) g.give(rollGem(6 + g.p.level / 3), 1, e.x, e.z);
    if (hit(ELITE_LOOT.blueprint)) g.give('blueprint', 1, e.x, e.z);
    if (hit(ELITE_LOOT.curio)) g.give('curio', 1, e.x, e.z);
    if (hit(ELITE_LOOT.rare)) g.giveRare(undefined, rareArms(e.t)[Math.floor(Math.random() * 6)]);
    g.ui.toast(`打倒${e.title}！`, 'good');
  }
  get marks(): Mark[] { const p = this.g.p; return this.units.filter((u) => u.told && Math.hypot(u.e.x - p.x, u.e.z - p.z) < 26).map((u) => ({ x: u.e.x, z: u.e.z, name: '菁英', color: ELITES[u.el[0]].color })); }
}
