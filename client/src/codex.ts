import { foeName } from '../../shared/world.ts';
import { FEST_IDS, FESTS } from '../../shared/festival.ts';
import { ACHS, achDone, achReady, claimAch, ITEM_TOTAL, killsOf, STUDY, STUDY_BONUS, studied, TIPS, titleOf, wearTitle } from '../../shared/codex.ts';
import { titleText } from '../../shared/title.ts';
import { ITEMS, item } from '../../shared/items.ts';
import type { ItemDef } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { SETS } from '../../shared/sets.ts';
import { realmFor, REALMS } from '../../shared/realm.ts';
import { ENEMIES, isAnimal, ZONE_IDS, ZONES, isHuman } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';

export type CodexTab = 'ach' | 'foe' | 'item' | 'set';
const TABS: Record<CodexTab, string> = { ach: '成就', foe: '敵人', item: '物品', set: '套裝' };
const FACE: Record<EnemyType, string> = { frostbit: '🥶', icefang: '🐺', snowbeast: '🏔️', overlord: '🌋', miner: '👷', foreman: '🌀', jiangshi: '🧛', swordling: '🤺', talisman: '🧙', terracotta: '🗿', archer: '🏹', cavalry: '🐎', skeleton: '🦴', ghoul: '🧟‍♂️', wraith: '👻', frostling: '🥶', cinder: '🔥', golem: '🧊', fallen: '🗡️', wargod: '🏴', lich: '💀', pyro: '🐲', cryo: '🐉',
  wendigo: '🦌', walker: '🧟', runner: '🏃', bloater: '🤢', brute: '👊', nurse: '💉', crawler: '🕷️', boss: '👹', screamer: '😱', stalker: '👤', breaker: '🐏', soldier: '🪖', titan: '☣️', rat: '🐀', butcher: '🔪', mannequin: '🧍', clown: '🤡', inmate: '⛓️', warden: '🔒', finner: '🧜', crab: '🦀', jelly: '🪼', kraken: '🐙', pirate: '🏴‍☠️', captain: '⚓', jester: '🃏', mirror: '🪞', ringmaster: '🎪', mutant: '🧫', chimera: '🧪', raider: '🪓', gunner: '🔫', raidlord: '🏴', zero: '🧬', siren: '📢', raven: '🐦‍⬛', eden: '🤖', mora: '🔮', krampus: '🎅', chrono: '🕛', nian: '🦁', drowned: '🌊', moonhare: '🐇', jack: '🎃', deer: '🦌', boar: '🐗', rabbit: '🐰', sika: '🫎', wolf: '🐺', leopard: '🐆', hippo: '🦛' };
const CATS: ItemDef['cat'][] = ['武器', '工具', '彈藥', '防具', '醫療', '食物', '材料', '書籍', '貨幣'];
/** 只在屍潮或村莊防衛戰出現的補充說明不列，僅列野外地區 */
const where = (t: EnemyType) => FEST_IDS.some((f) => FESTS[f].boss === t) ? `${FESTS[FEST_IDS.find((f) => FESTS[f].boss === t)!].name}活動・松樹林、節慶會場` : ZONE_IDS.filter((z) => ZONES[z].enemies[t]).map((z) => ZONES[z].name).join('、') || (realmFor(t) ? `異世界・${REALMS[realmFor(t)!].name}` : t === 'zero' || t === 'siren' || t === 'raven' || t === 'eden' || t === 'mora' ? '主線劇情' : isHuman(t) ? '隨機事件：掠奪者營地' : '屍潮');

function ach(s: SaveData) {
  return '<p>稱號配戴後才有效果，一次只能配戴一個，可以隨時更換。</p>' + (['戰鬥', '生存', '收藏', '村莊'] as const).map((g) => `<h3>${g}</h3><div class="achs">${ACHS.filter((a) => a.group === g).map((a) => {
    const got = s.codex.got.includes(a.id), done = achDone(s, a), v = Math.min(a.n, a.val(s)), worn = s.codex.title === a.id;
    const btn = got ? (a.title ? `<button data-title="${a.id}" class="${worn ? 'on' : ''}">${worn ? '取下稱號' : '配戴稱號'}</button>` : '<span class="ok">已領獎</span>') : `<button data-ach="${a.id}" class="${done ? 'main' : ''}" ${done ? '' : 'disabled'}>${done ? '領獎' : `${v}/${a.n}`}</button>`;
    return `<div class="ach ${got ? 'got' : ''}"><span class="ic">${a.icon}</span><div><b>${a.name}</b><small>${a.desc}</small><small>🪙×${a.token}${a.item ? `・${item(a.item[0]).icon} ${item(a.item[0]).name}×${a.item[1]}` : ''}</small>${a.title ? `<small class="tfx ${worn ? 'on' : ''}">稱號「${a.title}」：${titleText(a.id)}</small>` : ''}</div>${btn}</div>`;
  }).join('')}</div>`).join('');
}
function foes(s: SaveData) {
  return `<p>擊倒足夠數量就完成研究，之後你對這種敵人的傷害 +${STUDY_BONUS * 100}%。</p><div class="achs">${(Object.keys(ENEMIES) as EnemyType[]).map((t) => {
    const n = killsOf(s, t), d = ENEMIES[t], max = STUDY[t];
    if (!n) return '<div class="ach unknown"><span class="ic">❔</span><div><b>尚未發現</b><small>擊倒一次後登錄</small></div></div>';
    return `<div class="ach ${studied(s, t) ? 'got' : ''}"><span class="ic">${FACE[t]}</span><div><b>${foeName(t)}</b><small>生命 ${d.hp}・傷害 ${d.dmg}・出沒：${where(t)}</small><small>${TIPS[t]}</small></div><span class="${studied(s, t) ? 'ok' : ''}">${studied(s, t) ? '研究完成' : `研究 ${n}/${max}`}<small>${isAnimal(t) ? '獵得' : '擊倒'} ${n}</small></span></div>`;
  }).join('')}</div>`;
}
function items(s: SaveData) {
  const seen = new Set(s.codex.items), all = Object.entries(ITEMS) as [string, ItemDef][];
  return `<p>身上出現過的物品會自動登錄：<b>${seen.size}</b> / ${ITEM_TOTAL}</p>${CATS.map((c) => { const list = all.filter(([, d]) => d.cat === c); return `<h3>${c} ${list.filter(([id]) => seen.has(id)).length}/${list.length}</h3><div class="dex">${list.map(([id, d]) => (seen.has(id) ? `<span title="${d.name}">${d.icon}<small>${d.name}</small></span>` : '<span class="unknown" title="尚未發現">❔<small>？？？</small></span>')).join('')}</div>`; }).join('')}`;
}
function sets(s: SaveData) {
  return `<p>頭、身體、手、腳穿上同套 2 件或 4 件就有加成。</p><div class="achs">${Object.values(SETS).map((d) => { const on = d.parts.filter((id) => s.equip.some((e) => e?.id === id)); return `<div class="ach ${on.length >= 4 ? 'got' : ''}"><span class="ic">${item(d.parts[1]).icon}</span><div><b>${d.name}</b><small>${d.parts.map((id) => `<span class="${on.includes(id) ? 'ok' : ''}">${item(id).name}</span>`).join('、')}</small><small class="${on.length >= 2 ? 'ok' : ''}">2 件：${d.text[0]}</small><small class="${on.length >= 4 ? 'ok' : ''}">4 件：${d.text[1]}</small></div><span>${on.length}/4</span></div>`; }).join('')}</div>`;
}
export function codexHtml(s: SaveData, tab: CodexTab) {
  const n = achReady(s).length, body = { ach, foe: foes, item: items, set: sets }[tab](s), title = titleOf(s);
  return `<div class="card wide codex"><h2>成就與圖鑑${title ? `<small>稱號「${title}」：${titleText(s.codex.title!)}</small>` : ''}</h2><div class="tabs">${(Object.keys(TABS) as CodexTab[]).map((k) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${TABS[k]}${k === 'ach' && n ? `（${n} 個可領獎）` : ''}</button>`).join('')}</div><div class="body">${body}</div><p class="err" role="alert"></p><button class="main" id="cxdone">關閉（J）</button></div>`;
}
export { claimAch, wearTitle };
