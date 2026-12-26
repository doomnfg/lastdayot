import * as THREE from 'three';
import { beginExam, endExam, EXAM, examLock, examSec, gradeOf, hitsOf, markOf, parsePick, supports } from '../../shared/academy.ts';
import type { Pick } from '../../shared/academy.ts';
import { ARM_KINDS } from '../../shared/armsman.ts';
import { EXAM_ID } from '../../shared/dummy.ts';
import type { PowerId } from '../../shared/job.ts';
import { armyOf } from '../../shared/shadow.ts';
import { hallAt } from '../../shared/townmap.ts';
import { gainText, pickName, setAcadPage } from './academy.ts';
import { sfx } from './audio.ts';
import type { Extra, Spot } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { box, CRAFT, cyl, ico, merge, mesh, nameTag } from './models.ts';
import type { Part } from './models.ts';
import type { Collider } from './physics.ts';

/** 考場在村莊外圍另闢的一塊，用淡出切換；半徑以公尺計 */
export const YARD = { x: 82, z: -82, w: 12, d: 9.5 };
const POSTS = [[-8, -5.5], [0, -6.5], [8, -5.5], [-9, 0.5], [9, 0.5], [-5, 4], [5, 4], [0, -1]].map(([x, z]) => ({ x: YARD.x + x, z: YARD.z + z }));
const GATE = { x: YARD.x, z: YARD.z + YARD.d - 0.3 }, START = { x: YARD.x, z: YARD.z + 5.6 };

function yardGeo() {
  const { w, d } = YARD, out: Part[] = [box(w * 2 + 34, 0.1, d * 2 + 34, [0, 0, 0], '#6d7a48'), box(w * 2, 0.06, d * 2, [0, 0.05, 0], '#b79a68')];
  for (let i = 0; i < 90; i++) { const a = (i * 0.618034) % 1, b = (i * 0.414214) % 1; out.push(box(0.5 + a * 0.7, 0.02, 0.24 + b * 0.3, [(a * 2 - 1) * (w - 0.6), 0.085, (b * 2 - 1) * (d - 0.6)], i % 2 ? '#a98c5c' : '#c4a878', [0, a * 6, 0])); }
  // 矮木牆；南面留出入口
  const rail = (len: number, x: number, z: number, turn: boolean) => { for (const y of [0.45, 0.9]) out.push(turn ? box(0.1, 0.12, len, [x, y, z], '#8a6236') : box(len, 0.12, 0.1, [x, y, z], '#8a6236')); const n = Math.round(len / 1.6); for (let i = 0; i <= n; i++) { const t = -len / 2 + i * len / n; out.push(box(0.16, 1.2, 0.16, turn ? [x, 0.6, z + t] : [x + t, 0.6, z], '#6b4a2f')); } };
  rail(w * 2, 0, -d, false); rail(d * 2, -w, 0, true); rail(d * 2, w, 0, true); for (const k of [-1, 1]) rail(w - 1.4, k * (w / 2 + 0.7), d, false);
  // 書院的背面：課桌、書架與黑板
  out.push(box(12, 3.4, 0.5, [0, 1.7, -d - 1.6], '#d8d0ba'), box(12.8, 0.3, 2.4, [0, 3.5, -d - 1.4], '#3f6a5a'), box(12.8, 0.3, 1.8, [0, 3.8, -d - 1.7], '#4a7a68'), box(3.6, 1.6, 0.12, [0, 1.7, -d - 1.3], '#2f4a40'), box(3.8, 0.12, 0.16, [0, 0.86, -d - 1.24], '#8a6236'), ...[-1, 1].map((k) => box(1.5, 0.05, 0.03, [k * 0.7, 1.9 + k * 0.2, -d - 1.22], '#e8ece0')));
  for (const k of [-1, 1]) { out.push(box(2.6, 2, 0.45, [k * 4, 1, -d - 1.15], '#6b4a2f')); for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) out.push(box(0.17, 0.42 + ((i * 7 + r) % 3) * 0.05, 0.3, [k * 4 - 1.1 + i * 0.22, 0.42 + r * 0.6, -d - 0.98], ['#8a3a34', '#2f5f8a', '#3f6a5a', '#c9a24a', '#6a4a78'][(i * 3 + r * 5) % 5])); }
  for (const k of [-1, 1]) for (const z of [-3, 2]) out.push(box(1.5, 0.1, 0.8, [k * (w + 2), 0.78, z], '#a27847'), ...[-1, 1].map((q) => box(0.1, 0.76, 0.7, [k * (w + 2) + q * 0.6, 0.38, z], '#6b4a2f')), box(0.4, 0.04, 0.5, [k * (w + 2), 0.85, z], '#f4f0e0', [0, 0.3, 0]), box(1.3, 0.08, 0.34, [k * (w + 2), 0.45, z + 0.8], '#8a6038'));
  for (const [x, z] of [[-w - 5, -6], [-w - 6, 5], [w + 5, -7], [w + 6, 4], [-9, -d - 5], [9, -d - 5]]) out.push(cyl(0.22, 0.3, 1.8, [x, 0.9, z], '#6b4a2f', 7), ico(1.6, [x, 2.8, z], '#4f7a3a'), ico(1.1, [x + 0.7, 3.6, z + 0.3], '#5f8f45'));
  return merge(out);
}
const postGeo = () => merge([cyl(0.36, 0.42, 0.14, [0, 0.12, 0], '#5a4630', 10), cyl(0.12, 0.14, 1.5, [0, 0.8, 0], '#8a6236', 8), box(1.1, 0.13, 0.13, [0, 1.15, 0], '#7a5530'), cyl(0.3, 0.27, 0.72, [0, 1.12, 0], '#cdb070', 10), ico(0.24, [0, 1.74, 0], '#d8bd80')]);
const markGeo = () => merge([cyl(0.34, 0.34, 0.06, [0, 1.15, 0.3], '#f4f0e0', 16, [Math.PI / 2, 0, 0]), cyl(0.24, 0.24, 0.07, [0, 1.15, 0.305], '#e0484f', 16, [Math.PI / 2, 0, 0]), cyl(0.11, 0.11, 0.08, [0, 1.15, 0.31], '#ffd23a', 12, [Math.PI / 2, 0, 0]), cyl(0.26, 0.001, 0.5, [0, 2.5, 0], '#ffd23a', 4)]);

/** 書院後院的實技測驗。考試中的技能與武器只算成績，不練熟練度、不耗彈藥與耐久，也不留紀錄 */
export class ExamRun implements Extra {
  private g: Game; private pick: Pick | null = null; private left = 0; private wait = 0; private n = 0; private at = 0; private blows = 0; private gap = 0; private charge = 0; private cast2 = false; private cds: number[] = []; private mark: THREE.Group | null = null; private t = 0; private told = false; private busy = false;
  constructor(g: Game) { this.g = g; }
  /** 正在考場裡（含倒數） */
  get on() { return !!this.pick; }
  /** 考試中可以動手 */
  get live() { return this.on && this.wait <= 0; }
  get score() { return this.n; }
  get lock() { return this.on || this.busy ? '考試進行中' : null; }
  load() {
    this.pick = null; this.mark = null; document.body.classList.remove('examining');
    const p = this.g.p; if (p.zone === 'village' && p.x > 60 && p.z < -60) this.back();
  }
  private back() { const h = hallAt('library'); Object.assign(this.g.p, { x: h.x, z: h.z + 1.6 }); }
  /** 從書院面板開考；回傳不能開考的原因 */
  start(v: string): string | null {
    const g = this.g, p = parsePick(g.s, v), why = this.lock ?? (g.siege ? '防衛戰進行中' : g.p.zone !== 'village' ? '要到書院才能考試' : !p ? '不能考這一項' : p.k === 'arm' && g.arm !== p.id ? `請先裝備${ARM_KINDS[p.id].name}類的武器` : p.id === 'arise' && !armyOf(g.s, 1).length ? '影子軍團還沒有人，先到外面打倒敵人' : examLock(g.s)); if (why) return why;
    this.busy = true; g.ui.closePanel(); g.keys.clear(); if (g.auto.on) g.auto.stop('自動採集已關閉'); g.mount.off(); sfx.door();
    g.ui.fade('書院後院・考場', 600, () => { this.busy = false; const err = beginExam(g.s, p!); if (err) { g.ui.toast(err, 'bad'); return; } this.enter(p!); });
    return null;
  }
  private enter(p: Pick) {
    const g = this.g; this.pick = p; this.left = examSec(g.s); this.wait = EXAM.ready; this.n = this.blows = this.charge = this.gap = 0; this.at = 1; this.told = false;
    this.cds = [...g.powers.cd]; g.powers.reset(); document.body.classList.add('examining');
    g.put('exam', mesh(yardGeo(), CRAFT), YARD.x, YARD.z); POSTS.forEach((q, i) => g.put(`exam${i}`, mesh(postGeo(), CRAFT), q.x, q.z));
    const m = new THREE.Group(); m.add(mesh(markGeo(), CRAFT)); this.mark = m; g.put('exammark', m, POSTS[1].x, POSTS[1].z); const tag = nameTag('離開考場', '#d8c48a'); g.put('examtag', new THREE.Group().add(tag), GATE.x, GATE.z); tag.position.y = 1.9;
    Object.assign(g.p, START); g.face = Math.PI; g.spawnFoe('walker', POSTS[1].x, POSTS[1].z, EXAM_ID); const e = this.foe!; e.actor.root.visible = false; this.aim(1);
    g.rebuild(); g.view.follow(g.p.x, g.p.z, 0, true); g.ui.dirty(); g.ui.save(); g.ui.toast(`${pickName(p)}：${p.k === 'arm' ? `每個靶命中 ${hitsOf(p)} 次` : supports(p.id) ? `在靶子 ${EXAM.aura} 公尺內施放` : '用技能打中亮起的靶子'}`);
  }
  private get foe(): Enemy | undefined { return this.g.enemies.find((e) => e.id === EXAM_ID); }
  /** 靶子移到第 i 根木樁 */
  private aim(i: number) { this.at = i; this.blows = 0; const q = POSTS[i], e = this.foe; if (e) { e.x = e.tx = q.x; e.z = e.tz = q.z; e.actor.root.position.set(q.x, 0, q.z); e.seen = 1; } this.mark?.position.set(q.x, 0, q.z); }
  /** 這個技能現在能不能在考場用；回傳不能的原因，不在考場時為 undefined */
  bar(id?: PowerId): string | null | undefined {
    if (!this.pick) return undefined; if (this.wait > 0) return '考試還沒開始';
    return id ? this.pick.k === 'power' && this.pick.id === id ? null : `這次考的是${pickName(this.pick)}` : this.pick.k === 'arm' ? null : '這次考的是職業技能，普通攻擊不計分';
  }
  /** 包住一次施放：命中可能在施放途中就發生 */
  shot(run: () => void) { if (!this.pick) return run(); const was = this.charge; this.charge = 1; this.cast2 = false; run(); if (!this.cast2) this.charge = was; }
  /** 技能真的放出來了 */
  cast(id: PowerId) { this.cast2 = true; const e = this.foe, p = this.g.p; if (supports(id) && e && Math.hypot(e.x - p.x, e.z - p.z) <= EXAM.aura) this.point(); }
  /** 靶子被打中；hand 為玩家親手的武器攻擊 */
  hit(e: Enemy, real: number, crit: boolean, hand: boolean, pet: boolean) {
    const p = this.pick; if (!p || pet) return; sfx.hit(); this.g.ui.float(crit ? `致命 ${real}` : `${real}`, e.x, e.z, crit ? 'crit' : 'dmg'); if (!this.live) return;
    if (p.k === 'power') { if (this.charge && !hand) this.point(); return; }
    if (!hand || this.gap > 0) return;
    if (this.g.arm !== p.id) { if (!this.told) { this.told = true; this.g.ui.toast(`要用${ARM_KINDS[p.id].name}才計分`, 'bad'); } return; }
    this.gap = 0.12; if (++this.blows >= hitsOf(p)) this.point();
  }
  private point() {
    if (!this.live) return; const g = this.g, q = POSTS[this.at]; this.charge = 0; this.n++; sfx.pick(); g.ui.float(`✓ ${this.n}`, q.x, q.z, 'gain'); g.powers.wave('#ffd76a', 1.8, q.x, q.z);
    const far = POSTS.map((o, i) => ({ i, d: Math.hypot(o.x - q.x, o.z - q.z) })).filter((o) => o.d > 5 && o.d < 14); this.aim(far[Math.floor(Math.random() * far.length)].i); g.ui.dirty();
  }
  update(dt: number) {
    if (!this.pick) return; const g = this.g, p = g.p; this.gap -= dt; this.t += dt;
    p.x = Math.max(YARD.x - YARD.w + 0.5, Math.min(YARD.x + YARD.w - 0.5, p.x)); p.z = Math.max(YARD.z - YARD.d + 0.5, Math.min(YARD.z + YARD.d - 0.5, p.z));
    for (let i = 0; i < 3; i++) g.powers.cd[i] = Math.min(g.powers.cd[i], EXAM.cool);
    if (this.mark) this.mark.children[0].position.y = Math.sin(this.t * 5) * 0.06;
    if (this.wait > 0) { const was = Math.ceil(this.wait); this.wait -= dt; if (this.wait <= 0) { sfx.quest(); g.ui.float('開始！', p.x, p.z, 'crit'); } else if (Math.ceil(this.wait) < was || was === EXAM.ready) { if (Math.ceil(this.wait) < was) sfx.beep(); } return; }
    this.left -= dt; if (this.left <= 0) this.finish();
  }
  /** 收卷：計算成績、離開考場並顯示結果 */
  finish() {
    const p = this.pick; if (!p || this.busy) return; const g = this.g, n = this.n; this.left = 0; this.wait = 9; this.busy = true; sfx.victory(); g.keys.clear(); if (g.panel) g.ui.closePanel();
    g.ui.fade('收卷', 700, () => {
      const r = endExam(g.s, p, n), e = this.foe; this.busy = false; this.pick = null; this.mark = null; document.body.classList.remove('examining');
      g.powers.reset(); g.powers.cd = this.cds; if (e) g.vanish(e); g.drop('exam'); g.drop('exammark'); g.drop('examtag'); POSTS.forEach((_, i) => g.drop(`exam${i}`));
      this.back(); g.rebuild(); g.view.follow(g.p.x, g.p.z, 0, true); if (g.pet) { g.pet.x = g.p.x + 0.8; g.pet.z = g.p.z + 0.6; }
      if (r.first) g.give('skill_book', 1); setAcadPage('exam');
      const m = markOf(p.k), next = (['C', 'B', 'A', 'S'] as const).find((k) => n < m[k]), prize = !r.grade ? '沒有擊中靶子，這次沒有成績。' : p.k === 'power' ? gainText(g.s, p.id, r) : `${ARM_KINDS[p.id].name}熟練 +${r.add}${r.lv ? `，升到 ${r.lv} 級！` : ''}`;
      if (r.gain?.up || r.lv) sfx.level();
      g.ui.openPanel({ title: '測驗結果', html: `<div class="result acresult"><b class="g${r.grade ?? 'X'}">${r.grade ?? '—'}</b><p>${pickName(p)}・擊中 ${n} 個靶</p><p>${prize}</p>${r.first ? '<p>第一次拿到 S 級：技能書 ×1</p>' : ''}<p class="note">${next ? `再 ${m[next] - n} 個就是 ${next} 級。` : '最高評價！'}明天可以再來考一次。</p><button class="main" data-act="examback">回到書院</button></div>`, x: g.p.x, z: g.p.z });
      g.goals(); g.ui.dirty(); g.ui.save();
    });
  }
  get hud() {
    if (!this.pick) return ''; const m = markOf(this.pick.k), now = gradeOf(this.pick.k, this.n), next = (['C', 'B', 'A', 'S'] as const).find((k) => this.n < m[k]), all = examSec(this.g.s);
    return `<small>書院考場・${pickName(this.pick)}</small>${this.wait > 0 ? `準備… ${Math.ceil(this.wait)}` : `擊中 ${this.n}${this.pick.k === 'arm' ? `（這靶 ${this.blows}/${hitsOf(this.pick)}）` : ''}・剩 ${Math.ceil(this.left)} 秒`}<br>目前 ${now ?? '—'}${next ? `・再 ${m[next] - this.n} 個 ${next} 級` : ''}<div class="meter"><i style="width:${this.left / all * 100}%;background:#ffd23a"></i></div>`;
  }
  get spots(): Spot[] { return this.on && !this.busy ? [{ x: GATE.x, z: GATE.z, r: 0.9, hint: 'E 提早交卷，離開考場', use: () => this.finish() }] : []; }
  get colliders(): Collider[] {
    if (!this.on) return []; const { x, z, w, d } = YARD;
    return [{ x, z: z - d, w: w * 2, d: 0.4, tall: true }, { x, z: z + d, w: w * 2, d: 0.4, tall: true }, { x: x - w, z, w: 0.4, d: d * 2, tall: true }, { x: x + w, z, w: 0.4, d: d * 2, tall: true }, ...POSTS.map((q) => ({ ...q, r: 0.34, tall: false }))];
  }
}
