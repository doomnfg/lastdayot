import type { Outfit } from '../../shared/look.ts';
import * as THREE from 'three';
import * as R from '../../shared/rogue.ts';
import type { Fx, RFoe, RogueDiff, RogueState, SkillId } from '../../shared/rogue.ts';
import { ENEMIES } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { BossFx, GEO, sector } from './bossfx.ts';
import { floorMat } from './art.ts';
import { actionOf } from './binds.ts';
import { Actor, box, geo, heldGeo, ico, mesh, nodeGeo } from './models.ts';
import { buzz } from './pad.ts';
import { hint } from './touch.ts';
import type { View } from './view.ts';

interface Flash { o: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number; from: number; to: number; op: number }
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const STICK = 48;
/** 各攻擊技的亮色與主色；進化後換成另一組 */
const HUE: Record<SkillId, [string, string]> = { knife: ['#ffffff', '#9fc4e0'], shot: ['#fff6c0', '#ffb03a'], slash: ['#ffffff', '#b8e4ff'], axe: ['#ffffff', '#c8d4e0'], fire: ['#ffe9a0', '#ff6a1a'], bolt: ['#ffffff', '#6ab8ff'], frost: ['#ffffff', '#8fe0ff'] };
const EVO: Record<SkillId, [string, string]> = { knife: ['#ffffff', '#4af0e0'], shot: ['#ffd24a', '#ff4a1a'], slash: ['#ffd0d8', '#ff2a4a'], axe: ['#fff0b0', '#b05aff'], fire: ['#fff6d0', '#ff3a6a'], bolt: ['#fff6c0', '#b07aff'], frost: ['#ffffff', '#4aa8ff'] };
const TRAIL = 1.15;
/** 武器與道具的外形；飛行的東西以 +z 為前方 */
const ART = {
  knife: () => geo('rg:knife', () => [box(0.06, 0.07, 0.24, [0, 0, -0.32], '#6a4a30'), box(0.2, 0.06, 0.06, [0, 0, -0.17], '#c8a050'), box(0.13, 0.035, 0.5, [0, 0, 0.1], '#e8f0f8'), { g: new THREE.ConeGeometry(0.092, 0.24, 4).rotateY(Math.PI / 4).scale(1, 1, 0.28).rotateX(Math.PI / 2), at: [0, 0, 0.47], c: '#ffffff' }]),
  pellet: () => geo('rg:pellet', () => [{ g: new THREE.IcosahedronGeometry(0.11, 0).scale(1, 1, 3.4), at: [0, 0, -0.1], c: '#ffffff' }]),
  ball: () => geo('rg:ball', () => [ico(0.3, [0, 0, 0], '#fff2b0'), { g: new THREE.ConeGeometry(0.27, 0.85, 7).rotateX(-Math.PI / 2), at: [0, 0, -0.45], c: '#ff9a4a' }]),
  axe: () => (heldGeo('battle_axe') as THREE.BufferGeometry).clone().translate(0, 0, -0.75).rotateZ(Math.PI / 2),
  kit: () => geo('rg:kit', () => [box(0.62, 0.42, 0.46, [0, 0, 0], '#f4f0e8'), box(0.64, 0.07, 0.48, [0, 0.05, 0], '#c8c0b0'), box(0.12, 0.05, 0.34, [0, 0.22, 0], '#e8303a'), box(0.34, 0.05, 0.12, [0, 0.22, 0], '#e8303a'), box(0.1, 0.28, 0.03, [0, 0, 0.24], '#e8303a'), box(0.28, 0.1, 0.03, [0, 0, 0.24], '#e8303a'), box(0.24, 0.07, 0.06, [0, 0.27, -0.14], '#8a8278')]),
  shard: () => geo('rg:shard', () => [{ g: new THREE.OctahedronGeometry(0.2).scale(0.7, 2.1, 0.7), at: [0, 0, 0], c: '#e8fbff' }]),
};

/** 噩夢試煉的畫面與操作；介面與防衛戰相同，結束後還原原本的世界 */
export class RogueGame {
  s: RogueState;
  paused = false;
  private view: View;
  private done: (s: RogueState | null) => void;
  private group = new THREE.Group();
  private el = document.createElement('div');
  private top: HTMLElement; private boss: HTMLElement; private kit: HTMLElement; private pick: HTMLElement; private say: HTMLElement; private knob: HTMLElement; private dashBtn: HTMLElement; private veil: HTMLElement;
  private hero = new Actor('player');
  private foes = new Map<number, { a: Actor; x: number; z: number }>();
  private keys = new Set<string>();
  private wantDash = false;
  private finger: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private mouse: { x: number; y: number } | null = null;
  private inst: Record<'gem' | 'knife' | 'pellet' | 'ball' | 'bad' | 'axe' | 'heal' | 'shard' | 'glow' | 'trail' | 'pillar', THREE.InstancedMesh>;
  private fx: BossFx;
  private rune: THREE.Mesh;
  /** 已經畫過槍口火光的最後一發 */
  private seen = 0;
  private flashes: Flash[] = [];
  private frost: THREE.Mesh;
  private owned: { dispose(): void }[] = [];
  private keep: { dark: boolean; lantern: boolean; near: number; far: number; lamps: number[] };
  private off = new AbortController();
  private sig: Record<string, string> = {};
  private ended = false;
  private sayT = 0; private endT = 0; private quiet = new Map<string, number>();
  private rings: Record<'ring' | 'disc', THREE.BufferGeometry>;
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3(1, 1, 1); private col = new THREE.Color(); private up = new THREE.Vector3(0, 1, 0);

  constructor(view: View, diff: RogueDiff, done: (s: RogueState | null) => void, look?: Outfit, seed = Math.floor(Math.random() * 2 ** 31)) {
    if (look) this.hero.dress({ wear: {}, color: look.color, face: look.face }); // 試煉不帶裝備，但保留自己的長相
    this.view = view; this.done = done; this.s = R.newRogue(diff, seed);
    const fog = view.scene.fog as THREE.Fog;
    this.keep = { dark: view.dark, lantern: view.lantern, near: fog.near, far: fog.far, lamps: view.lamps.map((l) => l.intensity) };
    view.dark = view.lantern = false; view.world.visible = false; fog.near = 42; fog.far = 78; view.shake = 0;
    for (const l of view.lamps) l.intensity = 0;
    view.scene.add(this.group); this.ground();
    const flat = (g: THREE.BufferGeometry) => { g.rotateX(-Math.PI / 2); this.owned.push(g); return g; };
    this.rings = { ring: flat(new THREE.RingGeometry(0.86, 1, 40)), disc: flat(new THREE.CircleGeometry(1, 32)) };
    const many = (g: THREE.BufferGeometry, n: number, soft = false, own = true) => {
      const m = new THREE.MeshBasicMaterial(soft ? { vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide } : { vertexColors: !!g.getAttribute('color') }), o = new THREE.InstancedMesh(g, m, n);
      o.frustumCulled = false; o.count = 0; o.setColorAt(0, this.col.set('#fff')); this.group.add(o); if (own) this.owned.push(g); this.owned.push(m, o); if (soft) o.renderOrder = 3; return o;
    };
    // 外形由 models 快取共用，不在這裡釋放
    this.inst = { gem: many(new THREE.OctahedronGeometry(0.2).scale(0.85, 1.25, 0.85), 160), knife: many(ART.knife(), 260, false, false), pellet: many(ART.pellet(), 260, false, false), ball: many(ART.ball(), 60, false, false), bad: many(new THREE.SphereGeometry(0.2, 8, 6), 160), axe: many(ART.axe(), 12), heal: many(ART.kit(), 30, false, false), shard: many(ART.shard(), 14, false, false),
      glow: many(sector(0, Math.PI * 2, 0, 1, 18, (_a, r) => (1 - r) ** 1.5), 420, true), trail: many(sector(-TRAIL, 0, 0.8, 1.2, 14, (a, r) => a * a * Math.sin(Math.PI * r) * 0.85), 12, true), pillar: many(GEO.beam, 30, true, false) };
    this.fx = new BossFx({ view: { world: this.group, renderer: view.renderer, get quality() { return view.quality; } } });
    const rg = sector(0, Math.PI * 2, 0.8, 1, 72, (a, r) => r ** 3 * (0.55 + 0.45 * Math.sign(Math.sin(a * Math.PI * 24)))), rm = new THREE.MeshBasicMaterial({ color: '#8fe0ff', vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }); this.owned.push(rg, rm);
    this.rune = new THREE.Mesh(rg, rm); this.rune.position.y = 0.09; this.rune.visible = false; this.group.add(this.rune);
    const fm = new THREE.MeshBasicMaterial({ color: '#8fe0ff', transparent: true, opacity: 0.16, depthWrite: false }); this.owned.push(fm);
    this.frost = new THREE.Mesh(this.rings.disc, fm); this.frost.position.y = 0.06; this.frost.visible = false;
    this.group.add(this.frost, this.hero.root);
    this.el.id = 'rogue';
    this.el.innerHTML = `<div class="rgtop"></div><div class="rgboss" hidden></div><div class="rgsay" role="status"></div><div class="rgkit"></div><button class="rgquit" data-r="quit">${hint('離開（Esc）')}</button><button class="rgdash" data-r="dash" aria-label="閃避">💨<small>${hint('閃避・空白鍵')}</small></button><div class="rgstick" hidden><i></i></div><div class="rgveil"></div><div class="rgpick" hidden></div>`;
    const q = (c: string) => this.el.querySelector<HTMLElement>(c)!;
    [this.top, this.boss, this.kit, this.pick, this.say, this.knob, this.dashBtn, this.veil] = ['.rgtop', '.rgboss', '.rgkit', '.rgpick', '.rgsay', '.rgstick', '.rgdash', '.rgveil'].map(q);
    document.body.append(this.el); this.bind(); this.choices(); this.hud();
  }
  private ground() {
    const add = (g: THREE.BufferGeometry, color: string, y: number) => { g.rotateX(-Math.PI / 2); const m = floorMat(color), o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; this.group.add(o); this.owned.push(g, m); };
    add(new THREE.CircleGeometry(80, 40), '#2a2533', -0.04); add(new THREE.CircleGeometry(R.R_ARENA, 64), '#514a5c', 0);
    add(new THREE.RingGeometry(R.R_ARENA - 0.25, R.R_ARENA + 0.15, 72), '#b0456a', 0.02);
    for (const r of [6, 12, 18]) add(new THREE.RingGeometry(r - 0.06, r + 0.06, 56), '#5f566b', 0.01);
    for (let i = 0; i < 40; i++) { // 場外的枯石與樹
      const o = mesh(nodeGeo(i % 3 ? 'rock' : 'tree')), a = i * 0.157 + (i % 2) * 0.07, r = R.R_ARENA + 2 + (i * 1.7) % 5;
      o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = i; o.scale.setScalar(0.8 + (i * 0.37) % 0.7); this.group.add(o);
    }
  }
  private bind() {
    const on = { signal: this.off.signal }, cv = this.view.renderer.domElement, live = () => !this.paused && !this.ended && !this.s.choice;
    addEventListener('keydown', (e) => {
      const code = actionOf(e);
      if (!code || this.paused || this.ended) return;
      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
      if (this.s.choice) { if (!e.repeat) { if (/^Digit[1-6]$/.test(code)) this.take(Number(code[5]) - 1); else if (code === 'KeyR') this.again(); } }
      else if (!e.repeat && (code === 'Space' || code.startsWith('Shift'))) this.wantDash = true;
      this.keys.add(code);
    }, on);
    addEventListener('keyup', (e) => this.keys.delete(actionOf(e)), on);
    addEventListener('blur', () => { this.keys.clear(); this.drop(); }, on);
    // 觸控：按住任意位置就是搖桿；滑鼠：按住時往游標方向移動
    cv.addEventListener('pointerdown', (e) => {
      if (!live()) return;
      if (e.pointerType === 'mouse') { this.mouse = { x: e.clientX, y: e.clientY }; return; }
      if (this.finger) return;
      this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      this.knob.hidden = false; this.knob.style.left = `${e.clientX}px`; this.knob.style.top = `${e.clientY}px`; (this.knob.firstElementChild as HTMLElement).style.translate = '';
    }, on);
    addEventListener('pointermove', (e) => {
      if (this.mouse && e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY };
      const f = this.finger; if (!f || f.id !== e.pointerId) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y, l = Math.hypot(dx, dy), k = Math.min(1, STICK / (l || 1));
      f.dx = l > 8 ? dx * k / STICK : 0; f.dy = l > 8 ? dy * k / STICK : 0;
      (this.knob.firstElementChild as HTMLElement).style.translate = `${dx * k}px ${dy * k}px`;
    }, on);
    const lift = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.mouse = null; if (this.finger?.id === e.pointerId) this.drop(); };
    addEventListener('pointerup', lift, on); addEventListener('pointercancel', lift, on);
    this.dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live()) { this.wantDash = true; buzz(8); } }, on);
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]'); if (!b) return;
      const [k, v] = b.dataset.r!.split(':');
      if (k === 'quit') this.confirmQuit(); else if (k === 'pick') this.take(Number(v)); else if (k === 'again') this.again();
    }, on);
  }
  private drop() { this.finger = null; this.mouse = null; this.knob.hidden = true; }
  private take(i: number) { if (this.paused || performance.now() < this.lock || !R.choose(this.s, i)) return; sfx.craft(); this.choices(); this.hud(); }
  private again() { if (!this.paused && R.reroll(this.s)) { sfx.pick(); this.choices(); } }
  /** 選項剛出現時短暫鎖住，避免連點誤選 */
  private lock = 0;
  private choices() {
    const s = this.s; this.pick.hidden = !s.choice;
    if (!s.choice) return;
    this.lock = performance.now() + 350; this.drop(); this.keys.clear(); this.wantDash = false;
    const first = !Object.keys(s.skills).length;
    this.pick.innerHTML = `<div class="rgcard"><h2>${first ? '選擇你的基本攻擊技' : `升到 ${s.lv - s.pend + 1} 級！選一個強化`}</h2><p>${first ? '攻擊會自動施放，你只要專心走位。每升一級可以再選一個強化。' : '時間已暫停，慢慢選。'}</p><div class="rgopts ${first ? 'six' : ''}">${s.choice.map((c, i) => {
      const o = R.choiceInfo(c), kind = c.k === 'skill' ? (c.lv === R.R_MAX ? 'evo' : 'skill') : c.k === 'perk' && R.PERKS[c.id].rare ? 'rare' : c.k;
      return `<button data-r="pick:${i}" class="${kind}"><i>${i + 1}</i><b class="ic">${o.icon}</b><strong>${o.name}</strong><em>${o.tag}</em><span>${o.text}</span></button>`;
    }).join('')}</div>${first ? '' : `<button class="rgagain" data-r="again" ${s.rerolls ? '' : 'disabled'}>🎲 ${hint('重抽（R）')}・剩 ${s.rerolls} 次</button>`}</div>`;
  }
  private put(k: string, el: HTMLElement, html: string) { if (this.sig[k] !== html) { this.sig[k] = html; el.innerHTML = html; } }
  private hud() {
    const s = this.s, max = R.rMaxHp(s), need = R.needXp(s.lv), hp = Math.max(0, Math.ceil(s.hp)), b = s.foes.find((f) => f.boss), next = R.R_BOSS_AT[s.bosses];
    this.put('top', this.top, `<div class="rgxp"><i style="width:${Math.min(100, Math.floor(s.xp / need * 100))}%"></i></div><div class="rgline"><b>等級 ${s.lv}</b><b class="rgtime">${clock(s.t)}</b><span>💀 ${s.kills}</span><span>👹 ${s.bosses}/${R.R_BOSSES.length}</span></div><div class="rghp ${hp < max * 0.3 ? 'low' : ''}"><i style="width:${Math.round(hp / max * 100)}%"></i><span>${hp} / ${max}</span></div><small>${R.R_DIFFS[s.diff].name}${b ? '' : next ? `・首領 ${clock(Math.max(0, next - s.t))} 後出現` : ''}</small>`);
    this.boss.hidden = !b;
    if (b) this.put('boss', this.boss, `<b>${ENEMIES[b.t].name}</b><div><i style="width:${Math.max(0, Math.round(b.hp / b.max * 200) / 2)}%"></i></div>`);
    this.put('kit', this.kit, [...R.SKILL_IDS.filter((k) => s.skills[k]).map((k) => `<span class="sk" title="${R.SKILLS[k].name}">${R.SKILLS[k].icon}<small>${s.skills[k] === R.R_MAX ? '★' : s.skills[k]}</small></span>`), ...R.PERK_IDS.filter((k) => s.perks[k]).map((k) => `<span title="${R.PERKS[k].name}">${R.PERKS[k].icon}<small>${s.perks[k]}</small></span>`)].join(''));
    const cd = Math.ceil(s.dashCd / R.DASH_CD * 20) * 5; if (this.sig.dash !== `${cd}`) { this.sig.dash = `${cd}`; this.dashBtn.style.setProperty('--cd', `${cd}%`); }
  }
  private note(t: string, sec = 2.6) { this.say.textContent = t; this.sayT = sec; }
  confirmQuit() {
    if (this.ended || this.paused) return;
    this.paused = true; this.drop(); this.keys.clear();
    const d = document.createElement('div'); d.className = 'tdask';
    d.innerHTML = '<div class="card"><h2>暫停</h2><p>離開的話，這一場會以目前打倒的首領數結算。</p><div class="row"><button class="main" id="rgstay">繼續戰鬥</button><button class="danger" id="rgleave">結束並結算</button></div></div>';
    this.el.append(d);
    d.querySelector<HTMLElement>('#rgstay')!.onclick = () => this.resume();
    d.querySelector<HTMLElement>('#rgleave')!.onclick = () => { this.ended = true; this.done(this.s.t > 1 ? this.s : null); };
  }
  resume() { this.el.querySelector('.tdask')?.remove(); this.paused = false; }

  private flash(g: keyof RogueGame['rings'], color: string, x: number, z: number, from: number, to: number, life: number, op = 0.7, y = 0.1): THREE.Mesh {
    if (this.flashes.length > 60) this.kill(this.flashes[0]);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }), o = new THREE.Mesh(this.rings[g], mat);
    o.position.set(x, y, z); o.scale.setScalar(from); this.group.add(o); this.flashes.push({ o, mat, t: 0, life, from, to, op }); return o;
  }
  private kill(f: Flash) { f.o.removeFromParent(); f.mat.dispose(); this.flashes.splice(this.flashes.indexOf(f), 1); }
  /** 同一種音效至少間隔 gap 秒，敵人多時才不會吵成一片 */
  private sound(k: keyof typeof sfx, gap: number) { const n = performance.now(); if (n - (this.quiet.get(k) ?? -1e9) < gap * 1000) return; this.quiet.set(k, n); sfx[k](); }
  private hue(id: SkillId) { return (this.s.skills[id] === R.R_MAX ? EVO : HUE)[id]; }
  private evo(id: SkillId) { return this.s.skills[id] === R.R_MAX; }
  /** 往四面八方噴出的光點 */
  private spray(x: number, z: number, n: number, v: number, size: number, c: [string, string], g = 6, y = 0.9) { for (let i = this.fx.many(n); i > 0; i--) { const a = Math.random() * 6.283, k = v * (0.4 + Math.random() * 0.8); this.fx.dot(x, y, z, Math.sin(a) * k, 0.5 + Math.random() * v * 0.7, Math.cos(a) * k, 0.25 + Math.random() * 0.3, size * (0.6 + Math.random() * 0.7), c[i % 2], { g }); } }
  /** 橫斬：刀光掃過身前，進化後多一道反向的血色斬擊 */
  private cut(x: number, z: number, r: number, dir: number) {
    const [hot, main] = this.hue('slash'), evo = this.evo('slash');
    const one = (color: string, y: number, sec: number, op: number, way: number, k: number) => { const m = this.fx.basic(color, op); this.fx.piece(this.blade, m, sec, (o, f) => { const q = 1 - (1 - f) ** 3; o.position.set(x, y, z); o.scale.set(r * k * way, 1, r * k); o.rotation.y = dir + way * (-0.5 + q * 0.6); m.opacity = op * (1 - f * f); }); };
    one(main, 0.8, 0.3, 0.7, 1, 1.06); one(hot, 0.95, 0.22, 0.95, 1, 1); if (evo) { one(main, 1.2, 0.36, 0.5, -1, 1.12); one(hot, 1.25, 0.2, 0.45, -1, 0.9); }
    for (let i = this.fx.many(evo ? 16 : 9); i > 0; i--) { const a = dir + (Math.random() - 0.5) * 2.3, q = r * (0.75 + Math.random() * 0.3); this.fx.dot(x + Math.sin(a) * q, 0.9, z + Math.cos(a) * q, Math.sin(a) * 4 + Math.cos(a) * 4, Math.random() * 2, Math.cos(a) * 4 - Math.sin(a) * 4, 0.3, 0.32, i % 3 ? main : hot); }
  }
  private blade = sector(-1.25, 1.25, 0.35, 1, 26, (a, r) => r ** 1.8 * (0.25 + 0.75 * a) * Math.min(1, (1 - a) * 9));
  private show(fx: Fx[]) {
    for (const e of fx) switch (e.k) {
      case 'hit': { const v = this.foes.get(e.id); v?.a.hit(); if (v && e.crit) { this.spray(v.x, v.z, 9, 5, 0.42, ['#fff6a0', '#ffc02a']); this.flash('ring', '#ffe07a', v.x, v.z, 0.2, 1.1, 0.2, 0.9, 1); } else if (v && Math.random() < 0.5) this.spray(v.x, v.z, 3, 3, 0.26, ['#ffffff', '#ff8a7a']); if (v && this.s.perks.leech && Math.random() < 0.15) this.fx.dot(v.x, 1, v.z, (this.s.x - v.x) * 2.4, 0.6, (this.s.z - v.z) * 2.4, 0.5, 0.4, '#ff3a5a'); } this.sound('hit', 0.12); break;
      case 'boom': {
        const c = this.hue('fire'), evo = this.evo('fire'); this.flash('disc', c[1], e.x, e.z, e.r * 0.4, e.r, 0.3, 0.45); this.flash('disc', '#1c1210', e.x, e.z, e.r * 0.7, e.r * 0.75, 0.9, 0.4, 0.05);
        { const m = this.fx.basic(c[0], 0.9); this.fx.piece(GEO.wall, m, 0.35, (o, f) => { const k = e.r * (0.3 + 0.8 * (1 - (1 - f) ** 2)); o.position.set(e.x, 0.05, e.z); o.scale.set(k, (evo ? 1.7 : 1) * (1 - f) + 0.05, k); m.opacity = 0.9 * (1 - f); }); }
        this.spray(e.x, e.z, evo ? 26 : 16, 3 + e.r, evo ? 0.75 : 0.6, c, 3, 0.5); for (let i = this.fx.many(4); i > 0; i--) this.fx.dot(e.x + Math.random() - 0.5, 0.6, e.z + Math.random() - 0.5, 0, 1.3, 0, 0.7, 0.9, '#3a2c28', { grow: 1.4, a: 0.4 });
        if (evo) { for (let i = this.fx.many(6); i > 0; i--) { const a = Math.random() * 6.283; this.fx.shard(e.x, 0.4, e.z, Math.sin(a) * 4, 5, Math.cos(a) * 4, 0.8, 1.2, '#4a3430'); } this.view.shake = Math.max(this.view.shake, 0.25); }
        this.sound('splash', 0.15); break;
      }
      case 'bolt': { const c = this.hue('bolt'), evo = this.evo('bolt'); this.fx.bolt(e.x, e.z, c[0], c[1], evo ? 1.35 : 1); this.flash('disc', c[1], e.x, e.z, e.r, e.r * 1.1, 0.22, 0.5); this.flash('ring', c[0], e.x, e.z, e.r * 0.3, e.r * 1.2, 0.3, 0.9); this.spray(e.x, e.z, evo ? 14 : 8, 5, 0.34, c, 9, 0.3); this.sound('turret', 0.15); break; }
      case 'slash': this.cut(e.x, e.z, e.r, e.dir); break;
      case 'warn': this.flash('disc', '#ff3a2a', e.x, e.z, e.r, e.r, e.t, 0.35); this.flash('ring', '#ff6a4a', e.x, e.z, e.r * 0.2, e.r, e.t, 0.9); break;
      case 'slam': this.flash('ring', '#ffb08a', e.x, e.z, e.r * 0.4, e.r * 1.25, 0.4, 0.9); this.fx.burst(e.x, e.z, e.r, 'rock'); this.view.shake = 0.9; sfx.roar(); break;
      case 'fire': this.shoot(e.id); break;
      case 'hurt': sfx.hurt(); buzz(20); this.hero.hit(); this.view.shake = Math.max(this.view.shake, 0.4); this.veil.classList.remove('on'); void this.veil.offsetWidth; this.veil.classList.add('on'); break;
      case 'level': sfx.level(); this.flash('ring', '#ffe07a', this.s.x, this.s.z, 0.5, 4, 0.5); this.spray(this.s.x, this.s.z, 24, 5, 0.5, ['#fff6c0', '#ffd23a'], -1); this.choices(); break;
      case 'gem': this.sound('pick', 0.09); this.spray(this.s.x, this.s.z, 3, 1.6, 0.26, ['#ffffff', '#8fd0ff'], -2); break;
      case 'heal': { const m = this.fx.basic('#7dffa0', 0.7); this.fx.piece(GEO.beam, m, 0.7, (o, f) => { o.position.set(this.s.x, 0, this.s.z); o.scale.set(0.9 * (1 - f * 0.5), 3.4, 0.9 * (1 - f * 0.5)); m.opacity = 0.7 * (1 - f); }); } this.spray(this.s.x, this.s.z, 20, 2.4, 0.42, ['#d8ffe0', '#4aff8a'], -3); sfx.eat(); this.note('恢復 30% 生命', 1.4); break;
      case 'dash': sfx.swing(); break;
      case 'boss': sfx.boss(); this.view.shake = 1; this.note(`👹 ${ENEMIES[e.t].name}出現了！看到紅圈就離開`, 3.4); break;
      case 'win': case 'dead': this.finish(e.k === 'win'); break;
    }
  }
  private shoot(id: SkillId) { if (id === 'shot') this.sound('shot', 0.3); else if (id === 'knife') this.sound('bow', 0.25); else if (id === 'slash') this.sound('swing', 0.15); else if (id === 'fire') this.sound('bow', 0.3); }
  private finish(won: boolean) { this.ended = true; this.drop(); this.endT = 1.4; if (won) sfx.victory(); else sfx.death(); this.note(won ? '噩夢已經結束！' : '你倒下了……', 9); }

  update(dt: number) {
    const s = this.s;
    if (!this.paused && !this.ended && !s.choice) {
      const on = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
      let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), z = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
      if (this.finger) { x = this.finger.dx; z = this.finger.dy; } else if (!x && !z && this.mouse) { const p = this.view.pick(this.mouse.x, this.mouse.y), l = Math.hypot(p.x - s.x, p.z - s.z); if (l > 0.5) { x = (p.x - s.x) / l; z = (p.z - s.z) / l; } }
      const dash = this.wantDash; this.wantDash = false;
      this.moving = Math.min(1, Math.hypot(x, z)); this.show(R.stepRogue(s, dt, { x, z, dash }));
    } else this.moving = 0;
    const go = this.paused || s.choice ? 0 : dt;
    if (this.ended && this.endT > 0 && (this.endT -= dt) <= 0) { this.done(s); return; }
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.say.textContent = '';
    this.sync(go); this.hud();
    const v = this.view; v.setTime(11 * 60); v.follow(s.x, s.z, dt); v.render();
  }
  private moving = 0;
  private sync(dt: number) {
    const s = this.s, h = this.hero.root, live = new Set(s.foes.map((f) => f.id));
    h.position.set(s.x, 0, s.z); h.rotation.y = s.dir; this.hero.update(dt, this.moving * R.rSpeed(s)); this.hero.tumble(s.dash > 0 ? 1 - s.dash / R.DASH_TIME : 0);
    if (s.over === 'lost') h.rotation.x = -1.4;
    for (const [id, v] of this.foes) if (!live.has(id)) { this.flash('disc', '#7a2a3a', v.x, v.z, 0.3, 0.8, 0.35, 0.5); this.spray(v.x, v.z, 5, 2.4, 0.4, ['#d8405a', '#5a2234'], 7, 0.7); v.a.dispose(); this.foes.delete(id); }
    for (const f of s.foes) this.foe(f, dt);
    const put = (o: THREE.InstancedMesh, i: number, x: number, y: number, z: number, turn = 0, k = 1, color?: string) => { this.q.setFromAxisAngle(this.up, turn); o.setMatrixAt(i, this.m4.compose(this.v1.set(x, y, z), this.q, this.v2.setScalar(k))); if (color) o.setColorAt(i, this.col.set(color)); };
    const end = (o: THREE.InstancedMesh, n: number) => { o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; };
    // 光暈排在地面與物件之間，全部只用一次繪製
    let gl = 0; const glow = (x: number, y: number, z: number, k: number, color: string) => { if (gl < 420) put(this.inst.glow, gl++, x, y, z, 0, k, color); };
    let b = 0; const cnt = { knife: 0, pellet: 0, ball: 0 }, evoK = this.evo('knife'), evoS = this.evo('shot'), evoF = this.evo('fire'), rate = dt * 60 * ([1, 0.7, 0.4][this.view.quality] ?? 0.25), some = (p: number) => Math.random() < p * rate; let top = this.seen;
    for (const p of s.shots) {
      if (p.k === 'foe') { if (b < 160) { put(this.inst.bad, b++, p.x, 0.9, p.z, 0, 1 + Math.sin(s.t * 14 + p.id) * 0.12, '#ffd8d0'); glow(p.x, 0.82, p.z, 0.62, '#ff2a3a'); if (some(0.25)) this.fx.dot(p.x, 0.9, p.z, 0, 0, 0, 0.25, 0.35, '#ff3a4a', { a: 0.6 }); } continue; }
      const turn = Math.atan2(p.vx, p.vz), [hot, main] = this.hue(p.k);
      if (p.id > this.seen) { top = Math.max(top, p.id); if (p.k === 'shot') for (let i = this.fx.many(3); i > 0; i--) { const q = 0.35 + Math.random() * 0.5; this.fx.dot(s.x + Math.sin(turn) * 0.7, 1, s.z + Math.cos(turn) * 0.7, p.vx * q, Math.random() * 1.6, p.vz * q, 0.22, evoS ? 0.75 : 0.5, i % 2 ? hot : main, { grow: 1 }); } }
      if (p.k === 'knife' && cnt.knife < 260) { put(this.inst.knife, cnt.knife++, p.x, 1, p.z, turn, evoK ? 1.5 : 1.15, evoK ? '#a8fff4' : '#ffffff'); if (some(evoK ? 0.6 : 0.35)) this.fx.dot(p.x - Math.sin(turn) * 0.4, 1, p.z - Math.cos(turn) * 0.4, 0, 0, 0, 0.2, evoK ? 0.42 : 0.28, main, { a: 0.7 }); if (evoK) glow(p.x, 0.9, p.z, 0.55, main); }
      else if (p.k === 'shot' && cnt.pellet < 260) { put(this.inst.pellet, cnt.pellet++, p.x, 1, p.z, turn, evoS ? 1.5 : 1.1, hot); glow(p.x, 0.9, p.z, evoS ? 0.6 : 0.35, main); if (evoS && some(0.45)) this.fx.dot(p.x, 1, p.z, p.vx * 0.15, 0.8, p.vz * 0.15, 0.35, 0.55, main, { grow: 0.8, a: 0.7 }); }
      else if (p.k === 'fire' && cnt.ball < 60) { const k = (evoF ? 1.7 : 1.15) * (1 + Math.sin(s.t * 26 + p.id) * 0.08); put(this.inst.ball, cnt.ball++, p.x, 1.05, p.z, turn, k, evoF ? '#ffc0c8' : '#ffffff'); glow(p.x, 0.12, p.z, 1.9 * k, main); if (some(evoF ? 1 : 0.8)) this.fx.dot(p.x + (Math.random() - 0.5) * 0.3, 1.05, p.z + (Math.random() - 0.5) * 0.3, -p.vx * 0.1, 0.9, -p.vz * 0.1, 0.42, 0.7 * k, Math.random() < 0.3 ? hot : main, { a: 0.8 }); }
    }
    this.seen = top; end(this.inst.knife, cnt.knife); end(this.inst.pellet, cnt.pellet); end(this.inst.ball, cnt.ball); end(this.inst.bad, b);
    const gems = s.gems.slice(0, 160); gems.forEach((g, i) => {
      const big = g.xp > 9, mid = g.xp > 2, c = big ? '#ffd23a' : mid ? '#7fe08a' : '#6ab4ff', y = 0.38 + Math.sin(s.t * 4 + g.id) * 0.08;
      put(this.inst.gem, i, g.x, y, g.z, s.t * 2 + g.id, big ? 2 : mid ? 1.45 : 1.1, c); glow(g.x, 0.07, g.z, (big ? 1.2 : mid ? 0.8 : 0.55) * (1 + Math.sin(s.t * 5 + g.id) * 0.12), c);
      if (g.pull ? some(0.5) : some(big ? 0.05 : 0.006)) this.fx.dot(g.x, y, g.z, 0, g.pull ? 0 : 1.2, 0, 0.35, g.pull ? 0.32 : 0.28, g.pull ? c : '#ffffff', { a: 0.75 });
    }); end(this.inst.gem, gems.length);
    const heals = s.heals.slice(0, 30); heals.forEach((g, i) => {
      put(this.inst.heal, i, g.x, 0.55 + Math.sin(s.t * 3) * 0.1, g.z, s.t * 1.4, 1.25, '#ffffff'); glow(g.x, 0.07, g.z, 1.5 + Math.sin(s.t * 4) * 0.15, '#4aff8a');
      this.q.identity(); this.inst.pillar.setMatrixAt(i, this.m4.compose(this.v1.set(g.x, 0, g.z), this.q, this.v2.set(0.24, 3.6, 0.24))); this.inst.pillar.setColorAt(i, this.col.set('#4aff8a')); if (some(0.12)) this.fx.dot(g.x + Math.random() - 0.5, 0.3, g.z + Math.random() - 0.5, 0, 1.6, 0, 0.8, 0.3, '#a8ffc0');
    }); end(this.inst.heal, heals.length); end(this.inst.pillar, heals.length);
    const axe = s.skills.axe ? R.skillStats(s, 'axe', s.skills.axe) : null, [axHot, axMain] = this.hue('axe'), evoA = this.evo('axe');
    if (axe) for (let i = 0; i < Math.min(12, axe.n); i++) {
      const [x, z] = R.axeAt(s, i, axe.n, axe.area), at = s.spin + i / axe.n * Math.PI * 2;
      put(this.inst.axe, i, x, 0.95, z, s.spin * 5 + i, evoA ? 1.25 : 1, evoA ? '#ffe9a8' : '#ffffff'); put(this.inst.trail, i, s.x, 0.88, s.z, at, R.axeR(axe.area), axMain);
      if (evoA) glow(x, 0.85, z, 1.1, axMain); if (some(evoA ? 0.5 : 0.15)) this.fx.dot(x, 1, z, 0, 0.4, 0, 0.35, evoA ? 0.45 : 0.26, Math.random() < 0.5 ? axHot : axMain);
    }
    end(this.inst.axe, Math.min(12, axe?.n ?? 0)); end(this.inst.trail, Math.min(12, axe?.n ?? 0));
    const cold = s.skills.frost ? R.skillStats(s, 'frost', s.skills.frost) : null, evoC = this.evo('frost'); this.frost.visible = this.rune.visible = !!cold;
    if (cold) {
      const fr = R.frostR(cold.area), c = this.hue('frost')[1], n = evoC ? 14 : 8; this.frost.position.set(s.x, 0.06, s.z); this.frost.scale.setScalar(fr); this.rune.position.set(s.x, 0.09, s.z); this.rune.scale.setScalar(fr * (1 + Math.sin(s.t * 6) * 0.015)); this.rune.rotation.y = -s.t * 0.7; (this.rune.material as THREE.MeshBasicMaterial).color.set(c);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + s.t * 0.9, q = fr * 0.93; put(this.inst.shard, i, s.x + Math.sin(a) * q, 0.5 + Math.sin(s.t * 3 + i * 1.7) * 0.14, s.z + Math.cos(a) * q, a * 3, evoC ? 1.3 : 0.9, evoC ? '#9fd0ff' : '#ffffff'); } end(this.inst.shard, n);
      for (let i = evoC ? 2 : 1; i > 0; i--) if (some(0.7)) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * fr; this.fx.dot(s.x + Math.sin(a) * q, 1.9, s.z + Math.cos(a) * q, Math.cos(a) * 1.4, -1.5, -Math.sin(a) * 1.4, 0.9, 0.2 + Math.random() * 0.14, '#ffffff'); }
    } else end(this.inst.shard, 0);
    if (dt && s.dash > 0) this.fx.dot(s.x, 0.9, s.z, 0, 0.2, 0, 0.35, 1.1, '#a8d8ff', { a: 0.5 });
    if (s.perks.regen && s.hp < R.rMaxHp(s) && some(0.03 * s.perks.regen)) this.fx.dot(s.x + Math.random() - 0.5, 0.4, s.z + Math.random() - 0.5, 0, 1.5, 0, 0.8, 0.3, '#6aff9a');
    end(this.inst.glow, gl); this.fx.update(dt);
    for (const f of [...this.flashes]) { f.t += dt; const k = f.t / f.life; if (k >= 1) { this.kill(f); continue; } f.o.scale.setScalar(f.from + (f.to - f.from) * k); f.mat.opacity = f.op * (1 - k * k); }
  }
  private foe(f: RFoe, dt: number) {
    let v = this.foes.get(f.id);
    if (!v) {
      v = { a: new Actor(f.t as EnemyType, !f.boss), x: f.x, z: f.z }; v.a.root.scale.setScalar(ENEMIES[f.t].scale);
      // 小怪數量多，只有首領投射陰影
      if (!f.boss) v.a.root.traverse((o) => { o.castShadow = false; });
      this.group.add(v.a.root); this.foes.set(f.id, v);
    }
    const r = v.a.root, still = f.act && this.s.t < f.until; r.position.set(f.x, 0, f.z);
    r.rotation.y = f.act === 'charge' ? f.dir : Math.atan2(this.s.x - f.x, this.s.z - f.z);
    v.x = f.x; v.z = f.z; v.a.update(dt, dt && !still ? f.speed * (f.act === 'charge' ? 3 : 1) : 0, { chase: true });
    if (dt && f.act === 'charge' && !still) this.fx.dust(f.x, f.z, dt);
    if (f.slow > this.s.t) v.a.mat.emissive.setHex(0x16465a);
  }
  dispose() {
    this.fx.dispose(); this.blade.dispose(); this.off.abort(); this.el.remove(); this.group.removeFromParent();
    for (const f of [...this.flashes]) this.kill(f);
    for (const v of this.foes.values()) v.a.dispose(); this.hero.dispose();
    for (const o of this.owned) o.dispose();
    const v = this.view, fog = v.scene.fog as THREE.Fog;
    v.world.visible = true; v.dark = this.keep.dark; v.lantern = this.keep.lantern; fog.near = this.keep.near; fog.far = this.keep.far; v.shake = 0;
    v.lamps.forEach((l, i) => { l.intensity = this.keep.lamps[i]; });
  }
}
