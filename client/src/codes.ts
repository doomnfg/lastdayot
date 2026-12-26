import { AUCTION_ONLY } from '../../shared/ascend.ts';
import { isCharm } from '../../shared/charms.ts';
import { CODE_ITEMS } from '../../shared/code.ts';
import type { CodeRow } from '../../shared/code.ts';
import { item, ITEMS } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { codes } from './net.ts';
import { modal } from './ui.ts';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const cats = [...new Set((Object.keys(ITEMS) as ItemId[]).map((id) => item(id).cat))];
const choices = cats.map((c) => `<optgroup label="${c}">${(Object.keys(ITEMS) as ItemId[]).filter((id) => item(id).cat === c && !AUCTION_ONLY.has(id) && !isCharm(id)).map((id) => `<option value="${id}">${item(id).name}</option>`).join('')}</optgroup>`).join('');
const gifts = (c: CodeRow) => c.items.map(([id, n]) => `${item(id).name}×${n}`).join('、');

/** 密語管理：新增、查看與刪除自訂密語；密語與名稱一律以純文字放入 */
export async function codesPage(back: () => void) {
  const m = modal(`<div class="card wide codes"><h2>🗝️ 密語管理</h2><p>新增後馬上生效，每份存檔每組密語只能領一次。內建密語不會列在這裡。</p>
    <form><div class="two"><label>密語<input name="text" maxlength="40" autocomplete="off" required></label><label>獎勵名稱<input name="name" maxlength="20" autocomplete="off" required placeholder="例如：週年禮物"></label></div>
    <div class="giftbox"></div><div class="row"><button type="button" class="more">＋ 增加物品</button><label>到期日（選填）<input type="date" name="until"></label></div>
    <p class="err" role="status"></p><div class="row"><button class="main">新增密語</button><button type="button" class="back">返回</button></div></form><h3>目前的密語</h3><div class="stack list">讀取中…</div></div>`, 'title');
  const form = m.querySelector('form')!, box = m.querySelector<HTMLElement>('.giftbox')!, out = m.querySelector<HTMLElement>('.err')!, list = m.querySelector<HTMLElement>('.list')!;
  const say = (t: string, good = false) => { out.textContent = t; out.classList.toggle('good', good); };
  const more = m.querySelector<HTMLButtonElement>('.more')!, limit = () => { more.disabled = box.children.length >= CODE_ITEMS; };
  const add = (id: ItemId = 'token', n = 100) => {
    const row = document.createElement('div'); row.className = 'giftrow';
    row.innerHTML = `<select aria-label="物品">${choices}</select><input type="number" aria-label="數量" min="1" max="9999" required><button type="button" aria-label="移除這項">✕</button>`;
    row.querySelector('select')!.value = id; row.querySelector('input')!.value = String(n);
    row.querySelector('button')!.onclick = () => { if (box.children.length > 1) row.remove(); limit(); };
    box.append(row); limit();
  };
  const draw = (rows: CodeRow[]) => {
    list.replaceChildren(...rows.map((c) => {
      const row = document.createElement('div'), info = document.createElement('div'), sm = document.createElement('small'), b = document.createElement('button'), dead = c.expires !== null && c.expires <= Date.now();
      row.className = 'saveslot'; info.textContent = `${c.text}｜${c.name}`;
      sm.textContent = `${gifts(c)}・${c.expires === null ? '不會過期' : `${dead ? '已過期' : '有效至'} ${new Date(c.expires - 1).toLocaleDateString('zh-TW')}`}`;
      let sure = false;
      b.className = 'danger'; b.textContent = '刪除';
      b.onclick = async () => { if (!sure) { sure = true; b.textContent = '確定刪除？'; return; } b.disabled = true; try { draw(await codes.remove(c.key)); say('已刪除', true); } catch (e) { say(why(e)); b.disabled = false; } };
      info.append(sm); row.append(info, b); return row;
    }));
    if (!rows.length) list.textContent = '還沒有自訂密語。';
  };
  more.onclick = () => add('wood', 20); m.querySelector<HTMLElement>('.back')!.onclick = back; add();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(form), day = String(f.get('until') ?? ''), end = day ? new Date(`${day}T00:00`) : null;
    if (end) end.setDate(end.getDate() + 1); // 到期日當天仍可使用
    const items = [...box.children].map((r) => [r.querySelector('select')!.value, Number(r.querySelector('input')!.value)] as [ItemId, number]);
    try { draw(await codes.add({ text: String(f.get('text')), name: String(f.get('name')), items, expires: end ? end.getTime() : null })); form.reset(); box.replaceChildren(); add(); say('已新增，現在就可以使用', true); } catch (err) { say(why(err)); }
  };
  try { draw(await codes.list()); } catch (e) { list.textContent = ''; say(why(e)); }
}
