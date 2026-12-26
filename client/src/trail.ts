import type { SaveData } from '../../shared/save.ts';
import { findLeaf, foundIn, isTrail, leafOf, TRAIL, trailDone, trailFull, TRAIL_IDS, trailName, TRAILS, trailSpots, trailSum } from '../../shared/trail.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Game } from './game.ts';
import { leafGeo, mesh } from './models.ts';

/** 小地圖標出地點、按 E 查看的距離 */
const SEE = 13, REACH = 1.7;
/** 探索筆記：散落在地圖上的紀錄與隱藏地點 */
export class TrailRun implements Extra {
  private g: Game;
  private list: { i: number; x: number; z: number }[] = [];
  constructor(g: Game) { this.g = g; }
  load() {
    const g = this.g, { s, p } = g; this.list = [];
    if (s.mode || s.rush || s.arena || s.visit || s.week !== undefined || !isTrail(p.zone)) return;
    this.list = trailSpots(s, p.zone, g.world, g.zone.seed);
    for (const o of this.list) g.put(`leaf${o.i}`, mesh(leafGeo(o.i === 3)), o.x, o.z, (o.i * 1.7) % 6);
  }
  get spots(): Spot[] { return this.list.map((o) => ({ x: o.x, z: o.z, r: REACH, hint: o.i === 3 ? 'E 調查隱藏地點' : 'E 閱讀探索筆記', use: () => this.read(o) })); }
  get marks(): Mark[] { const p = this.g.p; return this.list.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < SEE).map((o) => ({ x: o.x, z: o.z, name: o.i === 3 ? '？' : '筆記', color: '#ffe08a' })); }
  private read(o: { i: number; x: number; z: number }) {
    const g = this.g, z = g.p.zone; if (!isTrail(z)) return;
    const full = trailFull(g.s), r = findLeaf(g.s, z, o.i), l = leafOf(z, o.i); if (!r) return;
    this.list.splice(this.list.indexOf(o), 1); g.drop(`leaf${o.i}`); g.powers.wave('#ffe08a', 2, o.x, o.z); sfx.secret();
    g.give('token', r.token, o.x, o.z); g.gain(TRAIL.xp);
    g.ui.toast(`${o.i === 3 ? '🧭' : '📒'} ${l.name}：${l.text}`, 'info');
    if (r.done) { sfx.fanfare(); g.ui.toast(`${trailName(z)}的探索筆記全部找齊！永久加成：${TRAILS[z].perk}`, 'good'); }
    if (!full && trailFull(g.s)) g.ui.toast(`踏遍所有地圖！近戰與遠程傷害 +${TRAIL.all * 100}%，生命上限 +${TRAIL.hp}`, 'good');
    g.ui.dirty(); g.ui.save();
  }
}
/** 圖鑑裡的探索筆記頁 */
export function trailPage(s: SaveData): string {
  const done = TRAIL_IDS.filter((z) => trailDone(s, z)).length;
  return `<p>每張地圖散落著 3 頁筆記，還有 1 處藏得很遠的隱藏地點，靠近時小地圖會標出來。找齊一張地圖就得到永久加成，輪迴後也會保留。已找到 <b>${trailSum(s)}</b> / ${TRAIL_IDS.length * TRAIL.n}，找齊 ${done} / ${TRAIL_IDS.length} 張地圖。</p>
    <p class="note">全部找齊再加：近戰與遠程傷害 +${TRAIL.all * 100}%、生命上限 +${TRAIL.hp}。</p>
    <div class="leaves">${TRAIL_IDS.map((z) => { const got = foundIn(s, z), ok = trailDone(s, z); return `<details class="${ok ? 'got' : ''}" ${got.length && !ok ? 'open' : ''}><summary><b>${trailName(z)}</b><span>${got.length}/${TRAIL.n}</span><small class="${ok ? 'ok' : ''}">${ok ? '✅ ' : ''}${TRAILS[z].perk}</small></summary>${[0, 1, 2, 3].map((i) => { const l = leafOf(z, i); return got.includes(i) ? `<p><b>${i === 3 ? '🧭' : '📒'} ${l.name}</b>${l.text}</p>` : `<p class="unknown">${i === 3 ? '🧭 尚未找到隱藏地點' : '📒 尚未找到'}</p>`; }).join('')}</details>`; }).join('')}</div>`;
}
