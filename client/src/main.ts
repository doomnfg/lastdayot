import { bedNear, openBed } from './beds.ts';
import { cardPage } from './adventure.ts';
import { guildModal, syncGuild } from './guild.ts';
import { claimMode, studyOwed } from '../../shared/modeprize.ts';
import { cartLock, EXPRESS, modeBest, MODES, modeSave } from '../../shared/modes.ts';
import type { ModeId } from '../../shared/modes.ts';
import { modePanel, modeResult } from './modes.ts';
import { openPhoto } from './photo.ts';
import { flushPosts, homesPage, visitBar } from './homes.ts';
import { addPlan } from './plans.ts';
import { visitSave } from '../../shared/homes.ts';
import type { HomeView } from '../../shared/homes.ts';
import { claimRush, rushSave } from '../../shared/rush.ts';
import { rushChoice, rushPanel, rushResult } from './rush.ts';
import { marketPage } from './market.ts';
import { actionOf, keyBar } from './binds.ts';
import { initTouch, touch } from './touch.ts';
import { initGamepad } from './gamepad.ts';
import { newSave, SAVE_SLOTS } from '../../shared/save.ts';
import { clock, dayOf, maxHp } from '../../shared/rules.ts';
import { generate } from '../../shared/worldgen.ts';
import { isMeek, ZONES } from '../../shared/zones.ts';
import type { ZoneId } from '../../shared/zones.ts';
import { sfx, unlockAudio } from './audio.ts';
/** 所有按鈕共用的輕敲聲；各功能自己的音效會疊在後面 */
addEventListener('click', (e) => { if ((e.target as Element | null)?.closest?.('button:not([data-snd]):not(:disabled)')) sfx.tick(); }, true);
import { Music } from './music.ts';
import { soundMenu } from './sound.ts';
import { manualPage } from './manual.ts';
import { CHANGELOG } from './changelog.ts';
import { Game } from './game.ts';
import { mesh, nodeGeo } from './models.ts';
import { Race } from './race.ts';
import { api, codes, ghosts, net, prefetch, raids, revive, SaveSync, rush, settle, unreachable, upload, weekly } from './net.ts';
import type { Clash } from './net.ts';
import { brief, dropKeep, readKeep, readMe, writeMe } from './keep.ts';
import type { Me } from './keep.ts';
import { codesPage } from './codes.ts';
import { bossPage } from './bosspage.ts';
import { reportPage, reportsPage } from './report.ts';
import { signPage } from './signpage.ts';
import { canSign, greet } from '../../shared/sign.ts';
import { outbox } from './bosslog.ts';
import { count1 } from '../../shared/codex.ts';
import { raidPanel, raidResult } from './raid.ts';
import { claimRaid, raidSave } from '../../shared/raid.ts';
import type { RaidStatus } from '../../shared/raid.ts';
import { besideRanks, rankBox } from './rank.ts';
import { codeKey, codeLock, GIFTS, redeem } from '../../shared/code.ts';
import type { Gift } from '../../shared/code.ts';
import { weeklyPanel, weeklyResult } from './weekly.ts';
import { claimTiers, trialSave, rushRule, weekOf, weekRule } from '../../shared/weekly.ts';
import type { SaveData } from '../../shared/save.ts';
import type { GhostRow, GhostRun } from '../../shared/ghost.ts';
import type { Board } from '../../shared/weekly.ts';
import { outfitOf } from '../../shared/look.ts';
import { nextLoop } from '../../shared/loop.ts';
import * as EV from '../../shared/events.ts';
import type { Session, Summary } from './net.ts';
import { $, closeModal, modal, UI } from './ui.ts';
import { View } from './view.ts';
import { TdGame } from './td.ts';
import { RogueGame } from './rogue.ts';
import * as RG from '../../shared/rogue.ts';
import { displayMenu } from './display.ts';
import { settingsMenu } from './settings.ts';
import { installButton } from './install.ts';
import { initTurn, turnButton, turnName, turnScreen } from './turn.ts';
import { Guide } from './guide.ts';
import { padMenu } from './padmenu.ts';
import * as TD from '../../shared/td.ts';
import { giveItem } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { DIFFICULTY, DIFFICULTY_IDS, difficultyOf } from '../../shared/difficulty.ts';
import { newPlot } from '../../shared/plot.ts';
import type { PlotId } from '../../shared/plot.ts';
import { pickPlot, plotCards } from './plot.ts';
import { facePanel } from './faceui.ts';
import type { LookState } from '../../shared/look.ts';
import { PART_NAME, PART_TIP, PARTS } from '../../shared/fight.ts';
import type { Difficulty } from '../../shared/difficulty.ts';

const view = new View($<HTMLCanvasElement>('view'));
const ui = new UI();
let game: Game | null = null;
let sync: SaveSync | null = null;
let menuOpen = false;
const VERSION = `版本 v${CHANGELOG[0].version}（${new Date(__BUILD_TIME__).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'short' })}${import.meta.env.DEV ? '・開發模式' : ''}）`;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 各版變化說明；back 為按下返回時要開的畫面 */
function releaseNotes(back: () => void, cls = '') {
  const list = CHANGELOG.map((r, i) => `<section><h3>v${r.version}　${r.title}${i ? '' : '<span class="now">目前版本</span>'}</h3><small>${r.date}</small><ul>${r.items.map((t) => `<li>${t}</li>`).join('')}</ul></section>`).join('');
  modal(`<div class="card notes"><h2>版本說明</h2><div class="list" tabindex="0">${list}</div><button class="main" id="notesback">返回</button></div>`, cls);
  $('notesback').onclick = back;
  $('notesback').focus();
}

// ---------- 標題與存檔選單 ----------
let google = false, who = 0;
/** 能否管理密語；本機版限從這台電腦開啟，真正的檢查在 Server */
let admin = false;
/** 正式站：以 Google 帳號登入 */
function signIn(err = '') {
  modal(`<div class="card"><h1>末日黎明</h1><p>搜刮、製作、築牆，撐過下一個夜晚。</p><button class="main" id="gsign">使用 Google 帳號登入</button><p class="note">只用來辨認是你，不會取得 email 與姓名。<a href="/privacy.html" target="_blank" rel="noopener">隱私權說明</a></p><p class="err" role="alert"></p><button class="teachbtn" id="manual" type="button">📖 新手教學<small>第一次玩？各種設施與玩法都在這裡</small></button><div class="foot"><small class="version">${VERSION}</small><button id="screen" type="button">系統設定</button><button id="notes" type="button">版本說明</button></div></div>`, 'title');
  document.querySelector('.err')!.textContent = err;
  besideRanks($('modal'));
  installButton(document.querySelector('.foot')!, () => signIn()); turnButton(document.querySelector('.foot')!, () => signIn());
  $('gsign').onclick = () => { location.href = '/api/auth/google'; };
  $('screen').onclick = () => settingsMenu(view, () => signIn());
  $('notes').onclick = () => releaseNotes(() => signIn(), 'title'); $('manual').onclick = () => manualPage(() => signIn(), 'title');
}
/** 第一次登入時取暱稱，之後可以更改 */
function nickname(old: string, back?: () => void) {
  const m = modal(`<div class="card"><h2>${back ? '更改暱稱' : '取一個暱稱'}</h2><p>會顯示在每週挑戰的排行榜，請不要使用真實姓名。</p><form><label for="name">暱稱</label><input id="name" maxlength="16" autocomplete="off" required><button class="main">確定</button><p class="err" role="alert"></p></form>${back ? '<button id="no">返回</button>' : ''}</div>`, 'title');
  const input = $<HTMLInputElement>('name');
  input.value = old; input.focus();
  if (back) $('no').onclick = back;
  m.querySelector('form')!.onsubmit = async (e) => {
    e.preventDefault(); unlockAudio();
    try { await slots(await api.rename(input.value)); } catch (err) { const el = m.querySelector('.err'); if (el) el.textContent = msg(err); }
  };
}
function eraseAccount(p: { id: number; name: string }) {
  modal('<div class="card"><h2>刪除帳號？</h2><p>帳號、所有存檔、備份與排行榜成績都會永久刪除，無法復原。</p><div class="row"><button class="danger" id="yes">永久刪除</button><button id="no">取消</button></div><p class="err" role="alert"></p></div>', 'title');
  $('no').onclick = () => void slots(p).catch(() => login());
  $('yes').onclick = async () => { try { await api.erase(); for (let i = 1; i <= SAVE_SLOTS; i++) dropKeep(p.id, i); writeMe(null); signIn('帳號已刪除'); } catch (e) { document.querySelector('.err')!.textContent = msg(e); } };
}
/** 依 Server 的登入方式決定第一個畫面 */
async function boot() {
  const why = new URLSearchParams(location.search).get('login');
  if (why) history.replaceState(null, '', '/');
  let s: Session;
  const me = readMe(), can = !!me && localSlots(me).length > 0;
  let left = false;
  // 網路很慢時不用乾等
  const slow = can ? setTimeout(() => { modal('<div class="card"><h2>連線中…</h2><p>網路比較慢，可以先用這台裝置上的存檔遊玩。</p><button class="main" id="gooff">離線遊玩</button></div>', 'title'); $('gooff').onclick = () => { left = true; away(me!); }; }, 2500) : 0;
  try { s = await api.session(); } catch (e) {
    clearTimeout(slow); if (left) return;
    if (can && unreachable(e)) return away(me!);
    google = !!me?.google; login(); const el = document.querySelector('.err'); if (el) el.textContent = msg(e); return;
  }
  clearTimeout(slow); if (left) return;
  google = s.mode === 'google'; admin = google ? s.me?.admin === 1 : ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (!google) return login();
  SaveSync.gap = 30_000;
  if (!s.me) return signIn(why === 'full' ? '玩家名額已滿，暫時無法建立新帳號' : why ? 'Google 登入沒有完成，請再試一次' : '');
  if (!s.me.name) return nickname('');
  try { await slots(s.me as { id: number; name: string }); } catch (e) { if (can && me!.id === s.me.id && unreachable(e)) away(me!); else signIn(msg(e)); }
}
// ---------- 離線遊玩 ----------
const localSlots = (p: { id: number }) => Array.from({ length: SAVE_SLOTS }, (_, i) => ({ slot: i + 1, k: readKeep(p.id, i + 1) })).filter((x) => x.k);
const progress = (d: SaveData) => `第 ${dayOf(d.time)} 天 ${clock(d.time)}・等級 ${d.player.level}`;
const when = (t: number) => (t ? new Date(t).toLocaleString('zh-TW') : '時間不明');
/** 連不上 Server：列出這台裝置上的存檔 */
function away(p: Me) {
  google = p.google; if (google) SaveSync.gap = 30_000;
  const back = () => away(p), m = modal(`<div class="card"><h2>📴 離線遊玩</h2><p>目前連不上網路。可以用這台裝置上的存檔繼續玩，恢復連線後會自動上傳。</p><div class="stack" id="slots"></div><p class="note">排行榜、每週挑戰、首領連戰、世界首領、玩家市集與參觀朋友需要連線。上傳之前請不要清除瀏覽器資料。</p><p class="err" role="alert"></p><div class="row"><button id="online">重新連線</button></div><button class="teachbtn" id="manual" type="button">📖 新手教學</button><p class="foot"><span>${VERSION}</span> <button id="screen">系統設定</button> <button id="notes">版本說明</button></p></div>`, 'title');
  $('screen').onclick = () => settingsMenu(view, back); $('notes').onclick = () => releaseNotes(back, 'title'); $('manual').onclick = () => manualPage(back, 'title');
  const again = () => { if (m.contains(here)) void boot(); }, here = $('slots');
  $('online').onclick = () => { ($('online') as HTMLButtonElement).disabled = true; again(); };
  addEventListener('online', again, { once: true });
  for (const { slot, k } of localSlots(p)) {
    const row = document.createElement('div'), info = document.createElement('div'), sm = document.createElement('small'), b = document.createElement('button');
    row.className = 'saveslot'; info.textContent = progress(k!.data); sm.textContent = `欄位 ${slot}・${ZONES[k!.data.player.zone].name}・${when(k!.at)}${k!.dirty ? '・尚未上傳' : ''}`;
    b.className = 'main'; b.textContent = '繼續';
    b.onclick = async () => { b.disabled = true; unlockAudio(); try { await start(p.id, slot, false); } catch (e) { m.querySelector('.err')!.textContent = msg(e); } b.disabled = false; };
    info.append(sm); row.append(info, b); here.append(row);
  }
}
/** 兩邊的進度不同：並排顯示，由玩家選；沒選的那份留在備份 */
function clashPage(p: number, slot: number, c: Clash): Promise<void> {
  return new Promise((done) => {
    const card = (id: string, name: string, d: SaveData, t: number) => `<div class="clash"><h3>${name}</h3><b>第 ${dayOf(d.time)} 天 ${clock(d.time)}</b><ul><li>等級 ${d.player.level}</li><li>${ZONES[d.player.zone].name}</li><li>擊殺 ${d.stats.kills}</li><li>存檔時間<br>${when(t)}</li></ul><button class="main" id="${id}">用這份</button></div>`;
    const m = modal(`<div class="card wide"><h2>兩邊的進度不一樣</h2><p>這台裝置有還沒上傳的進度，但同一份存檔已經在其他地方玩過了。請選要繼續的那一份，另一份會放進「備份」，之後可以還原。</p><div class="clashes">${card('ckeep', '📱 這台裝置', c.keep.data, c.keep.at)}${card('cserver', '☁️ 其他裝置', c.server.data, c.server.updatedAt ?? 0)}</div><p class="err" role="alert"></p></div>`, 'title');
    const pick = (w: 'device' | 'server') => async () => {
      const l = m.querySelectorAll('button'); l.forEach((b) => { b.disabled = true; });
      try { await settle(p, slot, c, w); done(); } catch (e) { m.querySelector('.err')!.textContent = `${msg(e)}，請再試一次`; l.forEach((b) => { b.disabled = false; }); }
    };
    $('ckeep').onclick = pick('device'); $('cserver').onclick = pick('server');
  });
}
function login(typed?: string) {
  if (google) return signIn();
  const m = modal(`<div class="card"><h1>末日黎明</h1><p>搜刮、製作、築牆，撐過下一個夜晚。</p><form><label for="name">暱稱</label><input id="name" maxlength="16" autocomplete="off" required><button class="main">進入</button><p class="err" role="alert"></p></form><button class="teachbtn" id="manual" type="button">📖 新手教學<small>第一次玩？各種設施與玩法都在這裡</small></button><div class="foot"><small class="version">${VERSION}</small><button id="screen" type="button">系統設定</button><button id="notes">版本說明</button></div></div>`, 'title');
  besideRanks(m);
  const input = $<HTMLInputElement>('name');
  installButton(m.querySelector('.foot')!, () => login(input.value)); turnButton(m.querySelector('.foot')!, () => login(input.value));
  input.value = typeof typed === 'string' ? typed : localStorage.getItem('lastdawn:name') ?? '';
  $('screen').onclick = () => { const keep = input.value; settingsMenu(view, () => login(keep)); };
  $('notes').onclick = () => { const keep = input.value; releaseNotes(() => login(keep), 'title'); };
  $('manual').onclick = () => { const keep = input.value; manualPage(() => login(keep), 'title'); };
  if (!touch.on) input.focus(); // 觸控時不主動叫出螢幕鍵盤
  m.querySelector('form')!.onsubmit = async (e) => {
    e.preventDefault();
    unlockAudio();
    try {
      const p = await api.login(input.value);
      localStorage.setItem('lastdawn:name', p.name);
      await slots(p);
    } catch (err) { const el = m.querySelector('.err'); if (el) el.textContent = msg(err); }
  };
}
/** 目前登入的暱稱，照片署名用 */
let myName = '';
async function slots(p: { id: number; name: string }) {
  myName = p.name;
  let list = await api.list(p.id);
  writeMe({ id: p.id, name: p.name, google });
  if (await upload(p.id, list)) list = await api.list(p.id);
  void prefetch(p.id, list);
  const m = modal(`<div class="card"><h2></h2><div class="stack" id="slots"></div><p class="err" role="alert"></p><div class="row">${google ? '<button id="rename">更改暱稱</button><button id="back">登出</button><button id="erase">刪除帳號</button>' : '<button id="back">更換暱稱</button>'}${admin ? '<button id="codes">🗝️ 密語管理</button><button id="bosses">📊 首領分析</button><button id="bugs">📮 玩家回報</button>' : ''}</div><button class="teachbtn" id="manual" type="button">📖 新手教學<small>第一次玩？各種設施與玩法都在這裡</small></button><div class="foot"><small class="version">${VERSION}</small><button id="screen" type="button">系統設定</button><button id="notes" type="button">版本說明</button></div></div>`, 'title');
  const again = () => void slots(p).catch(() => login());
  $('screen').onclick = () => settingsMenu(view, again); $('notes').onclick = () => releaseNotes(again, 'title'); $('manual').onclick = () => manualPage(again, 'title');
  besideRanks(m);
  if (admin) { $('bugs').onclick = () => void reportsPage(again); $('codes').onclick = () => void codesPage(() => void slots(p).catch(() => login())); $('bosses').onclick = () => void bossPage(() => void slots(p).catch(() => login())); }
  m.querySelector('h2')!.textContent = `${p.name} 的存檔`;
  const fail = (e: unknown) => { m.querySelector('.err')!.textContent = msg(e); };
  $('back').onclick = async () => { try { if (google) await api.logout(); for (const { slot, k } of localSlots(p)) if (!k!.dirty) dropKeep(p.id, slot); writeMe(null); login(); } catch (e) { fail(e); } };
  if (google) { $('rename').onclick = () => nickname(p.name, () => void slots(p).catch(() => login())); $('erase').onclick = () => eraseAccount(p); }
  const btn = (text: string, fn: () => Promise<void> | void, cls = '') => {
    const b = document.createElement('button');
    b.textContent = text; b.className = cls;
    b.onclick = async () => { b.disabled = true; try { await fn(); } catch (e) { fail(e); } b.disabled = false; };
    return b;
  };
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const s = list.find((x: Summary) => x.slot === i), row = document.createElement('div'), acts = document.createElement('div');
    row.className = 'saveslot'; acts.className = 'row';
    const info = document.createElement('div');
    info.textContent = s ? `第 ${dayOf(s.time)} 天・等級 ${s.level}` : `欄位 ${i}：空`;
    if (s) {
      const sm = document.createElement('small');
      sm.textContent = `${ZONES[s.zone as ZoneId].name}・擊殺 ${s.kills}・${new Date(s.updatedAt).toLocaleString('zh-TW')}`;
      const k = readKeep(p.id, i); if (k?.dirty && !brief(k)) sm.append(document.createElement('br'), '⚠️ 這台裝置有不同的進度，開啟時可以選擇');
      info.append(sm);
      acts.append(btn('繼續', () => start(p.id, i, false), 'main'), btn('備份', () => backups(p, i)), btn('刪除', () => confirmDelete(p, i), 'danger'));
    } else {
      const k = readKeep(p.id, i);
      if (k?.dirty) {
        const sm = document.createElement('small'); sm.textContent = `Server 上的存檔已刪除，這台裝置還有：${progress(k.data)}`; info.append(sm);
        acts.append(btn('恢復', async () => { await revive(p.id, i, k); await slots(p); }));
      } else if (k) dropKeep(p.id, i);
      acts.append(btn('新遊戲', () => newGame(p, i), 'main'));
    }
    row.append(info, acts);
    $('slots').append(row);
  }
}
/** 難度卡片；新遊戲 與暫停選單共用 */
const diffCards = (now: Difficulty) => `<div class="diffcards">${DIFFICULTY_IDS.map((id) => { const d = DIFFICULTY[id]; return `<button data-diff="${id}" class="${id === now ? 'on' : ''}"><b>${d.icon} ${d.name}</b><small>${d.text}</small></button>`; }).join('')}</div>`;
function pickDiff(m: HTMLElement, set: (d: Difficulty) => void) {
  m.querySelectorAll<HTMLElement>('[data-diff]').forEach((b) => { b.onclick = () => { m.querySelectorAll('[data-diff]').forEach((o) => o.classList.toggle('on', o === b)); set(b.dataset.diff as Difficulty); }; });
}
function newGame(p: { id: number; name: string }, slot: number) {
  let diff: Difficulty = 'normal', plot: PlotId | null = null, look: LookState = { dye: {} };
  const back = () => void slots(p).catch(() => login());
  const first = () => {
    const m = modal(`<div class="card wide"><h2>選擇難度</h2>${diffCards(diff)}<p>之後可以在暫停選單隨時更改。</p><div class="row"><button class="main" id="next">下一步</button><button id="no">返回</button></div></div>`, 'title');
    pickDiff(m, (d) => { diff = d; });
    $('no').onclick = back; $('next').onclick = second;
  };
  const second = () => {
    const m = modal(`<div class="card wide"><h2>選擇主線與世界</h2>${plotCards(plot)}<p>主線決定你身處的世界，途中的抉擇決定結局。完成後可以在同一個存檔換另一條主線，世界也會跟著改變。</p><p class="err" role="alert"></p><div class="row"><button class="main" id="yes" ${plot ? '' : 'disabled'}>下一步</button><button id="no">返回</button></div></div>`, 'title');
    const yes = $('yes') as HTMLButtonElement;
    pickPlot(m, (id) => { plot = id; yes.disabled = false; });
    $('no').onclick = first;
    yes.onclick = third;
  };
  const third = () => facePanel(look, { title: '設定長相', ok: '開始遊戲', cls: 'title', back: (l) => { look = l; second(); },
    done: async (l) => { look = l; await start(p.id, slot, true, diff, plot!, l); ui.openPlot(); } });
  first();
}
function diffMenu() {
  const g = game!, m = modal(`<div class="card wide"><h2>難度</h2>${diffCards(g.s.diff ?? 'normal')}<p>更改後，新出現的敵人才會套用新的強度；換區域後全部生效。</p><div class="row"><button class="main" id="dfok">返回</button></div></div>`);
  pickDiff(m, (d) => { g.s.diff = d; sync!.save(g.s); });
  $('dfok').onclick = menu;
}
function confirmDelete(p: { id: number; name: string }, slot: number) {
  modal(`<div class="card"><h2>刪除欄位 ${slot}？</h2><p>這個存檔與它的所有備份都會永久刪除。</p><div class="row"><button class="danger" id="yes">永久刪除</button><button id="no">取消</button></div><p class="err"></p></div>`, 'title');
  $('no').onclick = () => void slots(p).catch(() => login());
  $('yes').onclick = async () => { try { await api.remove(p.id, slot); await slots(p); } catch (e) { document.querySelector('.err')!.textContent = msg(e); } };
}
async function backups(p: { id: number; name: string }, slot: number) {
  const list = await api.backups(p.id, slot);
  modal(`<div class="card"><h2>欄位 ${slot} 的備份</h2><p>${list.length ? '還原前會先備份目前進度。' : '還沒有備份。遊玩時每 5 分鐘會自動保留一份，最多 5 份。'}</p><div class="stack" id="bk"></div><p class="err"></p><button id="no">返回</button></div>`, 'title');
  $('no').onclick = () => void slots(p).catch(() => login());
  for (const b of list) {
    const row = document.createElement('div'), btn = document.createElement('button');
    row.className = 'saveslot';
    row.append(`第 ${dayOf(b.time)} 天 ${clock(b.time)}・等級 ${b.level}（${new Date(b.createdAt).toLocaleString('zh-TW')}）`);
    btn.textContent = '還原';
    btn.onclick = async () => { try { await api.restore(p.id, slot, b.id); await slots(p); } catch (e) { document.querySelector('.err')!.textContent = msg(e); } };
    row.append(btn);
    $('bk').append(row);
  }
}

// ---------- 遊戲 ----------
/** 切換目前操作的遊戲 */
function use(g: Game) { focusView(); game = g; ui.g = g; ui.dirty(); if (import.meta.env.DEV) Object.assign(window, { __game: g, __ui: ui }); }
async function start(player: number, slot: number, fresh: boolean, diff?: Difficulty, plot?: PlotId, look?: LookState) {
  who = player; outbox.player = player; void outbox.flush();
  const sy = new SaveSync(player, slot);
  let data = newSave(), note: string | undefined;
  if (diff) data.diff = diff;
  if (plot) data.plot = newPlot(plot);
  if (look) data.look = look;
  if (fresh) data.guide = 0;
  if (fresh) await sy.create(data); else {
    const r = await sy.load();
    if (r.clash) { await clashPage(player, slot, r.clash); return start(player, slot, false); }
    ({ data, note } = r);
  }
  sync = sy;
  use(new Game(data, view, ui)); ui.casino.refund(); ui.playerName = myName;
  ui.onTd = startTd;
  ui.onSave = () => { if (!real) sync?.save(game!.s); };
  ui.onLoop = async () => { const next = nextLoop(game!.s); await sy.replace(game!.s, next); game!.leave(); use(new Game(next, view, ui)); closeModal(); ui.closePlot(); ui.toast(`輪迴 ${next.loop} 開始了。這一次，你記得更多。`, 'good'); ui.openPlot(); };
  ui.onWeekly = () => void openWeekly(player);
  ui.onRaid = () => void openRaid(player);
  ui.onRush = () => void openRush(player);
  ui.onRogue = openRogue; ui.onMode = openMode;
  ui.onMarket = () => {
    const g = game!;
    if (g.s.week !== undefined) return;
    g.keys.clear(); g.paused = true;
    void marketPage(g, player, () => ui.save(), () => { closeModal(); g.paused = false; });
  };
  ui.onGuild = () => { const g = game!; if (g.s.week !== undefined || real) return; g.keys.clear(); g.paused = true; void guildModal(g, player, () => ui.save(), () => { closeModal(); g.paused = false; }); };
  ui.onPosts = () => { const g = game!; if (!real && g.s.posts?.length) void flushPosts(g.s, player, () => { if (game === g) ui.save(); }); };
  ui.onHomes = () => {
    const g = game!;
    if (g.s.week !== undefined || real) return;
    g.keys.clear(); g.paused = true;
    void homesPage(g, player, () => ui.save(), () => trialLock(g), (v) => visitHome(g, player, v), () => { closeModal(); g.paused = false; });
  };
  let cut = net.off;
  sy.onStatus = (s, m) => {
    ui.sync(s);
    if (s === 'offline') cut = true; else if (s === 'saved' && cut) { cut = false; ui.toast('已恢復連線，進度上傳完成', 'good'); }
    if (s === 'error') ui.toast(`存檔失敗：${m}`, 'bad');
    if (s === 'expired') {
      game!.paused = true;
      modal('<div class="card"><h2>登入已過期</h2><p>進度已保留在這個瀏覽器。重新登入並開啟同一份存檔，就會接續目前的進度。</p><button class="main" id="reload">重新登入</button></div>');
      $('reload').onclick = () => location.reload();
    }
    if (s === 'conflict') {
      game!.paused = true;
      modal(`<div class="card"><h2>這份存檔已在別處更新</h2><p>可能是另一個分頁或裝置正在使用同一份存檔。為避免覆蓋進度，這裡已停止存檔。重新開啟這份存檔時，可以選要用哪一份。</p><button class="main" id="reload">重新載入</button></div>`);
      $('reload').onclick = () => location.reload();
    }
  };
  closeModal();
  $('hud').hidden = false;
  greet(game!.s, Date.now());
  if (!fresh && (game!.s.sign!.away || canSign(game!.s, Date.now()))) { game!.paused = true; menuOpen = true; signPage(game!, () => ui.save(), closeMenu); }
  $('bedbtn').onclick = () => { const b = bedNear(game!); if (b && !game!.paused) openBed(ui, b); };
  $('buildbtn').onclick = () => { if (!game!.paused) ui.toggleBuild(); };
  $('autobtn').onclick = (e) => { if (game!.paused) return; if ((e.target as HTMLElement).closest('[data-set]')) command('KeyY'); else game!.auto.toggle(); };
  $('track').onclick = (e) => { const act = (e.target as HTMLElement).closest<HTMLElement>('[data-trk]')?.dataset.trk; if (act && !game!.paused) ui.openTrack(act); };
  $('goal').onclick = (e) => { if (game!.paused) return; game!.keys.clear(); if ((e.target as HTMLElement).closest('.plothud') || game!.s.week !== undefined || game!.s.mode) ui.openPlot(); else ui.openGoals(); };
  $('codexbtn').onclick = () => { if (!game!.paused) { game!.keys.clear(); ui.openCodex(); } };
  $('jobbtn').onclick = () => { if (!game!.paused) { game!.keys.clear(); if (game!.s.mentor?.owe?.length) ui.openLesson(); else if (game!.s.modes?.owe?.length) ui.openStudy(); else if (game!.s.job) ui.openSkills('job'); else ui.openJob(); } };
  $('talentbtn').onclick = () => { if (!game!.paused) { game!.keys.clear(); ui.openTalent(); } };
  $('skillbtn').onclick = () => { if (!game!.paused) ui.openSkills(); };
  if (note) ui.toast(note);
  sy.save(game!.s);
  if (game!.s.guild && !net.off) { const g = game!; void syncGuild(g, player, () => { if (mine() === g) sync?.save(g.s); }).catch(() => { /* 下次開啟公會時再送 */ }); }
}
// ---------- 參觀避難所 ----------
function visitHome(g: Game, player: number, v: HomeView) {
  sync?.save(g.s); real = g; closeModal(); ui.closePanel();
  const t = new Game(visitSave(newSave(), v), view, ui), save = () => sync?.save(g.s);
  const leave = () => { if (game !== t) return; bar.remove(); menuOpen = false; ui.closePanel(); t.leave(); real = null; use(g); g.load(); closeModal(); g.paused = false; ui.save(); };
  const bar = visitBar(v, player, g, () => { save(); }, () => { const e = addPlan(g, v.name, v.list); if (!e) save(); return e; }, leave);
  Object.assign(window, { __visit: t });
  t.trial.end = leave; ui.onLeaveVisit = leave; use(t); $('hud').append(bar);
  ui.toast(`歡迎來到${v.name}的避難所`, 'good');
}
// ---------- 每週挑戰 ----------
/** 挑戰期間暫停的本人角色；存檔一律以它為準 */
let real: Game | null = null;
const mine = () => real ?? game!;
const trialLock = (g: Game) => (g.p.zone !== 'home' ? '回到避難所才能開始挑戰' : EV.hordeTonight(g.s) ? '屍潮將至，現在不能離開' : g.enemies.some((e) => e.mode !== 'idle' && !isMeek(e.t)) ? '附近有敵人，現在不能離開' : null);
async function openWeekly(player: number) {
  const g = game!;
  if (g.s.week !== undefined) return;
  g.keys.clear(); g.paused = true;
  const close = () => { closeModal(); g.paused = false; };
  let board: Board, rows: GhostRow[];
  modal('<div class="card"><p>讀取排行榜…</p></div>');
  try { [board, rows] = await Promise.all([weekly.board(player), ghosts.list(player).catch(() => [])]); } catch (e) { close(); ui.toast(`無法讀取每週挑戰：${msg(e)}`, 'bad'); return; }
  weeklyPanel(g.s, board, trialLock(g), rows, player, async (id) => {
    let rival: GhostRun | null = null;
    if (id) { modal('<div class="card"><p>讀取幽靈的走法…</p></div>'); rival = await ghosts.get(player, id).catch(() => null); if (!rival) ui.toast('讀不到幽靈的紀錄，這次單獨挑戰', 'bad'); }
    sync?.save(g.s); real = g; closeModal();
    const t = new Game(trialSave(board.week), view, ui);
    t.p.hp = maxHp(t.s); t.trial.end = () => void endWeekly(player, board.week);
    t.race = new Race(t, rival); use(t); t.enterFloor(1, 'up', true); ui.toast(`本週規則：${weekRule(board.week).text}`);
  }, close);
}
/** 送出成績並回到本人角色；送不出去時可以重試 */
async function endWeekly(player: number, week: number) {
  const t = game!, depth = t.s.maze.best, sec = Math.round(t.trial.at);
  t.paused = true; menuOpen = false;
  modal('<div class="card"><p>送出成績…</p></div>');
  let board: Board | null = null, err = '', prize: [ItemId, number][] = [];
  try { board = await weekly.score(player, week, depth, sec); if (t.race?.trace.f.length) void ghosts.send(player, week, depth, sec, t.race.trace).catch(() => { /* 幽靈只是附加功能，不影響成績 */ }); prize = claimTiers({ weekly: real!.s.weekly } as SaveData, week, depth); /* 先預覽，返回時才真正領取 */ } catch (e) { err = `成績送出失敗：${msg(e)}`; }
  weeklyResult(depth, sec, board, prize, err, () => void endWeekly(player, week), () => {
    const g = real!;
    t.leave(); real = null; use(g); g.load(); closeModal(); g.paused = false;
    if (board) for (const [id, n] of claimTiers(g.s, week, depth)) g.give(id, n);
    ui.save();
  });
}
// ---------- 首領連戰 ----------
async function openRush(player: number) {
  const g = game!;
  if (g.s.week !== undefined) return;
  g.keys.clear(); g.paused = true;
  const close = () => { closeModal(); g.paused = false; };
  let board: Board;
  modal('<div class="card"><p>讀取排行榜…</p></div>');
  try { board = await rush.board(player); } catch (e) { close(); ui.toast(`無法讀取首領連戰：${msg(e)}`, 'bad'); return; }
  rushPanel(g.s, board, trialLock(g), () => {
    sync?.save(g.s); real = g; closeModal();
    const t = new Game(rushSave(board.week), view, ui);
    t.trial.end = () => void endRush(player, board.week);
    t.rushClear = () => rushChoice(t.rush!.i, Math.round(t.trial.at), () => { banked = bankRush(t, player, board.week); closeModal(); t.rushOn(); }, () => t.trial.end());
    use(t); t.startRush(); ui.toast(`本週規則：${rushRule(board.week).text}`);
  }, close);
}
/** 繼續無限挑戰前先保住目前的成績與獎勵，關掉網頁也不會失去；背包放不下時留到結算再給 */
let banked: Promise<void> = Promise.resolve();
async function bankRush(t: Game, player: number, week: number) {
  const kills = t.rush!.i, sec = Math.round(t.trial.at), s = real!.s;
  try { await rush.score(player, week, kills, sec); } catch (e) { ui.toast(`成績尚未送出，結算時會再送一次：${msg(e)}`, 'bad'); return; }
  const c = structuredClone(s);
  if (claimRush(c, week, kills).some(([id, n]) => giveItem(c, id, n))) return;
  const got = claimRush(s, week, kills); if (!got.length) return;
  for (const [id, n] of got) giveItem(s, id, n);
  sync?.save(s); ui.toast(`獎勵已放進你的背包：${got.map(([id, n]) => `${item(id).name}×${n}`).join('、')}`, 'good');
}
async function endRush(player: number, week: number) {
  const t = game!, kills = t.rush!.i, sec = Math.round(t.trial.at);
  t.paused = true; menuOpen = false;
  modal('<div class="card"><p>送出成績…</p></div>');
  await banked;
  let board: Board | null = null, err = '', prize: [ItemId, number][] = [];
  try { board = kills ? await rush.score(player, week, kills, sec) : await rush.board(player); prize = claimRush({ rushed: real!.s.rushed }, week, kills); } catch (e) { err = `成績送出失敗：${msg(e)}`; }
  rushResult(kills, sec, board, prize, err, () => void endRush(player, week), () => {
    const g = real!;
    t.leave(); real = null; use(g); g.load(); closeModal(); g.paused = false;
    if (board) for (const [id, n] of claimRush(g.s, week, kills)) g.give(id, n);
    ui.save();
  });
}
// ---------- 守住火種與末日列車 ----------
function openMode(id: ModeId) {
  const g = game!, week = weekOf(Date.now());
  if (g.s.week !== undefined || real) return;
  g.keys.clear(); g.paused = true;
  modePanel(id, g.s, week, (id === 'cart' ? cartLock(g.s) : null) ?? trialLock(g), () => {
    sync?.save(g.s); real = g; closeModal();
    const t = new Game(modeSave(id, week), view, ui); t.trial.end = () => endMode(id, week); use(t);
    ui.toast(MODES[id].tips[0]);
  }, () => { closeModal(); g.paused = false; }, { save: () => { g.dress(); ui.save(); }, study: () => { closeModal(); g.paused = false; ui.openStudy(); } });
}
function endMode(id: ModeId, week: number) {
  const t = game!, g = real!, score = id === 'flame' ? t.flame.nights : t[id].score, sec = Math.round(t.trial.at), old = modeBest(g.s, id);
  t.paused = true; menuOpen = false; ui.closePanel();
  const why = t.p.hp <= 0 ? '你倒下了。' : id === 'cart' ? (t.cart.hp <= 0 ? '礦車撞散了。' : '你決定在這裡結束。') : id === 'flame' ? (t.flame.fuel <= 0 ? '營火熄滅了。' : '你決定在這裡結束。') : t.express.hp <= 0 ? '車頭被拆毀了。' : score > EXPRESS.far ? '遠荒的盡頭，太陽升起來了。' : score > EXPRESS.stops ? '末班車已經抵達終點。' : '你決定在這裡下車。';
  // 先記下成績再顯示，關掉網頁也不會失去；背包放不下的會掉在避難所
  const had = studyOwed(g.s).length, prize = claimMode(g.s, week, id, score), study = studyOwed(g.s).slice(had);
  if (score) count1(g.s, id, score);
  for (const [k, n] of prize) g.give(k, n);
  sync?.save(g.s);
  modeResult(id, score, sec, why, score > old, prize, study, () => { t.leave(); real = null; use(g); g.load(); closeModal(); g.paused = false; g.checkCodex(); ui.save(); if (study.length) ui.openStudy(); });
}
// ---------- 世界首領 ----------
async function openRaid(player: number) {
  const g = game!;
  if (g.s.week !== undefined) return;
  g.keys.clear(); g.paused = true;
  const close = () => { closeModal(); g.paused = false; };
  let st: RaidStatus;
  modal('<div class="card"><p>讀取世界首領…</p></div>');
  try { st = await raids.status(player); } catch (e) { close(); ui.toast(`無法讀取世界首領：${msg(e)}`, 'bad'); return; }
  const show = (note = '') => raidPanel(g.s, st, trialLock(g), { close, start: () => {
    sync?.save(g.s); real = g; closeModal();
    const t = new Game(raidSave(g.s, st.week), view, ui), run = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
    t.trial.end = () => void endRaid(player, st.week, run);
    use(t); t.startRaid(st.hp, st.hp - st.total);
  }, claim: () => {
    const got = claimRaid(g.s, st);
    for (const [id, n] of got.items) g.give(id, n);
    sfx.level(); ui.save(); show('獎勵已放進背包，放不下的會掉在腳邊。');
  } }, note);
  show();
}
/** 送出這一場的傷害；同一場重送不會重複計算 */
async function endRaid(player: number, week: number, run: string) {
  const t = game!, dmg = t.raidHit.dmg;
  t.paused = true; menuOpen = false;
  modal('<div class="card"><p>送出傷害…</p></div>');
  let st: RaidStatus | null = null, err = '';
  try { st = await raids.hit(player, week, dmg, run); } catch (e) { err = `傷害送出失敗：${msg(e)}`; }
  raidResult(dmg, st, err, () => void endRaid(player, week, run), () => {
    const g = real!;
    t.leave(); real = null; use(g); g.load(); closeModal(); g.paused = false; ui.save();
    if (st) void openRaid(player);
  });
}
// ---------- 特殊地圖：防衛戰 ----------
let td: TdGame | RogueGame | null = null;
function startTd(diff: TD.Diff, map: TD.MapId, travel = true) {
  const g = game!;
  if (travel) { const err = g.tdTravel(); if (err) { ui.toast(err, 'bad'); return; } }
  g.paused = true; $('hud').hidden = true; $('floats').innerHTML = '';
  view.season = 0; view.setWeather('clear', 0, true);
  td = new TdGame(view, diff, map, (s) => (s ? tdResult(s) : endTd()));
  if (import.meta.env.DEV) Object.assign(window, { __td: td });
}
function endTd() { td?.dispose(); td = null; closeModal(); $('hud').hidden = false; game!.paused = false; ui.dirty(); }
// ---------- 噩夢試煉（肉鴿） ----------
const prizeText = (p: { xp: number; items: [string, number][] }) => `${p.items.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('、')}、經驗 ${p.xp}`;
function openRogue() {
  const g = game!; let diff: RG.RogueDiff = 'normal';
  if (g.s.week !== undefined) return;
  g.keys.clear(); g.paused = true;
  const m = modal(`<div class="card wide rgopen"><h2>🎲 噩夢試煉</h2><p>從 1 級開始，先選一種基本攻擊技，攻擊會自動施放。撿起敵人掉落的經驗結晶升級，每升一級從三個強化中選一個，打倒 4 隻首領就通關，一場約 8 分鐘。</p>
    <p class="note">用的是全新的臨時角色，不會動到你的裝備、物資與生命，外面的時間也會暫停。每種難度每天可領一次獎勵。</p><div class="diffs"></div><div class="rgprize"></div><div class="row"><button class="main" id="rggo">開始</button><button id="rgno">返回</button></div></div>`);
  const show = () => {
    m.querySelector('.diffs')!.innerHTML = RG.R_DIFF_IDS.map((d) => `<button data-rd="${d}" class="${d === diff ? 'on' : ''}">${RG.R_DIFFS[d].name}<small>${RG.R_DIFFS[d].tip}</small><small>最佳 ${g.s.rogue?.best[d] ?? 0} 分${RG.rogueClaimed(g.s, d) ? '・今天已領獎' : ''}</small></button>`).join('');
    m.querySelector('.rgprize')!.innerHTML = (['S', 'A', 'B', 'C'] as const).map((x, i) => `<p><b class="g${x}">${x}</b> 打倒 ${4 - i} 隻：${prizeText(RG.R_REWARDS[diff][x])}</p>`).join('');
    m.querySelectorAll<HTMLElement>('[data-rd]').forEach((b) => { b.onclick = () => { diff = b.dataset.rd as RG.RogueDiff; show(); }; });
  };
  show(); $('rggo').onclick = () => { closeModal(); startRogue(diff); }; $('rgno').onclick = () => { closeModal(); g.paused = false; };
}
function startRogue(diff: RG.RogueDiff) {
  game!.paused = true; $('hud').hidden = true; $('floats').innerHTML = ''; focusView();
  view.season = 0; view.setWeather('clear', 0, true);
  td = new RogueGame(view, diff, (s) => (s ? rogueResult(s) : endTd()), outfitOf(game!.s));
  if (import.meta.env.DEV) Object.assign(window, { __td: td });
}
function rogueResult(s: RG.RogueState) {
  const g = game!, grade = RG.gradeRogue(s), score = RG.scoreRogue(s), record = RG.recordRogue(g.s, s.diff, score), claimed = RG.rogueClaimed(g.s, s.diff), prize = grade === 'F' ? null : RG.R_REWARDS[s.diff][grade];
  if (s.over === 'won') count1(g.s, 'rogue');
  ui.save();
  const build = [...RG.SKILL_IDS.filter((k) => s.skills[k]).map((k) => `${RG.SKILLS[k].icon} ${s.skills[k] === RG.R_MAX ? RG.SKILLS[k].evo : RG.SKILLS[k].name} ${s.skills[k]}`), ...RG.PERK_IDS.filter((k) => s.perks[k]).map((k) => `${RG.PERKS[k].icon} ${RG.PERKS[k].name} ${s.perks[k]}`)].join('、');
  modal(`<div class="card tdresult"><h2>${s.over === 'won' ? '噩夢終結！' : '試煉結束'}・${RG.R_DIFFS[s.diff].name}</h2><div class="grade g${grade}">${grade === 'F' ? '未達標' : grade}</div><p class="total">${score} 分${record ? '<span class="now">新紀錄</span>' : `（最佳 ${g.s.rogue?.best[s.diff] ?? 0}）`}</p>
    <ul><li>存活時間<b>${Math.floor(s.t / 60)} 分 ${Math.floor(s.t % 60)} 秒</b></li><li>打倒首領<b>${s.bosses} / ${RG.R_BOSSES.length}</b></li><li>擊殺<b>${s.kills}</b></li><li>等級<b>${s.lv}</b></li></ul><p class="note">${build}</p>
    <p>${!prize ? '打倒第一隻首領才有獎勵，再試一次吧。' : claimed ? '今天已領過這個難度的獎勵，明天可以再領。' : `獎勵：${prizeText(prize)}`}</p>
    <p class="err" role="alert"></p><div class="row">${prize && !claimed ? '<button class="main" id="tdclaim">領獎並返回</button><button id="tdagain">不領獎，再挑戰一次</button>' : '<button class="main" id="tdagain">再挑戰一次</button><button id="tdback">返回</button>'}</div></div>`);
  const on = (id: string, f: () => void) => { const b = document.getElementById(id); if (b) b.onclick = f; };
  on('tdclaim', () => { const err = g.rogueClaim(s.diff, grade); if (err) document.querySelector('.err')!.textContent = err; else { endTd(); ui.toast(`獲得噩夢試煉 ${grade} 級獎勵`, 'good'); } });
  on('tdagain', () => { endTd(); startRogue(s.diff); });
  on('tdback', endTd);
}
function tdResult(s: TD.TdState) {
  const g = game!, r = TD.scoreTd(s), d = TD.DIFFS[s.diff], record = TD.recordTd(g.s, s.diff, r.total), claimed = TD.tdClaimed(g.s, s.diff);
  const featured = s.map === TD.featuredMap(dayOf(g.s.time)), prize = r.grade === 'F' ? null : TD.rewardOf(s.diff, r.grade, featured);
  ui.save();
  modal(`<div class="card tdresult"><h2>${s.over === 'won' ? '守住了！' : '基地淪陷'}・${TD.MAPS[s.map].name}・${d.name}</h2><div class="grade g${r.grade}">${r.grade === 'F' ? '未達標' : r.grade}</div><p class="total">${r.total} 分${record ? '<span class="now">新紀錄</span>' : `（最佳 ${g.s.td.best[s.diff] ?? 0}）`}</p>
    <ul><li>守住波數 ${TD.cleared(s)}/${d.waves}<b>${r.waves}/60</b></li><li>基地血量 ${s.hp}/${TD.BASE_HP}<b>${r.base}/30</b></li><li>提前開戰 ${s.early} 次<b>${r.speed}/10</b></li></ul>
    <p>${!prize ? '30 分以上才有獎勵，再試一次吧。' : claimed ? '今天已領過這個難度的獎勵，明天可以再領。' : `獎勵：${prize.items.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('、')}、經驗 ${prize.xp}${featured ? '（今日推薦地圖，金幣多一半）' : ''}`}</p>
    <p class="err" role="alert"></p><div class="row">${prize && !claimed ? '<button class="main" id="tdclaim">領獎並返回</button><button id="tdagain">不領獎，再挑戰一次</button>' : '<button class="main" id="tdagain">再挑戰一次</button><button id="tdback">返回</button>'}</div></div>`);
  const on = (id: string, f: () => void) => { const b = document.getElementById(id); if (b) b.onclick = f; };
  on('tdclaim', () => { const err = g.tdClaim(s.diff, r.grade, s.map); if (err) document.querySelector('.err')!.textContent = err; else { endTd(); ui.toast(`獲得防衛戰 ${r.grade} 級獎勵`, 'good'); } });
  on('tdagain', () => { endTd(); startTd(s.diff, s.map, false); });
  on('tdback', endTd);
}
function menu() {
  if (!game || (game.paused && !menuOpen)) return;
  menuOpen = true; game.paused = true;
  modal(`<div class="card pause"><h2>暫停</h2><button class="main wide" id="resume">繼續遊戲</button><div class="pausecols"><div>
    <section><h3>挑戰</h3><button id="wk"></button><button id="bs">👹 首領連戰</button><button id="rd">🐲 世界首領</button><button id="rg">🎲 噩夢試煉（肉鴿）</button><button data-md="flame">🔥 守住火種</button><button data-md="express">🚂 末日列車</button><button data-md="cart">🛤️ 礦車追逐</button></section>
    <section><h3>說明與兌換</h3><button id="manual">📖 新手教學</button><button id="teach">🎓 新手引導</button><button id="sign">🎁 每日簽到</button><button id="code">🗝️ 輸入密語</button><button id="adv">🪪 冒險者之證</button><button id="war">📋 屍潮戰報</button><button id="bug">🐞 回報問題</button></section></div><div>
    <section><h3>玩家交流</h3><button id="gd">🏰 公會</button><button id="mk">🏪 玩家市集</button><button id="hm">🏘️ 參觀朋友的避難所</button><button id="rank">🏅 排行榜</button></section>
    <section><h3>設定</h3><button id="diff"></button><button id="mute"></button><button id="quality"></button><button id="padset">🎮 操作與字體</button><button id="shot">📷 拍照模式</button></section><button id="quit">💾 存檔並回到標題</button></div></div><p>${touch.on ? '左下搖桿移動，推到最外圈奔跑・點畫面可朝該處攻擊・兩指縮放・潛行接近未察覺的敵人可造成三倍傷害・物品點兩下快速轉移，按住再拖曳可移動' : '1–6 使用快捷欄・滾輪縮放・潛行接近未察覺的敵人可造成三倍傷害・Shift 點擊或右鍵可快速轉移物品'}</p><div class="foot"><small class="version">${VERSION}</small><button id="notes">版本說明</button></div></div>`);
  $('notes').onclick = () => releaseNotes(menu); $('manual').onclick = () => manualPage(menu);
  $('padset').onclick = () => padMenu(menu, true); $('shot').onclick = () => { closeModal(); openPhoto(game!, myName, menu); }; $('teach').hidden = !!real; $('teach').onclick = () => { game!.s.guide = 0; closeMenu(); };
  $('rank').onclick = () => ranksMenu(menu); $('code').onclick = () => codeMenu(menu); $('code').hidden = !!real;
  $('sign').hidden = !!real; $('sign').onclick = () => signPage(game!, () => ui.save(), menu); if (!real && canSign(game.s, Date.now())) $('sign').classList.add('main');
  $('adv').hidden = !!real; $('adv').onclick = () => { const g = game!; closeMenu(); g.ui.openPanel({ title: '冒險者之證', html: cardPage(g.s, myName), x: g.p.x, z: g.p.z }); };
  $('war').hidden = !!real || !game.s.war?.end; $('war').onclick = () => { closeMenu(); ui.openWar(); };
  $('bug').onclick = () => reportPage(real ?? game!, sync!.player, VERSION, menu);
  $('mute').textContent = '🔊 聲音設定';
  $('mute').onclick = () => soundMenu(menu);
  $('quality').textContent = `🖥️ 畫面設定：${view.size.join(' × ')}`;
  $('quality').onclick = () => displayMenu(view, menu);
  $('diff').textContent = `⚔️ 難度：${difficultyOf(game.s).name}${game.s.loop ? `・輪迴 ${game.s.loop}` : ''}`;
  $('diff').hidden = !!real; $('quit').hidden = !!real;
  $('hm').hidden = !!real; $('hm').onclick = () => { closeMenu(); ui.onHomes(); };
  $('wk').textContent = game.s.visit ? '結束參觀' : real ? '結束挑戰並送出成績' : '🏆 每週挑戰';
  $('wk').onclick = () => { if (real) game!.trial.end(); else { closeMenu(); ui.onWeekly(); } };
  $('gd').hidden = !!real; $('gd').onclick = () => { closeMenu(); ui.onGuild(); };
  $('mk').hidden = !!real; $('mk').onclick = () => { closeMenu(); ui.onMarket(); };
  document.querySelectorAll<HTMLElement>('[data-md]').forEach((b) => { b.hidden = !!real; b.onclick = () => { closeMenu(); openMode(b.dataset.md as ModeId); }; });
  $('rg').hidden = !!real; $('rg').onclick = () => { closeMenu(); ui.onRogue(); };
  $('bs').hidden = !!real; $('bs').onclick = () => { closeMenu(); ui.onRush(); };
  $('rd').hidden = !!real; $('rd').onclick = () => { closeMenu(); ui.onRaid(); };
  $('diff').onclick = diffMenu;
  if (net.off || !navigator.onLine) for (const id of ['bug', 'bs', 'gd', 'mk', 'hm', 'rd', 'rank', ...(real ? [] : ['wk'])]) { const b = $(id) as HTMLButtonElement; b.disabled = true; b.append('（需要連線）'); }
  $('resume').onclick = closeMenu;
  $('quit').onclick = () => {
    // 等 Server 確認後離開；連不上時進度仍留在瀏覽器暫存
    const go = () => location.reload();
    sync!.onStatus = (s) => { if (s !== 'saving') go(); };
    setTimeout(go, 3000);
    sync!.save(mine().s, true);
  };
}
function ranksMenu(back: () => void) {
  const m = modal(''), box = rankBox(), b = document.createElement('button');
  b.className = 'main'; b.textContent = '返回'; b.onclick = back; box.append(b); m.append(box);
}
/** 輸入密語直接領取物品；背包放不下的會掉在腳邊 */
function codeMenu(back: () => void) {
  const g = game!, m = modal('<div class="card"><h2>🗝️ 輸入密語</h2><p>說出正確的密語，就會收到一份物資。每份存檔每組密語只能領一次。</p><form><label for="secret">密語</label><input id="secret" maxlength="40" autocomplete="off" required><p class="err" role="status"></p><div class="row"><button class="main">送出</button><button type="button" id="cdback">返回</button></div></form></div>');
  const input = $<HTMLInputElement>('secret'), out = m.querySelector<HTMLElement>('.err')!;
  input.focus(); $('cdback').onclick = back;
  m.querySelector('form')!.onsubmit = async (e) => {
    e.preventDefault();
    const text = input.value, send = m.querySelector<HTMLButtonElement>('button.main')!;
    let more: Gift | undefined, wrong = '';
    // 內建密語直接兌換，其他的再向 Server 查詢
    if (!codeLock(g.s, text) && !Object.hasOwn(GIFTS, codeKey(text))) {
      send.disabled = true;
      try { more = await codes.find(who, text); } catch (x) { wrong = msg(x); }
      send.disabled = false;
      if (!out.isConnected) return;
    }
    const r = wrong || redeem(g.s, text, GIFTS, more), ok = typeof r !== 'string';
    out.classList.toggle('good', ok);
    if (!ok) { sfx.error(); out.textContent = r; input.select(); return; }
    for (const [id, n] of r.items) g.give(id, n);
    sfx.level(); g.checkCodex(); ui.save(); input.value = '';
    out.innerHTML = `獲得「${r.name}」：${r.items.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('、')}`;
  };
}
/** 觸控的功能選單：列出沒有常駐按鈕的快捷鍵 */
function sheet() {
  if (!game || (game.paused && !menuOpen)) return;
  menuOpen = true; game.paused = true; game.keys.clear();
  const far = ['近', '中', '遠'], at = view.zoom < 0.9 ? 0 : view.zoom < 1.15 ? 1 : 2, news = ui.alerts;
  const list: [string, string, string, boolean?][] = [['KeyK', '⭐', '技能', news.skill], ['KeyT', '✨', '天賦', news.talent], ['KeyG', '⚔️', '職業', news.job], ['KeyL', '📜', '主線', news.plot], ['KeyJ', '🏆', '成就', news.prize], ['KeyF', '🐾', '寵物'], ['KeyR', '🐎', '坐騎'], ['KeyY', '⛏️', '採集素材'], ['KeyH', '🎯', `瞄準：${PART_NAME[game.part]}`], ['zoom', '🔍', `視野：${far[at]}`], ['orbit', '🧭', '視角轉正'], ['turn', '🔄', turnName()], ['screen', '🖥️', '畫面'], ['sound', '🔊', '聲音'], ['pad', '🎮', '操作與字體'], ['rank', '🏅', '排行榜'], ...(real ? [] : [['raid', '🐲', '世界首領'], ['rogue', '🎲', '噩夢試煉'], ['code', '🗝️', '密語']] as [string, string, string][]), ['Escape', '⏸️', '系統']];
  const m = modal(`<div class="card sheet"><h2>選單</h2><div class="sheetgrid">${list.map(([c, i, n, dot]) => `<button data-go="${c}" class="${dot ? 'on' : ''}"><b>${i}</b>${n}</button>`).join('')}</div><button class="main" id="sheetx">繼續遊戲</button></div>`);
  $('sheetx').onclick = closeMenu;
  m.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => { b.onclick = () => {
    const c = b.dataset.go!;
    if (c === 'zoom') { view.zoom = [0.75, 1, 1.35][(at + 1) % 3]; view.render(); return sheet(); }
    if (c === 'orbit') { view.setTilt(view.tilt); closeMenu(); return; }
    if (c === 'turn') return void turnScreen(closeMenu, sheet);
    if (c === 'screen') return displayMenu(view, sheet);
    if (c === 'sound') return soundMenu(sheet);
    if (c === 'pad') return padMenu(sheet, true);
    if (c === 'rank') return ranksMenu(sheet);
    if (c === 'code') return codeMenu(sheet);
    if (c === 'raid') { closeMenu(); return ui.onRaid(); }
    if (c === 'rogue') { closeMenu(); return ui.onRogue(); }
    if (c === 'Escape') return menu();
    closeMenu(); command(c);
  }; });
}
initTurn();
// 橫向手機的上方資訊預設只留一行，點一下展開或收合
// 有地點的活動：點兩下直接出發。活動列會一直重畫，所以自己計時，不用 dblclick
let hop = { z: '', at: 0, wait: 0 };
$('clock').addEventListener('pointerdown', (e) => {
  const z = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go as ZoneId | undefined;
  if (!z) { if (touch.on) $('clock').classList.toggle('more'); return; }
  if (!game || game.paused || e.button) return;
  clearTimeout(hop.wait);
  if (hop.z === z && e.timeStamp - hop.at < 450) {
    hop = { z: '', at: 0, wait: 0 };
    const err = game.setOut(z); if (err) { sfx.error(); ui.toast(err, 'bad'); }
    return;
  }
  const t = ZONES[z].travel;
  hop = { z, at: e.timeStamp, wait: window.setTimeout(() => ui.toast(`點兩下前往${ZONES[z].name.replace(/ (1F|B1)$/, '')}：路程 ${t.minutes} 分鐘，消耗食物 ${t.food}、水分 ${t.water}`), 460) };
});
function closeMenu() { menuOpen = false; closeModal(); if (game) game.paused = false; }

/** 離開輸入框並把焦點交給畫面，中文輸入法才不會繼續攔截按鍵 */
function focusView() { (document.activeElement as HTMLElement | null)?.blur?.(); $('view').focus({ preventScroll: true }); }
let imeTold = -Infinity;
addEventListener('keydown', (e) => {
  if (!game || (e.target as HTMLElement).tagName === 'INPUT') return;
  const code = actionOf(e);
  if (!code) { // 輸入法完全攔截，無法得知按了哪個鍵
    if (!e.repeat && e.key === 'Process' && performance.now() - imeTold > 15000 && !game.paused) { imeTold = performance.now(); focusView(); ui.toast('按鍵被輸入法攔截，請切換成英文輸入', 'bad'); }
    return;
  }
  if (td) { if (code === 'Escape' && !e.repeat) { if (td.paused) td.resume(); else td.confirmQuit(); } return; }
  // 遊戲進行中攔下捲動與按鈕觸發；對話框內保留瀏覽器原本行為
  if (!game.paused && (['Tab', 'Space'].includes(e.code) || code.startsWith('Arrow'))) e.preventDefault();
  if (code === 'Escape') {
    if (menuOpen) return closeMenu();
    if (ui.mapOpen) return ui.closeMap();
    if (ui.skillsOpen) return ui.closeSkills();
    if (ui.codexOpen) return ui.closeCodex();
    if (ui.talentOpen) return ui.closeTalent();
    if (ui.jobOpen) return ui.closeJob();
    if (ui.plotOpen) return ui.closePlot();
    if (ui.outfitOpen) return ui.closeOutfit();
    if (game.paused) return;
    if (ui.open) return ui.closePanel();
    if (game.toss.aim) return game.toss.cancel();
    if (game.buildTool) return ui.toggleBuild();
    return menu();
  }
  if (code === 'KeyK' && ui.skillsOpen && !e.repeat) return ui.closeSkills();
  if (code === 'KeyJ' && ui.codexOpen && !e.repeat) return ui.closeCodex();
  if (code === 'KeyT' && ui.talentOpen && !e.repeat) return ui.closeTalent();
  if (code === 'KeyL' && ui.plotOpen && !e.repeat) return ui.closePlot();
  if (code === 'KeyG' && ui.jobOpen && !e.repeat) return ui.closeJob();
  if (code === 'KeyM' && ui.mapOpen && !e.repeat) return ui.closeMap();
  if (game.paused) return;
  if (code.startsWith('Arrow') && ui.open && game.panel?.crew) { ui.crew.key(code); return; }
  if (e.repeat) { if (code !== 'KeyU') game.keys.add(code); return; }
  command(code, true);
});
/** 執行一個快捷鍵；鍵盤與觸控按鈕共用。held 表示之後會收到放開的事件 */
function command(code: string, held = false) {
  if (!game || game.paused) return;
  game.keys.press(code); if (!held) game.keys.release(code);
  if (code === 'Tab' || code === 'KeyI') ui.toggleBag();
  else if (code === 'KeyP') game.guard();
  else if (code === 'BracketLeft') game.joint.unleash();
  else if (code === 'BracketRight') game.mates.cycle();
  else if (code === 'KeyB') ui.toggleBuild();
  else if (code === 'KeyM') { game.keys.clear(); ui.openMap(false); }
  else if (code === 'KeyK') { game.keys.clear(); ui.openSkills(); }
  else if (code === 'KeyJ') { game.keys.clear(); ui.openCodex(); }
  else if (code === 'KeyT') { game.keys.clear(); ui.openTalent(); }
  else if (code === 'KeyL') { game.keys.clear(); ui.openPlot(); }
  else if (code === 'KeyG') { game.keys.clear(); ui.openJob(); }
  else if (['KeyZ', 'KeyX', 'KeyV'].includes(code)) { if (!game.buildTool) { const i = ['KeyZ', 'KeyX', 'KeyV'].indexOf(code); if (held) game.powers.press(i); else game.powers.cast(i); } }
  else if (code === 'Quote') { if (game.powers.legion.units.length) game.powers.legion.cycle(); else ui.toast('沒有召喚物可以指揮'); }
  else if (code === 'KeyF') { if (ui.open) ui.closePanel(); else game.petPanel(); }
  else if (code === 'KeyR' && game.buildTool) game.buildRot = (game.buildRot + 1) % 4;
  else if (code === 'KeyR') { if (!ui.open) game.mount.toggle(); }
  else if (code === 'Semicolon') game.fillBottles();
  else if (code === 'KeyQ') game.auto.toggle();
  else if (code === 'KeyY') { if (!ui.open) { game.keys.clear(); ui.openGather(); } }
  else if (code === 'Backquote') game.toggleLock();
  else if (code === 'KeyC') game.sneak = !game.sneak;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') { if (!ui.open && !game.buildTool) game.dodge(); }
  else if (code === 'KeyH') { game.part = PARTS[(PARTS.indexOf(game.part) + 1) % PARTS.length]; ui.toast(`瞄準${PART_NAME[game.part]}：${PART_TIP[game.part]}`); }
  else if (/^Digit[1-6]$/.test(code)) game.pressSlot(Number(code[5]) - 1, code);
  else if (code === 'Comma' || code === 'Period') { view.turn(code === 'Comma' ? -Math.PI / 4 : Math.PI / 4, 0); view.keepTurn(); }
  else if (code === 'KeyO') { view.resetTurn(); ui.toast('視角已轉正'); }
  else if (code === 'KeyN') { if (!ui.open) game.toss.begin(code); }
}
addEventListener('keyup', (e) => { const code = actionOf(e); if (code) game?.toss.release(code); if (['KeyZ', 'KeyX', 'KeyV'].includes(code ?? '')) game?.powers.release(); if (code) game?.keys.release(code); else game?.keys.clear(); }); // 不知道放開哪個鍵時全部放開，避免卡住
addEventListener('compositionstart', () => game?.keys.clear());
addEventListener('blur', () => { if (game) { game.keys.clear(); game.toss.cancel(); } });
// 手指點擊後瀏覽器會補送滑鼠事件，觸控時一律忽略
addEventListener('mousemove', (e) => { if (game && !touch.on) { game.mouse.x = e.clientX; game.mouse.y = e.clientY; } });
// 點過按鈕後移開焦點，避免空白鍵攻擊時誤觸
addEventListener('click', () => { if (game && !game.paused && document.activeElement?.tagName !== 'INPUT') (document.activeElement as HTMLElement | null)?.blur(); });
$('view').addEventListener('mousedown', (e) => {
  if (!game || game.paused || touch.on || e.button !== 0) return;
  game.mouse = { x: e.clientX, y: e.clientY };
  if (game.toss.aim) game.toss.go(); else if (game.buildTool) game.buildClick(); else game.keys.press('Mouse');
});
addEventListener('mouseup', () => game?.keys.release('Mouse'));
// 滑鼠中鍵按住也能蓄力重擊
$('view').addEventListener('mousedown', (e) => { if (e.button !== 1 || touch.on) return; e.preventDefault(); if (game && !game.paused && !td && !game.buildTool) { game.mouse = { x: e.clientX, y: e.clientY }; game.keys.press('KeyU'); } });
addEventListener('mouseup', (e) => { if (e.button === 1) game?.keys.release('KeyU'); });
/** 操作列與提示改用玩家設定的按鍵 */
initGamepad({
  game: () => game, turn: (dx, dy) => view.turn(dx, dy), keepTurn: () => view.keepTurn(), resetTurn: () => view.resetTurn(),
  mode: () => ($('modal').firstElementChild ? 'menu' : td ? (td instanceof RogueGame ? 'rogue' : 'menu') : !game || game.paused || ui.open ? 'menu' : game.buildTool ? 'build' : 'play'),
  told: (on) => { if (game) ui.toast(on ? '已連接手把，按鍵說明在「操作與字體」' : '手把已中斷連線'); },
});
function showKeys() { $('keys').textContent = keyBar(); game?.keys.clear(); }
addEventListener('ldid:keys', showKeys); showKeys();
// 按住右鍵拖曳轉動鏡頭；只點一下仍是取消投擲或離開建造
let orbit: { x: number; y: number; moved: boolean } | null = null, swung = 0;
$('view').addEventListener('mousedown', (e) => { if (e.button === 2 && game && !game.paused && !td && !touch.on) orbit = { x: e.clientX, y: e.clientY, moved: false }; });
addEventListener('mousemove', (e) => {
  if (!orbit) return;
  if (!(e.buttons & 2)) return endOrbit(); // 在視窗外放開
  const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y;
  if (!orbit.moved && Math.hypot(dx, dy) < 5) return;
  orbit.moved = true; orbit.x = e.clientX; orbit.y = e.clientY; document.body.classList.add('orbit'); view.turn(-dx * 0.006, dy * 0.005);
});
function endOrbit() { if (orbit?.moved) { swung = performance.now(); view.keepTurn(); } orbit = null; document.body.classList.remove('orbit'); }
addEventListener('mouseup', (e) => { if (e.button === 2) endOrbit(); });
addEventListener('blur', endOrbit);
addEventListener('contextmenu', (e) => { if (orbit?.moved || performance.now() - swung < 200) { e.preventDefault(); e.stopPropagation(); } }, true);
$('view').addEventListener('contextmenu', (e) => { e.preventDefault(); if (game?.toss.aim) game.toss.cancel(); else if (game?.buildTool) ui.toggleBuild(); else if (game && !game.paused && !td && !touch.on && game.canGuard) { game.mouse = { x: e.clientX, y: e.clientY }; game.guard(); } });
$('squad').addEventListener('combo', () => game?.joint.unleash());
$('squad').addEventListener('order', (e) => game?.mates.command((e as CustomEvent).detail));
$('view').addEventListener('wheel', (e) => { zoom(view.zoom + Math.sign(e.deltaY) * 0.08); }, { passive: true });
const zoom = (z: number) => { view.zoom = Math.max(0.65, Math.min(1.35, z)); };
initTouch($('view'), { game: () => game, busy: () => !!td || !game || game.paused || ui.open, command, more: sheet, zoom: (r) => zoom(view.zoom * r), orbit: (dx, dy) => view.turn(-dx * 0.008, dy * 0.006), settled: () => view.keepTurn(), changed: () => { game?.keys.clear(); if (game) ui.dirty(); } });
$('winx').onclick = () => ui.closePanel();
addEventListener('online', () => sync?.retry());
if (import.meta.env.PROD) {
  if (!/Firefox/.test(navigator.userAgent)) void navigator.storage?.persist?.().catch(() => false); // 請瀏覽器不要自動清掉；Firefox 會跳出詢問，略過
}
addEventListener('pagehide', () => { if (game && sync) sync.stash(mine().s); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game && sync) sync.save(mine().s, true); });

// 標題畫面背景
{
  const w = generate('forest', 7);
  view.buildZone('forest', w);
  view.setTime(18.6 * 60);
  for (const n of w.nodes) { const o = mesh(nodeGeo(n.t)); o.position.set(n.x, 0, n.z); o.rotation.y = n.rot; view.world.add(o); }
}
const music = new Music(), guide = new Guide(ui);
setInterval(() => {
  if (td) music.update({ zone: 'td', dark: false, night: false, horde: true, boss: false, rain: false, snow: false });
  else if (game) music.update(game.sound());
}, 400);
let last = performance.now(), t0 = 0;
view.renderer.setAnimationLoop((now: number) => {
  if (!game && now - last < 48) return; // 標題背景約 20 FPS 即可
  view.tick(now);
  const raw = now - last, dt = Math.min(0.05, raw / 1000);
  last = now;
  if (td) { view.tune(raw); td.update(dt); return; }
  if (game) { if (!game.paused) view.tune(raw); game.update(dt); ui.frame(dt); guide.frame(td ? null : game); return; }
  t0 += dt;
  view.follow(Math.sin(t0 * 0.06) * 12, Math.cos(t0 * 0.05) * 10 + 6, dt);
  view.render();
});
void boot();
