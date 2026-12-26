import { BEACON_TOP, BEAMS, beaconLv } from '../../shared/beacon.ts';
import { item } from '../../shared/items.ts';
import { addFeed, breed, breedLock, butcher, FEED, HERD, HERD_IDS, PEN } from '../../shared/ranch.ts';
import type { HerdId } from '../../shared/ranch.ts';
import { GATES, gatesOpen, GRADE_IDS, REALM_GRADES, REALM_IDS, REALMS } from '../../shared/realm.ts';
import type { RealmGrade, RealmId } from '../../shared/realm.ts';
import { COMPASS_WORLD, compassCost, compassLock } from '../../shared/realmmap.ts';
import type { Cost } from '../../shared/recipes.ts';
import { nextStorage, upgradeStorage } from '../../shared/rules.ts';
import type { Building } from '../../shared/save.ts';
import { canPay, stock } from '../../shared/stock.ts';
import { offering, ownedMarks, SUMMON, summonLock, summonOf, trophyFrom } from '../../shared/summon.ts';
import { foeName } from '../../shared/world.ts';
import { ZONES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';

/** 避難所的特殊設施：畜欄、信標與召喚祭壇的面板 */
export const isEstate = (t?: string) => t === 'pen' || t === 'beacon' || t === 'altar' || t === 'compass';
let kill: string | null = null;
export const estateReset = () => { kill = null; };

export function estatePanel(g: Game, b: Building, cost: (c: Cost) => string, grid: string): string {
  return b.t === 'pen' ? penPanel(g, b, grid) : b.t === 'beacon' ? beaconPanel(g, b, cost) : b.t === 'compass' ? compassPanel(g) : altarPanel(g);
}
function penPanel(g: Game, b: Building, grid: string): string {
  const s = g.s, herd = b.herd ?? [], feed = Math.floor(b.feed ?? 0), days = herd.length ? (b.feed ?? 0) / (herd.length * PEN.eat * 24) : 0;
  const rows = herd.map((a, i) => {
    const d = HERD[a.k], young = a.age < PEN.adult, ask = kill === `${b.id}:${i}:${a.k}`;
    const text = young ? `幼崽・還要 ${Math.ceil(PEN.adult - a.age)} 小時長大` : d.out ? `下次產出${item(d.out).name}：${Math.max(1, Math.ceil(d.every - a.prog))} 小時後` : '沒有產物，但肉最多';
    return `<div class="recipe"><div class="ic">${d.icon}</div><div>${young ? '小' : ''}${d.name}<small>${text}</small><small>宰殺：${d.meat.map(([id, n]) => `${item(id).name}×${n}`).join('、')}</small></div><button data-act="penkill" data-v="${i}" ${young ? 'disabled' : ''}>${ask ? '確定？' : '宰殺'}</button></div>`;
  }).join('');
  const kinds = HERD_IDS.filter((k) => herd.some((a) => a.k === k));
  const breeds = kinds.map((k) => { const lock = breedLock(s, b, k); return `<button data-act="penbreed" data-v="${k}" ${lock ? 'disabled' : ''}>${HERD[k].icon} 繁殖${HERD[k].name}${lock ? `<small>${lock}</small>` : ''}</button>`; }).join('');
  const foods = Object.keys(FEED).filter((id) => stock(s, id)).map((id) => `<button data-act="penfeed" data-v="${id}">${item(id).icon} ${item(id).name}（${stock(s, id)}）<small>每個 ${FEED[id]} 份</small></button>`).join('');
  return `<h2>畜欄 ${herd.length}/${PEN.cap}</h2><div class="job">飼料 <b>${feed}/${PEN.feed}</b>${herd.length ? `・約可吃 <b>${days.toFixed(1)}</b> 天` : ''}<div class="bar" style="--c:var(--accent)"><i style="width:${feed / PEN.feed * 100}%"></i></div></div>
    <div class="scroll"><h3>產物</h3><div class="grid" style="grid-template-columns:repeat(4,56px)">${grid}</div>${rows || `<p class="note">還沒有動物。到松樹林、採石場、加油站、孤島或港口，按 C 潛行靠近野生動物，再用作物或種子餵食幾次，牠就會跟你回家。</p>`}
    ${breeds ? `<h3>繁殖（每次用飼料 ${PEN.breedFeed} 份，每天一次）</h3><div class="crops">${breeds}</div>` : ''}<h3>添加飼料</h3><div class="crops">${foods || '<p class="note">沒有飼料。纖維、種子與各種作物都可以餵。</p>'}</div></div>
    <div class="row"><button data-act="takeall">全部拿取</button></div>`;
}
function beaconPanel(g: Game, b: Building, cost: (c: Cost) => string): string {
  const lv = beaconLv(g.s), up = nextStorage(b), locked = up && g.p.level < up.lv;
  return `<h2>信標 等級 ${lv}/${BEACON_TOP}</h2><p class="note">在避難所裡永久生效；升到最高級後，離開避難所也保有一半效果。</p><div class="scroll beams">${[1, 2, 3].map((n) => `<div class="recipe ${lv >= n ? '' : 'locked'}"><div class="ic">${lv >= n ? '✨' : '🔒'}</div><div>第 ${n} 級<small>${BEAMS.filter((x) => x.lv === n).map((x) => x.text).join('・')}${n === BEACON_TOP ? '・離家也有一半效果' : ''}</small></div></div>`).join('')}</div>
    ${up ? `<div class="job upbox"><div>升到第 ${lv + 1} 級<small>${cost(up.cost)}</small></div><button class="main" data-act="beaconup" ${!locked && canPay(g.s, up.cost) ? '' : 'disabled'}>${locked ? `等級 ${up.lv}` : '升級'}</button></div>` : '<div class="job">已是最高等級</div>'}`;
}
/** 界門羅盤選定的世界；沒選就隨機 */
let pick: RealmId | undefined;
function compassPanel(g: Game): string {
  const s = g.s, open = gatesOpen(s), have = stock(s, 'rift_shard');
  return `<h2>界門羅盤</h2><p class="note">花異界結晶（家中箱子與背包共 <b>${have}</b> 顆），馬上在野外打開一座傳送門。同時最多 ${GATES} 座${open.length ? `，<b class="${open.length < GATES ? '' : 'no'}">目前開著 ${open.length} 座：${open.map((x) => `${ZONES[x.z].name.replace(' 1F', '')}（${x.g} 級）`).join('、')}</b>` : ''}。</p>
    <h3>要去的世界</h3><div class="crops"><button data-act="gateto" data-v="" class="${pick ? '' : 'on'}">🎲 隨機</button>${REALM_IDS.map((w) => `<button data-act="gateto" data-v="${w}" class="${pick === w ? 'on' : ''}">${REALMS[w].icon} ${REALMS[w].name}<small>結晶 +${COMPASS_WORLD}</small></button>`).join('')}</div>
    <div class="scroll">${GRADE_IDS.map((k) => {
      const d = REALM_GRADES[k], n = compassCost(k, pick), lock = compassLock(s, k, pick);
      return `<div class="recipe ${lock ? 'locked' : ''}"><div class="ic" style="color:${d.color}">${k}</div><div>${k} 級傳送門<small>建議等級 ${d.lv}・開放 ${d.hours} 小時</small><small class="${have < n ? 'no' : ''}">${item('rift_shard').name} ${have}/${n}</small></div><button data-act="gateopen" data-v="${k}" ${lock ? 'disabled' : ''}>${lock && have >= n ? lock : '開啟'}</button></div>`;
    }).join('')}</div>`;
}
function altarPanel(g: Game): string {
  const s = g.s, log = summonOf(s);
  return `<h2>召喚祭壇</h2><p class="note">打倒各地首領可取得印記。獻上幾種不同的印記，就能挑戰${foeName('overlord')}，次數不限。中途離開或倒下，印記不會退回。</p>
    <div class="marks">${ownedMarks(s).map(([id, n]) => `<span class="${n ? '' : 'no'}" title="${trophyFrom(id).map((t) => foeName(t)).join('、')}">${item(id).icon} ${item(id).name} ×${n}<small>${trophyFrom(id).map((t) => foeName(t)).join('、')}</small></span>`).join('')}</div>
    <div class="scroll">${SUMMON.map((r, i) => {
      const lock = summonLock(s, i), use = offering(s, i);
      return `<div class="recipe ${i > log.best ? 'locked' : ''}"><div class="ic">${['🌑', '🔥', '🌋'][i]}</div><div>${r.name}${log.best > i ? ' ✔' : ''}<small>生命 ×${r.hp}・傷害 ×${r.dmg}</small><small>獎勵：${r.items.map(([id, n]) => `${item(id).name}×${n}`).join('、')}、詞綴裝備</small><small class="${lock ? 'no' : ''}">${lock ?? `獻上：${use!.map((id) => item(id).name).join('、')}`}</small></div><button class="main" data-act="summon" data-v="${i}" ${lock ? 'disabled' : ''}>召喚</button></div>`;
    }).join('')}</div>${log.n ? `<p class="note">累計打倒 ${log.n} 次</p>` : ''}`;
}
/** 處理按鈕；回傳 true 表示已處理 */
export function estateAct(g: Game, act: string, v: string): boolean {
  if (!['penfeed', 'penbreed', 'penkill', 'beaconup', 'summon', 'gateto', 'gateopen'].includes(act)) return false;
  const b = g.panel?.build, bad = (t: string) => { sfx.error(); g.ui.toast(t, 'bad'); };
  if (act !== 'penkill') kill = null;
  if (!b) return true;
  if (act === 'penfeed') { const r = addFeed(g.s, b, v); if (typeof r === 'string') bad(r); else { sfx.eat(); g.ui.toast(`加了 ${r} 份飼料`, 'good'); g.ui.save(); } }
  else if (act === 'penbreed') { const r = breed(g.s, b, v as HerdId); if (r) bad(r); else { sfx.level(); g.ui.toast(`小${HERD[v as HerdId].name}出生了！`, 'good'); g.gain(20); g.ui.save(); } }
  else if (act === 'penkill') {
    const i = Number(v), key = `${b.id}:${i}:${b.herd?.[i]?.k}`;
    if (kill !== key) { kill = key; g.ui.dirty(); return true; }
    kill = null; const r = butcher(b, i);
    if (typeof r === 'string') bad(r); else { sfx.hit(); for (const [id, n] of r) g.give(id, n); g.ui.save(); }
  } else if (act === 'beaconup') { const r = upgradeStorage(g.s, b); if (r) bad(r); else { sfx.level(); g.powers.wave('#8fd8ff', 7, b.x * 2 + 1, b.z * 2 + 1); g.jobChanged(b); g.ui.toast('信標升級完成', 'good'); g.ui.save(); } }
  else if (act === 'gateto') pick = REALM_IDS.find((w) => w === v);
  else if (act === 'gateopen') { const r = g.openGate(v as RealmGrade, pick); if (r) bad(r); }
  else if (act === 'summon') { const r = g.enterAbyss(Number(v)); if (r) bad(r); }
  g.ui.dirty(); return true;
}
