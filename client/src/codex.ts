import { foeName } from '../../shared/world.ts';
import { FEST_IDS, FESTS } from '../../shared/festival.ts';
import { ACH_GROUPS, ACH_RANKS, ACH_TIER, ACH_TOTAL, achPts, ACHS, achDone, claimAch, claimAll, claimRank, ITEM_TOTAL, prizeCount, rankReady, killsOf, STUDY, STUDY_BONUS, studied, TIPS, titleOf, wearTitle } from '../../shared/codex.ts';
import type { Ach, AchGroup } from '../../shared/codex.ts';
import { rankSum, rankText, titleText } from '../../shared/title.ts';
import { ITEMS, item } from '../../shared/items.ts';
import type { ItemDef } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { WARM } from '../../shared/weather.ts';
import { recipeById } from '../../shared/recipes.ts';
import type { ItemId } from '../../shared/items.ts';
import { SETS } from '../../shared/sets.ts';
import { QUALITY } from '../../shared/bosschest.ts';
import { CHARM_IDS, CHARM_ODDS, CHARMS, charmsGot, isCharm, PITY } from '../../shared/charms.ts';
import { BOSS_PLANS, bossHint, needPlan, PLAN_BOSSES, PLAN_IDS, planKnown, plansOf, realmHint } from '../../shared/learn.ts';
import { weakKnown, weakHits, weakIcons, weakText, WEAK } from '../../shared/weak.ts';
import { trailPage } from './trail.ts';
import { bossPage } from './bossdex.ts';
import { REALM_IDS, realmFor, REALMS } from '../../shared/realm.ts';
import { ENEMIES, isAnimal, ZONE_IDS, ZONES, isHuman } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';

export type CodexTab = 'ach' | 'title' | 'boss' | 'foe' | 'item' | 'set' | 'charm' | 'plan' | 'trail';
const TABS: Record<CodexTab, string> = { ach: '成就', title: '稱號', boss: '首領', foe: '敵人', item: '物品', set: '套裝', charm: '護身符收藏', plan: '設計圖', trail: '探索筆記' };
export const FACE: Record<EnemyType, string> = { bloodlord: '🩸', frostbit: '🥶', icefang: '🐺', snowbeast: '🏔️', overlord: '🌋', miner: '👷', foreman: '🌀', jiangshi: '🧛', swordling: '🤺', talisman: '🧙', terracotta: '🗿', archer: '🏹', cavalry: '🐎', skeleton: '🦴', ghoul: '🧟‍♂️', wraith: '👻', frostling: '🥶', cinder: '🔥', golem: '🧊', fallen: '🗡️', wargod: '🏴', lich: '💀', pyro: '🐲', cryo: '🐉',
  listener: '👂', conductor: '🚇', roc: '🦅', wyrm: '🦎', wendigo: '🦌', walker: '🧟', runner: '🏃', bloater: '🤢', brute: '👊', nurse: '💉', crawler: '🕷️', boss: '👹', screamer: '😱', stalker: '👤', breaker: '🐏', soldier: '🪖', titan: '☣️', rat: '🐀', butcher: '🔪', mannequin: '🧍', clown: '🤡', inmate: '⛓️', warden: '🔒', finner: '🧜', crab: '🦀', jelly: '🪼', kraken: '🐙', pirate: '🏴‍☠️', captain: '⚓', jester: '🃏', mirror: '🪞', ringmaster: '🎪', mutant: '🧫', chimera: '🧪', raider: '🪓', gunner: '🔫', raidlord: '🏴', zero: '🧬', siren: '📢', raven: '🐦‍⬛', eden: '🤖', mora: '🔮', krampus: '🎅', chrono: '🕛', nian: '🦁', drowned: '🌊', moonhare: '🐇', jack: '🎃', deer: '🦌', boar: '🐗', rabbit: '🐰', sika: '🫎', wolf: '🐺', leopard: '🐆', hippo: '🦛' };
const CATS: ItemDef['cat'][] = ['武器', '工具', '彈藥', '防具', '醫療', '食物', '材料', '書籍', '貨幣'];
/** 只在屍潮或村莊防衛戰出現的補充說明不列，僅列野外地區 */
/** 沒有固定出沒地圖的首領 */
const LAIR: Partial<Record<EnemyType, string>> = { overlord: '召喚祭壇', roc: '猛獸草原的巨鷹巢', wyrm: '採石場的岩龍巢', bloodlord: '血月之夜野外' };
export const where = (t: EnemyType) => LAIR[t] ?? (FEST_IDS.some((f) => FESTS[f].boss === t) ? `${FESTS[FEST_IDS.find((f) => FESTS[f].boss === t)!].name}活動・松樹林、節慶會場` : ZONE_IDS.filter((z) => ZONES[z].enemies[t]).map((z) => ZONES[z].name).join('、') || (realmFor(t) ? `異世界・${REALMS[realmFor(t)!].name}` : t === 'zero' || t === 'siren' || t === 'raven' || t === 'eden' || t === 'mora' ? '主線劇情' : isHuman(t) ? '隨機事件：掠奪者營地' : '屍潮'));

/** 成就頁目前選的分類 */
export const cx: { group: AchGroup | 'all' } = { group: 'all' };
const gifts = (token: number, items: [string, number][]) => `🪙×${token}${items.map(([id, n]) => `・${item(id).icon} ${item(id).name}×${n}`).join('')}`;
/** 同系列只留目前這一階；全部領完時顯示最後一階 */
const stages = (a: Ach) => (a.line ? ACHS.filter((x) => x.line === a.line) : [a]);
function rankBox(s: SaveData) {
  const lv = s.codex.lv ?? 0, now = ACH_RANKS[lv - 1], next = ACH_RANKS[lv], pts = achPts(s), ready = !!rankReady(s), base = now?.need ?? 0, f = next ? Math.max(0, Math.min(1, (pts - base) / (next.need - base))) : 1;
  return `<div class="achrank"><span class="ic">${now?.icon ?? '🌱'}</span><div><b>${now ? `成就等級 ${lv}・${now.name}` : '尚未取得成就等級'}</b><small>${pts} 點（全部共 ${ACH_TOTAL} 點）${lv ? `・永久加成：${rankSum(lv)}` : ''}</small>
    <div class="bar"><i style="width:${f * 100}%"></i></div>${next ? `<small>下一級「${next.name}」${next.need} 點：${rankText(lv)}・${gifts(next.token, next.items)}</small>` : '<small>已達最高等級</small>'}</div>${next ? `<button data-rank class="${ready ? 'main' : ''}" ${ready ? '' : 'disabled'}>${ready ? '升級' : `還差 ${next.need - pts} 點`}</button>` : ''}</div>`;
}
function ach(s: SaveData) {
  const got = new Set(s.codex.got), seen = new Set<string>(), cards: { a: Ach; all: Ach[]; done: boolean; got: boolean; f: number }[] = [];
  for (const a of ACHS) {
    if (a.line && seen.has(a.line)) continue;
    if (a.line) seen.add(a.line);
    const all = stages(a), cur = all.find((x) => !got.has(x.id)) ?? all.at(-1)!;
    cards.push({ a: cur, all, done: achDone(s, cur), got: got.has(cur.id), f: Math.min(1, cur.val(s) / cur.n) });
  }
  const shown = cards.filter((c) => cx.group === 'all' || c.a.group === cx.group), order = (c: (typeof cards)[number]) => (c.got ? 2 : c.done ? 0 : 1);
  shown.sort((x, y) => order(x) - order(y) || (order(x) === 1 ? y.f - x.f : 0));
  const chip = (g: AchGroup | 'all', name: string) => { const l = ACHS.filter((a) => g === 'all' || a.group === g), r = cards.some((c) => (g === 'all' || c.a.group === g) && c.done && !c.got); return `<button data-group="${g}" class="${cx.group === g ? 'on' : ''}">${name} ${l.filter((a) => got.has(a.id)).length}/${l.length}${r ? ' •' : ''}</button>`; };
  return `${rankBox(s)}<div class="groups">${chip('all', '全部')}${ACH_GROUPS.map((g) => chip(g, g)).join('')}${prizeCount(s) > 1 ? '<button data-all class="main">全部領取</button>' : ''}</div><div class="achs">${shown.map(({ a, all, done, got: have, f }) => {
    const t = ACH_TIER[a.tier], v = Math.min(a.n, a.val(s));
    if (a.hide && !done && !have) return `<div class="ach unknown"><span class="ic">❔</span><div><b>隱藏成就</b><small>達成後才會揭曉</small></div><span>${t.icon}</span></div>`;
    const dots = all.length > 1 ? `<span class="dots" aria-label="第 ${all.indexOf(a) + 1} 階，共 ${all.length} 階">${all.map((x) => `<i class="${got.has(x.id) ? 'on' : x === a ? 'now' : ''}"></i>`).join('')}</span>` : '';
    const btn = have ? '<span class="ok">完成</span>' : `<button data-ach="${a.id}" class="${done ? 'main' : ''}" ${done ? '' : 'disabled'}>${done ? '領獎' : `${v}/${a.n}`}</button>`;
    return `<div class="ach t-${a.tier} ${have ? 'got' : ''}"><span class="ic">${a.icon}</span><div><b>${a.name}</b> <span class="rk">${t.icon}${t.pts} 點</span>${dots}<small>${a.desc}</small>${have ? '' : `<div class="bar"><i style="width:${f * 100}%"></i></div><small>${gifts(a.token, a.items)}</small>`}${a.title && !have ? `<small class="tfx">稱號「${a.title}」：${titleText(a.id)}</small>` : ''}</div>${btn}</div>`;
  }).join('')}</div>`;
}
function titles(s: SaveData) {
  const all = ACHS.filter((a) => a.title), have = all.filter((a) => s.codex.got.includes(a.id)), card = (a: Ach) => {
    const got = s.codex.got.includes(a.id), worn = s.codex.title === a.id;
    if (a.hide && !got) return `<div class="ach unknown"><span class="ic">❔</span><div><b>？？？</b><small>隱藏成就的稱號</small></div><span></span></div>`;
    return `<div class="ach t-${a.tier} ${worn ? 'worn' : got ? 'got' : 'locked'}"><span class="ic">${a.icon}</span><div><b>${a.title}</b> <span class="rk">${ACH_TIER[a.tier].icon}</span><small class="tfx ${worn ? 'on' : ''}">${titleText(a.id)}</small>${got ? '' : `<small>取得方式：${a.desc}</small>`}</div>${got ? `<button data-title="${a.id}" class="${worn ? 'on' : ''}">${worn ? '取下' : '配戴'}</button>` : '<span>未取得</span>'}</div>`;
  };
  return `<p>一次配戴一個稱號，隨時可以更換。難度愈高的成就，稱號效果愈強。已取得 <b>${have.length}</b> / ${all.length}</p>${have.length ? `<h3>已取得</h3><div class="achs">${have.map(card).join('')}</div>` : ''}<h3>尚未取得</h3><div class="achs">${all.filter((a) => !have.includes(a)).map(card).join('')}</div>`;
}
function foes(s: SaveData) {
  return `<p>擊倒足夠數量就完成研究，之後你對這種敵人的傷害 +${STUDY_BONUS * 100}%。每種敵人都怕一類武器與一種屬性，用對了命中 ${WEAK.learn} 次就會記在這裡；打中怕的武器類別時，武器大師的熟練也加倍。</p><div class="achs">${(Object.keys(ENEMIES) as EnemyType[]).map((t) => {
    const n = killsOf(s, t), d = ENEMIES[t], max = STUDY[t];
    if (!n) return '<div class="ach unknown"><span class="ic">❔</span><div><b>尚未發現</b><small>擊倒一次後登錄</small></div></div>';
    return `<div class="ach ${studied(s, t) ? 'got' : ''}"><span class="ic">${FACE[t]}</span><div><b>${foeName(t)}</b><small>生命 ${d.hp}・傷害 ${d.dmg}・出沒：${where(t)}</small><small>${TIPS[t]}</small><small class="${weakKnown(s, t) ? 'ok' : ''}">${weakKnown(s, t) ? `${weakIcons(t)} 弱點：${weakText(t)}` : `❔ 弱點還不清楚 ${weakHits(s, t)}/${WEAK.learn}`}</small></div><span class="${studied(s, t) ? 'ok' : ''}">${studied(s, t) ? '研究完成' : `研究 ${n}/${max}`}<small>${isAnimal(t) ? '獵得' : '擊倒'} ${n}</small></span></div>`;
  }).join('')}</div>`;
}
function items(s: SaveData) {
  const seen = new Set(s.codex.items), all = Object.entries(ITEMS) as [string, ItemDef][];
  return `<p>身上出現過的物品會自動登錄：<b>${seen.size}</b> / ${ITEM_TOTAL}</p>${CATS.map((c) => { const list = all.filter(([, d]) => d.cat === c); return `<h3>${c} ${list.filter(([id]) => seen.has(id)).length}/${list.length}</h3><div class="dex">${list.map(([id, d]) => (seen.has(id) ? `<span title="${d.name}">${d.icon}<small>${d.name}</small></span>` : '<span class="unknown" title="尚未發現">❔<small>？？？</small></span>')).join('')}</div>`; }).join('')}`;
}
function sets(s: SaveData) {
  return `<p>頭盔、護甲、手套、腰帶、褲子、靴子穿上同一套 2、4、6 件，各有一段加成。披風與護身符不算在內。</p><div class="achs">${Object.values(SETS).map((d) => { const on = d.parts.filter((id) => s.equip.some((e) => e?.id === id)); return `<div class="ach ${on.length >= 4 ? 'got' : ''}"><span class="ic">${item(d.parts[1]).icon}</span><div><b>${d.name}</b><small>${d.parts.map((id) => `<span class="${on.includes(id) ? 'ok' : ''}">${item(id).name}</span>`).join('、')}</small>${needPlan(d.parts[0]) ? `<small>設計圖 ${d.parts.filter((id) => planKnown(s, id)).length}/${d.parts.length}</small>` : ''}<small class="${on.length >= 2 ? 'ok' : ''}">2 件：${d.text[0]}</small><small class="${on.length >= 4 ? 'ok' : ''}">4 件：${d.text[1]}</small><small class="${on.length >= 6 ? 'ok' : ''}">6 件：${d.text[2]}</small></div><span>${on.length}/4</span></div>`; }).join('')}</div>`;
}
/** 護身符收藏：首領與拍賣會限定；沒拿過的只看得到剪影與來源 */
function charms(s: SaveData) {
  const got = new Set(charmsGot(s)), card = (id: (typeof CHARM_IDS)[number]) => {
    const d = CHARMS[id], have = got.has(id), miss = d.boss ? s.charm?.miss?.[d.boss] ?? 0 : 0;
    return `<div class="ach charmcard ${have ? 'got' : 'unseen'}" style="--c:${d.color}"><span class="ic">${item(id).icon}</span><div><b>${have ? d.name : '？？？'}</b>${have ? `<small>${d.text}${d.cd ? `。冷卻 ${d.cd} 秒` : ''}${d.note ? `。${d.note}` : ''}</small>` : ''}<small>來源：${d.from}</small>${d.boss ? `<small>${miss >= PITY - 1 ? '下一次必定掉落' : `再打倒 ${PITY - miss} 次以內必得`}</small>` : ''}</div><span>${have ? '<span class="ok">已收藏</span>' : ''}</span></div>`;
  };
  const list = (boss: boolean) => CHARM_IDS.filter((id) => !!CHARMS[id].boss === boss).map(card).join('');
  return `<p>帶有特殊效果的護身符，一次只能戴一個，不能製作。已收藏 <b>${got.size}</b> / ${CHARM_IDS.length}，全部收齊可以得到稱號「萬靈護佑」。</p><h3>首領限定</h3><p>裝在首領寶箱裡，寶箱品質愈高愈容易出現（${QUALITY.map((q, i) => `${q.name} ${Math.round(CHARM_ODDS[i] * 100)}%`).join('、')}）。挑戰模式、首領連戰與世界首領不會掉。</p><div class="achs">${list(true)}</div><h3>拍賣會限定</h3><div class="achs">${list(false)}</div><h3>一般護身符</h3><p>在工作台製作，不計入收藏數量。</p><div class="achs">${PLAIN.map((id) => { const have = s.codex.items.includes(id), warm = WARM[id]; return `<div class="ach charmcard ${have ? 'got' : ''}" style="--c:#c9b27a"><span class="ic">${item(id).icon}</span><div><b>${item(id).name}</b><small>${warm ? `保暖 +${warm}。` : ''}${item(id).desc}</small><small>工作台・等級 ${recipeById.get(`workbench:${id}`)?.lv ?? 1}</small></div><span>${have ? '<span class="ok">已登錄</span>' : ''}</span></div>`; }).join('')}</div>`;
}
/** 工作台做得出來的護身符 */
const PLAIN = (Object.keys(ITEMS) as ItemId[]).filter((id) => item(id).equip === 'amulet' && !isCharm(id));
/** 設計圖：依掉落的首領分組 */
function plans(s: SaveData) {
  const rows = [...PLAN_BOSSES.map((t) => [FACE[t], bossHint(t), BOSS_PLANS[t]!] as const), ...REALM_IDS.map((w) => [REALMS[w].icon, realmHint(w), plansOf(w)] as const)];
  return `<p>特定的武器與防具要先學會設計圖才能製作。打倒對應的首領就會學會一張還沒有的，永久有效。已學會 ${PLAN_IDS.filter((id) => planKnown(s, id)).length}/${PLAN_IDS.length}。</p><div class="schems">${rows.map(([ic, from, ids]) => `<section class="${ids.length > 2 ? 'full' : ''}"><h3>${ic} ${from}</h3><div class="schem">${ids.map((id) => `<div class="${planKnown(s, id) ? '' : 'lack'}">${item(id).icon}<b>${item(id).name}</b><small class="${planKnown(s, id) ? 'ok' : ''}">${planKnown(s, id) ? '已學會' : '尚未取得'}</small></div>`).join('')}</div></section>`).join('')}</div>`;
}
export function codexHtml(s: SaveData, tab: CodexTab) {
  const n = prizeCount(s), body = { ach, title: titles, boss: bossPage, foe: foes, item: items, set: sets, charm: charms, plan: plans, trail: trailPage }[tab](s), title = titleOf(s);
  return `<div class="card wide codex"><h2>成就與圖鑑${title ? `<small>稱號「${title}」：${titleText(s.codex.title!)}</small>` : ''}</h2><div class="tabs">${(Object.keys(TABS) as CodexTab[]).map((k) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${TABS[k]}${k === 'ach' && n ? `（${n} 個可領獎）` : ''}</button>`).join('')}</div><div class="body">${body}</div><p class="err" role="alert"></p><button class="main" id="cxdone">關閉（J）</button></div>`;
}
export { claimAch, claimAll, claimRank, wearTitle };
