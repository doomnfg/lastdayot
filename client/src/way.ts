import { item } from '../../shared/items.ts';
import { whereFrom } from '../../shared/follow.ts';
import { chapterOf, plotReady, bringKey } from '../../shared/plot.ts';
import { restOf } from '../../shared/put.ts';
import { GOAL_PARTS, GOALS } from '../../shared/rules.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { foeName } from '../../shared/world.ts';
import { ZONES } from '../../shared/zones.ts';
import type { EnemyType, ZoneId } from '../../shared/zones.ts';
import { modal } from './ui.ts';

/** 主線指路：下一步去哪裡、建議等級 */
export interface Step { text: string; z?: ZoneId }
const ADVICE = [1, 2, 5, 8, 12, 16];
export const adviceLv = (z: ZoneId) => Math.max(ZONES[z].lv ?? 1, ADVICE[Math.min(5, ZONES[z].danger)]);
const top = (z: ZoneId): ZoneId => ZONES[z].up ?? z, plain = (z: ZoneId) => ZONES[z].name.replace(/ (1F|B1)$/, '');
const DIR = ['南', '東南', '東', '東北', '北', '西北', '西', '西南'];
const toward = (d: { x: number; z: number }) => `${DIR[((Math.round(Math.atan2(d.x, d.z) / (Math.PI / 4)) % 8) + 8) % 8]}方 ${Math.max(1, Math.round(Math.hypot(d.x, d.z)))} 公尺`;
const den = (t: EnemyType) => (Object.keys(ZONES) as ZoneId[]).filter((z) => ZONES[z].enemies[t] && !['realm', 'abyss', 'maze'].includes(z)).sort((a, b) => ZONES[a].danger - ZONES[b].danger || (ZONES[b].enemies[t] ?? 0) - (ZONES[a].enemies[t] ?? 0))[0];
const travel = (s: SaveData, z: ZoneId, why: string): Step => {
  if (s.player.zone === z) return { text: why, z };
  const lv = adviceLv(z), low = s.player.level < lv;
  return { text: `${top(z) === s.player.zone ? `到${ZONES[z].name}` : `前往${plain(top(z))}`}・${low ? `<b class="no">建議等級 ${lv}</b>` : why}`, z: top(z) };
};
/** clue 為線索相對玩家的位置 */
export function nextStep(s: SaveData, clue?: { x: number; z: number } | null): Step | null {
  if (s.week !== undefined || s.mode || s.visit) return null;
  const c = chapterOf(s);
  if (c && !plotReady(s) && s.goal >= 6) for (let i = 0; i < c.goals.length; i++) {
    const g = c.goals[i];
    if (g.k === 'bring') {
      const lack = Object.entries(restOf(s, bringKey(s, i), g.cost)).find(([id, n]) => stock(s, id) < n!);
      if (lack) { const from = whereFrom(lack[0]); return { text: `還缺${item(lack[0]).name} ${lack[1]! - stock(s, lack[0])} 個${from ? `：${from}` : ''}`, z: (Object.keys(ZONES) as ZoneId[]).find((k) => !ZONES[k].up && from.includes(`・${plain(k)}`)) }; }
    } else if (!s.plot!.prog[i] || (g.k === 'kill' && s.plot!.prog[i] < g.n)) {
      if (g.k === 'kill') { const z = den(g.t); if (z) return travel(s, z, `${foeName(g.t)}在這一帶出沒`); continue; }
      if (g.k === 'find' && s.player.zone === g.z && clue) return { text: `${g.name}在${toward(clue)}`, z: g.z };
      return travel(s, g.z, g.k === 'boss' ? '首領在小地圖的紅點' : g.name);
    }
  }
  const z = GOALS[s.goal]?.z;
  return z && s.player.zone !== z ? travel(s, z, '世界地圖上有標示') : null;
}

/** 目標清單：三個階段、完成狀態與獎勵 */
export function goalsPage(s: SaveData, close: () => void, plot: () => void) {
  const got = s.got ?? [];
  const list = GOAL_PARTS.map(([name, from], i) => {
    const to = GOAL_PARTS[i + 1]?.[1] ?? GOALS.length, n = GOALS.slice(from, to).filter((_, k) => got.includes(from + k)).length;
    return `<details ${s.goal >= from && s.goal < to ? 'open' : ''}><summary><b>${name}</b><span>${n}/${to - from}</span></summary><ul>${GOALS.slice(from, to).map((g, k) => { const id = from + k, ok = got.includes(id); return `<li class="${ok ? 'ok' : id === s.goal ? 'now' : ''}"><span>${ok ? '✓ ' : id === s.goal ? '▶ ' : ''}${g.text}${!ok && g.z ? `<small>建議等級 ${adviceLv(g.z)}</small>` : ''}</span><em>${g.gift.map(([x, c]) => `<i title="${item(x).name}">${item(x).icon}</i>×${c}`).join(' ')}</em></li>`; }).join('')}</ul></details>`;
  }).join('');
  const m = modal(`<div class="card goals"><h2>🎯 生存目標</h2><p>不必照順序，先做到哪一項就先拿獎勵。</p>${list}<div class="row"><button id="gplot">查看主線（L）</button><button class="main" id="gx">關閉</button></div></div>`);
  m.querySelector<HTMLElement>('#gx')!.onclick = close; m.querySelector<HTMLElement>('#gplot')!.onclick = plot;
}
