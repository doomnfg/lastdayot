import { bulky } from './bulk.ts';
import { hasKey, hasTwist, KV, powersOf, TV, twistDmg, twistOf } from '../../shared/jobtree.ts';
import { MAGE, POWERS } from '../../shared/job.ts';
import type { PowerId } from '../../shared/job.ts';
import { atPeak, CV, hasCombo, hasUlt, PV, UV } from '../../shared/perks.ts';
import { maxFood, maxHp, maxStamina } from '../../shared/rules.ts';
import { noRegen } from '../../shared/wounds.ts';
import { isAnimal, isBoss } from '../../shared/zones.ts';
import { inert } from '../../shared/dummy.ts';
import { ROLL_SEC } from '../../shared/fight.ts';
import { sfx } from './audio.ts';
import { blocked, resolve } from './physics.ts';
import type { Enemy, Game } from './game.ts';

/** 技能的即時效果：終極技能、組合技、滿級效果，以及職業樹的變招與奧義 */
export class Perks {
  private g: Game;
  private melee = 0; private shots = 0;
  /** 翻滾後、加速、減傷、醫療後恢復、背刺後寵物強化、武神奧義的剩餘秒數 */
  private rolled = 0; private fast = 0; private fastBy = 0; private guardT = 0; private guardBy = 0; private healT = 0; private petT = 0; private war = 0;
  private streak = 0; private streakT = 0; private undying = 0;
  private iron = 0; private second = 0; private calm = 0;
  private lastMelee = false;
  private later: { t: number; run: () => void }[] = [];
  constructor(g: Game) { this.g = g; }
  /** 換區時停掉還沒發生的震波與火海 */
  clear() { this.later = []; }
  private haste(k: number, sec: number) { if (k > this.fastBy || this.fast <= 0) { this.fastBy = k; this.fast = sec; } else if (k === this.fastBy) this.fast = Math.max(this.fast, sec); }
  private shield(k: number, sec: number) { if (k >= this.guardBy || this.guardT <= 0) { this.guardBy = k; this.guardT = sec; } }
  /** 護身符給的加速與減傷 */
  boost(k: number, sec: number, guard: number) { this.haste(k, sec); this.shield(guard, sec); }
  private heal(k: number, label = true) {
    const p = this.g.p, max = maxHp(this.g.s), n = Math.min(max - p.hp, max * k);
    if (p.hp <= 0 || n < 0.5) return;
    p.hp += n; if (label) this.g.ui.float(`+${Math.round(n)}`, p.x, p.z, 'gain');
  }
  private energy(n: number) { this.g.stamina = Math.min(maxStamina(this.g.s), this.g.stamina + n); }
  /** 加成到移動速度的比例 */
  get speed() { return (this.fast > 0 ? this.fastBy : 0) + (this.rolled > 0 && this.rolled <= ROLL_SEC + PV.rollSec && atPeak(this.g.s, 'swift') ? PV.roll : 0); }
  get sneak() { return atPeak(this.g.s, 'stealth') ? 1 + PV.sneak : 1; }
  get meleeUp() { const g = this.g; return (this.war > 0 ? KV.war : 0) + (atPeak(g.s, 'vigor') && g.stamina >= maxStamina(g.s) * PV.vigorAt ? PV.vigor : 0); }
  /** saved：這一發沒有消耗彈藥 */
  shotUp(saved: boolean) { return (this.rolled > 0 && hasCombo(this.g.s, 'skirmish') ? CV.shot : 0) + (saved && atPeak(this.g.s, 'salvo') ? PV.save : 0); }
  get pet() { return this.petT > 0 ? 1 + CV.pet : 1; }
  /** 受到傷害的倍率 */
  get take() { return (1 - (this.guardT > 0 ? this.guardBy : 0)) * (this.g.running && atPeak(this.g.s, 'runner') ? 1 - PV.run : 1); }
  prey(e: Enemy) { return (e.slow > 0 || e.stun > 0) && hasKey(this.g.s, 'hunter') ? 1 + KV.prey : 1; }
  /** 職業技能傷害的倍率 */
  get art() { const g = this.g; return hasKey(g.s, 'dragoon') && g.p.hp > maxHp(g.s) * KV.bloodAt ? 1 + KV.blood : 1; }
  roll() { this.rolled = ROLL_SEC + CV.shotSec; }
  /** 親手造成的傷害倍率：斬將的層數與破勢 */
  deal(e: Enemy) { const s = this.g.s; return (1 + (this.streakT > 0 ? this.streak * UV.streak : 0)) * (bulky(e) && hasUlt(s, '戰鬥', 3) ? 1 + UV.big : 1); }
  /** 部位傷勢累積的倍率 */
  get limb() { return hasUlt(this.g.s, '戰鬥', 3) ? UV.limb : 1; }
  /** 翻滾消耗體力的倍率 */
  get light() { return hasUlt(this.g.s, '生存', 3) ? 1 - UV.light : 1; }
  evaded() { if (hasUlt(this.g.s, '生存', 3)) this.heal(UV.evade); }
  /** 不死身：回傳 true 表示這次沒有倒下 */
  deathless(): boolean {
    const g = this.g; if (this.undying > 0 || !hasUlt(g.s, '生存', 2)) return false;
    this.undying = UV.undyingCd; g.p.hp = Math.round(maxHp(g.s) * UV.undying); sfx.revive(); g.view.shake = 1; g.powers.wave('#ffe08a', 4); g.ui.toast('💫 不死身：撐住了致命的一擊！', 'good');
    for (const e of g.enemies) if (!inert(e.id) && Math.hypot(e.x - g.p.x, e.z - g.p.z) < 4) e.stun = Math.max(e.stun, 1.5);
    return true;
  }
  /** 開新箱子 */
  opened() { const g = this.g; if (hasUlt(g.s, '採集', 3) && Math.random() < UV.full) { g.give('token', UV.fullN[0] + Math.floor(Math.random() * (UV.fullN[1] - UV.fullN[0] + 1))); } }
  /** 鐵骨：擋下這一次傷害 */
  block(): boolean {
    const g = this.g; if (this.iron > 0 || !hasUlt(g.s, '生存', 0)) return false;
    this.iron = UV.iron; sfx.block(); g.powers.wave('#d8c89a', 1.8); g.ui.float('鐵骨！', g.p.x, g.p.z, 'gain'); return true;
  }
  hurt() {
    this.calm = 0; const g = this.g;
    if (g.p.hp > 0 && g.p.hp < maxHp(g.s) * PV.low && this.second <= 0 && atPeak(g.s, 'vitality')) { this.second = PV.secondCd; this.heal(PV.second); g.powers.wave('#7dffa0', 2.4); g.ui.float('頑強！', g.p.x, g.p.z, 'crit'); }
  }
  medicine() { const s = this.g.s; if (hasUlt(s, '製作', 1)) { this.shield(UV.guard, UV.ration); this.g.powers.wave('#8fd8ff', 1.6); } if (hasCombo(s, 'fieldmed')) this.healT = CV.regenSec; }
  /** 採完一個資源點 */
  mined() {
    const { s, p } = this.g;
    if (hasUlt(s, '採集', 2) && Math.random() < UV.gift) { const lv = p.level, id = (['iron_bar', 'copper_bar', 'parts', ...(lv >= 8 ? ['silver_bar'] as const : []), ...(lv >= 14 ? ['titan_bar'] as const : [])] as const)[Math.floor(Math.random() * (lv >= 14 ? 5 : lv >= 8 ? 4 : 3))]; this.g.ui.float('大地饋贈！', p.x, p.z, 'crit'); this.g.give(id, id === 'titan_bar' || id === 'silver_bar' ? 1 : 2); }
    if (atPeak(s, 'deft')) this.haste(PV.deft, PV.deftSec);
    if (hasCombo(s, 'forage')) { p.food = Math.min(maxFood(s), p.food + 2); p.water = Math.min(maxFood(s), p.water + 2); }
  }
  /** 重擊的震波：把旁邊的敵人推開，不造成傷害 */
  shock(e: Enemy) {
    const g = this.g; g.powers.wave('#ffd27a', PV.shock, e.x, e.z);
    for (const o of g.enemies) {
      const d = Math.hypot(o.x - g.p.x, o.z - g.p.z) || 1;
      if (o === e || inert(o.id) || bulky(o) || Math.hypot(o.x - e.x, o.z - e.z) > PV.shock || blocked(g.cs, e.x, e.z, o.x, o.z)) continue;
      const q = resolve(g.cs, o.x + (o.x - g.p.x) / d * 1.4, o.z + (o.z - g.p.z) / d * 1.4, 0.4); o.x = q.x; o.z = q.z; o.stun = Math.max(o.stun, 0.4);
    }
  }
  /** 武器直接命中；real 為這一擊的傷害 */
  landed(e: Enemy, real: number, ranged: boolean, stab: boolean, dummy = false) {
    const g = this.g, s = g.s; this.lastMelee = !ranged;
    const boom = (r: number, dmg: number, color: string, name: string, me: string[]) => {
      const src = g.src; g.src = name; g.powers.wave(color, r, e.x, e.z); sfx.mine(); g.view.shake = Math.max(g.view.shake, 0.4); g.ui.float(`${name}！`, e.x, e.z, 'crit'); g.blast(e.x, e.z, r, dmg, me); g.src = src;
    };
    if (stab) { if (atPeak(s, 'assassin')) this.energy(PV.stab); if (hasCombo(s, 'ghost')) this.haste(CV.dash, CV.dashSec); if (hasCombo(s, 'pack')) this.petT = CV.petSec; }
    if (ranged) {
      if (atPeak(s, 'ranged') && Math.hypot(e.x - g.p.x, e.z - g.p.z) >= PV.slowAt) e.slow = Math.max(e.slow, PV.slowSec);
      if (hasUlt(s, '戰鬥', 1) && ++this.shots >= UV.burst) { this.shots = 0; this.later.push({ t: 0, run: () => boom(UV.burstR, real * UV.burstDmg, '#ffb04a', '穿雲', []) }); }
      return;
    }
    if (!dummy && hasCombo(s, 'blood') && g.p.hp > 0) { const max = maxHp(s); g.p.hp = Math.min(max, g.p.hp + Math.min(max * CV.cap, real * CV.leech)); }
    if (hasUlt(s, '戰鬥', 0) && ++this.melee >= UV.quake) { this.melee = 0; this.later.push({ t: 0, run: () => boom(UV.quakeR, real * UV.quakeDmg, '#ffcf6a', '破軍', ['knock']) }); }
  }
  /** 處決：在生命門檻以下被武器擊倒 */
  fear(e: Enemy) {
    const g = this.g; if (!atPeak(g.s, 'execute')) return;
    g.powers.wave('#b04a4a', PV.fearR, e.x, e.z);
    for (const o of g.enemies) if (o !== e && !bulky(o) && !inert(o.id) && Math.hypot(o.x - e.x, o.z - e.z) < PV.fearR) o.stun = Math.max(o.stun, PV.fear);
  }
  kill(direct: boolean) {
    const g = this.g;
    if (direct && this.lastMelee && atPeak(g.s, 'melee')) this.energy(PV.breath);
    if (hasUlt(g.s, '戰鬥', 2)) { this.streak = this.streakT > 0 ? Math.min(UV.streakMax, this.streak + 1) : 1; this.streakT = UV.streakSec; if (this.streak > 1) g.ui.float(`斬將 ×${this.streak}`, g.p.x, g.p.z, 'gain'); }
    if (hasKey(g.s, 'warrior')) g.powers.cool(KV.cool);
    if (hasKey(g.s, 'necro')) this.heal(KV.reap);
  }
  /** 施放職業技能之後；回傳 true 表示不進入冷卻 */
  cast(id: PowerId, i: number): boolean {
    const g = this.g, s = g.s, lv = g.p.level;
    if (hasKey(s, 'medic')) this.heal(KV.cast);
    if (s.branch === 'chrono') { this.haste(MAGE.dash, MAGE.dashSec); g.powers.wave('#b8a0ff', 1.4); }
    if (hasKey(s, 'immortal')) this.shield(KV.ward, KV.wardSec);
    if (hasKey(s, 'warlord')) this.war = KV.warSec;
    if (hasTwist(s, id)) {
      const [name, kind] = twistOf(s, id);
      if (kind === 'heal') this.heal(TV.heal);
      else if (kind === 'shield') { this.shield(TV.shield, TV.shieldSec); g.powers.wave('#8fd8ff', 1.8); }
      else if (kind === 'haste') { this.haste(TV.haste, TV.hasteSec); g.powers.wave('#d8f0a0', 1.8); }
      else if (kind === 'stamina') this.energy(TV.stamina);
      else if (kind === 'rush') g.powers.cool(TV.rush, i);
      else if (kind === 'quake') this.later.push({ t: TV.quakeSec, run: () => { const src = g.src; g.src = name; sfx.mine(); g.view.shake = Math.max(g.view.shake, 0.5); g.powers.wave('#ffd27a', TV.quakeR); g.blast(g.p.x, g.p.z, TV.quakeR, twistDmg.quake(lv), ['knock']); g.src = src; } });
      else if (kind === 'pull') this.pull(name, lv);
      else if (kind === 'thunder') for (let b = 0; b < TV.bolts; b++) this.later.push({ t: 0.2 + b * TV.boltGap, run: () => this.strike(name, lv, b) });
      else if (kind === 'frost') {
        const q = g.aimSpot(6); g.powers.disc(q.x, q.z, TV.frostR, '#9fe6ff', TV.frostSec); g.powers.wave('#d8f6ff', TV.frostR, q.x, q.z); sfx.magic();
        for (let t = TV.frostTick; t <= TV.frostSec; t += TV.frostTick) this.later.push({ t, run: () => { const src = g.src; g.src = name; g.powers.wave('#9fe6ff', TV.frostR, q.x, q.z); for (const e of [...g.enemies]) if (Math.hypot(e.x - q.x, e.z - q.z) < TV.frostR) { e.slow = Math.max(e.slow, TV.frostSlow); g.damage(e, twistDmg.frost(lv), false); } g.src = src; } });
      }
      else {
        const q = g.aimSpot(6); g.powers.disc(q.x, q.z, TV.fireR, '#ff6a2a', TV.fireSec); sfx.flame();
        for (let t = TV.fireTick; t <= TV.fireSec; t += TV.fireTick) this.later.push({ t, run: () => { const src = g.src; g.src = name; g.powers.wave('#ff9a3a', TV.fireR, q.x, q.z); g.blast(q.x, q.z, TV.fireR, twistDmg.fire(lv)); g.src = src; } });
      }
    }
    if (hasKey(s, 'engineer') && powersOf(s).includes(id) && Math.random() < KV.spare) { g.ui.float(`${POWERS[id].name}：備用零件！`, g.p.x, g.p.z, 'gain'); return true; }
    return false;
  }
  /** 把周圍的敵人拉到瞄準處；首領拉不動 */
  private pull(name: string, lv: number) {
    const g = this.g, h = g.heading(), at = resolve(g.cs, g.p.x + h.x * 2, g.p.z + h.z * 2, 0.5), q = { x: at.x, z: at.z }, list = g.enemies.filter((e) => !inert(e.id) && Math.hypot(e.x - q.x, e.z - q.z) < TV.pullR && !blocked(g.cs, q.x, q.z, e.x, e.z)), n = 9;
    sfx.dash(); g.powers.wave('#c8b6ff', TV.pullR, q.x, q.z); g.powers.disc(q.x, q.z, 1.2, '#c8b6ff', TV.pullSec + 0.2);
    for (const e of list) g.powers.bolt(q.x, q.z, e.x, e.z, '#c8b6ff');
    for (let i = 1; i <= n; i++) this.later.push({ t: TV.pullSec * i / n, run: () => { for (const e of list) if (e.hp > 0 && !isBoss(e.t)) { const d = Math.hypot(e.x - q.x, e.z - q.z); if (d < 1.1) continue; const k = 1 - Math.min(1, (d - 1) / d * (1 / (n - i + 1))), p = resolve(g.cs, q.x + (e.x - q.x) * k, q.z + (e.z - q.z) * k, 0.4); e.x = p.x; e.z = p.z; e.stun = Math.max(e.stun, 0.4); } } });
    this.later.push({ t: TV.pullSec + 0.05, run: () => { const src = g.src; g.src = name; sfx.thud(); g.view.shake = Math.max(g.view.shake, 0.35); g.powers.wave('#ffffff', 2.4, q.x, q.z); for (const e of list) if (e.hp > 0) g.damage(e, twistDmg.pull(lv), false); g.src = src; } });
  }
  /** 一道落雷，優先打不同的敵人 */
  private strike(name: string, lv: number, i: number) {
    const g = this.g, near = g.enemies.filter((e) => e.hp > 0 && !inert(e.id) && !isAnimal(e.t) && Math.hypot(e.x - g.p.x, e.z - g.p.z) < TV.boltR).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z)), e = near[i % (near.length || 1)]; if (!e) return;
    const src = g.src, { x, z } = e; g.src = name; sfx.thunder(); g.powers.bolt(x - 1.2, z - 4, x, z, '#bfe6ff'); g.powers.bolt(x + 0.8, z - 4, x, z, '#ffffff'); g.powers.wave('#bfe6ff', TV.boltHit, x, z); g.view.shake = Math.max(g.view.shake, 0.35);
    for (const o of [...g.enemies]) if (Math.hypot(o.x - x, o.z - z) < TV.boltHit) { o.stun = Math.max(o.stun, isBoss(o.t) ? 0.2 : 0.6); g.damage(o, twistDmg.thunder(lv), false); }
    g.src = src;
  }
  update(dt: number) {
    const g = this.g, down = (n: number) => Math.max(0, n - dt);
    this.rolled = down(this.rolled); this.streakT = down(this.streakT); this.undying = down(this.undying); this.fast = down(this.fast); this.guardT = down(this.guardT); this.petT = down(this.petT); this.war = down(this.war); this.iron = down(this.iron); this.second = down(this.second); this.calm += dt;
    const due = this.later.filter((l) => (l.t -= dt) <= 0);
    if (due.length) { this.later = this.later.filter((l) => l.t > 0); for (const l of due) l.run(); }
    if (g.p.hp <= 0 || noRegen(g.s)) return;
    const max = maxHp(g.s);
    if (this.healT > 0) { this.healT -= dt; g.p.hp = Math.min(max, g.p.hp + max * CV.regen * dt); }
    if (this.calm > UV.rest && hasUlt(g.s, '生存', 1)) g.p.hp = Math.min(max, g.p.hp + max * UV.heal * dt);
  }
}
