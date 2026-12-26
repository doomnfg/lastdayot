import { analyze, byBand, JUDGE, LOG, MODES, newRule, pick, RULE_V, toCsv } from '../../shared/bosslog.ts';
import type { BossMode, BossRow, BossStat, Filter, Verdict } from '../../shared/bosslog.ts';
import { isItem, item } from '../../shared/items.ts';
import { ENEMIES } from '../../shared/zones.ts';
import { bosslog } from './net.ts';
import { modal } from './ui.ts';

const NAME: Record<Verdict, string> = { few: '資料不足', weak: '偏弱', ok: '適中', hard: '偏強' };
const n0 = (v: number) => Math.round(v).toLocaleString(), pct = (v: number) => `${Math.round(v * 100)}%`, clock = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒` : `${Math.round(s)} 秒`);
const range = ([a, b]: [number, number]) => (Math.round(a) === Math.round(b) ? '' : `<small>${n0(a)}–${n0(b)}</small>`);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const weapon = (r: BossRow) => (isItem(r.wp) ? `${item(r.wp).name}${r.up ? ` +${r.up}` : ''}` : r.wp === 'fist' ? '徒手' : '—');

/** 首領強度分析：只有管理者能開啟 */
export async function bossPage(back: () => void) {
  const m = modal(`<div class="card wide bosses"><h2>📊 首領強度分析</h2><div class="row filters"><label>來源<select name="mode"><option value="">全部</option>${Object.entries(MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label>版本<select name="v"><option value="">全部</option></select></label><label>期間<select name="d"><option value="0">全部</option><option value="1">最近 1 天</option><option value="7">最近 7 天</option><option value="30">最近 30 天</option></select></label></div>
    <div class="body">讀取中…</div><p class="err" role="alert"></p><div class="row"><button class="csv" disabled>下載 CSV</button><button class="main back">返回</button></div></div>`, 'title');
  const body = m.querySelector<HTMLElement>('.body')!, sel = (n: string) => m.querySelector<HTMLSelectElement>(`select[name=${n}]`)!, csv = m.querySelector<HTMLButtonElement>('.csv')!;
  m.querySelector<HTMLElement>('.back')!.onclick = back;
  let rows: BossRow[] = [], open = '';
  try { rows = await bosslog.all(); } catch (e) { body.textContent = ''; m.querySelector('.err')!.textContent = e instanceof Error ? e.message : String(e); return; }
  for (const v of [...new Set(rows.map((r) => r.v))].sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))) sel('v').append(new Option(`v${v}`, v));
  // 30 級以上首領的規則在 RULE_V 改過，新舊紀錄預設分開看
  sel('v').options[0].text = '全部（新舊混合）'; sel('v').options[0].after(new Option(`強度調整後（v${RULE_V} 起）`, 'new'), new Option(`強度調整前（v${RULE_V} 以前）`, 'old')); if (rows.length) sel('v').value = rows.some((r) => newRule(r.v)) ? 'new' : 'old';
  const now = () => { const f: Filter = {}, d = Number(sel('d').value); if (sel('mode').value) f.mode = sel('mode').value as BossMode; const v = sel('v').value; if (v === 'new' || v === 'old') f.rule = v; else if (v) f.v = v; if (d) f.since = Date.now() - d * 86_400_000; return pick(rows, f); };
  const key = (s: BossStat) => `${s.t}|${s.mode}|${s.sub}`;
  const detail = (s: BossStat, list: BossRow[]) => {
    const g = list.filter((r) => r.t === s.t && r.mode === s.mode && r.sub === s.sub);
    return `<tr class="more"><td colspan="9"><b>依玩家等級</b><table><tr><th>等級</th><th>場次</th><th>勝率</th><th>攻擊力</th><th>每秒傷害</th><th>耗時</th></tr>${byBand(g).map((b) => `<tr><td>${b.name}</td><td>${b.n}</td><td>${pct(b.wins / b.n)}</td><td>${b.wins ? n0(b.atk) : '—'}</td><td>${b.wins ? n0(b.dps) : '—'}</td><td>${b.sec ? clock(b.sec) : '—'}</td></tr>`).join('')}</table>
      <b>最近 10 場</b><table><tr><th>時間</th><th>結果</th><th>等級</th><th>主要武器</th><th>攻擊力</th><th>每秒傷害</th><th>耗時</th><th>受到傷害</th></tr>${g.slice(0, 10).map((r) => `<tr><td>${new Date(r.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>${r.win ? '擊倒' : `倒下（首領剩 ${r.rest}%）`}</td><td>${r.lv}${r.loop ? `・輪迴 ${r.loop}` : ''}</td><td>${esc(weapon(r))}</td><td>${n0(r.atk)}</td><td>${n0(r.dps)}</td><td>${clock(r.sec)}</td><td>${n0(r.taken)} / ${n0(r.hp)}</td></tr>`).join('')}</table></td></tr>`;
  };
  const draw = () => {
    const list = now(), stats = analyze(list); csv.disabled = !list.length;
    if (!list.length) { body.innerHTML = '<p>還沒有符合條件的紀錄。玩家更新到 v0.69.0 之後打首領，才會開始累積。</p>'; return; }
    body.innerHTML = `<p>共 ${list.length} 場、${new Set(list.map((r) => r.p)).size} 位玩家${rows.length >= LOG.read ? `（只讀取最近 ${LOG.read.toLocaleString()} 場）` : ''}。等級、攻擊力與耗時是<b>擊倒時的中位數</b>，小字為中間一半玩家的範圍。點一列看細節。</p>
      <div class="scrollx"><table class="stats"><tr><th>首領</th><th>場次</th><th>勝率</th><th>等級</th><th>攻擊力</th><th>每秒傷害</th><th>耗時</th><th>受傷</th><th>判讀</th></tr>${stats.map((s) => `<tr data-k="${key(s)}" tabindex="0"><td>${ENEMIES[s.t].name}<small>${MODES[s.mode]}${s.sub ? `・${esc(s.sub)}` : ''}・生命 ${n0(s.bhp)}</small></td><td>${s.n}<small>${s.players} 人</small></td><td>${pct(s.rate)}</td>${s.wins ? `<td>${n0(s.lv)}${range(s.lvs)}</td><td>${n0(s.atk)}${range(s.atks)}</td><td>${n0(s.dps)}</td><td>${s.sec ? clock(s.sec) : '—'}</td><td>${pct(s.hurt)}</td>` : '<td colspan="5">還沒有人擊倒</td>'}<td><span class="v-${s.verdict}">${NAME[s.verdict]}</span>${s.verdict === 'weak' || s.verdict === 'hard' ? `<small>生命可試 ×${s.tune}</small>` : ''}</td></tr>${open === key(s) ? detail(s, list) : ''}`).join('')}</table></div>
      <details><summary>欄位與判讀方式</summary><ul><li>攻擊力：每次親手命中的基礎傷害，已含等級技能與裝備加成，不含爆頭、暴擊與隨機浮動。每秒傷害是整場平均，包含寵物與砲塔。</li><li>受傷：戰鬥中受到的傷害占生命上限的比例，中途補血後可能超過 100%。</li><li>偏弱：勝率 ${pct(JUDGE.easyRate)} 以上、${JUDGE.fast} 秒內打倒，而且受傷低於 ${pct(JUDGE.easyHurt)}。偏強：勝率低於 ${pct(JUDGE.hardRate)}，或要打超過 ${JUDGE.slow} 秒。少於 ${JUDGE.min} 場不判讀。</li><li>生命倍率只是起點，以 ${JUDGE.aim} 秒左右打完估算，調整後請再觀察。</li><li>中途離開的戰鬥不會記錄。首領連戰與每週挑戰使用固定裝備，請和一般戰鬥分開看。</li></ul></details>`;
    body.querySelectorAll<HTMLElement>('[data-k]').forEach((tr) => { const go = () => { open = open === tr.dataset.k ? '' : tr.dataset.k!; const y = body.scrollTop; draw(); body.scrollTop = y; }; tr.onclick = go; tr.onkeydown = (e) => { if (e.key === 'Enter') go(); }; });
  };
  m.querySelectorAll('select').forEach((s) => { s.onchange = () => { open = ''; draw(); }; });
  csv.onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', toCsv(now())], { type: 'text/csv' })); a.download = `ldid-boss-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  draw();
}
