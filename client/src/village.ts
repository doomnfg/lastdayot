import { makeRoom } from '../../shared/beds.ts';
import { sellDrink } from '../../shared/yard.ts';
import { barRows } from './yard.ts';
import { escortRows } from './escort.ts';
import { crewName, JOBS } from '../../shared/crew.ts';
import { HORDE_RANKS, hordeRank, SIDES } from '../../shared/events.ts';
import { armorVal, blockVal, canUpgrade, gearName, SMITH_MAX, starCls } from '../../shared/forge.ts';
import { hasEnd } from '../../shared/after.ts';
import { count } from '../../shared/inventory.ts';
import type { Slot } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import { weaponOf } from '../../shared/mods.ts';
import type { Cost } from '../../shared/recipes.ts';
import { clock, dayOf, maxHp } from '../../shared/rules.ts';
import { restOf } from '../../shared/put.ts';
import { partsRow } from './parts.ts';
import type { SaveData } from '../../shared/save.ts';
import { canPay, stock } from '../../shared/stock.ts';
import * as V from '../../shared/village.ts';
import type { ShopId } from '../../shared/village.ts';
import { AFFIXES, canAffix } from '../../shared/affix.ts';
import { archers, houseHp, PREP, prepare, prepared, SIEGE, siegeBest, siegeLock } from '../../shared/siege.ts';
import { wealth } from '../../shared/growth.ts';
import { fundCost, fundLock } from '../../shared/town.ts';
import { growthHtml } from './town.ts';
import { wanAct, wanPanel } from './wanbao.ts';
import { enchanterHere, enchanterIn } from '../../shared/enchanter.ts';
import { ZONES } from '../../shared/zones.ts';

type CostText = (c: Cost) => string;
const SP_TEXT = { guard: '守衛傷害 +50%', gather: '採集量加倍', cook: '烹飪量加倍' };
const btn = (act: string, v: string | number, label: string, on: boolean, main = false) => `<button data-act="${act}" data-v="${v}" class="${main ? 'main' : ''}" ${on ? '' : 'disabled'}>${label}</button>`;
const row = (icon: string, name: string, notes: string[], button: string, dim = false) => `<div class="recipe ${dim ? 'locked' : ''}"><div class="ic">${icon}</div><div>${name}${notes.filter(Boolean).map((n) => `<small>${n}</small>`).join('')}</div>${button}</div>`;
const times = (n: number) => (n > 1 ? ` ×${n}` : '');
const hour = (h: number) => `${h}:00`;

function repHead(s: SaveData) {
  const k = V.repRank(s), now = V.RANKS[k], next = V.RANKS[k + 1];
  return `<div class="job"><b>${now.name}</b>・聲望 ${s.village.rep}<div class="bar" style="--c:#b98a3a"><i style="width:${next ? (s.village.rep - now.need) / (next.need - now.need) * 100 : 100}%"></i><span>${next ? `距離「${next.name}」還差 ${next.need - s.village.rep}` : '已達最高聲望'}</span></div><p class="note">目前：${now.perk}。${next ? `<br>下一級：${next.perk}。` : ''}</p></div>`;
}
function chief(s: SaveData, cost: CostText) {
  const q = V.storyOf(s), v = s.village, ready = V.storyReady(s);
  const gifts = (x: V.Story) => [`🪙×${x.token}`, x.item ? `${item(x.item[0]).icon} ${item(x.item[0]).name}${times(x.item[1])}` : '', `聲望 +${x.rep}`, x.perk ?? ''].filter(Boolean).join('・');
  const story = q ? row(q.kill ? '⚔️' : '📜', `${q.name}（${v.story + 1}/${V.STORY.length}）`, [q.text, q.bring ? `交付：${cost(q.bring)}` : `獵殺：${V.storyText(s, q)}`, `獎勵：${gifts(q)}`],
    v.on ? btn('vclaim', '', ready ? '回報' : '進行中', ready, ready) : btn('vstart', '', '接下', true, true)) : '<p>村長的任務全數完成，村民都很感謝你。</p>';
  const day = V.villageDay(s), give = V.donationsOf(day, V.shopLv(s, 'chief')).map(([id, n, rep], i) => { const done = !!V.usedToday(s, `give:${i}`); return row(item(id).icon, `${item(id).name}${times(n)}`, [`${cost({ [id]: n })}・聲望 +${rep}`], btn('vgive', i, done ? '已捐贈' : '捐贈', !done && stock(s, id) >= n), done); }).join('');
  return `<div class="scroll">${growthHtml(s, fundLock(s) ? '0' : `${canPay(s, restOf(s, 'shop:fund', fundCost(s))) ? 1 : 0}${partsRow(s, 'shop:fund', fundCost(s))}`)}${investRow(s, 'chief', cost)}${repHead(s)}<h3>村莊任務</h3>${story}<h3>村莊防衛戰</h3>${siege(s, cost)}<h3>護送任務</h3>${escortRows(s)}<h3>今天缺少的物資</h3>${give}</div>`;
}
/** 店鋪的投資等級與下一級回饋 */
function investRow(s: SaveData, id: ShopId, cost: CostText) {
  const lv = V.shopLv(s, id), next = V.investOf(id, lv), lock = V.investLock(s, id), perk = V.INVEST_PERK[id];
  return `<div class="job upbox"><div><b>${V.shopName(s, id)} 等級 ${lv + 1}</b><span class="pips">${'●'.repeat(lv + 1)}${'○'.repeat(V.maxLv(id) - lv)}</span>${lv ? `<small>目前：${perk[lv - 1]}</small>` : ''}${next ? `<small>下一級：${perk[lv]}・房屋耐久 ${houseHp(s, id)} → ${Math.round(houseHp(s, id) / (1 + lv * 0.25) * (1 + (lv + 1) * 0.25))}・聲望 +${next.rep}<br>${lock ? `${lock}<br>${cost(next.cost)}` : '材料可以分次放入，放滿後按「投資」'}</small>` : ''}</div>${btn('vinvest', id, next ? '投資' : '已滿級', !lock && !!next && canPay(s, restOf(s, `shop:${id}`, next.cost)), true)}</div>${next && !lock ? partsRow(s, `shop:${id}`, next.cost) : ''}`;
}
function siege(s: SaveData, cost: CostText) {
  if (siegeLock(s, 0)) return `<p>${siegeLock(s, 0)}，村長才會請你協助防守。</p>`;
  const used = !!V.usedToday(s, 'siege'), notes = { gate: '大門耐久 250 → 600', bow: `目前 ${archers(s)} 名弓手駐守` };
  const prep = (['gate', 'bow'] as const).map((k) => { const d = PREP[k], full = prepared(s, k) >= d.max; return row(k === 'gate' ? '🛡️' : '🏹', d.name, [notes[k], cost(d.cost)], btn('vprep', k, full ? '已完成' : '準備', !used && !full && canPay(s, d.cost)), full); }).join('');
  const list = SIEGE.map((d, i) => { const lock = siegeLock(s, i), best = siegeBest(s, i); return row(['⚔️', '🔥', '💀'][i], `${d.name}${best ? `<span class="bench">最佳 ${best}</span>` : ''}`, [lock ?? `${d.waves} 波・建議等級 ${d.lv}`, lock ? '' : `評分 A：🪙×${d.token}・${d.items.map(([id, n]) => `${item(id).icon}×${n}`).join('・')}・聲望 +${d.rep}`, lock || best ? '' : `首次守住：${item(d.first[0]).icon} ${item(d.first[0]).name}${times(d.first[1])}`], btn('vsiege', i, used ? '明天再來' : '開戰', !used && !lock, true), !!lock); }).join('');
  return `<p class="note">每天一場。守住村公所，直到所有波次結束；房屋保住越多，評分與獎勵越高。中途離開遊戲或倒下，這場就算結束。</p>${list}${prep}`;
}
function goods(s: SaveData, shop: 'store' | 'clinic', open: boolean) {
  const have = count(s.inv, 'token'), k = V.repRank(s);
  return V.shopGoods(s, shop).map((o, i) => {
    const left = o.stock - V.usedToday(s, `buy:${shop}:${i}`), price = V.priceOf(s, o.price, shop), lock = k < o.rank;
    return row(item(o.id).icon, `${item(o.id).name}${times(o.n)}`, [lock ? `聲望「${V.RANKS[o.rank].name}」開放` : `<span class="${have < price ? 'no' : ''}">🪙 ${price}</span>${price < o.price ? `（原價 ${o.price}）` : ''}・剩 ${left} 份`],
      btn('vbuy', `${shop}:${i}`, lock ? '未開放' : left ? '購買' : '賣完', open && !lock && left > 0 && have >= price), lock || !left);
  }).join('');
}
function store(s: SaveData, cost: CostText, open: boolean) {
  const buys = V.buysOf(V.villageDay(s)).map(([id, n, t], i) => { const left = V.buyMax(s, i) - V.usedToday(s, `sell:${i}`); return row(item(id).icon, `${item(id).name}${times(n)}`, [`${cost({ [id]: n })}・換 🪙 ${t}・還收 ${left} 次`], btn('vsell', i, left ? '賣出' : '收夠了', open && left > 0 && stock(s, id) >= n), !left); }).join('');
  return `<div class="scroll"><h3>販售</h3>${goods(s, 'store', open)}<h3>收購</h3>${buys}</div>`;
}
/** 裝備中的排前面；沒有可處理的裝備時顯示提示 */
export const gearAt = (s: SaveData, v: string): Slot => { const [c, i] = v.split(':'); return (c === 'equip' ? s.equip : s.inv)[Number(i)] ?? null; };
/** 鐵匠透露附魔師的行程 */
const friend = (s: SaveData) => { const n = enchanterIn(s); return enchanterHere(s) ? '「我的老朋友薇拉今天來了，就在鋪子前面。她會附魔，也能幫忙強化跟打洞。」' : `「我有個會附魔的老朋友，${n ? n === 1 ? '明天' : `大概 ${n} 天後` : '今天早上 8 點'}會來村裡。」`; };
function smith(s: SaveData, cost: CostText, open: boolean) {
  const have = count(s.inv, 'token');
  const list = ([['equip', s.equip], ['inv', s.inv]] as const).flatMap(([c, a]) => a.map((st, i) => {
    if (!st) return '';
    const fix = V.repairPrice(st, V.shopLv(s, 'smith')), up = canUpgrade(st.id);
    if (!fix && !up) return '';
    const lv = st.u ?? 0, lock = V.forgeLock(s, st), next = { ...st, u: lv + 1 }, r = (n: number) => Math.round(n * 10) / 10;
    const gain = lv >= SMITH_MAX ? '' : weaponOf(st) ? `傷害 ${r(weaponOf(st)!.dmg)} → ${r(weaponOf(next)!.dmg)}` : item(st.id).armor ? `防護 ${armorVal(st)} → ${armorVal(next)}` : `擋下機率 ${Math.round(blockVal(st) * 100)}% → ${Math.round(blockVal(next) * 100)}%`;
    const v = `${c}:${i}`, recast = canAffix(st.id) && V.shopLv(s, 'smith') >= V.RECAST_LV;
    return `<div class="recipe gear"><div class="ic">${item(st.id).icon}</div><div><span class="${starCls(st.u)}">${gearName(st)}</span>${c === 'equip' ? '<span class="bench">裝備中</span>' : ''}<small>耐久 ${st.d}/${item(st.id).dur}</small>${up ? `<small>${lock ?? `強化到 +${lv + 1}：${gain}<br>${cost(V.forgeCost(s, lv))}`}</small>` : ''}${recast ? `<small>重鑄詞綴${st.a ? `（現有：${st.a.map((a) => AFFIXES[a as keyof typeof AFFIXES].name).join('、')}）` : ''}<br>${cost(V.RECAST_COST)}</small>` : ''}</div><div class="stack">${btn('vfix', v, fix ? `修理 🪙${fix}` : '耐久已滿', open && !!fix && have >= fix)}${up ? btn('vforge', v, lv >= SMITH_MAX ? '到頂了' : '強化', open && !lock && lv < SMITH_MAX && canPay(s, V.forgeCost(s, lv)), true) : ''}${recast ? btn('vrecast', v, '重鑄', open && canPay(s, V.RECAST_COST)) : ''}</div></div>`;
  })).join('');
  return `<p class="note">強化必定成功，每件最多 +${SMITH_MAX}，再往上需要神秘的異界強化卷軸。武器每級傷害 +12%，防具每級防護 +20%。</p><p class="note">💬 ${friend(s)}</p><div class="scroll">${list || '<p>你身上沒有可以修理或強化的裝備。</p>'}</div>`;
}
function clinic(s: SaveData, open: boolean) {
  const free = hasEnd(s, 'cure:blood'), n = V.healPrice(s), have = count(s.inv, 'token');
  return `<div class="job upbox"><div>生命 ${Math.ceil(s.player.hp)} / ${maxHp(s)}<small>${n ? '立即補滿生命' : '你很健康，不需要治療'}</small></div>${btn('vheal', '', n && !free ? `治療 🪙${n}` : n ? '免費治療' : '治療', !!n && (free || have >= n), true)}</div><div class="scroll"><h3>販售</h3>${goods(s, 'clinic', open)}</div>`;
}
function tavern(s: SaveData, open: boolean) {
  const have = count(s.inv, 'token'), { tip } = s.village, info = V.intelNow(s), h = V.hireling(s), p = (n: number) => V.tavernPrice(s, n), locked = V.repRank(s) < V.HIRE_RANK;
  const wait = tip && !tip.open, sold = V.usedToday(s, 'tip') >= V.tipLimit(s), days = s.horde.next - dayOf(s.time), w = V.hordeWaves(s);
  const tipRow = row('🗺️', '藏匿箱的下落', [wait ? `在${ZONES[tip.z].name}，到了會標在小地圖上（橘色「藏匿箱」）。` : sold ? '明天 6:00 後再來打聽。' : '得知野外一個裝滿好東西的箱子位置。'], btn('vtip', '', wait ? '已得知' : sold ? '沒有消息' : `打聽 🪙${p(V.TIP_PRICE)}`, open && !wait && !sold && have >= p(V.TIP_PRICE)));
  const intelRow = row('🧟', '下次屍潮的動向', [info ? `${days <= 0 ? '今晚' : `${days} 天後`}從${SIDES[info.side]}側來襲，三波共 ${w.reduce((a, b) => a + b, 0)} 隻（${w.join('、')}）${HORDE_RANKS[hordeRank(s)].lead ? `，${HORDE_RANKS[hordeRank(s)].name}，最後一波有 ${HORDE_RANKS[hordeRank(s)].lead} 隻巨屍` : ''}。` : '得知來襲方向與每波數量，方便提前布防。'], btn('vintel', '', info ? '已得知' : `打聽 🪙${p(V.INTEL_PRICE)}`, open && !info && have >= p(V.INTEL_PRICE)));
  const hire = h ? row('🍺', crewName(h.who), [`專長：${JOBS[h.sp].icon} ${SP_TEXT[h.sp]}`, locked ? `聲望「${V.RANKS[V.HIRE_RANK].name}」開放` : '雇用後住進避難所，需要一張空床；明天換人。'], btn('vhire', '', `雇用 🪙${p(V.HIRE_PRICE)}`, open && !locked && have >= p(V.HIRE_PRICE), true), locked) : '<p>今天沒有人找工作，明天再來看看。</p>';
  return `<div class="scroll"><h3>打聽消息</h3>${tipRow}${intelRow}<h3>找工作的人</h3>${hire}${barRows(s, open)}</div>`;
}
export function villagePanel(s: SaveData, id: ShopId, cost: CostText): string {
  const d = V.SHOPS[id], open = V.shopOpen(id, s.time), o = d.open;
  const body = id === 'chief' ? chief(s, cost) : id === 'store' ? store(s, cost, open) : id === 'smith' ? smith(s, cost, open) : id === 'clinic' ? clinic(s, open) : tavern(s, open);
  const wan = id === 'store' && V.isWan(s);
  return `<h2>${V.shopName(s, id)}</h2><p class="note">🪙 ${count(s.inv, 'token')}・${V.RANKS[V.repRank(s)].name}${o ? `・營業 ${hour(o[0])}–${hour(o[1])}` : ''}${id === 'store' ? '・每天 6:00 換貨' : ''}</p>${open ? '' : `<p class="note bad">已經打烊了（現在 ${clock(s.time)}），請在營業時間再來。</p>`}${wan ? wanPanel(s, open, () => body) : id === 'chief' ? body : body.replace('<div class="scroll">', () => `<div class="scroll">${investRow(s, id, cost)}`)}`;
}

/** 處理村莊按鈕；不是村莊的動作回傳 null */
export function villageAct(s: SaveData, act: string, v: string): { err?: string; msgs: string[]; big?: boolean } | null {
  const done = (err: string | null, msg = '成交！') => (err ? { err, msgs: [] } : { msgs: [msg] });
  const [a, b] = v.split(':');
  if (act.startsWith('wan')) return wanAct(s, act, v);
  if (act === 'vbuy') return done(V.buy(s, a as 'store' | 'clinic', Number(b)));
  if (act === 'vbar') return done(sellDrink(s, v));
  if (act === 'vsell') return done(V.sell(s, Number(v)));
  if (act === 'vheal') return done(V.heal(s), '傷口處理好了，生命已補滿');
  if (act === 'vfix') { const st = gearAt(s, v); return done(V.smithRepair(s, st), st ? `${item(st.id).name}修好了` : ''); }
  if (act === 'vforge') { const st = gearAt(s, v), err = V.forge(s, st); return err ? { err, msgs: [] } : { msgs: [`強化成功：${gearName(st!)}`], big: true }; }
  if (act === 'vinvest') { const r = V.invest(s, v as ShopId); return r.err ? { err: r.err, msgs: [] } : { msgs: [`${V.shopName(s, v as ShopId)}整修完成，外觀煥然一新，繁榮度 ${wealth(s)}`, ...(r.up ? [`聲望 +${r.rep}，村民把你當成「${r.up}」了！`] : [`聲望 +${r.rep}`])], big: true }; }
  if (act === 'vrecast') { const st = gearAt(s, v), err = V.recast(s, st); return err ? { err, msgs: [] } : { msgs: [`重鑄完成：${gearName(st!)}`], big: true }; }
  if (act === 'vtip') return done(V.buyTip(s), `藏匿箱在${ZONES[s.village.tip?.z ?? 'forest'].name}，到了會標在小地圖上`);
  if (act === 'vintel') return done(V.buyIntel(s), '打聽到屍潮的動向了');
  if (act === 'vhire') { const h = V.hireling(s), err = V.hire(s); if (err) return { err, msgs: [] }; const room = makeRoom(s); return { msgs: [`${crewName(h!.who)}先出發去避難所了`, ...(room ? [room] : [])], big: true }; }
  const rep = (n: number, up?: string) => [`聲望 +${n}`, ...(up ? [`村民把你當成「${up}」了！`] : [])];
  if (act === 'vgive') { const r = V.donate(s, Number(v)); return r.err ? { err: r.err, msgs: [] } : { msgs: rep(r.rep!, r.up), big: !!r.up }; }
  if (act === 'vprep') return done(prepare(s, v as 'gate' | 'bow'), v === 'gate' ? '大門加固好了' : '多了一名弓手駐守');
  if (act === 'vstart') return done(V.acceptStory(s), '接下了村長的任務');
  if (act === 'vclaim') { const r = V.claimStory(s); return typeof r === 'string' ? { err: r, msgs: [] } : { msgs: [`完成「${r.q.name}」`, ...(r.q.perk ? [r.q.perk] : []), ...rep(r.q.rep, r.up)], big: true }; }
  return null;
}
