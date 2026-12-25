import { NOTE } from '../../shared/social.ts';
import type { NoteRow } from '../../shared/social.ts';
import { sfx } from './audio.ts';
import { newRun, social } from './net.ts';
import { modal } from './ui.ts';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const ago = (at: number) => { const m = Math.max(0, Math.floor((Date.now() - at) / 60000)); return m < 1 ? '剛剛' : m < 60 ? `${m} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : `${Math.floor(m / 1440)} 天前`; };
/** 避難所留言板；host 與 player 相同時是自己的。內容一律以純文字放入 */
export async function notesPage(player: number, host: number, name: string, close: () => void) {
  const own = player === host;
  const m = modal(`<div class="card wide notes"><h2>📝 <span></span></h2>${own ? '<p class="note">參觀過你避難所的朋友留下的話。</p>' : `<div class="leave"><input maxlength="${NOTE.len}" aria-label="留言內容" placeholder="留一句話給對方（最多 ${NOTE.len} 字）" autocomplete="off"><button class="main" id="ntgo" disabled>留言</button></div>`}<div class="mbody">讀取中…</div><p class="err" role="alert"></p><div class="row"><button id="ntno">返回</button></div></div>`);
  const box = m.querySelector<HTMLElement>('.mbody')!, out = m.querySelector<HTMLElement>('.err')!, live = () => box.isConnected;
  m.querySelector('h2 span')!.textContent = own ? '我的留言板' : `${name}的留言板`;
  m.querySelector<HTMLElement>('#ntno')!.onclick = close;
  const draw = (rows: NoteRow[]) => {
    if (!live()) return;
    box.replaceChildren(...rows.map((r) => {
      const d = document.createElement('div'), h = document.createElement('b'), t = document.createElement('p'), i = document.createElement('small');
      h.textContent = r.name; t.textContent = r.text; i.textContent = ago(r.at); d.append(h, i, t);
      if (own || r.mine) { const b = document.createElement('button'); b.textContent = '刪除'; b.setAttribute('aria-label', `刪除${r.name}的留言`); b.onclick = async () => { if (b.textContent === '刪除') { b.textContent = '確定刪除？'; return; } b.disabled = true; try { draw(await social.del(player, host, r.id)); } catch (e) { b.disabled = false; out.textContent = why(e); } }; d.append(b); }
      return d;
    }));
    if (!rows.length) box.textContent = own ? '還沒有人留言。去參觀別人的避難所，也許對方會回訪。' : '還沒有人留言，當第一個吧！';
  };
  const put = m.querySelector('input'), ok = m.querySelector<HTMLButtonElement>('#ntgo');
  if (put && ok) {
    let run = newRun();
    put.oninput = () => { ok.disabled = !put.value.trim(); };
    ok.onclick = async () => { ok.disabled = true; out.textContent = ''; try { draw(await social.add(player, host, run, put.value)); run = newRun(); if (live()) put.value = ''; sfx.craft(); } catch (e) { sfx.error(); if (live()) { ok.disabled = false; out.textContent = why(e); } } };
    put.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing && !ok.disabled) ok.click(); };
  }
  try { draw(await social.notes(player, host)); } catch (e) { if (live()) { box.textContent = ''; out.textContent = why(e); } }
}
