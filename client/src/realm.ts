import { GENE_TIERS } from '../../shared/gene.ts';
import type { GeneTier } from '../../shared/gene.ts';
import { JOBS4, POWERS } from '../../shared/job.ts';
import { altarRoom } from '../../shared/realmmap.ts';
import type { RealmPrize, Rite } from '../../shared/realmmap.ts';
import { gradeRank, LUCKS, REALM_GRADES, REALMS } from '../../shared/realm.ts';
import type { LuckId } from '../../shared/realm.ts';
import { item } from '../../shared/items.ts';
import { planKnown, plansOf } from '../../shared/learn.ts';
import { SETS } from '../../shared/sets.ts';
import type { SaveData } from '../../shared/save.ts';
import { ZONES } from '../../shared/zones.ts';

/** 異世界的各種視窗內容；按鈕行為在 ui.ts */
const badge = (s: SaveData) => { const n = s.realm!.now!, d = REALM_GRADES[n.g]; return `<b style="color:${d.color}">${n.g} 級</b>`; };

export function gateHtml(s: SaveData) {
  const n = s.realm!.now!, d = REALM_GRADES[n.g], w = REALMS[n.w], low = s.player.level < d.lv, left = Math.max(0, Math.floor(n.until - s.time)), body = s.bags.some((b) => b.zone === 'realm' && b.corpse);
  return `<div class="card wide realm"><h2>${w.icon} ${w.name}・${badge(s)}</h2><p>${w.desc}</p><div class="facts">
    <div><small>建議等級</small><b class="${low ? 'err' : ''}">${d.lv}（目前 ${s.player.level}）</b></div><div><small>入口剩餘時間</small><b>${Math.floor(left / 60)} 小時 ${left % 60} 分</b></div>
    <div><small>地形</small><b>${n.rooms === 1 ? '一張地圖直達首領' : `${n.rooms} 個房間，清空才能前進`}</b></div><div><small>首領</small><b>${n.won ? '已擊敗' : w.boss}</b></div></div>
    <p>首領會掉落金幣、寶石${gradeRank(n.g) ? '與稀有武器' : '，偶爾有稀有武器'}${gradeRank(n.g) >= 2 ? `，必定掉落${GENE_TIERS[(gradeRank(n.g) - 1) as GeneTier].name}基因優化液` : ''}${gradeRank(n.g) >= 3 ? `，${n.g === 'S' ? '必定' : '有機會'}取得專屬武器「${item(w.gear).name}」` : ''}。人在裡面時，入口不會倒數。</p>
    ${planBox(s)}
    ${d.press ? `<p class="err">威壓：敵人更快、出手更密，你的減傷最多只算 ${d.press.guard * 100}%；首領會狂暴兩次並叫來手下。</p>` : ''}<p class="err">${body ? '你的遺物還在裡面。' : ''}進去後，要打倒首領才會出現出口。倒下時物品會留在裡面，入口關閉後就再也拿不回來。</p>
    <div class="row"><button id="stay">先不要</button><button id="enter" class="main">進入</button></div></div>`;
}
/** 通關超過 6 次後，回到避難所時出現一次 */
export const huntHtml = () => `<div class="card realm"><h2>👁️ 異界主的注視</h2><p>夜裡，空氣像水面一樣晃了一下。有個聲音不從任何方向傳來：</p><p>「一扇門關上，是意外。每一扇門都關上，就是有人在關。」</p><p>「修仙界、古代戰場、亡靈世界、冰與火……我的軍團一次次失敗，源頭原來是這間小屋。」</p><p>「既然你這麼喜歡進我的門，這次換我去敲你的。」</p><p class="err">從現在起，屍潮有時會變成異世界軍團來襲，最後一波由那個世界的首領帶隊。守住可以多得異界結晶。</p><div class="row"><button id="stay" class="main">讓他來</button></div></div>`;
export function leaveHtml(s: SaveData) {
  const bags = s.bags.filter((b) => b.zone === 'realm' && b.items.some(Boolean));
  return `<div class="card realm"><h2>離開異世界</h2><p>你會回到${ZONES[s.realm!.now!.z].name.replace(' 1F', '')}，傳送門隨即消失，無法再回來。</p>${bags.length ? `<p class="err">裡面還有 ${bags.length} 袋物品沒撿${bags.some((b) => b.corpse) ? '，包含你的遺物' : ''}。</p>` : ''}<div class="row"><button id="stay">再等一下</button><button id="leave" class="main">離開</button></div></div>`;
}
export function riteHtml(s: SaveData, o: Rite) {
  const n = s.realm!.now!, w = REALMS[n.w];
  if (o.k === 'stele') return `<div class="card realm"><h2>古老的石碑</h2><blockquote>${w.clue[n.secret!]}</blockquote><div class="row"><button id="stay" class="main">記住了</button></div></div>`;
  return `<div class="card wide boons realm"><h2>命運的祭壇</h2><p>只能選一邊，選了就不能反悔。效果持續到離開異世界或倒下為止。</p><div class="pair"><button class="talent" data-luck="fate"><b class="grade">🎲</b><strong>命運</strong><span>非常好，或非常壞</span><small>各一半機率</small></button><button class="talent" data-luck="chance"><b class="grade">🍀</b><strong>機會</strong><span>小而穩定的好處</span><small>一定是好的</small></button></div><div class="row"><button id="stay">離開祭壇</button></div></div>`;
}
export function luckHtml(id: LuckId) {
  const d = LUCKS[id];
  return `<div class="card realm"><h2>${d.icon} ${d.name}</h2><p class="${d.good ? 'ok' : 'err'}">${d.text}</p><p>持續到離開異世界或倒下為止。</p><div class="row"><button id="stay" class="main">${d.good ? '收下' : '只能接受了'}</button></div></div>`;
}
/** 套裝設計圖的進度；fresh 為這次剛學會的部位 */
const planBox = (s: SaveData, fresh: string[] = []) => {
  const id = s.realm!.now!.w, d = SETS[id], all = plansOf(id), n = all.filter((x) => planKnown(s, x)).length;
  return `<h3>${item('blueprint').icon} ${d.name}設計圖 ${n}/${all.length}</h3><div class="schem">${all.map((x) => `<div class="${fresh.includes(x) ? 'new' : planKnown(s, x) ? '' : 'lack'}">${item(x).icon}<b>${item(x).name}</b><small>${fresh.includes(x) ? '剛學會' : planKnown(s, x) ? '已學會' : '尚未取得'}</small></div>`).join('')}</div><p>2 件：${d.text[0]}<br>4 件：${d.text[1]}<br>6 件：${d.text[2]}</p>`;
};
export function winHtml(s: SaveData, p: RealmPrize) {
  const w = REALMS[s.realm!.now!.w], d = JOBS4[w.job], plans = p.plans.length ? `${planBox(s, p.plans)}<p>已經永久學會，可以在工作台製作。</p>` : '';
  if (!p.job && !p.again) return `<div class="card realm"><h2>${w.boss}掉落了設計圖</h2>${plans}<div class="row"><button id="stay" class="main">收下</button></div></div>`;
  if (!p.job) return `<div class="card realm"><h2>隱藏任務達成</h2><p>你已經會${d.name}的傳承，前輩送你${p.again!.items.map(([k, n]) => `${item(k).name} ×${n}`).join('、')}${p.again!.pick ? '，並願意指點一個技能' : ''}。</p>${plans}<div class="row"><button id="stay" class="main">知道了</button></div></div>`;
  return `<div class="card wide realm"><h2>${d.icon} 神秘職業：${d.name}</h2><p>你完成了這個世界沒說出口的請求。${d.desc}</p><div class="jobs4"><section class="on">${d.powers.map((x, i) => `<div><b><kbd>${'ZX'[i]}</kbd>${POWERS[x].icon} ${POWERS[x].name}</b><small>${POWERS[x].text(s.player.level)}</small><small class="cd">冷卻 ${POWERS[x].cd} 秒</small></div>`).join('')}</section></div>
    <p>${s.job ? `會取代目前的「${JOBS4[s.job].name}」${s.branch ? '並清除進階分支' : ''}，職業樹的分配會清空，熟練度保留。` : ''}現在轉職免費；之後也能在職業畫面（G）轉職，費用與一般轉職相同。</p>${plans}<div class="row"><button id="stay">之後再說</button><button id="turn" class="main">現在轉職</button></div></div>`;
}
/** 右側目標欄 */
export function realmHud(s: SaveData, left: number) {
  const n = s.realm!.now!, w = REALMS[n.w];
  const goal = n.won ? '首領已倒下，從出口離開' : n.d === n.rooms ? `打倒${w.boss}` : left ? `清空房間：剩 ${left} 個敵人` : '前往下一個房間';
  const tips = [n.d === 1 && n.secret ? '起點旁有一塊石碑' : '', !n.altar && n.d === altarRoom(n) ? '附近有命運的祭壇' : '', n.relics.length ? `${w.relic} ${n.relics.length}/3${n.relics.length < 3 ? '' : n.won ? '・隱藏任務完成' : `・已找齊，打倒${w.boss}`}` : '', n.luck ? `${LUCKS[n.luck].icon} ${LUCKS[n.luck].text}` : ''].filter(Boolean);
  return `<small>${w.icon} ${w.name}・${n.g} 級${n.rooms > 1 ? `・第 ${n.d}/${n.rooms} 房` : ''}</small>${goal}${tips.length ? `<div class="quests">${tips.map((t) => `<div>${t}</div>`).join('')}</div>` : ''}`;
}
export const luckTag = (s: SaveData) => { const id = s.realm?.now?.luck; return id ? `<div class="boonbar"><span>${LUCKS[id].icon}${LUCKS[id].name}</span></div>` : ''; };
