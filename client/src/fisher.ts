import * as F from '../../shared/fisher.ts';
import { HABIT, POND_FISH, pondKinds, REALM_FISH, realmKinds, SEA_FISH, seaKinds } from '../../shared/fishing.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { priceOf, RANKS, repRank, villageDay } from '../../shared/village.ts';

const times = (n: number) => (n > 1 ? ` ×${n}` : '');
export function fisherPanel(s: SaveData): string {
  const have = stock(s, 'token'), hot = F.hotFish(villageDay(s)), rank = repRank(s);
  const buys = F.FISH_BUYS.map((b, i) => {
    const own = stock(s, b.id), left = F.buysLeft(s, b), star = b.id === hot;
    return `<div class="recipe ${left ? '' : 'locked'}"><div class="ic">${item(b.id).icon}</div><div>${item(b.id).name}${times(b.n)}${star ? '<span class="bench">今日高價</span>' : ''}<small><span class="${own < b.n ? 'no' : ''}">持有 ${own}/${b.n}</span>・換 🪙 ${F.fishPrice(s, b)}・還收 ${left} 次</small></div><button data-act="fishsell" data-v="${i}" ${left && own >= b.n ? '' : 'disabled'}>${left ? '賣出' : '收夠了'}</button></div>`;
  }).join('');
  const sales = F.FISH_SALES.map((o, i) => {
    const left = F.salesLeft(s, o), price = priceOf(s, o.price), lock = rank < o.rank, d = item(o.id);
    return `<div class="recipe ${lock || !left ? 'locked' : ''}"><div class="ic">${d.icon}</div><div>${d.name}${times(o.n)}<small>${lock ? `聲望「${RANKS[o.rank].name}」開放` : `<span class="${have < price ? 'no' : ''}">🪙 ${price}</span>・剩 ${left} 份`}</small><small>${d.desc ?? ''}</small></div><button data-act="fishbuy" data-v="${i}" ${!lock && left && have >= price ? '' : 'disabled'}>${lock ? '未開放' : left ? '購買' : '賣完'}</button></div>`;
  }).join('');
  const any = F.FISH_BUYS.some((b) => F.buysLeft(s, b) && stock(s, b.id) >= b.n);
  const page = (l: readonly ItemId[]) => l.map((id) => `<span title="${s.stats.crafted[id] ? item(id).name : '還沒釣過'}${HABIT[id] ? `（${HABIT[id].text}）` : ''}">${s.stats.crafted[id] ? item(id).icon : '❔'}</span>`).join('');
  return `<h2>漁販・阿海</h2><p class="note">「新鮮的都收，死魚臉的不要。」🪙 ${have}・每天 6:00 重新收購</p><div class="job seabook"><b>淡水魚 ${pondKinds(s)}/${POND_FISH.length}</b><div>${page(POND_FISH)}</div><b>海魚 ${seaKinds(s)}/${SEA_FISH.length}</b><div>${page(SEA_FISH)}</div><b>異世界的魚 ${realmKinds(s)}/${REALM_FISH.length}</b><div>${page(REALM_FISH)}</div><small>淡水魚在松樹林的水塘，海魚在廢棄漁港的岸邊、棧橋或貨輪旁。鯰魚、鰻魚夜裡較多，鱒魚在冬春，秋刀魚在秋天。</small></div><div class="scroll"><h3>收購漁獲<button class="mini" data-act="fishall" ${any ? '' : 'disabled'}>全部賣出</button></h3>${buys}<h3>釣具</h3>${sales}</div>`;
}
/** 處理漁販的按鈕；不是漁販的動作回傳 null */
export function fisherAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (act === 'fishsell') { const b = F.FISH_BUYS[Number(v)], got = b && F.fishPrice(s, b), err = F.sellFish(s, Number(v)); return { err: err ?? undefined, msg: `賣出，得到 ${got} 枚金幣` }; }
  if (act === 'fishall') { const r = F.sellAllFish(s); return { err: r.token ? undefined : r.err, msg: `漁獲賣了 ${r.token} 枚金幣${r.err ? `（${r.err}，還有沒賣完的）` : ''}` }; }
  if (act === 'fishbuy') { const err = F.buyTackle(s, Number(v)); return { err: err ?? undefined, msg: '成交！' }; }
  return null;
}
