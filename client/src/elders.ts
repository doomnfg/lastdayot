import type { ItemId } from '../../shared/items.ts';
import { item } from '../../shared/items.ts';
import { BRANCHES } from '../../shared/branch.ts';
import { doneElder, ELDERS, elderOf, elderPrize, elderReady, elderTask, elderToday, endProof, beginProof, PROOF, proofLock, proofWaves, takeElder, taskMax } from '../../shared/elders.ts';
import { JOBS4, POWERS } from '../../shared/job.ts';
import { TWISTS2, twistText } from '../../shared/jobtree.ts';
import type { PowerId } from '../../shared/job.ts';
import { foePower } from '../../shared/difficulty.ts';
import { REALMS } from '../../shared/realm.ts';
import type { RealmId } from '../../shared/realm.ts';
import { MARKS, capeWon, lessonOf, learnLesson, mentorCape, mentorN, oweLesson, owed, peek, VISIT } from '../../shared/mentor.ts';
import { CAPES } from '../../shared/merit.ts';
import { maxHp } from '../../shared/rules.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import type { World } from '../../shared/worldgen.ts';
import { abyssWorld } from '../../shared/summon.ts';
import { foeName } from '../../shared/world.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, nameTag } from './models.ts';
import { blocked, resolve } from './physics.ts';

/** 試煉場：該世界的地景，沒有首領在等，南側有離開的門 */
export const proofWorld = (seed: number, w: RealmId): World => ({ ...abyssWorld(seed), realm: w, enemies: [] });
const AT = { home: { x: 6, z: 22 }, village: { x: 6, z: 14 } };

/** 神秘職業的前輩來訪，以及傳承試煉 */
export class ElderRun implements Extra {
  private g: Game; private guest: { w: RealmId; x: number; z: number; actors: Actor[] } | null = null; private told = ''; private look = 0;
  /** 試煉進度 */
  private wave = 0; private left = 0; private rest = 0; private seq = 0; private over = false; private base = { time: 0 };
  constructor(g: Game) { this.g = g; }
  get on() { return !!this.g.s.proof && this.g.p.zone === 'abyss'; }
  load() {
    this.guest = null; this.look = 0;
    if (this.on) { this.wave = 0; this.left = PROOF.sec; this.rest = 2.2; this.over = false; this.base.time = this.g.s.time; const p = this.g.p; p.hp = maxHp(this.g.s); this.g.powers.reset(); }
  }
  get lock() { return this.on ? '傳承試煉進行中，從南側的門離開' : null; }
  get spots(): Spot[] { const v = this.guest; return v && !this.g.siege ? [{ x: v.x, z: v.z, r: 1.7, hint: `E 與${ELDERS[v.w].who}交談`, use: () => this.talk(v.w) }] : []; }
  get marks(): Mark[] { return this.guest ? [{ x: this.guest.x, z: this.guest.z, name: ELDERS[this.guest.w].who.split('・')[0], color: REALMS[this.guest.w].color }] : []; }
  get colliders() { return this.guest ? [{ x: this.guest.x, z: this.guest.z, r: 0.55, tall: false }] : []; }
  get hud() {
    if (!this.on) return '';
    const n = this.foes.length, t = Math.max(0, Math.ceil(this.left));
    return `<small>${JOBS4[REALMS[this.g.s.proof!.w].job].name}・傳承試煉</small>第 ${Math.max(1, this.wave)}/3 波・剩 ${t} 秒<div class="meter"><i style="width:${this.left / PROOF.sec * 100}%;background:${t < 30 ? '#ff5a48' : REALMS[this.g.s.proof!.w].color}"></i></div><div class="quests">${n ? `幻影還有 ${n} 個` : '下一波即將出現'}<br>武器傷害只有 ${PROOF.arm * 100}%，用職業技能取勝</div>`;
  }
  private get foes() { return this.g.enemies.filter((e) => e.id.startsWith('heir')); }
  power(id: string) { const h = foePower(this.g.s, true), q = id.startsWith('heirb') ? PROOF.boss : PROOF.foe; return { hp: h.hp * q.hp, dmg: h.dmg * q.dmg }; }
  /** 幻影只怕職業技能：其他來源的傷害打折 */
  take(src: string | null) { return src && SKILLS.has(src) ? 1 : PROOF.arm; }

  // ---------- 來訪 ----------
  private visit() {
    const g = this.g, z = g.p.zone, s = g.s, w = (z === 'home' || z === 'village') && !s.visit && s.week === undefined && !s.horde.wave && !g.siege ? elderToday(s) : null;
    if ((this.guest?.w ?? null) === w) return;
    if (this.guest) { for (const a of this.guest.actors) a.dispose(); this.guest = null; }
    if (w) {
      const d = ELDERS[w], q = resolve(g.cs, AT[z as 'home'].x, AT[z as 'home'].z, 1), a = new Actor(d.actor), tag = nameTag(d.who, REALMS[w].color); tag.position.y = 2.9;
      a.root.position.set(q.x, 0, q.z); a.root.add(tag); g.view.world.add(a.root); this.guest = { w, ...q, actors: [a] };
      const key = `${w}${elderOf(s, w).n}`; if (this.told !== key) { this.told = key; g.ui.toast(`${d.icon} ${d.who}來訪，在小地圖標示的位置`, 'good'); }
    }
    g.rebuild();
  }
  talk(w: RealmId) {
    const g = this.g, s = g.s, d = ELDERS[w], l = elderOf(s, w), t = elderTask(s, w), name = `<small class="tagline">${JOBS4[REALMS[w].job].name}的前輩・已完成 ${l.n}/4</small><h2><em>${d.icon}</em> ${d.who}</h2>`;
    sfx.pick();
    if (!t) return g.ui.dialog(`<div class="card meet elder">${name}<p>「${d.bye}」</p><div class="row"><button class="main" data-ask="no">告辭</button></div></div>`, {});
    const learn = l.n < 3 ? lesson(d.teach[l.n], g.p.level) : `<b>${d.keep.name}</b><small>永久：${d.keep.text}</small>`, ready = elderReady(s, w);
    g.ui.dialog(`<div class="card meet elder">${name}<p>「${l.on ? t.text : l.n ? t.text : `${d.hello}</p><p>${t.text}`}」</p><div class="etask"><strong>${t.name}</strong><span class="${ready ? 'ok' : ''}">${goal(s, w)}</span></div><div class="etask gift"><strong>完成後得到</strong>${learn}<small>${VISIT[l.n] ? `${JOBS4[REALMS[w].job].name}技能熟練度 +${VISIT[l.n]}（技能自己選）　` : ''}${elderPrize(l.n).map(([id, n]) => `${item(id).icon} ${item(id).name} ×${n}`).join('　')}</small></div>
      <div class="row"><button data-ask="no">告辭</button>${l.on ? `<button class="main" data-ask="done" ${ready ? '' : 'disabled'}>${t.bring ? '交付材料' : '回報'}</button>` : '<button class="main" data-ask="take">接下</button>'}</div></div>`, {
      take: () => { const err = takeElder(s, w); if (err) { sfx.error(); return g.ui.toast(err, 'bad'); } sfx.quest(); g.ui.closeMap(); g.ui.toast(`接下「${t.name}」：${goal(s, w)}`, 'good'); g.ui.save(); },
      done: () => {
        const i = doneElder(s, w); if (typeof i === 'string') { sfx.error(); return g.ui.toast(i, 'bad'); }
        for (const [id, n] of [...elderPrize(i), ...oweLesson(s, w, VISIT[i])]) g.give(id as ItemId, n);
        sfx.fanfare(); g.checkCodex(); g.goals(); g.ui.dirty(); g.ui.save();
        g.ui.dialog(`<div class="card meet elder">${name.replace(/\d\/4/, `${i + 1}/4`)}<p>「${t.done}」</p><div class="etask gift"><strong>${i < 3 ? '學會新的變招' : '得到信物'}</strong>${learn}${i < 3 ? '<small>到職業樹（K）點開這個技能的變招節點，可以隨時切換</small>' : ''}</div><div class="row"><button class="main" data-ask="next">${owed(s).length ? '接著請前輩指點' : '多謝指點'}</button></div></div>`, { next: () => { g.ui.closeMap(); g.ui.openLesson(owed(s).length - 1); } });
      },
    });
  }
  /** 打倒敵人、施放技能時記進度 */
  note(list: RealmId[]) { for (const w of list) { const full = elderReady(this.g.s, w); if (full) sfx.quest(); this.g.ui.toast(full ? `${ELDERS[w].who}交代的事完成了，回避難所或村莊回報` : `${elderTask(this.g.s, w)!.name}：${goal(this.g.s, w)}`, full ? 'good' : 'info'); } }

  // ---------- 試煉 ----------
  /** 回傳原因表示不能開始 */
  begin(w: RealmId): string | null {
    const g = this.g, why = (g.siege ? '防衛戰進行中' : null) ?? g.extraLock ?? proofLock(g.s, w) ?? beginProof(g.s, w); if (why) return why;
    g.ui.closePanel(); Object.assign(g.p, { zone: 'abyss', x: 0, z: 11 }); g.load(); sfx.portal(); g.ui.toast(`${ELDERS[w].who}的試煉：${PROOF.sec} 秒內擊敗三波幻影`, 'good'); g.ui.save(); return null;
  }
  /** 倒下：不算死亡，也不掉東西 */
  fall(why = '你倒下了') {
    if (this.over) return; this.over = true;
    const g = this.g, w = g.s.proof!.w; this.clear(); g.p.hp = maxHp(g.s); sfx.error();
    g.ui.dialog(`<div class="card meet elder"><small class="tagline">傳承試煉</small><h2><em>${ELDERS[w].icon}</em> ${why}</h2><p>「不急。站穩了，再來一次。」</p><p class="lead">試煉中倒下不會失去任何東西，可以無限次挑戰。</p><div class="row"><button data-ask="quit">離開</button><button class="main" data-ask="again">再試一次</button></div></div>`, { quit: () => { g.ui.closeMap(); this.leave(false); }, again: () => { g.ui.closeMap(); Object.assign(g.p, { x: 0, z: 11 }); g.load(); } }, true);
  }
  private clear() { for (const e of this.foes) this.g.removeEnemy(e); this.g.moves.clear(); this.g.shots = []; }
  private win() {
    this.over = true; const g = this.g, w = g.s.proof!.w, first = !elderOf(g.s, w).won, d = ELDERS[w], used = Math.round(PROOF.sec - this.left); this.clear(); sfx.victory(); g.powers.wave(REALMS[w].color, 8, 0, 0);
    this.leave(true); sfx.fanfare(); g.checkCodex();
    g.ui.dialog(`<div class="card meet elder"><small class="tagline">傳承試煉・${used} 秒</small><h2><em>${d.icon}</em> 試煉通過</h2><p>「你已經不需要我看著了。」</p><div class="etask gift"><strong>${first ? '解鎖' : '已擁有'}專屬外觀</strong><b>${d.robe}</b><small>已經幫你穿上，在職業頁（G）可以隨時穿脫，不影響數值；轉職與輪迴後都保留</small></div><div class="row"><button class="main" data-ask="no">收下</button></div></div>`, {});
  }
  leave(won: boolean) { const g = this.g; this.over = true; endProof(g.s, won); g.load(); g.goals(); g.ui.dirty(); g.ui.save(); if (!won) g.ui.toast('離開傳承試煉，生命與狀態已還原'); }
  update(dt: number) {
    const g = this.g;
    if (!this.on) { if ((this.look -= dt) <= 0) { this.look = 1; this.visit(); } for (const a of this.guest?.actors ?? []) { const v = this.guest!; if (Math.hypot(g.p.x - v.x, g.p.z - v.z) < 7) a.root.rotation.y = Math.atan2(g.p.x - v.x, g.p.z - v.z); a.update(dt, 0); } return; }
    if (this.over) return;
    g.s.time = this.base.time; g.p.food = g.s.proof!.food; g.p.water = g.s.proof!.water; g.powers.cool(dt * (PROOF.cool - 1));
    if (this.foes.length) this.rest = PROOF.rest;
    else if ((this.rest -= dt) <= 0) { const w = proofWaves(g.s.proof!.w); if (this.wave >= w.length) return this.win(); this.spawn(w[this.wave++]); }
    else if (this.wave >= 3) return this.win();
    if ((this.left -= dt) <= 0) this.fall('時間到了');
  }
  private spawn(list: ReturnType<typeof proofWaves>[number]) {
    const g = this.g, boss = this.wave === 3, c = REALMS[g.s.proof!.w].color;
    list.forEach((t, i) => {
      const a = i / list.length * 6.283 + this.wave, r = boss ? 7 : 8; let q = resolve(g.cs, boss ? (i ? 4 : list.length > 1 ? -4 : 0) : Math.sin(a) * r, boss ? -6 : Math.cos(a) * r, 0.7);
      if (blocked(g.cs, 0, 0, q.x, q.z)) q = resolve(g.cs, q.x * 0.6, q.z * 0.6, 0.7);
      g.spawnFoe(t, q.x, q.z, `heir${boss ? 'b' : ''}${this.seq++}`); g.powers.wave(c, 1.8, q.x, q.z); const e = g.enemies.at(-1)!; if (!boss) e.actor.fade(0.72);
    });
    if (boss) { sfx.boss(); g.view.shake = 0.8; g.ui.toast(`最後一波：${foeName(list[0])}的幻影`, 'bad'); } else { sfx.secret(); g.ui.toast(`第 ${this.wave} 波`, 'bad'); }
  }
  down(e: Enemy) { if (e.id.startsWith('heir')) this.g.powers.wave(REALMS[this.g.s.proof?.w ?? 'xian'].color, 1.6, e.x, e.z); }
}
const SKILLS = new Set<string>([...Object.values(POWERS).map((p) => p.name), ...Object.values(TWISTS2).map((t) => t[0])]);
/** 選技能的按鈕：目前熟練度、選了之後的變化 */
export function lessonHtml(s: SaveData, w: RealmId, n: number): string {
  const l = lessonOf(s, w, n); return gainCards(s, l.list, l.n);
}
/** 選技能的按鈕：前輩的指點與長局模式的熟練度共用 */
export function gainCards(s: SaveData, ids: PowerId[], n: number): string {
  return ids.map((id) => { const k = peek(s, id, n), p = POWERS[id]; return `<button type="button" class="lesson ${k.up ? 'up' : ''}" data-learn="${id}"><b>${p.icon} ${p.name}</b><span>熟練 ${k.from} → <em>${k.to}</em></span><small>${k.up ? `升到 ${k.next} 級，得到 ${k.up} 點職業點數` : `維持 ${k.lv} 級`}</small></button>`; }).join('');
}
export const lessonNote = (s: SaveData, w: RealmId, n: number) => { const l = lessonOf(s, w, n), j = REALMS[w].job; return l.other ? `${JOBS4[j].name}的技能都滿級了，改為指點目前職業的技能` : s.job === j ? '選一個技能' : `選一個技能；轉職為${JOBS4[j].name}之後就能用`; };
/** 選好之後的結果；回傳錯誤或要顯示的文字 */
export function takeLesson(g: Game, id: PowerId | null, at = 0): { err?: string; up?: number; title: string; text: string } {
  const r = learnLesson(g.s, id, Math.random, at); if (r.err) return { err: r.err, title: '', text: '' };
  for (const [k, n] of r.items ?? []) g.give(k, n);
  g.checkCodex(); g.goals(); g.ui.dirty(); g.ui.save();
  if (r.items) return { title: '你已經學完了', text: `所有技能都滿級了，改為得到${r.items.map(([k, n]) => `${item(k).name} ×${n}`).join('、')}。` };
  const p = POWERS[id!], u = r.gain!; return { up: u.up, title: u.up ? `${p.icon} ${p.name}升到 ${u.lv} 級` : `${p.icon} ${p.name}`, text: `熟練度 +${u.add}${u.up ? `，得到 ${u.up} 點職業點數，到職業樹分配` : ''}` };
}
const lesson = (id: PowerId, lv: number) => `<b>${POWERS[id].icon} ${POWERS[id].name}・${TWISTS2[id]![0]}</b><small>${twistText(id, lv, true)}${Object.values(BRANCHES).some((b) => b.power === id) ? '（進階後的技能）' : ''}</small>`;
/** 目標與目前進度 */
export function goal(s: SaveData, w: RealmId): string {
  const t = elderTask(s, w), l = elderOf(s, w); if (!t) return '';
  if (t.bring) return Object.entries(t.bring).map(([id, n]) => { const h = stock(s, id); return `${item(id).name} <i class="${h < n! ? 'no' : ''}">${h}/${n}</i>`; }).join('　');
  return `${t.kill ? `打倒${foeName(t.kill[0])}` : t.cast ? '附近有敵人時施放職業技能' : '打倒任意首領'} ${l.prog ?? 0}/${taskMax(t)}`;
}
/** 職業頁：試煉與外觀 */
export function heirRow(s: SaveData, w: RealmId): string {
  const l = elderOf(s, w), why = proofLock(s, w), on = s.look?.robe === w, n = mentorN(s, w), k = mentorCape(w), worn = s.look?.cape === k && !s.look.robe, next = MARKS.find((x) => x > n);
  const mark = `${n ? `<small>受過指點 ${n} 次${next ? `・第 ${next} 次有額外贈禮` : ''}</small>` : ''}${capeWon(s, w) ? `<button data-mcape="${w}" aria-pressed="${worn}">${worn ? '脫下' : '穿上'}${CAPES[k][0]}</button>` : ''}`;
  return `<div class="heirrow"><small>${ELDERS[w].icon} 前輩交代的事 ${l.n}/4${l.on ? `・進行中：${elderTask(s, w)!.name}　${goal(s, w)}` : ''}</small><button data-proof="${w}" class="${l.won ? '' : 'main'}" ${why ? 'disabled' : ''} title="${why ?? ''}">${l.won ? '重溫試煉' : '傳承試煉'}</button>${l.won ? `<button data-robe="${w}" aria-pressed="${on}">${on ? '脫下' : '穿上'}${ELDERS[w].robe}</button>` : ''}${why ? `<small class="cd">${why}</small>` : ''}${mark}</div>`;
}
