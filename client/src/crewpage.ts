import { artOf, BEAST_MAX, beastsIn, freeBeast, isBeast, KIN, kinOf, PACT } from '../../shared/beast.ts';
import { bedNo, bedOf, bedOwner, bedsIn, bedText, giveBed, leaveBed, ownBed } from '../../shared/beds.ts';
import { allBack, allGuard, chatted, lineAt, matters, reply, speak, tell, topicAt, topicOf } from '../../shared/chat.ts';
import type { Matter } from '../../shared/chat.ts';
import { CREW_FOOD, CREW_MAX, crewName, hasFire, humans, JOBS, OUT_MAX, toggleOut } from '../../shared/crew.ts';
import type { Job, Worker } from '../../shared/crew.ts';
import { canWear, CREW_SLOTS, crewArm, crewGuard, crewHp, gearOf, giveGear, picks, stripGear, takeGear } from '../../shared/crewgear.ts';
import { CLV, crewLv, crewNeed, perkLeft, PERK_IDS, PERKS, pickPerk } from '../../shared/crewlv.ts';
import { armorVal, gearName } from '../../shared/forge.ts';
import { count } from '../../shared/inventory.ts';
import type { Ref, Stack } from '../../shared/inventory.ts';
import { EQUIP_ORDER, item, RIGHT } from '../../shared/items.ts';
import { MEALS } from '../../shared/meal.ts';
import { weaponOf } from '../../shared/mods.ts';
import { endTale, friend, hearTale, MOOD, moodFace, moodOf, moodWhy, TALE, TALE_XP, taleOf, taleProg, taleReady, talesFor, treat, treats } from '../../shared/mood.ts';
import { dayOf } from '../../shared/rules.ts';
import { stores } from '../../shared/stock.ts';
import { away, injured } from '../../shared/trips.ts';
import { sfx } from './audio.ts';
import { ownBow } from './crew.ts';
import { drawFaces, faceOf, hideCrew, playTale, react, showCrew } from './crewstage.ts';
import type { Game } from './game.ts';
import { still } from './pact.ts';
import { tripAct, tripRow, tripState } from './sea.ts';
import type { UI } from './ui.ts';

type Tab = 'job' | 'gear' | 'grow' | 'mood' | 'etc';
const TABS: [Tab, string, string][] = [['job', '🛠️', '工作'], ['gear', '🛡️', '裝備'], ['grow', '⭐', '成長'], ['mood', '💗', '心情'], ['etc', '🛏️', '其他']];
const EQUIP_NAME: Record<string, string> = { head: '頭盔', body: '護甲', hands: '手套', feet: '靴子' };
/** 全員總覽的編號 */
const ALL = 0, BAG = 'ld-crewbag';
const short = (w: Worker) => (isBeast(w) ? crewName(w.who).split('・')[1] : crewName(w.who));
const icon = (w: Worker) => (isBeast(w) ? KIN[kinOf(w)!].icon : '🧑');
const num = (n: number) => Math.round(n * 10) / 10;
const esc = (x: string) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** 同伴互動頁：一人一個分頁，包含全身模型、對話與五個小分頁 */
export class CrewPage {
  private g: Game; private ui: UI;
  /** 目前的人（0 為全員總覽）與小分頁；關閉後仍記得 */
  private at = -1; private tab: Tab = 'job';
  private slot = RIGHT; private trips = false; private ask = ''; private why = '';
  private talk = { who: -1, open: true, text: '', shown: 0, mode: 'menu' as 'menu' | 'topic' | 'gift', topic: 0, note: '' };
  private strip = 0; private timer = 0;
  constructor(g: Game, ui: UI) { this.g = g; this.ui = ui; }
  get bag() { return localStorage.getItem(BAG) === '1'; }
  private get list() { const l = this.g.s.crew; return [...l.filter((w) => !isBeast(w)), ...l.filter(isBeast)]; }
  private get cur(): Worker | null { return this.at === ALL ? null : this.g.s.crew.find((w) => w.id === this.at) ?? null; }
  /** 打開頁面；和某位同伴交談時直接停在那個人 */
  open(id?: number) { const l = this.list; this.ask = ''; this.why = ''; this.trips = false; if (id !== undefined) this.at = id; if (!this.cur && this.at !== ALL) this.at = l[0]?.id ?? ALL; if (!l.length) this.at = ALL; this.greet(); if (this.cur) react('wave'); }
  close() { clearInterval(this.timer); this.timer = 0; hideCrew(); }
  private go(id: number) { if (id === this.at) return; this.at = id; this.ask = ''; this.trips = false; this.greet(); }
  private greet() {
    const w = this.cur, s = this.g.s; if (!w) { this.talk.who = -1; return; }
    const m = matters(s, w)[0]; this.say(w.trip ? '' : m?.k === 'bring' ? lineAt(s, w, 'back') : m?.k === 'tale' ? lineAt(s, w, 'want') : speak(s, w)); this.talk.open = !w.trip;
  }
  private say(text: string, mode: 'menu' | 'topic' | 'gift' = 'menu', note = '') { Object.assign(this.talk, { who: this.at, open: true, text, mode, note, shown: still() ? text.length : 0 }); }

  // ---------- 鍵盤與拖曳 ----------
  key(code: string): boolean {
    const l = [ALL, ...this.list.map((w) => w.id)], i = l.indexOf(this.at);
    if (code === 'ArrowUp' || code === 'ArrowDown') this.go(l[(i + (code === 'ArrowDown' ? 1 : -1) + l.length) % l.length]);
    else if (code === 'ArrowLeft' || code === 'ArrowRight') { if (!this.cur) return true; const k = TABS.findIndex((t) => t[0] === this.tab); this.tab = TABS[(k + (code === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length][0]; this.ask = ''; }
    else return false;
    sfx.pick(); this.ui.dirty(); return true;
  }
  /** 從背包拖到裝備格、模型或對話框：料理當作送禮，裝備放到對應的部位 */
  dropOn(from: Ref, el: HTMLElement) {
    const w = this.cur, st = from.c === 'inv' ? this.g.s.inv[from.i] : null; if (!w || !st) return;
    if (Object.hasOwn(MEALS, st.id)) return this.act('crewtreat', `${w.id}:${st.id}`);
    const at = el.dataset.drop ? Number(el.dataset.drop) : CREW_SLOTS.find((i) => canWear(st.id, i)); if (at === undefined || !canWear(st.id, at)) { sfx.error(); this.ui.toast('這件東西不能交給同伴', 'bad'); return; }
    this.slot = at; this.tab = 'gear'; this.act('geargive', `${w.id}:${at}:0:${from.i}`);
  }

  // ---------- 動作 ----------
  /** 處理本頁的按鈕；不是本頁的回傳 false */
  act(act: string, v: string): boolean {
    const s = this.g.s, ui = this.ui, [id, a, b, c] = v.split(':'), w = s.crew.find((x) => x.id === Number(id)), bad = (t: string) => { sfx.error(); ui.toast(t, 'bad'); }, name = w ? crewName(w.who) : '';
    const fin = (save = false) => { if (save) ui.save(); ui.dirty(); return true; };
    if (act !== 'crewout' && act !== 'pactfree') this.ask = '';
    switch (act) {
      case 'cwsee': this.go(Number(id)); sfx.pick(); return fin();
      case 'cwtab': this.tab = id as Tab; sfx.pick(); return fin();
      case 'cwbag': localStorage.setItem(BAG, this.bag ? '0' : '1'); sfx.pick(); return fin();
      case 'cwwhy': this.why = this.why === id ? '' : id; sfx.pick(); return fin();
      case 'cwslot': this.slot = Number(id); sfx.pick(); return fin();
      case 'cwskip': this.talk.shown = this.talk.text.length; return fin();
      case 'cwopen': this.greet(); sfx.pick(); return fin();
      case 'cwguard': case 'cwback': { const n = act === 'cwguard' ? allGuard(s) : allBack(s); sfx.pick(); ui.toast(act === 'cwguard' ? `${n} 位改當守衛` : `${n} 位恢復原本的工作`); return fin(true); }
      case 'tripopen': this.trips = !this.trips; return fin();
    }
    const trip = tripAct(s, act, v); if (trip) { if (trip.err) bad(trip.err); else { sfx.pick(); this.trips = false; ui.toast(trip.msg, 'good'); this.greet(); } return fin(!trip.err || act === 'tripget'); }
    if (!w) return false;
    switch (act) {
      case 'crewjob': if (w.job !== a) { w.job = a as Job; delete w.was; if (this.at === w.id && !w.trip) this.say(lineAt(s, w, w.job)); } sfx.pick(); return fin(true);
      case 'geargive': case 'geartake': { const e = act === 'geargive' ? giveGear(s, w, Number(a), Number(b), Number(c)) : takeGear(s, w, Number(a)); if (e) bad(e); else { sfx.pick(); if (act === 'geargive') { this.say(lineAt(s, w, 'gear')); react('gear'); } } return fin(!e); }
      case 'crewperk': { const e = pickPerk(w, a); if (e) bad(e); else { sfx.level(); ui.toast(`${name}學會「${PERKS[a as keyof typeof PERKS].name}」`, 'good'); this.say(lineAt(s, w, 'level')); react('joy'); } return fin(!e); }
      case 'crewtreat': { const e = treat(s, w, a); if (e) bad(e); else { sfx.pick(); this.say(lineAt(s, w, 'treat'), 'menu', `${item(a).icon} 心情 +${MOOD.treat}：請吃${item(a).name}`); react('joy'); } return fin(!e); }
      case 'crewgo': { if (w.trip || injured(s, w)) return true; const e = toggleOut(s, w); if (e) bad(e); else { sfx.pick(); if (w.out) { this.say(lineAt(s, w, 'go'), 'menu', '離開避難所時會一起出發'); react('wave'); } else ui.toast(`${name}留在避難所`); } return fin(!e); }
      case 'cwbed': { const bed = s.builds.find((x) => x.id === Number(a)); if (!bed) return true; const had = ownBed(s, w.id); ui.toast(giveBed(s, bed, b === '-' ? null : w.id), 'good'); if (b !== '-' && had !== bed) { tell(s, 'bed', { id: w.id }); this.say(lineAt(s, w, 'bed')); react('joy'); } for (const x of bedsIn(s)) this.g.drawBuild(x); sfx.pick(); return fin(true); }
      case 'cwmatter': { const m = a as Matter['k']; sfx.pick(); if (m === 'tale') return this.act('talehear', id); if (m === 'end') return this.act('taleend', id); this.tab = b as Tab; return fin(); }
      case 'cwtalk': sfx.pick(); if (w.trip) return true;
        if (a === 'chat') { const n = topicOf(w); this.say(topicAt(w, n)!.say, 'topic', chatted(s, w) ? '今天聊過了，心情明天才會再變動' : '今天第一次聊天，心情會有一點變化'); this.talk.topic = n; }
        else if (a === 'how') this.say(speak(s, w), 'menu', this.status(w)); else if (a === 'gift') { this.talk.mode = 'gift'; this.talk.note = w.treat === dayOf(s.time) ? '今天已經請過了，明天再來' : `請吃一頓料理，心情 +${MOOD.treat}，每人每天一次`; }
        else if (a === 'tale') { const t = taleOf(w), p = taleProg(s, w); if (t && p) this.say(t.say, 'menu', `${p.text} ${p.n}/${p.max}`); this.tab = 'mood'; } else if (a === 'back') { this.talk.mode = 'menu'; this.talk.note = ''; }
        else if (a === 'bye') { this.say(lineAt(s, w, 'bye')); this.talk.shown = this.talk.text.length; this.talk.open = false; react('wave'); } return fin();
      case 'cwreply': { const r = reply(s, w, this.talk.topic, Number(a)); if (typeof r === 'string') { bad(r); return true; } this.say(r.text, 'menu', r.add ? `心情 ${r.add > 0 ? '+' : '−'}${Math.abs(r.add)}：${r.why}` : r.why); if (r.add > 0) { sfx.quest(); react(r.add > 4 ? 'joy' : 'wave'); } else sfx.pick(); return fin(true); }
      case 'talehear': { const t = taleOf(w), e = hearTale(s, w); if (e || !t) { bad(e ?? '沒有故事可以聽'); return true; } ui.save(); const p = taleProg(s, w)!; this.scene(w, [['', `你放下手邊的事，陪${name}在火堆旁坐下。`], [name, t.say], ['', `心事任務「${t.title}」：${p.text} ${p.max}。達成後再回來找${name}。`]], '交給我', () => { this.tab = 'mood'; this.say(t.say, 'menu', `${p.text} ${p.n}/${p.max}`); this.talk.shown = t.say.length; }); return fin(); }
      case 'taleend': { const i = w.tale ?? 0, r = endTale(s, w); if (typeof r === 'string') { bad(r); return true; } sfx.quest(); this.g.gain(TALE_XP[i]); ui.save(); const pal = friend(w);
        this.scene(w, [['', `你做到了和${name}約定的事。`], [r.end.includes('「') ? name : '', r.end], ['', `獲得${item(r.get[0]).name} ×${r.get[1]}。${pal ? `你和${name}成為知己：心情不會低落，工作和戰鬥都更拿手。` : isBeast(w) && artOf(w) ? `${name}學會「${artOf(w)!.name}」。` : `${name}更信任你了。`}`]], '收下', () => { if (pal) { sfx.fanfare(); ui.toast(`你和${name}成為知己`, 'good'); } this.say(pal ? lineAt(s, w, 'pal') : speak(s, w)); react('joy'); }); return fin(); }
      case 'pactfree': if (this.ask !== `free${id}`) { this.ask = `free${id}`; sfx.pick(); } else { this.ask = ''; const e = freeBeast(w); if (e) bad(e); else { sfx.rare(); ui.toast(`契約撕成了兩半。${name}看著你，選擇留下`, 'good'); this.say(lineAt(s, w, 'hi')); react('joy'); ui.save(); } } return fin();
      case 'crewout': if (this.ask !== `out${id}`) this.ask = `out${id}`; else if (stripGear(s, w)) { this.ask = ''; bad('背包與儲物箱都滿了，無法收回裝備'); } else { this.ask = ''; leaveBed(s, w.id); s.crew.splice(s.crew.indexOf(w), 1); ui.toast(`${name}${isBeast(w) ? '穿過裂縫，回到自己的世界了' : '離開了避難所'}`); this.at = this.list[0]?.id ?? ALL; this.greet(); ui.save(); } return fin();
    }
    return false;
  }
  private scene(w: Worker, lines: [string, string][], ok: string, end: () => void) {
    const g = this.g, was = g.paused; g.keys.clear(); g.paused = true; const done = () => { g.paused = was; end(); this.ui.dirty(); };
    if (!playTale(w.who, crewName(w.who), lines, ok, done)) { this.ui.toast(lines.map((x) => x[1]).join(' '), 'good'); done(); }
  }
  /** 詢問近況時附上的說明 */
  private status(w: Worker) {
    const l = moodWhy(this.g.s, w, CREW_FOOD), want = l.filter(([x, n]) => n < 0 || x.includes('更')).sort((a, b) => a[1] - b[1])[0];
    return `飽足 ${Math.ceil(w.food)}・心情 ${moodOf(w)}${want ? `・${want[0]}` : '・目前沒有缺什麼'}`;
  }

  // ---------- 畫面 ----------
  private note(w: Worker) { const s = this.g.s; return w.trip ? '⏳ 外出' : injured(s, w) ? '🤕 休養' : w.food <= 0 ? '⚠ 太餓' : `${JOBS[w.job].icon} ${JOBS[w.job].name}`; }
  private pic(w: Worker) { const f = faceOf(w); return `<i class="cwpic" data-face="${w.id}">${f ? `<img src="${f}" alt="">` : icon(w)}</i>`; }
  private tag(w: Worker) {
    const n = moodOf(w), todo = matters(this.g.s, w).length > 0;
    return `<button role="tab" aria-selected="${w.id === this.at}" class="cwp ${w.id === this.at ? 'on' : ''} ${w.trip ? 'off' : ''}" data-act="cwsee" data-v="${w.id}" aria-label="${crewName(w.who)}，${this.note(w)}${todo ? '，有事找你' : ''}">${this.pic(w)}<span><b>${short(w)}${w.out ? ' 🤝' : ''}</b><small class="${w.food <= 0 || injured(this.g.s, w) ? 'no' : ''}">${this.note(w)}</small><small>🍖${Math.ceil(w.food)} ${moodFace(n)[0]}${n}</small></span>${todo ? '<em>❗</em>' : ''}</button>`;
  }
  private people() {
    const s = this.g.s, l = this.list, a = l.filter((w) => !isBeast(w)), b = l.filter(isBeast), none = (n: number, t: string) => (n > 0 ? `<p class="cwnone">空位 ${n}<small>${t}</small></p>` : '');
    return `<nav class="cwtabs" role="tablist" aria-label="同伴"><button role="tab" aria-selected="${this.at === ALL}" class="cwp all ${this.at === ALL ? 'on' : ''}" data-act="cwsee" data-v="0"><i class="cwpic">📋</i><span><b>全員總覽</b><small>一次看全部</small></span></button>
      <h3>倖存者 ${humans(s)}/${CREW_MAX}</h3>${a.map((w) => this.tag(w)).join('')}${none(CREW_MAX - a.length, '在野外救援受困的人')}<h3>獸人夥伴 ${beastsIn(s).length}/${BEAST_MAX}</h3>${b.map((w) => this.tag(w)).join('')}${none(BEAST_MAX - b.length, '友克鑫拍賣會')}</nav>`;
  }
  private warns() {
    const s = this.g.s, boxes = stores(s).length, food = CREW_FOOD.some((id) => stores(s).some((x) => count(x.slots, id)));
    const l: [string, string, string][] = [];
    if (!boxes) l.push(['box', '缺儲物箱', '採集的成果與大家的食物都放在避難所的儲物箱。用建造（B）蓋一個。']);
    if (boxes && !food && s.crew.length) l.push(['food', '沒有食物', '儲物箱裡沒有同伴能吃的食物。放入烤肉、烤魚、肉乾、罐頭、麵包或蔬果；每人一天約吃掉 48 點飽足。']);
    if (s.crew.some((w) => w.job === 'cook') && !hasFire(s)) l.push(['fire', '缺營火', '有人負責烹飪，但是避難所沒有營火或廚房。用建造（B）蓋一個。']);
    return l.length ? `<div class="cwwarn">${l.map(([k, n]) => `<button data-act="cwwhy" data-v="${k}" aria-expanded="${this.why === k}">⚠ ${n}</button>`).join('')}${l.filter(([k]) => k === this.why).map((x) => `<p>${x[2]}</p>`).join('')}</div>` : '';
  }
  html(): string {
    if (this.at === -1) this.open(); const w = this.cur; if (!w && this.at !== ALL) this.open();
    const c = this.cur; if (c && this.talk.who !== c.id) this.greet();
    return `<div class="cwhead"><h2>同伴</h2><button data-act="cwbag" aria-pressed="${this.bag}" class="${this.bag ? 'on' : ''}">🎒 背包</button><button data-act="close" aria-label="關閉">關閉（Esc）</button></div>${this.warns()}<div class="cw ${c ? '' : 'over'}">${this.people()}${c ? `${this.stage(c)}<section class="cwinfo">${this.top(c)}<div class="tabs cwsub" role="tablist">${TABS.map(([k, i, n]) => `<button role="tab" aria-selected="${this.tab === k}" class="${this.tab === k ? 'on' : ''}" data-act="cwtab" data-v="${k}">${i} ${n}${this.dot(c, k) ? '<em>❗</em>' : ''}</button>`).join('')}</div><div class="scroll cwbody" tabindex="0">${this.body(c)}</div></section>` : this.overview()}</div>`;
  }
  private dot(w: Worker, k: Tab) { return matters(this.g.s, w).some((m) => m.tab === k); }
  private top(w: Worker) {
    const s = this.g.s, n = moodOf(w), [f, m] = moodFace(n), lv = crewLv(w), max = lv >= CLV.max, from = crewNeed(lv), xp = max ? 1 : ((w.xp ?? 0) - from) / (crewNeed(lv + 1) - from), bar = (c: string, p: number, t: string) => `<div class="bar" style="--c:${c}"><i style="width:${p}%"></i><span>${t}</span></div>`;
    return `<header class="cwtop"><div><h3>${isBeast(w) ? `${icon(w)} ` : ''}${crewName(w.who)}${w.sp ? `<small>專長 ${JOBS[w.sp].icon}${JOBS[w.sp].name}</small>` : ''}${friend(w) ? '<small>🤍 知己</small>' : ''}${w.pact ? '<small>📜 契約中</small>' : ''}</h3><button class="${w.out ? 'on' : ''}" data-act="crewgo" data-v="${w.id}" ${w.trip || injured(s, w) ? 'disabled' : ''} title="同行 ${s.crew.filter((x) => x.out).length}/${OUT_MAX} 位">🤝 ${w.out ? '同行中（取消）' : '一起出門'}</button></div>
      <div class="cwbars">${bar('#b57f35', w.food, `飽足 ${Math.ceil(w.food)}`)}${bar('#b8609a', n, `${f} 心情 ${n}・${m}`)}${bar('#5f8fc8', xp * 100, `等級 ${lv}${max ? '（最高）' : ''}`)}</div>
      <small class="${w.food <= 0 || injured(s, w) ? 'no' : ''}">${tripState(s, w) ?? (w.food <= 0 ? '⚠ 太餓，停止工作' : `${JOBS[w.job].icon} ${JOBS[w.job].name}中`)}・🛏️ ${bedText(s, w)}</small></header>`;
  }
  private stage(w: Worker) {
    const s = this.g.s, t = this.talk, b = (k: string, n: string, cls = '', off = false) => `<button class="${cls}" data-act="cwtalk" data-v="${w.id}:${k}" ${off ? 'disabled' : ''}>${n}</button>`, head = `<strong style="--h:${isBeast(w) ? KIN[kinOf(w)!].color : 'var(--accent)'}">${crewName(w.who)}</strong>`;
    let box: string;
    if (w.trip) box = `<div class="cwsay shut"><p>${tripState(s, w)}</p></div>`;
    else if (!t.open) box = `<div class="cwsay shut" data-drop=""><p>${head}${esc(t.text)}</p><button data-act="cwopen">💬 說話</button></div>`;
    else {
      const m = matters(s, w), p = taleProg(s, w), dish = treats(s).slice(0, 8);
      const opts = t.mode === 'topic' ? topicAt(w, t.topic)!.r.map((r, i) => `<button data-act="cwreply" data-v="${w.id}:${i}">${r[0]}</button>`).join('') + b('back', '先不說', 'dim')
        : t.mode === 'gift' ? (w.treat === dayOf(s.time) ? '' : dish.map((id) => `<button data-act="crewtreat" data-v="${w.id}:${id}">${item(id).icon} ${item(id).name}</button>`).join('') || '<small>沒有料理，用廚房做一道</small>') + b('back', '返回', 'dim')
          : `${m.map((x) => `<button class="main" data-act="cwmatter" data-v="${w.id}:${x.k}:${x.tab}">❗ ${x.text}</button>`).join('')}${b('chat', '💬 聊天')}${b('how', '👂 近況')}${b('gift', '🎁 送禮')}<button class="gone" data-act="crewgo" data-v="${w.id}" ${injured(s, w) ? 'disabled' : ''}>🤝 ${w.out ? '取消同行' : '一起出門'}</button>${p && p.n < p.max ? b('tale', '📖 心事') : ''}${b('bye', '👋 道別', 'dim')}`;
      box = `<div class="cwsay" data-drop="">${head}<p id="cwtext" data-act="cwskip" data-full="${esc(t.text).replaceAll('"', '&quot;')}">${esc(t.text.slice(0, t.shown))}</p>${t.note ? `<small class="cwnote">${t.note}</small>` : ''}<div class="cwopts">${opts}</div></div>`;
    }
    return `<section class="cwstage"><div id="crew3d" data-drop="" class="${w.trip ? 'empty' : ''}" title="拖曳可以旋轉">${w.trip ? '<span>🎒</span>' : ''}</div>${box}</section>`;
  }
  private body(w: Worker): string { return { job: () => this.jobTab(w), gear: () => this.gearTab(w), grow: () => this.growTab(w), mood: () => this.moodTab(w), etc: () => this.etcTab(w) }[this.tab](); }
  private jobTab(w: Worker) {
    const s = this.g.s, k = kinOf(w), bring = w.bring?.length || injured(s, w);
    if (this.trips && !w.trip && !bring) return tripRow(s, w, true);
    return `${bring ? tripRow(s, w, false) : ''}<div class="cwjobs">${(Object.keys(JOBS) as Job[]).map((j) => `<button data-act="crewjob" data-v="${w.id}:${j}" class="${w.job === j ? 'on' : ''}" aria-pressed="${w.job === j}" ${w.trip ? 'disabled' : ''}><b>${JOBS[j].icon} ${JOBS[j].name}${w.sp === j ? ' ⭐' : ''}</b><small>${JOBS[j].desc}</small></button>`).join('')}${w.trip || bring ? '' : `<button data-act="tripopen" data-v="${w.id}"><b>🎒 派遣搜刮</b><small>外出幾小時，帶物資回來</small></button>`}</div>${k ? `<p class="note">${KIN[k].icon} ${KIN[k].home}</p>` : ''}${w.sp ? `<p class="note">⭐ 專長：做「${JOBS[w.sp].name}」時${w.sp === 'guard' ? '傷害 +50%' : '效果加倍'}</p>` : ''}`;
  }
  private gearText(st: Stack, i: number) { if (i !== RIGHT) return `防護 ${armorVal(st)}`; const x = weaponOf(st)!; return `傷害 ${num(x.dmg)}${x.pellets ? `×${x.pellets}` : ''}・射程 ${num(x.range)}${x.ammo ? `・${item(x.ammo).name}` : ''}`; }
  private gearTab(w: Worker) {
    if (away(w)) return '<p class="note">外出中，回來才能換裝。</p>';
    const s = this.g.s, g = gearOf(w), a = crewArm(w), u = this.g.defense.units.find((x) => x.w === w), at = this.slot, name = (i: number) => (i === RIGHT ? '武器' : EQUIP_NAME[EQUIP_ORDER[i]]), ammo = a?.ammo ? stores(s).reduce((n, x) => n + count(x.slots, a.ammo!), 0) : 0;
    const val = (st: Stack | null) => { if (!st) return 0; if (at !== RIGHT) return armorVal(st); const x = weaponOf(st)!; return x.dmg * (x.pellets ?? 1); }, base = val(g[at] ?? null), diff = (st: Stack) => { const d = num(val(st) - base); return d ? `<em class="${d > 0 ? 'ok' : 'no'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</em>` : '<em>＝</em>'; };
    const l = picks(s, at), now = g[at];
    return `<div class="cwgear">${CREW_SLOTS.map((i) => { const st = g[i]; return `<button class="cg ${at === i ? 'on' : ''}" data-act="cwslot" data-v="${i}" data-drop="${i}" title="${st ? gearName(st) : name(i)}" aria-label="${name(i)}：${st ? gearName(st) : '未配發'}">${st ? `${item(st.id).icon}${st.u ? `<i>+${st.u}</i>` : ''}` : ''}<small>${name(i)}</small></button>`; }).join('')}</div>
      <p class="note">${u?.rest && u.rest > 0 ? `倒地，${Math.ceil(u.rest)} 秒後恢復` : `血量 ${u ? `${Math.ceil(u.hp)}/` : ''}${crewHp(s, w)}`}・減傷 ${Math.round(crewGuard(w) * 100)}%・${a ? `傷害 ${num(a.dmg)}${a.pellets > 1 ? `×${a.pellets}` : ''}・射程 ${num(a.range)}・每 ${num(a.cd)} 秒${a.ammo ? `・箱子裡有${item(a.ammo).name} ${ammo}` : ''}` : `${kinOf(w) === 'fox' ? '使用自己的狐火，不需要彈藥' : '使用自備的弓，不需要箭'}・傷害 ${num(ownBow(w).dmg)}`}${w.job !== 'guard' && !w.out ? '。當守衛或一起出門時才會用到' : ''}</p>
      <h4>挑選${name(at)}</h4><div class="cwpick">${now ? `<div class="now"><span>${item(now.id).icon}</span><div>${gearName(now)}<small>${this.gearText(now, at)}・使用中</small></div><button data-act="geartake" data-v="${w.id}:${at}">收回</button></div>` : ''}${l.slice(0, 30).map((p) => `<div><span>${item(p.st.id).icon}</span><div>${gearName(p.st)} ${diff(p.st)}<small>${this.gearText(p.st, at)}・${p.from ? '儲物箱' : '背包'}</small></div><button data-act="geargive" data-v="${w.id}:${at}:${p.from}:${p.i}">配發</button></div>`).join('') || `<p class="note">背包與儲物箱裡沒有可以配發的${name(at)}（已鎖定的不會列出）。</p>`}</div>`;
  }
  private growTab(w: Worker) {
    const lv = crewLv(w), n = perkLeft(w), max = lv >= CLV.max, k = kinOf(w), d = k && KIN[k], art = artOf(w);
    return `<p class="note">等級 ${lv}${max ? '（最高）' : `・經驗 ${w.xp ?? 0}/${crewNeed(lv + 1)}`}。守衛或同行時打倒敵人得到經驗，每級傷害 +${CLV.dmg * 100}%、血量 +${CLV.hp}。</p>
      <h4>專精${n > 0 ? `<small class="ok">可以選 ${n} 項，選了不能更換</small>` : `<small>${CLV.perks.join('、')} 級各選一項</small>`}</h4><div class="cwperks">${PERK_IDS.map((p) => { const on = w.perk?.includes(p); return `<button class="${on ? 'on' : ''}" data-act="crewperk" data-v="${w.id}:${p}" ${on || n <= 0 || away(w) ? 'disabled' : ''}><b>${PERKS[p].icon} ${PERKS[p].name}${on ? ' ✓' : ''}</b><small>${PERKS[p].text}</small></button>`; }).join('')}</div>
      ${d ? `<h4>${d.icon} ${d.name}・${d.role}</h4><p class="note">${d.gift}<br>🏠 ${d.home}</p><h4>${d.art.icon} 招牌技：${d.art.name}${art ? '<small class="ok">已學會</small>' : `<small>${w.pact ? '契約還在，無法學習' : '聽完第一段故事後學會'}</small>`}</h4><p class="note">${d.art.text}</p>` : ''}`;
  }
  private moodTab(w: Worker) {
    const s = this.g.s, n = moodOf(w), i = w.tale ?? 0, t = taleOf(w), p = taleProg(s, w), out = away(w), dish = treats(s), fed = w.treat === dayOf(s.time);
    const talk = friend(w) ? '<p class="ok">🤍 知己：心情不會低落，工作 +25%、戰鬥傷害 +10%</p>' : p ? `<div class="job got"><b>💬 ${t!.title}</b><p>${t!.say}</p><small>${p.text} ${p.n}/${p.max}・謝禮：${item(t!.get[0]).icon} ${item(t!.get[0]).name}×${t!.get[1]}</small><button class="main" data-act="taleend" data-v="${w.id}" ${p.n >= p.max && !out ? '' : 'disabled'}>${p.n >= p.max ? '完成' : '進行中'}</button></div>`
      : w.pact ? `<p class="note">📜 契約還在：心情最高 ${PACT.mood}，也不會說起自己的故事。</p>` : taleReady(w) ? `<div class="job got"><small>${crewName(w.who)}好像有話想說</small><button class="main" data-act="talehear" data-v="${w.id}" ${out ? 'disabled' : ''}>💬 聽對方說</button></div>` : `<p class="note">再相處一陣子（${Math.min(TALE[i].hours, w.hours ?? 0)}/${TALE[i].hours} 小時，心情 ${TALE[i].mood} 以上）就會說起自己的故事。</p>`;
    return `<p class="note">${n >= MOOD.good ? `心情好：工作 +${MOOD.work * 100}%、戰鬥傷害 +${MOOD.fight * 100}%` : n < MOOD.low ? `心情低落：工作 −${MOOD.work * 100}%、戰鬥傷害 −${MOOD.fight * 100}%` : `心情到 ${MOOD.good} 就會更賣力`}</p><div class="cwwhy">${moodWhy(s, w, CREW_FOOD).map(([x, v]) => `<span class="${v > 0 ? 'ok' : 'no'}">${v > 0 ? '＋' : '－'} ${x}</span>`).join('')}</div>
      <h4>心事任務</h4>${talk}<h4>請吃料理<small>心情 +${MOOD.treat}，每人每天一次${chatted(s, w) ? '・今天聊過天了' : '・今天還沒聊天'}</small></h4><div class="cwopts">${out ? '<small>外出中</small>' : fed ? '<button disabled>今天請過了</button>' : dish.slice(0, 8).map((id) => `<button data-act="crewtreat" data-v="${w.id}:${id}">${item(id).icon} ${item(id).name}</button>`).join('') || '<button disabled>沒有料理，用廚房做一道</button>'}<button data-act="cwtalk" data-v="${w.id}:chat" ${out ? 'disabled' : ''}>💬 聊天</button></div>
      ${i ? `<details><summary>💬 聽過的故事 ${i}/${TALE.length}</summary>${talesFor(w.who).slice(0, i).map((x) => `<p><b>${x.title}</b>${x.say}</p><p class="ok">${x.end}</p>`).join('')}</details>` : ''}`;
  }
  private etcTab(w: Worker) {
    const s = this.g.s, beds = bedsIn(s), own = ownBed(s, w.id), beast = isBeast(w), ask = this.ask === `out${w.id}`;
    return `<h4>床位<small>${bedText(s, w)}</small></h4><div class="cwbeds">${beds.map((b) => { const me = b === own, o = bedOwner(s, b); return `<button class="${me ? 'on' : ''}" data-act="cwbed" data-v="${w.id}:${b.id}:${me ? '-' : 'x'}"><b>${bedNo(s, b)} 號床</b><small>${me ? '專屬，點一下改成公用' : o ? `${o}的床，選了會換過來` : '公用床'}</small></button>`; }).join('') || '<p class="note">避難所還沒有床，用建造（B）蓋一張。</p>'}</div>${bedOf(s, w) ? '' : `<p class="note">多蓋一張床，心情會更好。</p>`}
      ${w.pact ? `<h4>📜 契約</h4><p class="note">傷害 +${PACT.dmg * 100}%，心情最高 ${PACT.mood}，沒有故事與專屬技能。撕毀後不能改回。</p><button class="${this.ask === `free${w.id}` ? 'main' : ''}" data-act="pactfree" data-v="${w.id}">${this.ask === `free${w.id}` ? '確定撕毀契約？' : '撕毀契約，讓對方自由'}</button>` : ''}
      ${away(w) ? '' : `<div class="cwleave"><p class="note">${beast ? `如果${short(w)}想回去，可以打開裂縫送對方回異世界。` : `${short(w)}離開後，床位會空出來。`}身上的裝備會收回。</p><button class="${ask ? 'bad' : ''}" data-act="crewout" data-v="${w.id}">${beast ? (ask ? '確定送對方回去？' : '送回異世界') : ask ? '確定請離？' : '請離'}</button></div>`}`;
  }
  private overview() {
    const s = this.g.s, l = this.list, row = (w: Worker) => { const n = moodOf(w), busy = tripState(s, w); return `<div class="cwrow"><button class="who" data-act="cwsee" data-v="${w.id}">${this.pic(w)}<span><b>${short(w)}${w.out ? ' 🤝' : ''}${matters(s, w).length ? ' ❗' : ''}</b><small>等級 ${crewLv(w)}</small></span></button><div class="cwjb">${(Object.keys(JOBS) as Job[]).map((j) => `<button data-act="crewjob" data-v="${w.id}:${j}" class="${w.job === j ? 'on' : ''}" title="${JOBS[j].name}" aria-label="${short(w)}改做${JOBS[j].name}" aria-pressed="${w.job === j}" ${w.trip ? 'disabled' : ''}>${JOBS[j].icon}<small>${JOBS[j].name}</small></button>`).join('')}</div><span class="${w.food <= 20 ? 'no' : ''}">🍖 ${Math.ceil(w.food)}</span><span class="${n < MOOD.low ? 'no' : ''}">${moodFace(n)[0]} ${n}</span><small class="st ${w.food <= 0 || injured(s, w) ? 'no' : ''}">${busy ?? (w.food <= 0 ? '太餓，停止工作' : w.out ? '準備同行' : '在避難所')}</small></div>`; };
    return `<section class="cwover"><div class="row"><button data-act="cwguard" ${l.some((w) => w.job !== 'guard') ? '' : 'disabled'}>🏹 全員改守衛</button><button data-act="cwback" ${l.some((w) => w.was) ? '' : 'disabled'}>↩ 恢復原本工作</button><small>同行 ${s.crew.filter((x) => x.out).length}/${OUT_MAX} 位・成果與食物都使用避難所的儲物箱</small></div><div class="scroll">${l.map(row).join('') || '<p class="note">目前沒有同伴。到野外救援受困的倖存者，或升到「城」之後去友克鑫拍賣會，就能找到願意同住的人。</p>'}</div></section>`;
  }
  /** 視窗重畫之後：放回模型、捲動位置與逐字顯示 */
  mount(root: HTMLElement) {
    const nav = root.querySelector<HTMLElement>('.cwtabs'); if (nav) { const wide = nav.scrollWidth > nav.clientWidth; if (wide) nav.scrollLeft = this.strip; else nav.scrollTop = this.strip; const on = nav.querySelector<HTMLElement>('.on'); if (on) { const a = nav.getBoundingClientRect(), b = on.getBoundingClientRect(); if (b.left < a.left) nav.scrollLeft += b.left - a.left - 8; else if (b.right > a.right) nav.scrollLeft += b.right - a.right + 8; if (b.top < a.top) nav.scrollTop += b.top - a.top - 8; else if (b.bottom > a.bottom) nav.scrollTop += b.bottom - a.bottom + 8; } this.strip = wide ? nav.scrollLeft : nav.scrollTop; nav.onscroll = () => { this.strip = nav.scrollWidth > nav.clientWidth ? nav.scrollLeft : nav.scrollTop; }; }
    drawFaces(this.g.s.crew); for (const e of root.querySelectorAll<HTMLElement>('[data-face]')) if (!e.querySelector('img')) { const w = this.g.s.crew.find((x) => x.id === Number(e.dataset.face)), f = w && faceOf(w); if (f) e.innerHTML = `<img src="${f}" alt="">`; }
    const box = root.querySelector<HTMLElement>('#crew3d'), w = this.cur; if (box && w && !w.trip && !showCrew(box, this.g.s, w)) box.classList.add('empty');
    clearInterval(this.timer); this.timer = 0; const t = this.talk; if (!w || !t.open || t.shown >= t.text.length) return;
    this.timer = window.setInterval(() => { const p = document.getElementById('cwtext'); if (!p || t.shown >= t.text.length) { clearInterval(this.timer); this.timer = 0; return; } t.shown++; p.textContent = t.text.slice(0, t.shown); }, 34);
  }
}
