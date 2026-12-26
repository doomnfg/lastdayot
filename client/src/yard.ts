import { below } from '../../shared/cellar.ts';
import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import type { Building, SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { TREES } from '../../shared/orchard.ts';
import * as Y from '../../shared/yard.ts';
import type { FruitTree } from '../../shared/zones.ts';

/** 果樹園、灑水器、蜂箱與釀酒桶的面板 */
const span = (m: number) => { const n = Math.ceil(m), d = Math.floor(n / 1440), h = Math.floor((n % 1440) / 60); return d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${n % 60} 分` : `${n} 分`; };
const bar = (f: number, text: string) => `<div class="bar" style="--c:var(--accent)"><i style="width:${Math.round(f * 100)}%"></i><span>${text}</span></div>`;
const row = (icon: string, name: string, text: string, btn: string) => `<div class="recipe"><div class="ic">${icon}</div><div>${name}<small>${text}</small></div>${btn}</div>`;
const need = (s: SaveData, id: string, n: number) => { const h = stock(s, id); return `<span class="${h < n ? 'no' : ''}">${item(id).name} ${h}/${n}</span>`; };

/** 菜圃與果樹共用的照顧狀態與施肥按鈕 */
export function careRow(s: SaveData, b: Building): string {
  const on = [b.wet ? '💦 灑水器：生長時間 −20%' : '', b.bees ? '🐝 蜂箱：收成變多' : '', (b.warm ?? 0) > s.time ? '🏡 溫室：當成當季來長' : '', b.rich ? `🌿 肥料：接下來 ${b.rich} 次收成時間減半` : ''].filter(Boolean), have = stock(s, 'compost');
  return `<div class="job"><small>${on.join('・') || '附近蓋灑水器、蜂箱、溫室，或施肥，可以長得更快、收得更多'}</small><div class="row"><button data-act="fert" ${have ? '' : 'disabled'}>${item('compost').icon} 施肥（持有 ${have}）</button></div></div>`;
}
function grove(s: SaveData, b: Building): string {
  const t = b.tree;
  if (!t) return `<div class="job"><p class="note">種下一棵果樹：需要${need(s, 'sapling', 1)}，再加上想種的水果 ${Y.GROVE.fruit} 個。樹苗在摘水果時偶爾會得到。兩天後開始結果，之後每天都能摘，最多留 ${Y.GROVE.max} 次。</p></div><div class="scroll">${Y.TREE_IDS.map((k) => { const f = Y.fruitOf(k), ok = stock(s, 'sapling') > 0 && stock(s, f) >= Y.GROVE.fruit; return row(item(f).icon, TREES[k].name, need(s, f, Y.GROVE.fruit), `<button data-act="grow" data-v="${k}" ${ok ? '' : 'disabled'}>種下</button>`); }).join('')}</div>`;
  const left = Y.treeLeft(b, s.time), full = t.out >= Y.GROVE.max, f = item(Y.fruitOf(t.k));
  return `<div class="job">${f.icon} <b>${TREES[t.k].name}</b>・${t.out ? `有 ${t.out} 次果實可以摘` : t.young ? '還在長大' : '正在結果'}${full ? bar(1, '果實已經長滿，快摘下來') : bar(left.f, `下一次還要 ${span(left.min)}`)}<div class="row"><button class="main" data-act="pickfruit" ${t.out ? '' : 'disabled'}>摘水果</button><button data-act="digtree" ${t.out ? 'disabled' : ''}>移走果樹（退回樹苗）</button></div></div>${careRow(s, b)}`;
}
function hive(s: SaveData, b: Building): string {
  const n = Y.flowers(s, b), r = Y.honeyRate(s, b), full = b.full ?? 0;
  return `<div class="job">${item('honey').icon} 蜂蜜 <b>${full}/${Y.HIVE.cap}</b>${full >= Y.HIVE.cap ? '（滿了）' : r ? `・每 ${Y.HIVE.min / 60} 小時 +${r}` : ''}<p class="note">${n ? `附近有 ${n} 處正在生長的作物或果樹${n > Y.HIVE.most ? `，蜜蜂最多照顧到 ${Y.HIVE.most} 處的量` : ''}。` : '3 格內沒有正在生長的作物或果樹，蜜蜂採不到花蜜。'}附近的菜圃每收成 1 份有 20% 機率多得一份，果樹每次多摘 1 個。</p><button class="main" data-act="honeyget" ${full ? '' : 'disabled'}>取出蜂蜜</button></div>`;
}
function cask(s: SaveData, b: Building): string {
  const w = b.brew, deep = below(b.x), note = `<p class="note">${deep ? '放在地下室，發酵速度 ×1.5。' : '蓋在地下室時，發酵速度 ×1.5。'}果汁與酒可以賣給河谷村的酒館。</p>`;
  if (w) {
    const now = Y.brewNow(s, b), left = Y.brewLeft(s, b), goal = w.k === 'juice' ? 'juice' : now === 'wine2' ? 'wine3' : now === 'wine1' ? 'wine2' : 'wine1';
    return `<div class="job">${now ? `${item(now).icon} 現在取出是 <b>${item(now).name} ×${w.n}</b>` : `<b>${w.k === 'juice' ? '果汁壓製中' : '果酒發酵中'}</b>`}<p>${left ? `再 ${span(left)}會變成${item(goal).name}` : '已經是最好的狀態'}</p>${note}<button class="main" data-act="brewget" ${now ? '' : 'disabled'}>取出</button></div>`;
  }
  const rows = Y.MASH.filter((id) => stock(s, id)).map((id) => { const ok = stock(s, id) >= Y.BREW.fruit && stock(s, 'empty_bottle') >= Y.BREW.bottles, b2 = (k: string, t: string) => `<button data-act="brew" data-v="${k}:${id}" ${ok ? '' : 'disabled'}>${t}</button>`; return row(item(id).icon, item(id).name, need(s, id, Y.BREW.fruit), `<span class="row">${b2('juice', '果汁')}${b2('wine', '釀酒')}</span>`); }).join('');
  return `<div class="job">每桶用 ${Y.BREW.fruit} 個同種水果與${need(s, 'empty_bottle', Y.BREW.bottles)}，做出 ${Y.BREW.bottles} 瓶。<p class="note">果汁 4 小時就好。果酒放 1 天是新釀、3 天是陳年、7 天是窖藏，愈久愈好。</p>${note}</div><div class="scroll">${rows || '<p>還沒有可以釀的水果：八種樹上的水果、草莓與莓果都可以。</p>'}</div>`;
}
/** 不是這幾種設施時回傳 null */
export function yardPanel(s: SaveData, b: Building): string | null {
  if (b.t === 'grove') return grove(s, b);
  if (b.t === 'hive') return hive(s, b);
  if (b.t === 'cask') return cask(s, b);
  if (b.t === 'sprinkler') { const n = s.builds.filter((x) => (x.t === 'garden' || x.t === 'grove') && Math.max(Math.abs(x.x - b.x), Math.abs(x.z - b.z)) <= Y.CARE_RANGE).length; return `<div class="job">💦 正在照顧 <b>${n}</b> 塊菜圃與果樹園<p class="note">${Y.CARE_RANGE} 格內的生長時間 −20%，不用電也不用加水。多台重疊不會加倍。</p></div>`; }
  return null;
}
export function yardAct(s: SaveData, b: Building | undefined, act: string, v: string): { err?: string; msg?: string } | null {
  if (!['grow', 'pickfruit', 'digtree', 'fert', 'honeyget', 'brew', 'brewget'].includes(act)) return null;
  if (!b) return { err: '找不到設施' };
  const done = (err: string | null, msg: string) => (err ? { err } : { msg });
  if (act === 'grow') return done(Y.plantTree(s, b, v as FruitTree), '樹苗種下了，兩天後開始結果');
  if (act === 'digtree') return done(Y.digTree(s, b), '果樹移走了，樹苗收回背包');
  if (act === 'fert') return done(Y.fertilize(s, b), `接下來 ${Y.RICH_PER} 次收成的生長時間減半`);
  if (act === 'brew') { const [k, id] = v.split(':'); return done(Y.startBrew(s, b, k as 'juice' | 'wine', id as ItemId), k === 'juice' ? '開始壓果汁' : '開始釀酒，放愈久愈好'); }
  if (act === 'honeyget') { const r = Y.takeHoney(s, b); return typeof r === 'string' ? { err: r } : { msg: `取得蜂蜜 ×${r}` }; }
  if (act === 'brewget') { const r = Y.takeBrew(s, b); return typeof r === 'string' ? { err: r } : { msg: `取得${item(r.id).name} ×${r.n}` }; }
  const r = Y.pickTree(s, b);
  return typeof r === 'string' ? { err: r } : { msg: `摘到${item(r.id).name} ×${r.n}${r.seeds ? `、種子 ×${r.seeds}` : ''}${r.sapling ? `、樹苗 ×${r.sapling}` : ''}` };
}
/** 酒館收購飲料 */
export const barRows = (s: SaveData, open: boolean) => { const left = Y.barLeft(s); return `<h3>收購飲料<small>今天還收 ${left} 瓶</small></h3>${Y.BAR.map(([id, n]) => { const h = count(s.inv, id) || stock(s, id); return row(item(id).icon, item(id).name, `每瓶 🪙${n}・持有 ${h}`, `<button data-act="vbar" data-v="${id}" ${open && h && left > 0 ? '' : 'disabled'}>賣 1 瓶</button>`); }).join('')}`; };
