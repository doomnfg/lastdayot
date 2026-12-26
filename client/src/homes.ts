import { giveItem } from '../../shared/inventory.ts';
import { GIFTS, isGiftItem, NOTES, THANK_NOTE } from '../../shared/homes.ts';
import type { Homes, HomeView, Post } from '../../shared/homes.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { goodsOf, sellable, takePlain } from '../../shared/market.ts';
import type { SaveData } from '../../shared/save.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { ApiError, homes, newRun } from './net.ts';
import { notesPage } from './notes.ts';
import { closeModal, modal } from './ui.ts';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const el = (tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const drop = (s: SaveData, run: string) => { s.posts = s.posts!.filter((x) => x.run !== run); if (!s.posts.length) delete s.posts; };
/** 放進背包，放不下的留在避難所地上 */
const stow = (s: SaveData, id: string, n: number) => { const left = giveItem(s, id, n); if (left) s.bags.push({ id: s.nextId++, zone: 'home', x: 1.5, z: 5, items: [{ id: id as ItemId, n: left }], corpse: false }); };

/** 送出或領取禮物；Server 明確拒絕時退回，連不上時保留到下次重送 */
async function settle(s: SaveData, player: number, p: Post, save: () => void): Promise<string | null> {
  try {
    const r = await homes.post(player, p);
    drop(s, p.run); if (r.gain) stow(s, ...r.gain); save(); return null;
  } catch (e) {
    if (!(e instanceof ApiError) || ![400, 404, 409].includes(e.status)) return `${why(e)}。已記下，下次開啟會自動完成。`;
    // 守屍潮的謝禮由系統送出：今天送過了就改天再送，七天後放棄，不會退回物品
    if (p.op === 'gift' && p.at !== undefined) { if (e.status !== 409 || Date.now() - p.at > 7 * 864e5) drop(s, p.run); save(); return null; }
    drop(s, p.run); if (p.op === 'gift') stow(s, p.item, p.n); save(); return why(e);
  }
}
const send = (s: SaveData, player: number, p: Post, save: () => void) => { (s.posts ??= []).push(p); save(); return settle(s, player, p, save); };

/** 重送還沒完成的禮物與謝禮 */
export async function flushPosts(s: SaveData, player: number, save: () => void) { for (const p of [...s.posts ?? []]) await settle(s, player, p, save); }
/** 朋友清單與收到的禮物；暱稱一律以純文字放入 */
export async function homesPage(g: Game, player: number, save: () => void, lock: () => string | null, visit: (v: HomeView) => void, close: () => void) {
  let data: Homes | null = null, busy = false, find = '';
  const m = modal(`<div class="card wide market homes"><h2>🏘️ 參觀避難所<small class="purse"></small></h2><div class="mbody">讀取中…</div><p class="err" role="alert"></p><label class="hidebox"><input type="checkbox"> 開放別人參觀我的避難所（只看得到格局與動物，看不到箱子內容）</label><div class="row"><button class="main" id="hmno">關閉</button></div></div>`);
  const box = m.querySelector<HTMLElement>('.mbody')!, out = m.querySelector<HTMLElement>('.err')!, hide = m.querySelector<HTMLInputElement>('.hidebox input')!, live = () => box.isConnected;
  const say = (t: string, good = false) => { out.textContent = t; out.classList.toggle('good', good); };
  m.querySelector<HTMLElement>('#hmno')!.onclick = close;
  const mine = el('button', '', '📝 我的留言板') as HTMLButtonElement; mine.onclick = () => void notesPage(player, player, '', () => void homesPage(g, player, save, lock, visit, close)); m.querySelector('#hmno')!.before(mine);
  hide.checked = !g.s.hide; hide.onchange = () => { if (hide.checked) delete g.s.hide; else g.s.hide = true; save(); say(hide.checked ? '已開放參觀' : '已關閉參觀，存檔後生效', true); };
  const draw = () => {
    if (!data) return;
    m.querySelector('.purse')!.textContent = `你收到 👍 ${data.likes}`; box.replaceChildren();
    if (data.box.length) {
      const l = el('div', 'lots'); box.append(el('h3', '', `🎁 收到的禮物（${data.box.length}）`), l);
      for (const p of data.box) {
        const r = el('div', 'lot'), d = item(p.item), ic = el('i', 'ic'), info = el('div', 'info'), b = el('button', 'main', '收下') as HTMLButtonElement;
        ic.innerHTML = d.icon; info.append(el('b', '', `${d.name} ×${p.n}`), el('small', '', `${p.from}：「${NOTES[p.note] ?? ''}」`)); b.disabled = busy;
        b.onclick = async () => { busy = true; draw(); const e = await send(g.s, player, { op: 'take', run: newRun(), id: p.id }, save); busy = false; if (e) sfx.error(); else sfx.craft(); g.ui.dirty(); if (live()) await load(); if (live()) say(e ?? `收下 ${d.name} ×${p.n}`, !e); };
        r.append(ic, info, el('em', ''), b); l.append(r);
      }
    }
    const bar = el('div', 'filter'), q = document.createElement('input'), list = el('div', 'lots');
    q.placeholder = '搜尋暱稱'; q.value = find; q.setAttribute('aria-label', '搜尋暱稱'); bar.append(q);
    const fill = () => {
      const rows = data!.homes.filter((h) => h.name.includes(find.trim()));
      list.replaceChildren(...rows.map((h) => {
        const r = el('div', 'lot'), info = el('div', 'info'), b = el('button', '', '參觀') as HTMLButtonElement;
        info.append(el('b', '', h.name), el('small', '', `等級 ${h.level}・第 ${h.day} 天・${h.builds} 件建築${h.gifted ? '・今天送過禮' : ''}`)); b.disabled = busy;
        b.onclick = async () => {
          const no = lock(); if (no) { sfx.error(); say(no); return; }
          busy = true; fill(); say('正在過去…');
          try { const v = await homes.view(player, h.id); busy = false; if (live()) visit(v); } catch (e) { busy = false; if (live()) { fill(); say(why(e)); } }
        };
        const on = g.s.ally?.id === h.id, call = el('button', on ? 'on' : '', on ? '🛡️ 已約好' : '🛡️ 求援') as HTMLButtonElement;
        call.title = '請對方的角色分身來幫忙守下一次屍潮'; call.disabled = busy || g.s.horde.wave > 0;
        call.onclick = async () => {
          if (on) { delete g.s.ally; save(); fill(); say('已取消求援', true); return; }
          busy = true; fill(); say('正在聯絡…');
          try { const v = await homes.view(player, h.id); busy = false; if (!v.hero) throw new Error('暫時無法邀請這位朋友'); g.s.ally = { id: v.id, name: v.name.slice(0, 40), hero: v.hero }; save(); sfx.level(); if (live()) { fill(); say(`${v.name}的分身會在下一次屍潮當天傍晚到你的避難所`, true); } }
          catch (e) { busy = false; if (live()) { fill(); say(why(e)); } }
        };
        r.append(el('i', 'ic', '🏠'), info, el('em', '', `${h.liked ? '👍' : '🤍'} ${h.likes}`), call, b); return r;
      }));
      if (!rows.length) list.textContent = data!.homes.length ? '沒有符合的暱稱。' : '目前沒有其他人開放參觀。';
    };
    box.append(el('p', 'note', '按「求援」，朋友的角色分身會來幫你守下一次屍潮，一次一位。守住後你多拿金幣與急救包，朋友也會收到謝禮；朋友本人不用在線上，也不會有損失。'));
    q.oninput = () => { find = q.value; fill(); }; fill(); box.append(el('h3', '', '朋友的避難所'), bar, list);
  };
  const load = async () => { try { data = await homes.list(player); if (live()) draw(); } catch (e) { if (live()) { box.textContent = ''; say(`無法讀取：${why(e)}`); } } };
  for (const p of [...g.s.posts ?? []]) await settle(g.s, player, p, save);
  if (live()) await load();
}
/** 參觀時的操作列 */
export function visitBar(v: HomeView, player: number, me: Game, save: () => void, keep: () => string | null, leave: () => void): HTMLElement {
  const bar = el('div', ''), b = (text: string, go: () => void) => { const x = el('button', '', text) as HTMLButtonElement; x.type = 'button'; x.onclick = go; bar.append(x); return x; };
  bar.id = 'visitbar'; bar.append(el('b', '', `參觀中：${v.name}`), el('small', '', `等級 ${v.level}・第 ${v.day} 天`));
  const like = b(`${v.liked ? '👍' : '🤍'} ${v.likes}`, async () => { like.disabled = true; try { v.likes = (await homes.like(player, v.id)).likes; v.liked = true; like.textContent = `👍 ${v.likes}`; sfx.craft(); } catch (e) { like.disabled = false; me.ui.toast(why(e), 'bad'); } });
  like.disabled = v.liked;
  const gift = b(v.gifted ? '🎁 今天送過了' : '🎁 送禮', () => giftPage(v, player, me, save, () => { v.gifted = true; gift.disabled = true; gift.textContent = '🎁 今天送過了'; })); gift.disabled = v.gifted;
  b('📝 留言板', () => { const now = (window as unknown as { __visit?: Game }).__visit; if (now) { now.keys.clear(); now.paused = true; } void notesPage(player, v.id, v.name, () => { closeModal(); if (now) now.paused = false; }); });
  const plan = b('📐 存成藍圖', () => { const e = keep(); if (e) { sfx.error(); me.ui.toast(e, 'bad'); return; } plan.disabled = true; sfx.craft(); me.ui.toast('已存進你的藍圖', 'good'); });
  b('離開', leave).className = 'main'; return bar;
}
function giftPage(v: HomeView, player: number, me: Game, save: () => void, sent: () => void) {
  const g = me.ui, s = me.s, goods = goodsOf(s).filter(([id]) => isGiftItem(id)); let pick: ItemId | null = null, busy = false;
  const now = (window as unknown as { __visit?: Game }).__visit; if (now) { now.keys.clear(); now.paused = true; }
  const m = modal(`<div class="card wide market"><h2>送禮物</h2><p class="note">每位朋友每天一份，每天最多 ${GIFTS.day} 份，一次最多 ${GIFTS.n} 個。送出後不能收回。</p><div class="goods"></div><div class="sellform"><label>數量<input type="number" min="1" inputmode="numeric" value="1"></label><label>留言<select></select></label></div><p class="err" role="alert"></p><div class="row"><button class="main" id="gfok" disabled>送出</button><button id="gfno">取消</button></div></div>`);
  const grid = m.querySelector<HTMLElement>('.goods')!, n = m.querySelector('input')!, sel = m.querySelector('select')!, ok = m.querySelector<HTMLButtonElement>('#gfok')!, out = m.querySelector<HTMLElement>('.err')!;
  NOTES.slice(0, THANK_NOTE).forEach((t, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = t; sel.append(o); });
  const shut = () => { m.replaceChildren(); m.hidden = true; if (now) now.paused = false; }, most = () => (pick ? Math.min(GIFTS.n, sellable(s, pick)) : 1);
  const draw = () => { grid.replaceChildren(...goods.map(([id, k]) => { const b = el('button', id === pick ? 'on' : '') as HTMLButtonElement, ic = el('i', 'ic'); b.type = 'button'; ic.innerHTML = item(id).icon; b.append(ic, el('span', '', item(id).name), el('small', '', `×${k}`)); b.onclick = () => { pick = id; n.max = String(most()); n.value = String(Math.min(5, most())); ok.disabled = false; draw(); }; return b; })); };
  draw(); if (!goods.length) grid.textContent = '沒有可以送的物品。';
  m.querySelector<HTMLElement>('#gfno')!.onclick = () => { if (!busy) shut(); };
  ok.onclick = async () => {
    const k = Number(n.value);
    if (busy || !pick) return;
    if (!Number.isInteger(k) || k < 1 || k > most()) { out.textContent = `數量需在 1 到 ${most()} 之間`; return; }
    if (!takePlain(s, pick, k)) { out.textContent = '物品不足'; return; }
    busy = ok.disabled = true; out.textContent = '送出中…';
    const e = await send(s, player, { op: 'gift', run: newRun(), host: v.id, item: pick, n: k, note: Number(sel.value) }, save); busy = false;
    if (e) { sfx.error(); out.textContent = e; ok.disabled = false; return; }
    sfx.craft(); sent(); shut(); g.toast(`已送給${v.name}：${item(pick).name} ×${k}`, 'good');
  };
}
