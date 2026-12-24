import * as THREE from 'three';
import * as R from '../../shared/rogue.ts';
import type { Fx, RFoe, RogueDiff, RogueState, SkillId } from '../../shared/rogue.ts';
import { ENEMIES } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { floorMat } from './art.ts';
import { codeOf } from './keys.ts';
import { Actor, mesh, nodeGeo } from './models.ts';
import { buzz } from './pad.ts';
import { hint } from './touch.ts';
import type { View } from './view.ts';

interface Flash { o: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number; from: number; to: number; op: number }
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const STICK = 48;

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
  private inst: Record<'gem' | 'shot' | 'bad' | 'axe' | 'heal', THREE.InstancedMesh>;
  private flashes: Flash[] = [];
  private frost: THREE.Mesh;
  private owned: { dispose(): void }[] = [];
  private keep: { dark: boolean; lantern: boolean; near: number; far: number; lamps: number[] };
  private off = new AbortController();
  private sig: Record<string, string> = {};
  private ended = false;
  private sayT = 0; private endT = 0; private quiet = new Map<string, number>();
  private rings: Record<'ring' | 'disc' | 'arc' | 'beam', THREE.BufferGeometry>;
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3(1, 1, 1); private col = new THREE.Color(); private up = new THREE.Vector3(0, 1, 0);

  constructor(view: View, diff: RogueDiff, done: (s: RogueState | null) => void, seed = Math.floor(Math.random() * 2 ** 31)) {
    this.view = view; this.done = done; this.s = R.newRogue(diff, seed);
    const fog = view.scene.fog as THREE.Fog;
    this.keep = { dark: view.dark, lantern: view.lantern, near: fog.near, far: fog.far, lamps: view.lamps.map((l) => l.intensity) };
    view.dark = view.lantern = false; view.world.visible = false; fog.near = 42; fog.far = 78; view.shake = 0;
    for (const l of view.lamps) l.intensity = 0;
    view.scene.add(this.group); this.ground();
    const flat = (g: THREE.BufferGeometry) => { g.rotateX(-Math.PI / 2); this.owned.push(g); return g; };
    this.rings = { ring: flat(new THREE.RingGeometry(0.86, 1, 40)), disc: flat(new THREE.CircleGeometry(1, 32)), arc: flat(new THREE.RingGeometry(0.35, 1, 24, 1, -Math.PI / 2 - 1.2, 2.4)), beam: new THREE.CylinderGeometry(0.07, 0.16, 9, 5) };
    this.owned.push(this.rings.beam);
    const many = (g: THREE.BufferGeometry, n: number) => {
      const m = new THREE.MeshBasicMaterial(), o = new THREE.InstancedMesh(g, m, n);
      o.frustumCulled = false; o.count = 0; o.setColorAt(0, this.col.set('#fff')); this.group.add(o); this.owned.push(g, m, o); return o;
    };
    this.inst = { gem: many(new THREE.OctahedronGeometry(0.2), 160), shot: many(new THREE.SphereGeometry(0.17, 7, 5), 260), bad: many(new THREE.SphereGeometry(0.24, 8, 6), 160), axe: many(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 3), 12), heal: many(new THREE.BoxGeometry(0.5, 0.4, 0.5), 30) };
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
      const code = codeOf(e);
      if (!code || this.paused || this.ended) return;
      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
      if (this.s.choice) { if (!e.repeat) { if (/^Digit[1-6]$/.test(code)) this.take(Number(code[5]) - 1); else if (code === 'KeyR') this.again(); } }
      else if (!e.repeat && (code === 'Space' || code.startsWith('Shift'))) this.wantDash = true;
      this.keys.add(code);
    }, on);
    addEventListener('keyup', (e) => this.keys.delete(codeOf(e)), on);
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
  private show(fx: Fx[]) {
    for (const e of fx) switch (e.k) {
      case 'hit': this.foes.get(e.id)?.a.hit(); this.sound('hit', 0.12); break;
      case 'boom': this.flash('disc', '#ff8a3a', e.x, e.z, e.r * 0.4, e.r, 0.3, 0.6); this.flash('ring', '#ffe07a', e.x, e.z, e.r * 0.5, e.r * 1.1, 0.35); this.sound('splash', 0.15); break;
      case 'bolt': { const o = this.flash('beam', '#d8f0ff', e.x, e.z, 1, 1, 0.16, 0.95, 4.4); o.rotation.z = (Math.random() - 0.5) * 0.2; this.flash('disc', '#9fd8ff', e.x, e.z, e.r, e.r * 1.1, 0.22, 0.45); this.sound('turret', 0.15); break; }
      case 'slash': { const o = this.flash('arc', '#ffffff', e.x, e.z, e.r * 0.8, e.r, 0.18, 0.55, 0.9); o.rotation.y = e.dir; break; }
      case 'warn': this.flash('disc', '#ff3a2a', e.x, e.z, e.r, e.r, e.t, 0.35); this.flash('ring', '#ff6a4a', e.x, e.z, e.r * 0.2, e.r, e.t, 0.9); break;
      case 'slam': this.flash('ring', '#ffb08a', e.x, e.z, e.r * 0.4, e.r * 1.25, 0.4, 0.9); this.view.shake = 0.9; sfx.roar(); break;
      case 'fire': this.shoot(e.id); break;
      case 'hurt': sfx.hurt(); buzz(20); this.hero.hit(); this.view.shake = Math.max(this.view.shake, 0.4); this.veil.classList.remove('on'); void this.veil.offsetWidth; this.veil.classList.add('on'); break;
      case 'level': sfx.level(); this.flash('ring', '#ffe07a', this.s.x, this.s.z, 0.5, 4, 0.5); this.choices(); break;
      case 'gem': this.sound('pick', 0.09); break;
      case 'heal': sfx.eat(); this.note('恢復 30% 生命', 1.4); break;
      case 'dash': sfx.swing(); break;
      case 'boss': sfx.horn(); this.view.shake = 1; this.note(`👹 ${ENEMIES[e.t].name}出現了！看到紅圈就離開`, 3.4); break;
      case 'win': case 'dead': this.finish(e.k === 'win'); break;
    }
  }
  private shoot(id: SkillId) { if (id === 'shot') this.sound('shot', 0.3); else if (id === 'knife') this.sound('bow', 0.25); else if (id === 'slash') this.sound('swing', 0.15); else if (id === 'fire') this.sound('bow', 0.3); }
  private finish(won: boolean) { this.ended = true; this.drop(); this.endT = 1.4; if (won) sfx.level(); else sfx.break(); this.note(won ? '噩夢已經結束！' : '你倒下了……', 9); }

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
    for (const [id, v] of this.foes) if (!live.has(id)) { this.flash('disc', '#7a2a3a', v.x, v.z, 0.3, 0.8, 0.35, 0.5); v.a.dispose(); this.foes.delete(id); }
    for (const f of s.foes) this.foe(f, dt);
    const put = (o: THREE.InstancedMesh, i: number, x: number, y: number, z: number, turn = 0, k = 1, color?: string) => { this.q.setFromAxisAngle(this.up, turn); o.setMatrixAt(i, this.m4.compose(this.v1.set(x, y, z), this.q, this.v2.setScalar(k))); if (color) o.setColorAt(i, this.col.set(color)); };
    const end = (o: THREE.InstancedMesh, n: number) => { o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; };
    let a = 0, b = 0;
    for (const p of s.shots) { if (p.k === 'foe') { if (b < 160) put(this.inst.bad, b++, p.x, 0.9, p.z, 0, 1, '#ff4a5a'); } else if (a < 260) put(this.inst.shot, a++, p.x, 1, p.z, 0, p.k === 'fire' ? 2.1 : p.k === 'shot' ? 0.75 : 1, R.SKILLS[p.k].color); }
    end(this.inst.shot, a); end(this.inst.bad, b);
    const gems = s.gems.slice(0, 160); gems.forEach((g, i) => put(this.inst.gem, i, g.x, 0.35 + Math.sin(s.t * 4 + g.id) * 0.08, g.z, s.t * 2, g.xp > 9 ? 1.9 : g.xp > 2 ? 1.35 : 1, g.xp > 9 ? '#ffd23a' : g.xp > 2 ? '#7fe08a' : '#6ab4ff')); end(this.inst.gem, gems.length);
    const heals = s.heals.slice(0, 30); heals.forEach((g, i) => put(this.inst.heal, i, g.x, 0.4 + Math.sin(s.t * 3) * 0.1, g.z, s.t, 1.2, '#ff5a6a')); end(this.inst.heal, heals.length);
    const axe = s.skills.axe ? R.skillStats(s, 'axe', s.skills.axe) : null; if (axe) for (let i = 0; i < axe.n; i++) { const [x, z] = R.axeAt(s, i, axe.n, axe.area); put(this.inst.axe, i, x, 0.9, z, s.spin * 4, 1.1, R.SKILLS.axe.color); } end(this.inst.axe, axe?.n ?? 0);
    const cold = s.skills.frost ? R.skillStats(s, 'frost', s.skills.frost) : null; this.frost.visible = !!cold; if (cold) { this.frost.position.set(s.x, 0.06, s.z); this.frost.scale.setScalar(R.frostR(cold.area)); }
    for (const f of [...this.flashes]) { f.t += dt; const k = f.t / f.life; if (k >= 1) { this.kill(f); continue; } f.o.scale.setScalar(f.from + (f.to - f.from) * k); f.mat.opacity = f.op * (1 - k * k); }
  }
  private foe(f: RFoe, dt: number) {
    let v = this.foes.get(f.id);
    if (!v) {
      v = { a: new Actor(f.t as EnemyType), x: f.x, z: f.z }; v.a.root.scale.setScalar(ENEMIES[f.t].scale);
      // 小怪數量多，只有首領投射陰影
      if (!f.boss) v.a.root.traverse((o) => { o.castShadow = false; });
      this.group.add(v.a.root); this.foes.set(f.id, v);
    }
    const r = v.a.root, still = f.act && this.s.t < f.until; r.position.set(f.x, 0, f.z);
    r.rotation.y = f.act === 'charge' ? f.dir : Math.atan2(this.s.x - f.x, this.s.z - f.z);
    v.x = f.x; v.z = f.z; v.a.update(dt, dt && !still ? f.speed * (f.act === 'charge' ? 3 : 1) : 0, { chase: true });
    if (f.slow > this.s.t) v.a.mat.emissive.setHex(0x16465a);
  }
  dispose() {
    this.off.abort(); this.el.remove(); this.group.removeFromParent();
    for (const f of [...this.flashes]) this.kill(f);
    for (const v of this.foes.values()) v.a.dispose(); this.hero.dispose();
    for (const o of this.owned) o.dispose();
    const v = this.view, fog = v.scene.fog as THREE.Fog;
    v.world.visible = true; v.dark = this.keep.dark; v.lantern = this.keep.lantern; fog.near = this.keep.near; fog.far = this.keep.far; v.shake = 0;
    v.lamps.forEach((l, i) => { l.intensity = this.keep.lamps[i]; });
  }
}
