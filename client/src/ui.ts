import { MINE } from '../../shared/zones.ts';
import { CAMP_COST, campOf } from '../../shared/camp.ts';
import { powerAct, powerPanel } from './power.ts';
import { isPower } from '../../shared/power.ts';
import { CELLAR_SIZE, cellarSize } from '../../shared/cellar.ts';
import { warPage } from './war.ts';
import { estateAct, estatePanel, estateReset, isEstate } from './estate.ts';
import { plansPage } from './plans.ts';
import { fixRail, floorOf, haul, RAIL_COST, railPut, railStock, railUp } from '../../shared/shaft.ts';
import { railArt, railParts } from './station.ts';
import { RUSH_BOSSES } from '../../shared/rush.ts';
import { labCode, LOCKS, MASKS, noted, opened, powerStart, press } from '../../shared/lab.ts';
import type { LockId } from '../../shared/lab.ts';
import { foeName, recipeOpen, worldOf, WORLDS } from '../../shared/world.ts';
import { BAG_TABS, bagMul, capacity, count, HOTBAR, LOCKED, matches, moveSlot, newStack, offhand, quickMove, stowMatches, slotOf, sortBag, sortSlots } from '../../shared/inventory.ts';
import type { Ref, Slot, Stack } from '../../shared/inventory.ts';
import * as EV from '../../shared/events.ts';
import * as PG from '../../shared/petgear.ts';
import { EQUIP_ORDER, item, LEFT, RIGHT } from '../../shared/items.ts';
import { BUILDS, DESKS, isDesk, quick, RECIPES, recipeById } from '../../shared/recipes.ts';
import type { BuildType, Cost, Desk, Recipe } from '../../shared/recipes.ts';
import { innLock, innPrice, innSkips, stayInn, rumor } from '../../shared/inn.ts';
import { COLORS } from '../../shared/look.ts';
import { canPaint, REACHES } from '../../shared/paint.ts';
import type { Reach } from '../../shared/paint.ts';
import { depotBoxes, depotLeft, depotLock, depotPrice, DEPOT, rentDepot } from '../../shared/depot.ts';
import { dreamOf, sleepDream } from '../../shared/dream.ts';
import { saveSet, SETS, wearSet } from '../../shared/loadout.ts';
import { bountyAct, bountyPanel } from './bounty.ts';
import { bountyIndex, STARS, WAKES } from '../../shared/bounty.ts';
import { crossAct, crossPanel } from './cross.ts';
import { autoList, isMaker, lineInfo, makeTitle, setAuto } from '../../shared/line.ts';
import { petEvo, petSkills } from './petui.ts';
import { evolve } from '../../shared/petevo.ts';
import { isMount } from '../../shared/mount.ts';
import { mountPanel } from './mount.ts';
import { carAct, garagePanel } from './cars.ts';
import { carOf, isCar } from '../../shared/garage.ts';
import { needName, progressOf, ROOM_IDS, ROOMS } from '../../shared/rooms.ts';
import { isDummy } from '../../shared/dummy.ts';
import { dummyPanel } from './dummy.ts';
import { hatchPanel } from './nest.ts';
import { takeEscort } from '../../shared/escort.ts';
import type { ModeId } from '../../shared/modes.ts';
import { hatchEgg, isEgg, layEgg, nestIn } from '../../shared/nest.ts';
import { isPetSkill, learnPet, resetPet } from '../../shared/petskill.ts';
import { isShow } from '../../shared/showcase.ts';
import { CELLAR, spotted } from '../../shared/secret.ts';
import { enchanterAct, enchanterPanel } from './enchanter.ts';
import { fisherAct, fisherPanel } from './fisher.ts';
import { peddlerAct, peddlerPanel } from './peddler.ts';
import { snowAct, snowPanel } from './snow.ts';
import { boatAct, boatLook, boatPanel, span, tripAct, tripNews, tripRow, tripState, voyageHtml, woundChips } from './sea.ts';
import { away, injured } from '../../shared/trips.ts';
import { CURES, cureSlot, WOUNDS } from '../../shared/wounds.ts';
import type { WoundId } from '../../shared/wounds.ts';
import { isToss, TOSS } from '../../shared/toss.ts';
import { pick as pitPick, pitBar, pitPanel } from './pit.ts';
import * as R from '../../shared/rules.ts';
import { precious, preview, recycle, yields } from '../../shared/recycle.ts';
import { canPay, isNook, stock, stores, pooled } from '../../shared/stock.ts';
import { skillPoints } from '../../shared/skills.ts';
import { ready as uniqueReady } from '../../shared/unique.ts';
import { questOf } from '../../shared/quests.ts';
import { letterTo, quitJob, takeExam, takeJob, appraise, GRADE, jobOf, RANKS } from '../../shared/adventure.ts';
import { guildPanel, guildTabs, TAB_HOST } from './adventure.ts';
import type { GuildTab } from './adventure.ts';
import { CREW_FOOD, CREW_MAX, crewName, hasFire, humans, JOBS, OUT_MAX, toggleOut } from '../../shared/crew.ts';
import type { Job, Worker } from '../../shared/crew.ts';
import { CREW_SLOTS, crewArm, crewGuard, crewHp, gearOf, giveGear, picks, stripGear, takeGear } from '../../shared/crewgear.ts';
import { stanceOf, STANCES } from '../../shared/stance.ts';
import { modRival, MODS, modsFor, weaponOf, isFirearm } from '../../shared/mods.ts';
import { bossOf, RAID_SEC } from '../../shared/raid.ts';
import { canSocket, drill, GEM_IDS, gemText, HOLES, isGem, socket, unsocket } from '../../shared/gem.ts';
import type { ModId } from '../../shared/mods.ts';
import { ownBow, turretAmmo } from './crew.ts';
import { careRow, yardAct, yardPanel } from './yard.ts';
import { shelfPanel } from './bossdex.ts';
import { toggleFigure } from '../../shared/shelf.ts';
import { PHASES } from '../../shared/phase.ts';
/** 首領血條：有第二階段的分成兩段，右半先扣 */
const duo = (f: number, color: string) => { const w = (v: number) => `style="width:${Math.max(0, Math.min(1, v)) * 100}%${v === f * 2 && color ? `;background:${color}` : ''}"`; return color ? `<div class="duo"><em><i ${w(f * 2)}></i></em><em><i ${w(f * 2 - 1)}></i></em></div>` : `<div><i style="width:${Math.max(0, f * 100)}%"></i></div>`; };
import { BLOOD, bloodIn, hordeNight, isBlood } from '../../shared/blood.ts';
import { ARM, ARM_KINDS, armAlt, armDmg, armKind, armLv, armName } from '../../shared/armsman.ts';
import { endTale, friend, hearTale, TALE_XP, moodFace, moodOf, MOOD, moodWhy, TALE, taleOf, taleProg, taleReady, talesFor, treat, treats } from '../../shared/mood.ts';
import { dayOf } from '../../shared/rules.ts';
import { PARRY } from '../../shared/parry.ts';
import { foundIn, isTrail, TRAIL } from '../../shared/trail.ts';
import { weakIcons, weakKnown } from '../../shared/weak.ts';
import { squadBar } from './squad.ts';
import { CLV, crewLv, crewNeed, perkLeft, PERK_IDS, PERKS, pickPerk } from '../../shared/crewlv.ts';
import * as TD from '../../shared/td.ts';
import type { Diff } from '../../shared/td.ts';
import { armorVal, BAG_STEP, blockVal, gearName, isBag, starCls } from '../../shared/forge.ts';
import { canTag, dealOut, KIND_IDS, KINDS, setTag, TAG_NAME, tagTitle } from '../../shared/tags.ts';
import type { Kind } from '../../shared/tags.ts';
import { GATHER, GATHER_IDS, gatherText, toggleGather } from '../../shared/gather.ts';
import type { GatherId } from '../../shared/gather.ts';
import { BAG_UP, bagSlots, bagUpLock, upgradeBag, wornBag } from '../../shared/bagup.ts';
import type { ShopId } from '../../shared/village.ts';
import { shopOpen, storyReady } from '../../shared/village.ts';
import { villageAct, villagePanel } from './village.ts';
import { raidNow } from '../../shared/siege.ts';
import { count1, killsOf, prizeCount, titleOf } from '../../shared/codex.ts';
import { GENE_STATS, GENE_TIERS, geneFull, geneLock, GENES, geneUsed, geneValue, MUTATE_UP, useGene } from '../../shared/gene.ts';
import type { GeneStat, GeneTier } from '../../shared/gene.ts';
import { BANK_MAX, bankOf, dropTalent, FUSE, fuseLock, fuseTalent, swapTalent, useTalent, GRADES, ODDS, PITY, rollCost, rollTalent, settleTalent, TALENTS, talentText } from '../../shared/talent.ts';
import type { Talent } from '../../shared/talent.ts';
import { setCount, setOf } from '../../shared/sets.ts';
import { planHint, planKnown } from '../../shared/learn.ts';
import { eventNow, EVENTS } from '../../shared/happen.ts';
import { LEGENDS } from '../../shared/legend.ts';
import { chapterOf, goalText, plotReady, PLOTS } from '../../shared/plot.ts';
import { plotPanel } from './plot.ts';
import { enchantColor, enchantName, enchantText } from '../../shared/enchant.ts';
import { affix, canAffix } from '../../shared/affix.ts';
import { claimAch, claimAll, claimRank, codexHtml, FACE, wearTitle, where } from './codex.ts';
import type { CodexTab } from './codex.ts';
import { cx } from './codex.ts';
import { branchLv, branchCost, BRANCHES, branchesOf, chooseBranch } from '../../shared/branch.ts';
import type { BranchId } from '../../shared/branch.ts';
import { pickSide, SAGAS, takeSaga } from '../../shared/adventure.ts';
import { buyMerit, CAPES, WARES, wearCape } from '../../shared/merit.ts';
import { hire, TEAMS } from '../../shared/rivals.ts';
import { resolveMeet } from '../../shared/roadside.ts';
import type { Meet } from '../../shared/roadside.ts';
import { urgentNow, URGENTS } from '../../shared/urgent.ts';
import { ELDERS, elderOf, PROOF, wearRobe } from '../../shared/elders.ts';
import { heirRow } from './elders.ts';
import { meetHtml, resultHtml } from './meet.ts';
import { auctionAct, openAuction } from './auction.ts';
import { openRune } from './ascend.ts';
import { artOf, BEAST_MAX, beastsIn, freeBeast, isBeast, KIN, kinOf, PACT } from '../../shared/beast.ts';
import { craftShut, setCraftShut } from './display.ts';
import { drawHero, heroHtml, narrow, setLines, WEAR_L, WEAR_R } from './heropanel.ts';
import { stallAct, stallPanel } from './stall.ts';
import { chooseJob, isMystery, jobLock, MAGE, JOB_IDS, JOB_LV, jobCost, JOBS4, MYSTERY_IDS, POWERS } from '../../shared/job.ts';
import { gateCorpse, gatesOpen, inRealm, REALM_GRADES, realmOfJob, type RealmId, REALMS, unlocked } from '../../shared/realm.ts';
import type { RealmPrize, Rite } from '../../shared/realmmap.ts';
import { prizeDot } from './war.ts';
import { gateHtml, huntHtml, leaveHtml, luckHtml, luckTag, realmHud, riteHtml, winHtml } from './realm.ts';
import type { JobId } from '../../shared/job.ts';
import { coolOf, extraOf, powerMul } from '../../shared/mastery.ts';
import { treeLeft, treeUsed } from '../../shared/jobtree.ts';
/** 剩餘的遊戲時間 */
const leftText = (min: number) => { const m = Math.max(0, Math.floor(min)); return `${Math.floor(m / 60)} 小時 ${m % 60} 分`; };
/** 格子上的數量，太大時以萬為單位 */
const short = (n: number) => (n < 10000 ? `${n}` : n < 1e8 ? `${Math.floor(n / 1000) / 10}萬` : `${Math.floor(n / 1e7) / 10}億`);
import * as W from '../../shared/weather.ts';
import { exposed, warning } from '../../shared/extreme.ts';
import { BOONS, boonRank, boonText, takeBoon } from '../../shared/boon.ts';
import type { BoonId } from '../../shared/boon.ts';
import { HAMLET_NAME, isHamlet } from '../../shared/hamlet.ts';
import { bagHere, gatesOf, isGate } from '../../shared/maze.ts';
import { b2Open, LIFT_FLOORS, mineTo } from '../../shared/worldgen.ts';
import { cropOf, gardensOf, sharesFields } from '../../shared/robot.ts';
import { CROPS, cropRate, isCrop, seasonText } from '../../shared/crops.ts';
import { seedOdds, twinOdds } from '../../shared/farm.ts';
import { MUT_IDS, MUTS } from '../../shared/mutate.ts';
import { mealHours, mealNow, MEALS } from '../../shared/meal.ts';
import { blessNow } from '../../shared/bless.ts';
import { fuseBar, openFuse } from './fuse.ts';
import { MACHINES, spin, TIERS as WINS } from '../../shared/slots.ts';
import type { Machine, Spin, Tier } from '../../shared/slots.ts';
import { playHeir } from './heir.ts';
import { type Page, skillPage, turnTo } from './skillpage.ts';
import { ENEMIES, isAnimal, isMeek, isBoss, MAP_IDS, SALVAGE, ZONES } from '../../shared/zones.ts';
import type { NodeType, ZoneId } from '../../shared/zones.ts';
import { adviseLv, HARSH, hasTier, NORMAL, tierLocked, tierLv, TIERS, underLv } from '../../shared/tier.ts';
import { difficultyOf } from '../../shared/difficulty.ts';
import { SPOILS } from '../../shared/spoils.ts';
import { LIMB, PART_NAME } from '../../shared/fight.ts';
import { ruleOf } from '../../shared/weekly.ts';
import { BOND_IDS, BONDS, errandReady, heartsOf, isBond } from '../../shared/bond.ts';
import type { BondId } from '../../shared/bond.ts';
import { swapBoard } from '../../shared/adventure.ts';
import { dayKey, festOf, giftReady } from '../../shared/festival.ts';
import { festAct, festPanel } from './festival.ts';
import { hallOf, hallOpen, zoneName } from '../../shared/festquest.ts';
import { investOf, isWan, shopLv, shopText } from '../../shared/village.ts';
import { packKit, following, toggleFollow } from '../../shared/follow.ts';
import { putIn, restOf } from '../../shared/put.ts';
import { partsRow } from './parts.ts';
import { fundCost } from '../../shared/town.ts';
import { headName, LOT_HOST, lotPanel, roomOf, townAct } from './town.ts';
import { setAcadPage } from './academy.ts';
import { kitAll, kitPage } from './kit.ts';
import { goalsPage, nextStep } from './way.ts';
import { errands } from '../../shared/errands.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { LORDS, lordsOf, pickLord, ranked, SHADE, SHADE_RANK, shadeRank, shadesOf, SQUAD, squadOf, starOf } from '../../shared/shadow.ts';
import { trackFold, trackHtml, trackPick } from './tracker.ts';
import { outfitPanel } from './outfit.ts';
import { bondAct, bondPage, bondPanel, bondStrip, hearts, rosterPanel, withBond } from './bond.ts';
import { bedOf, bedOwner, bedText, leaveBed } from '../../shared/beds.ts';
import { bedNear } from './beds.ts';
import { ELEM } from './powers.ts';
import { ORDERS, SWAP } from '../../shared/orders.ts';
import { sfx } from './audio.ts';
import { NPC_TAG } from './game.ts';
import { Casino } from './casino.ts';
import { hint, padFrame, touch } from './touch.ts';
import { buzz } from './pad.ts';
import type { BuildTool, Game, Hooks, Panel } from './game.ts';
import type { SaveStatus } from './net.ts';
import type { Building } from '../../shared/save.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const EQUIP_NAME = { head: '頭盔', body: '護甲', feet: '靴子', bag: '背包', hands: '手套', right: '右手', left: '左手', belt: '腰帶', cloak: '披風', legs: '褲子', amulet: '護身符' };
/** 畫面上的排列順序 */
const EQUIP_VIEW = [...WEAR_R, ...WEAR_L];
/** 手機橫向時，背包旁邊顯示角色或製作 */
let bagSide: 'hero' | 'craft' = 'hero';
/** 兩次點擊相隔多久內算點兩下 */
const DOUBLE_MS = 300;
const TABS = ['全部', '手工', '工具', '武器', '防具', '材料', '其他'] as const;

/** 顯示對話框；html 只能由程式常數組成，使用者輸入請用 textContent 填入 */
/** 移除輸入框前先解除焦點，避免輸入法停留在作用中 */
const letGo = (m: HTMLElement) => { const a = document.activeElement; if (a instanceof HTMLElement && m.contains(a)) a.blur(); };
export function modal(html: string, cls = '') {
  const m = $('modal'); letGo(m);
  m.className = cls;
  m.innerHTML = hint(html);
  return m;
}
export const closeModal = () => { const m = $('modal'); letGo(m); m.innerHTML = ''; };

/** 裝備預設組的名稱 */
const SET_NAMES = ['採集', '戰鬥', '保暖'];
/** 防衛戰地圖的路線縮圖 */
const TD_TINT: Record<TD.MapId, [string, string]> = { meadow: ['#5b6f44', '#c9ae7a'], snow: ['#cfdbe2', '#5f7f92'], ruins: ['#65665f', '#26282a'], desert: ['#c49d61', '#5b5048'], swamp: ['#43512f', '#a08a5a'], volcano: ['#45332f', '#c98a6a'] };
const tdPlan = (map: TD.MapId, diff: Diff) => {
  const d = TD.MAPS[map], [bg, road] = TD_TINT[map], ways = TD.pathsOf(diff, map), end = ways[0].at(-1)!, cell = (q: [number, number][] | undefined, c: string) => (q ?? []).map(([x, z]) => `<rect x="${x + 0.1}" y="${z + 0.1}" width=".8" height=".8" fill="${c}"/>`).join('');
  return `<svg viewBox="0 0 ${TD.COLS} ${TD.ROWS}" aria-hidden="true"><rect width="${TD.COLS}" height="${TD.ROWS}" fill="${bg}"/>${ways.map((w) => `<polyline points="${w.map(([x, z]) => `${x + 0.5},${z + 0.5}`).join(' ')}" fill="none" stroke="${road}" stroke-width=".9"/>`).join('')}${cell(d.pace?.cells, d.pace && d.pace.k > 1 ? '#8fe4ff' : '#33260f')}${cell(d.block, '#0006')}${cell(d.boost?.cells, '#ffd36a')}<circle cx="${end[0] + 0.5}" cy="${end[1] + 0.5}" r=".75" fill="#e0503c" stroke="#fff" stroke-width=".2"/></svg>`;
};

/** 小地圖上資源點的顏色：[探索地圖, 小地圖] */
const VEIN: Partial<Record<NodeType, [string, string]>> = {
  tree: ['#5d6b3a', '#24402a'], rock: ['#7d776a', '#a8a8a2'], iron: ['#a8562a', '#e08a42'], copper: ['#3f8a6c', '#5fd0a0'], silver: ['#8a96a4', '#f0f6fa'], titan: ['#5f6fc8', '#8f9fff'], meteor: ['#c8401c', '#ff5a2a'],
};
const BAG_AT = EQUIP_ORDER.indexOf('bag');
export class UI implements Hooks {
  g!: Game;
  onSave: () => void = () => {};
  open = false;
  mapOpen = false;
  skillsOpen = false;
  codexOpen = false;
  talentOpen = false;
  jobOpen = false;
  plotOpen = false;
  private cxTab: CodexTab = 'ach';
  private sel: Ref | null = null;
  /** 正在看交情分頁；said 為 NPC 剛才的回應 */
  private bondOn = false;
  /** 公會名冊目前點開的人 */
  bondWho: BondId | null = null;
  /** 冒險者公會的分頁 */
  guildTab: GuildTab = 'board';
  /** 正在確認要放棄的委託 */
  private quitAsk = '';
  /** 證件上的名字 */
  playerName = '';
  private said = '';
  /** 等待再次確認請離的倖存者 */
  private ask = 0;
  private lastTap: { r: Ref; t: number } | null = null;
  private drag: Ref | null = null;
  /** 手指正按著物品格：暫停重畫，否則瀏覽器會中斷這次觸控 */
  private hold = false;
  /** 觸控拖曳剛結束的時間；隨後補送的點擊要忽略 */
  private dropped = -Infinity;
  /** 有新項目可用，觸控選單以此標示 */
  alerts = { skill: false, talent: false, job: false, plot: false, prize: false };
  private stale = true;
  private tab: (typeof TABS)[number] = '全部';
  /** 公共工作台目前選的檯面 */
  private desk: Desk = 'workbench';
  /** 熔爐的自動製作設定是否展開；預設收合，讓製作清單直接看得到 */
  private lineOpen = false;
  private hudT = 0;
  /** 背包搜尋文字與分類；中文輸入法組字時暫停重畫 */
  private find = '';
  private bagTab = '';
  private typing = false;
  /** 視窗內最後一次捲動的時間 */
  private scrolled = -1e9;
  /** 店鋪面板繪製時是否營業，開關門時重畫 */
  private shopOpen = true;
  private innWhy: string | null = null;
  /** 等待確認覆蓋的裝備組 */
  private askSet = -1;
  /** 轉動中的拉霸；end 前不揭曉，獎品在揭曉時發放 */
  private roll: { r: Spin; end: number; tick: number } | null = null;
  private lastSpin: Spin | null = null;
  /** 賭場與酒館牌桌 */
  readonly casino = new Casino(this.casinoHost());
  private casinoHost() { const ui = this; return { get s() { return ui.g.s; }, give: (id: string, n: number) => ui.g.give(id, n), toast: (m: string, k?: 'info' | 'bad' | 'good') => ui.toast(m, k), save: () => ui.save(), dirty: () => ui.dirty() }; }

  constructor() {
    const w = $('window'), bar = $('hotbar');
    // 滾輪也要算：捲動動畫開始前就重畫的話，整次捲動會被取消
    for (const k of ['scroll', 'wheel']) w.addEventListener(k, () => { this.scrolled = performance.now(); }, { capture: true, passive: true });
    const ref = (e: Event): Ref | null => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.slot[data-c]');
      return el ? { c: el.dataset.c as Ref['c'], i: Number(el.dataset.i) } : null;
    };
    let over: HTMLElement | null = null;
    /** 拖曳時標示滑鼠所在的格子 */
    const mark = (el: HTMLElement | null) => { if (el === over) return; over?.classList.remove('over'); over = el; el?.classList.add('over'); };
    for (const root of [w, bar]) {
      root.addEventListener('contextmenu', (e) => { e.preventDefault(); const r = ref(e); if (r && this.open && !touch.on) this.quick(r); });
      root.addEventListener('dragstart', (e) => { if (touch.on) return e.preventDefault(); this.drag = ref(e); sfx.grab(); e.dataTransfer?.setData('text/plain', 'slot'); });
      root.addEventListener('dragover', (e) => { const on = this.drag && ref(e); if (on) e.preventDefault(); mark(on ? (e.target as HTMLElement).closest<HTMLElement>('.slot') : null); });
      root.addEventListener('drop', (e) => { e.preventDefault(); mark(null); const to = ref(e); if (this.drag && to) this.move(this.drag, to); this.drag = null; });
      root.addEventListener('dragend', () => { mark(null); this.drag = null; this.stale = true; });
    }
    this.touchDrag(w, ref, mark);
    w.addEventListener('click', (e) => {
      if (performance.now() - this.dropped < 350) return;
      const r = ref(e);
      if (r && e.altKey) return this.lock(r);
      if (r) return e.shiftKey ? this.quick(r) : this.tap(r);
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (b) this.act(b.dataset.act!, b.dataset.v ?? '', b.dataset.part);
    });
    const box = (e: Event) => ((e.target as HTMLElement).id === 'bagfind' ? e.target as HTMLInputElement : null);
    w.addEventListener('compositionstart', () => { this.typing = true; });
    w.addEventListener('compositionend', (e) => { this.typing = false; const b = box(e); if (b) { this.find = b.value; this.dim(); } });
    w.addEventListener('input', (e) => { const b = box(e); if (b) { this.find = b.value; this.dim(); } });
    w.addEventListener('focusout', () => { this.typing = false; });
    w.addEventListener('keydown', (e) => { const b = box(e); if (b && !e.isComposing && (e.key === 'Escape' || e.key === 'Enter')) { b.blur(); e.stopPropagation(); } });
    // 狀態列每秒重畫數次，按下就處理才不會漏掉
    for (const id of ['vitals', 'winbar']) $(id).addEventListener('pointerdown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cure]'); if (b) { e.stopPropagation(); this.treat(b.dataset.cure as WoundId); } });
    bar.addEventListener('click', (e) => { const r = ref(e); if (!r) return; if (this.open) this.tap(r); else if (r.c === 'inv') this.g.pressSlot(r.i); });
    $('buildbar').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-b]');
      if (b) { this.g.buildTool = b.dataset.b as BuildTool; this.g.moving = null; this.renderBuildbar(); }
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-color]');
      const q = (e.target as HTMLElement).closest<HTMLElement>('[data-reach]');
      if (q) { this.g.reach = q.dataset.reach as Reach; this.renderBuildbar(); }
      if ((e.target as HTMLElement).closest('[data-plans]')) return this.openPlans();
      if ((e.target as HTMLElement).closest('[data-rooms]')) return this.openRooms();
      if ((e.target as HTMLElement).closest('[data-fixall]')) { this.g.repairAll(); this.renderBuildbar(); }
      if (c) { this.g.buildColor = c.dataset.color ? Number(c.dataset.color) : null; this.renderBuildbar(); }
    });
  }

  /** 觸控拖曳：按住物品約 0.2 秒後跟著手指移動；直接滑動則是捲動視窗 */
  private touchDrag(w: HTMLElement, ref: (e: Event) => Ref | null, mark: (el: HTMLElement | null) => void) {
    let id = -1, x = 0, y = 0, sx = 0, sy = 0, timer = 0, raf = 0, ghost: HTMLElement | null = null;
    const under = () => document.elementFromPoint(x, y) as HTMLElement | null;
    const place = () => { if (ghost) ghost.style.translate = `${x}px ${y}px`; mark(under()?.closest<HTMLElement>('#window .slot[data-c]') ?? null); };
    const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); mark(null); ghost?.remove(); ghost = null; id = -1; this.hold = false; if (this.drag) { this.drag = null; this.stale = true; this.dropped = performance.now(); } };
    /** 拖到捲動區邊緣時自動捲動，才能放到畫面外的格子 */
    const roll = () => {
      for (let el = under(); el && w.contains(el); el = el.parentElement) {
        const b = el.getBoundingClientRect(), d = y < b.top + 46 ? -7 : y > b.bottom - 46 ? 7 : 0, was = el.scrollTop;
        if (d && el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY !== 'visible') { el.scrollTop += d; if (el.scrollTop !== was) { place(); break; } }
      }
      raf = requestAnimationFrame(roll);
    };
    w.addEventListener('pointerdown', (e) => {
      const r = ref(e);
      if (e.pointerType === 'mouse' || id >= 0 || !r || !this.arr(r.c)?.[r.i]) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('.slot')!;
      id = e.pointerId; x = sx = e.clientX; y = sy = e.clientY; this.hold = true;
      timer = window.setTimeout(() => {
        this.drag = r; ghost = el.cloneNode(true) as HTMLElement; ghost.id = 'dragghost'; document.body.append(ghost);
        buzz(12); place(); roll();
      }, 200);
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      x = e.clientX; y = e.clientY;
      if (this.drag) place(); else if (Math.hypot(x - sx, y - sy) > 10) stop();
    });
    addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return;
      const from = this.drag, el = from && under()?.closest<HTMLElement>('#window .slot[data-c]');
      stop();
      if (!from || !el) return;
      const to: Ref = { c: el.dataset.c as Ref['c'], i: Number(el.dataset.i) };
      if (to.c !== from.c || to.i !== from.i) this.move(from, to);
    });
    addEventListener('pointercancel', (e) => { if (e.pointerId === id) stop(); });
    w.addEventListener('touchmove', (e) => { if (this.drag) e.preventDefault(); }, { passive: false });
  }

  // ---------- Hooks ----------
  /** 開著背包等視窗時看不到角色，受傷改用整個畫面閃紅提醒 */
  hit(from?: string) {
    if (!this.open) return;
    this.toast(from ? `⚠️ ${from}正在攻擊你！` : '⚠️ 你受傷了！', 'bad');
    const e = $('hurt'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
  }
  /** 有禮物等著送出時通知主程式 */
  onPosts = () => {};
  toast(msg: string, kind = 'info') {
    msg = hint(msg);
    const t = $('toasts');
    if (t.lastElementChild?.textContent === msg) t.lastElementChild.remove();
    const d = document.createElement('div');
    d.textContent = msg; d.className = kind;
    t.append(d);
    while (t.children.length > 4) t.firstElementChild!.remove();
    setTimeout(() => d.remove(), 3000);
  }
  float(text: string, x: number, z: number, cls: string) {
    const [sx, sy] = this.g.view.toScreen(x, 2.1, z), d = document.createElement('span');
    d.textContent = text; d.className = cls;
    d.style.left = `${sx + (Math.random() - 0.5) * 40}px`; d.style.top = `${sy + (Math.random() - 0.5) * 26}px`;
    $('floats').append(d);
    setTimeout(() => d.remove(), 1100);
  }
  onTd: (d: Diff, map: TD.MapId) => void = () => {};
  onLoop: () => Promise<void> = async () => {};
  onWeekly: () => void = () => {};
  onRaid: () => void = () => {};
  onRush: () => void = () => {};
  onMarket: () => void = () => {};
  onHomes: () => void = () => {};
  onLeaveVisit: () => void = () => {};
  onRogue: () => void = () => {};
  onGuild: () => void = () => {};
  onMode: (id: ModeId) => void = () => {};
  dirty() { this.stale = true; }
  save() { this.onSave(); }
  openPanel(p: Panel) {
    if (!this.open && !p.box) sfx.open();
    estateReset(); this.ask = 0; this.bondOn = false; this.said = ''; this.endSpin(); this.lastSpin = null; this.g.panel = p; this.sel = null; this.open = true; this.g.buildTool = null; this.g.keys.delete('Mouse'); this.stale = true; }
  closePanel() {
    if (this.open) sfx.close();
    this.lastTap = null;
    this.endSpin(); this.casino.leave();
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur(); // 搜尋框還留著焦點時，移動鍵會失效
    this.open = false; this.sel = null; this.g.panel = null; this.stale = true; this.find = ''; this.bagTab = ''; this.typing = false; this.lineOpen = false;
    this.g.cleanBags();
  }
  toggleBag() {
    if (this.open) return this.closePanel();
    sfx.open(); this.open = true; this.g.buildTool = null; this.stale = true;
  }
  /** 建築藍圖 */
  /** 家具套組：每種房間還缺什麼 */
  openRooms() {
    const g = this.g; g.keys.clear(); this.mapOpen = true; g.paused = true;
    modal(`<div class="card wide rooms"><h2>家具套組</h2><p class="note">用牆與門把地板圍成一個房間，擺齊家具就有加成，離家也有效。一個房間只算一種套組。</p><div class="scroll roomlist">${ROOM_IDS.map((id) => { const d = ROOMS[id], on = g.s.rooms?.includes(id), p = progressOf(g.s.builds, id), full = p.got.every((n, i) => n >= d.need[i][1]); return `<article class="${on ? 'on' : ''}"><b>${d.icon}</b><div><strong>${d.name}${on ? '<em>生效中</em>' : ''}</strong><span>${d.text}</span><small>${d.need.map((n, i) => `<i class="${p.got[i] >= n[1] ? 'ok' : ''}">${needName(n)} ${Math.min(p.got[i], n[1])}/${n[1]}</i>`).join('')}${!on && full ? `<i class="no">${p.closed ? '這個房間已經算成別的套組' : '房間還沒圍好'}</i>` : ''}</small></div></article>`; }).join('')}</div><button class="main" id="roomsok">關閉</button></div>`);
    document.getElementById('roomsok')!.onclick = () => { this.closeMap(); this.renderBuildbar(); };
  }
  openPlans() { const g = this.g; g.keys.clear(); this.mapOpen = true; g.paused = true; plansPage(g, () => { this.closeMap(); this.renderBuildbar(); }); }
  /** 把材料放進投資或升級；放滿後由玩家按按鈕完成 */
  private putParts(key: string, only: string) {
    const s = this.g.s, [k, id] = key.split(':'), b = k === 'box' ? s.builds.find((o) => o.id === Number(id)) : undefined;
    const cost = key === 'shop:fund' ? fundCost(s) : k === 'shop' ? investOf(id as ShopId, shopLv(s, id as ShopId))?.cost : b && R.nextStorage(b)?.cost;
    if (cost && putIn(s, key, cost, only || undefined)) { sfx.build(); this.save(); } else { sfx.error(); this.toast('手邊沒有還缺的材料', 'bad'); }
    this.sel = null; this.stale = true;
  }
  /** 照出門清單補貨 */
  packUp() {
    const s = this.g.s;
    if (!s.kit) return kitPage(this);
    const r = packKit(s, kitAll()); if (!r) return;
    this.sel = null; this.stale = true; this.g.cleanBags(); this.save();
    if (r.got || r.back) sfx.build(); else if (r.lack.length) sfx.error(); else sfx.pick();
    this.toast(`${r.got || r.back ? `補了 ${r.got} 個，收回 ${r.back} 個` : r.lack.length ? '箱子裡沒有可以補的' : '清單上的物品都帶齊了'}${r.lack.length ? `；還缺${r.lack.slice(0, 4).map(([id, n]) => `${item(id).name} ${n}`).join('、')}${r.lack.length > 4 ? '等' : ''}` : ''}${r.full ? '。箱子放不下，有些留在背包' : ''}`, r.lack.length || r.full ? 'bad' : 'good');
  }
  openGoals() { const g = this.g; if (g.s.week !== undefined) return; g.keys.clear(); this.mapOpen = true; g.paused = true; goalsPage(g.s, () => this.closeMap(), () => { this.closeMap(); this.openPlot(); }); }
  /** 最近一次屍潮的戰報 */
  openWar() { const g = this.g; if (!g.s.war) return; if (this.open) this.closePanel(); g.keys.clear(); this.mapOpen = true; g.paused = true; warPage(g, () => this.closeMap()); }
  /** 礦車車站：修理、搭乘與運礦 */
  openStation() {
    const g = this.g, s = g.s, z = g.p.zone, k = floorOf(z), up = railUp(s, z), turn = (s.rail?.n ?? 0) < k;
    this.mapOpen = true; g.paused = true;
    const m = modal(`<div class="card lift"><h2>礦車車站</h2>${up ? `<div class="stack">${MINE.map((f, i) => { const ok = railUp(s, f); return `<button data-rail="${f}" ${f === z || !ok ? 'disabled' : ''}><b>B${i + 1}</b><span>${f === z ? '目前樓層' : ok ? ZONES[f].name : '車站還沒修好'}</span></button>`; }).join('')}</div><div class="row"><button id="rlhaul">把礦石送回家</button><button id="rlauto" aria-pressed="${!!s.rail?.auto}">自動送礦：${s.rail?.auto ? '開' : '關'}</button>${(s.rail?.n ?? 0) >= 3 ? '<button class="main" id="rlrun">🛤️ 礦車追逐</button>' : ''}</div><p class="note">礦石會放進避難所的儲物箱。開啟自動後，在有車站的樓層挖到的礦石會直接送回家。</p>` : `<p>鐵軌斷了，礦車也翻在一旁。修好後可以快速往返已修好的樓層，還能把礦石送回家。</p>${turn ? `<p>先修好 B${(s.rail?.n ?? 0) + 1} 的車站。</p>` : `${railArt(s, z)}<div class="parts">${railParts(s, z)}</div><p class="note">點材料就會放進去，有多少放多少，放過的會留著，下次再補。背包不夠時會用避難所儲物箱裡的。</p>`}`}<p class="err" role="alert"></p><div class="row">${up ? '' : `<button class="main" id="rlfix" ${turn || !Object.entries(RAIL_COST[k]).some(([id, n]) => railPut(s, z, id) < n && railStock(s, id)) ? 'disabled' : ''}>全部放入</button>`}<button id="stay">離開</button></div></div>`);
    const err = m.querySelector<HTMLElement>('.err')!, on = (id: string, go: () => void) => { const b = m.querySelector<HTMLElement>(`#${id}`); if (b) b.onclick = go; };
    on('stay', () => this.closeMap());
    const place = (only?: string) => {
      const e = fixRail(s, z, only); if (typeof e === 'string') { sfx.error(); err.textContent = e; return; }
      this.stale = true; this.save();
      if (e.done) { sfx.goal(); g.shaft.drawStation(); g.gain(60); this.toast('車站修好了！', 'good'); } else sfx.build();
      this.openStation(); document.querySelector<HTMLElement>(only ? `[data-part="${only}"]` : '#rlfix')?.focus({ preventScroll: true });
    };
    on('rlfix', () => place());
    m.querySelectorAll<HTMLElement>('[data-part]').forEach((b) => { b.onclick = () => place(b.dataset.part); });
    on('rlhaul', () => { const n = haul(s); this.stale = true; if (n) { sfx.lift(); this.save(); } else sfx.error(); err.classList.toggle('good', !!n); err.textContent = n ? `送出 ${n} 個礦石` : '沒有礦石可送，或儲物箱已滿'; });
    on('rlrun', () => { this.closeMap(); this.onMode('cart'); });
    on('rlauto', () => { s.rail!.auto = !s.rail!.auto; this.save(); this.openStation(); });
    m.querySelectorAll<HTMLElement>('[data-rail]').forEach((b) => { b.onclick = () => { const f = b.dataset.rail as ZoneId; closeModal(); sfx.lift(); this.mapOpen = false; this.fade(ZONES[f].name, 800, () => g.railTo(f)); }; });
  }
  toggleBuild() {
    if (this.g.s.visit) return this.toast('參觀時不能建造');
    if (this.g.buildTool) this.g.buildTool = null;
    else if (this.g.campable) return this.g.pitch();
    else if (this.g.p.zone !== 'home') return this.toast('只能在避難所建造', 'bad');
    else { if (this.open) this.closePanel(); this.g.buildTool = 'floor'; }
    this.stale = true;
  }
  /** 死亡回顧：原因、最後幾次傷害與建議 */
  private review() {
    const f = this.g.fallen; if (!f) return '';
    const top = Math.max(1, ...f.hits.map((h) => h.dmg)), ago = (n: number) => (n < 0.1 ? '最後一擊' : `${n < 10 ? n.toFixed(1) : Math.round(n)} 秒前`);
    return `<section class="fall"><h3>死亡回顧</h3><p>原因：<b>${f.cause}</b>${f.burst ? `・最後 10 秒受到 <b>${f.burst}</b> 點傷害` : ''}</p>${f.hits.length ? `<ul>${f.hits.map((h) => `<li><span>${h.who}</span><i style="--w:${Math.round(h.dmg / top * 100)}%"></i><b>−${h.dmg}</b><small>${ago(h.ago)}</small></li>`).join('')}</ul>` : ''}${f.tips.length ? `<h3>下次可以這樣做</h3><ol>${f.tips.map((t) => `<li>${t}</li>`).join('')}</ol>` : ''}</section>`;
  }
  died() {
    const m = modal(`<div class="card"><h2>你倒下了</h2><p>${difficultyOf(this.g.s).keep ? this.g.fell ? '背包物品已送回避難所，身上的裝備已保留' : '背包物品留在原地，身上的裝備已保留' : this.g.fell ? '身上的物品已送回避難所' : '身上的物品留在原地'}，${this.g.s.bags.some((b) => b.zone === 'realm' && b.corpse) && this.g.s.realm?.now ? `遺物留在異世界，必須在傳送門關閉前（剩 ${leftText(this.g.s.realm.now.until - this.g.s.time)}，位置在${ZONES[this.g.s.realm.now.z].name.replace(/ (1F|B1)$/, '')}）回去取回。` : (this.g.fell ? '到南側就能撿回' : '回到該處就能取回') + '。'}${difficultyOf(this.g.s).lose ? `失去了當級 ${difficultyOf(this.g.s).lose * 100}% 的經驗。` : ''}你會在避難所醒來。</p>${this.review()}<button class="main">在避難所醒來</button></div>`);
    m.querySelector('button')!.onclick = () => { closeModal(); this.g.respawn(); };
    m.querySelector('button')!.focus();
  }
  openMap(leaving: boolean) {
    if (this.g.s.visit) return this.onLeaveVisit();
    if (this.g.p.zone === 'abyss') return this.toast('從祭場南側的傳送門離開');
    const g = this.g, gate = g.s.realm?.now, gates = gatesOpen(g.s), here = inRealm(g.s) ? gate!.z : g.def.up ?? g.p.zone, zoneOf = (b: { zone: ZoneId }) => (b.zone === 'realm' ? gate?.z : ZONES[b.zone].up ?? b.zone);
    this.mapOpen = true; g.paused = true;
    const lines = MAP_IDS.filter((z) => z !== 'home').map((z) => `<line x1="${ZONES.home.map[0]}" y1="${ZONES.home.map[1]}" x2="${ZONES[z].map[0]}" y2="${ZONES[z].map[1]}" stroke="#d8cba0" stroke-opacity=".5" stroke-width=".5" stroke-dasharray="2 1.5"/>`).join('');
    const toZone = nextStep(g.s)?.z, jobs = errands(g.s), jobAt = (z: ZoneId) => jobs.filter((j) => j.z.includes(z));
    const clueAt = chapterOf(g.s)?.goals.flatMap((x, i) => ((x.k === 'find' || x.k === 'boss') && !g.s.plot!.prog[i] ? [x.z] : [])) ?? [];
    const spots = [...MAP_IDS, ...(hallOpen(g.s) || here === 'festhall' ? ['festhall' as ZoneId] : [])].map((z) => {
      const d = ZONES[z], rift = gates.find((x) => x.z === z), body = g.s.bags.some((b) => zoneOf(b) === z && b.corpse) || (!!rift && gateCorpse(g.s, rift)), mail = letterTo(g.s, z) || g.s.quests.list.some((q) => { const m = questOf(q); return q.on && !q.done && !q.prog && m.k === 'mail' && m.z === z; });
      const mine = jobAt(z), ready = mine.some((j) => j.ok);
      return `<button data-z="${z}" class="${mine.length ? 'jobz ' : ''}${z === here ? 'on' : ''}${z === toZone && z !== here ? ' next' : ''}" style="left:${d.map[0]}%;top:${d.map[1]}%">${mine.length ? `<i class="jobm ${ready ? 'ok' : ''}" title="${mine.map((j) => `${j.name}：${j.text}`).join('\n')}">📜 ${ready ? '可回報' : '任務'}${mine.length > 1 ? ` ${mine.length}` : ''}</i>` : ''}${eventNow(g.s)?.z === z ? `<i class="evt" title="${EVENTS[eventNow(g.s)!.k].name}">${EVENTS[eventNow(g.s)!.k].icon}</i>` : ''}${urgentNow(g.s)?.z === z ? `<i class="evt" title="緊急委託：${URGENTS[urgentNow(g.s)!.k].name}">${URGENTS[urgentNow(g.s)!.k].icon}</i>` : ''}${z === 'festhall' ? `${festOf(g.s)?.icon ?? ''} ` : ''}${zoneName(g.s, z).replace(/ (1F|B1)$/, '')}<small>${z === here ? '目前位置' : d.danger ? `危險 ${'●'.repeat(d.danger)}${'○'.repeat(5 - d.danger)}` : z === 'home' ? '你的家' : g.p.level < (d.lv ?? 1) ? `等級 ${d.lv} 開放` : '安全'}</small>${rift ? `<small style="color:${REALM_GRADES[rift.g].color}">🌀 ${rift.g} 級傳送門</small>` : ''}${body ? '<small class="corpse">有你的遺物</small>' : ''}${mail ? '<small class="mail">✉️ 送信地點</small>' : ''}${g.s.escort?.z === z ? '<small class="mail">🛡️ 護送對象在此</small>' : ''}${g.s.village.tip?.z === z && !g.s.village.tip.open ? '<small class="mail">📦 藏匿箱</small>' : ''}${clueAt.some((c) => c === z || ZONES[c].up === z) ? '<small class="mail">📖 主線線索</small>' : ''}${z === 'village' && raidNow(g.s) ? '<small class="corpse">🚨 遇襲中</small>' : ''}${z === 'village' && storyReady(g.s) ? '<small class="mail">📜 任務可回報</small>' : ''}</button>`;
    }).join('');
    const m = modal(`<div class="card wide"><h2>世界地圖</h2>${this.outlook()}<div class="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${spots}</div>${jobs.length ? `<div class="mjobs" aria-label="已接的任務">${jobs.map((j, i) => `<button data-job="${i}" class="${j.ok ? 'ok' : ''}" ${j.z.length ? '' : 'disabled'}>${j.icon} ${j.name}<small>${j.text}・${j.z.length ? j.z.map((z) => zoneName(g.s, z).replace(/ (1F|B1)$/, '')).join('、') : j.note ?? '不限地點'}</small></button>`).join('')}</div>` : ''}<p id="zinfo"></p><div class="row"><button class="main" id="go" disabled>出發</button><button id="wk">🏆 每週挑戰</button><button id="bs">👹 首領連戰</button><button id="rg">🎲 噩夢試煉</button><button data-md="flame">🔥 守住火種</button><button data-md="express">🚂 末日列車</button><button data-md="cart">🛤️ 礦車追逐</button><button id="gd">🏰 公會</button><button id="mk">🏪 市集</button><button id="hm">🏘️ 參觀朋友</button><button id="rd">🐲 世界首領</button><button id="stay">留在這裡</button></div></div>`);
    $('wk').hidden = g.s.week !== undefined; $('wk').onclick = () => { this.closeMap(); this.onWeekly(); };
    $('rd').hidden = g.s.week !== undefined; $('rd').onclick = () => { this.closeMap(); this.onRaid(); };
    m.querySelectorAll<HTMLElement>('[data-md]').forEach((b) => { b.hidden = g.s.week !== undefined; b.onclick = () => { this.closeMap(); this.onMode(b.dataset.md as ModeId); }; });
    $('rg').hidden = g.s.week !== undefined; $('rg').onclick = () => { this.closeMap(); this.onRogue(); };
    $('hm').hidden = g.s.week !== undefined; $('hm').onclick = () => { this.closeMap(); this.onHomes(); };
    $('gd').hidden = g.s.week !== undefined; $('gd').onclick = () => { this.closeMap(); this.onGuild(); };
    $('mk').hidden = g.s.week !== undefined; $('mk').onclick = () => { this.closeMap(); this.onMarket(); };
    $('bs').hidden = g.s.week !== undefined; $('bs').onclick = () => { this.closeMap(); this.onRush(); };
    let pick: ZoneId | null = null, diff: Diff | null = null, arena: TD.MapId = TD.featuredMap(R.dayOf(g.s.time)), floor = 1, tier = NORMAL;
    const special = document.createElement('button');
    special.className = 'special'; special.style.cssText = 'left:12.5%;top:61%';
    special.innerHTML = '防衛戰<small>特殊地圖・塔防</small>';
    m.querySelector('.map')!.append(special);
    special.onclick = () => {
      pick = null; diff ??= 'normal';
      m.querySelectorAll('.map button').forEach((b) => b.classList.toggle('on', b === special));
      const t = TD.TD_TRAVEL, sTd = g.s.td;
      $('zinfo').innerHTML = `蓋塔守住基地，依表現評為 S 到 C 並領取獎勵，每種難度每天可領一次。路程 ${t.minutes} 分鐘，消耗食物 ${t.food}、水分 ${t.water}。${leaving ? '' : '（走到區域邊緣才能出發）'}<span class="tdmaps">${TD.MAP_IDS.map((k) => `<button data-tdm="${k}" class="${k === arena ? 'on' : ''}">${k === TD.featuredMap(R.dayOf(g.s.time)) ? '<em>今日推薦・金幣 +50%</em>' : ''}${tdPlan(k, diff!)}<b>${TD.MAPS[k].icon} ${TD.MAPS[k].name}</b><small>${TD.MAPS[k].desc}</small></button>`).join('')}</span><span class="diffs">${TD.DIFF_IDS.map((d) => { const best = sTd.best[d]; return `<button data-d="${d}" class="${d === diff ? 'on' : ''}"><b>${TD.DIFFS[d].name}</b><small>${TD.DIFFS[d].desc}</small><small>${best ? `最佳 ${best} 分（${TD.gradeOf(best)}）` : '尚未挑戰'}${TD.tdClaimed(g.s, d) ? '・今日已領獎' : ''}</small></button>`; }).join('')}</span>`;
      m.querySelectorAll<HTMLElement>('[data-d]').forEach((b) => { b.onclick = () => { diff = b.dataset.d as Diff; m.querySelectorAll('[data-d]').forEach((o) => o.classList.toggle('on', o === b)); m.querySelector('[data-tdm=meadow] svg')!.outerHTML = tdPlan('meadow', diff); }; });
      m.querySelectorAll<HTMLElement>('[data-tdm]').forEach((b) => { b.onclick = () => { arena = b.dataset.tdm as TD.MapId; m.querySelectorAll('[data-tdm]').forEach((o) => o.classList.toggle('on', o === b)); }; });
      ($('go') as HTMLButtonElement).disabled = !leaving;
      $('go').scrollIntoView({ block: 'nearest' });
    };
    const show = (z: ZoneId) => {
      const d = ZONES[z], t = d.travel, st = g.s.zones[z];
      const lock = g.p.level < (d.lv ?? 1), refresh = z !== 'home' && z !== 'village' && z !== 'maze' && st ? (st.resetAt > g.s.time + t.minutes ? `資源約 ${Math.ceil((st.resetAt - g.s.time) / 60)} 小時後重生。` : '資源已重生。') : '';
      $('zinfo').textContent = `${lock ? `需要等級 ${d.lv} 才能前往。` : ''}${z === 'festhall' ? hallOf(g.s).desc : ''}${shopText(g.s, d.desc)}${isTrail(z) ? `探索筆記 ${foundIn(g.s, z).length}/${TRAIL.n}。` : ''}${z === here ? '' : `路程 ${t.minutes} 分鐘，消耗食物 ${t.food}、水分 ${t.water}。${refresh}`}${leaving ? '' : inRealm(g.s) ? '（要先離開異世界才能出發）' : g.def.up ? `（先${g.world.lift ? '搭電梯' : mineTo(g.p.zone, 'up') ? '爬豎井' : '走樓梯'}回 ${mineTo(g.p.zone, 'up') ? 'B1' : '1F'}，再走到區域邊緣才能出發）` : g.p.zone === 'maze' ? '（從第 1 層的梯子或傳送門離開）' : '（走到區域邊緣才能出發）'}`;
      if (z === 'maze' && z !== here && !lock && gatesOf(g.s).length) {
        const row = document.createElement('span'), all = [1, ...gatesOf(g.s).slice(0, 5).reverse()];
        row.className = 'gates'; row.innerHTML = `起始樓層：${all.map((d) => `<button data-from="${d}" class="${d === floor ? 'on' : ''}">第 ${d} 層${isHamlet(g.s, d) ? '・小村' : ''}</button>`).join('')}`;
        $('zinfo').append(row);
        row.querySelectorAll<HTMLElement>('[data-from]').forEach((b) => { b.onclick = () => { floor = Number(b.dataset.from); row.querySelectorAll('button').forEach((o) => o.classList.toggle('on', o === b)); }; });
        $('go').scrollIntoView({ block: 'nearest' });
      }
      if (hasTier(z) && z !== here && !lock) {
        const fixed = tierLocked(g.s, z, t.minutes), row = document.createElement('span');
        if (g.p.level < tierLv(z, tier)) tier = NORMAL;
        row.className = 'diffs tiers';
        const d0 = HARSH[ZONES[z].danger]?.foe, under = underLv(g.p.level, z);
        const draw = () => {
          const now = fixed ?? tier;
          row.innerHTML = TIERS.map((d, i) => { const low = g.p.level < tierLv(z, i); return `<button data-tier="${i}" class="${i === now ? 'on' : ''}" ${low || (fixed !== null && i !== now) ? 'disabled' : ''}><b>${d.icon} ${d.name}</b><small>${low ? `等級 ${tierLv(z, i)} 開放` : `${'★'.repeat(i + 1)}物資`}</small></button>`; }).join('') + `<em>${TIERS[now].text}${now >= NORMAL && d0 ? `危險 ${ZONES[z].danger}：敵人生命 ×${d0.hp}、傷害 ×${d0.dmg}，移動與攻擊也更快。` : ''}${under ? `<b class="no">你低於建議等級 ${adviseLv(z)}：敵人生命與傷害再 +${Math.round(under * 100)}%</b>` : `建議等級 ${adviseLv(z)}。`}${fixed !== null ? '這裡尚未重生，難度沿用上次的選擇。' : ''}</em>`;
          row.querySelectorAll<HTMLElement>('[data-tier]').forEach((b) => { b.onclick = () => { if (fixed === null) { tier = Number(b.dataset.tier); draw(); } }; });
        };
        draw(); $('zinfo').append(row); $('go').scrollIntoView({ block: 'nearest' });
      }
      const todo = jobAt(z); if (todo.length) { const e = document.createElement('span'); e.className = 'errs'; e.innerHTML = todo.map((j) => `${j.icon} ${j.name}：${j.text}`).join('<br>'); $('zinfo').append(e); }
      const lost = z === 'maze' ? g.s.bags.filter((b) => b.zone === 'maze' && b.corpse) : [];
      if (lost.length) $('zinfo').append(`　遺物在第 ${lost.map((b) => b.d).join('、')} 層。`);
      pick = z; special.classList.remove('on');
      ($('go') as HTMLButtonElement).disabled = !leaving || z === here || lock;
      m.querySelectorAll('[data-z]').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.z === z));
    };
    m.querySelectorAll<HTMLElement>('[data-z]').forEach((b) => { b.onclick = () => show(b.dataset.z as ZoneId); });
    m.querySelectorAll<HTMLElement>('[data-job]').forEach((b) => { b.onclick = () => { const { z } = jobs[Number(b.dataset.job)], i = pick ? z.indexOf(pick) : -1; show(z[(i + 1) % z.length]); }; });
    $('go').onclick = () => { this.closeMap(); if (pick) g.travel(pick, floor, tier); else if (diff) this.onTd(diff, arena); };
    $('stay').onclick = () => this.closeMap();
    show(here);
  }
  /** 世界地圖上方：目前的季節、天氣效果與預報 */
  private outlook() {
    const t = this.g.s.time, se = W.seasonOf(t), w = W.WEATHERS[W.weatherAt(t)];
    return `<p class="outlook"><b>${se.icon} ${se.name}季</b>${se.text}。<br><b>${w.icon} ${w.name}</b>${w.text}。<span>預報：${W.forecast(t).map((x) => `${R.clock(x.at)} ${W.WEATHERS[x.w].icon}${W.WEATHERS[x.w].name}`).join('、')}</span></p>`;
  }
  openSkills(page?: Page) {
    if (page) turnTo(page);
    this.skillsOpen = true; this.g.paused = true;
    skillPage(this.g, { close: () => this.closeSkills(), job: () => { this.closeSkills(); this.openJob(); }, talent: () => { this.closeSkills(); this.openTalent(); }, save: () => this.save(), toast: (x, k) => this.toast(x, k) });
  }
  /** 天賦：第一次免費抽取，之後用金幣重抽並決定是否更換 */
  openTalent() {
    if (this.g.s.week !== undefined) return this.toast('挑戰中無法使用');
    const g = this.g, s = g.s, t = s.talent;
    this.talentOpen = true; g.paused = true;
    const card = (x: Talent, note: string) => `<div class="talent g${x.g}"><small>${note}</small><b class="grade">${x.g}</b><strong>${TALENTS[x.id].icon} ${TALENTS[x.id].name}</strong><span>${talentText(x)}</span></div>`;
    let pick: number[] = [], sure = false;
    const draw = (err = '') => {
      const cost = rollCost(s), own = count(s.inv, 'token'), bank = bankOf(s);
      const alt = t.alt ? card(t.alt, '備用天賦（不生效）') : '<div class="talent none"><small>備用天賦</small><b class="grade">＋</b><span>從下方天賦庫選一個設為備用</span></div>';
      const lock = fuseLock(s, pick), one = pick.length === 1 && !t.next;
      const store = t.next || !t.has ? '' : `<h3>天賦庫 ${bank.length}/${BANK_MAX}<small>沒在用的天賦存放在這裡；${FUSE} 個同級可合成高一級</small></h3><div class="bank">${bank.map((x, i) => `<button data-bank="${i}" class="g${x.g} ${pick.includes(i) ? 'on' : ''}" aria-pressed="${pick.includes(i)}"><b>${x.g}</b> ${TALENTS[x.id].icon} ${TALENTS[x.id].name}<small>${talentText(x)}</small></button>`).join('') || '<p>重抽後沒選的天賦會收進來。</p>'}</div>
        ${bank.length ? `<div class="row"><button data-tl="fuse" class="${lock ? '' : 'main'}" ${lock ? 'disabled' : ''} title="${lock ?? ''}">合成（已選 ${pick.length}/${FUSE}）</button><button data-tl="has" ${one ? '' : 'disabled'}>設為目前</button><button data-tl="alt" ${one ? '' : 'disabled'}>設為備用</button><button data-tl="drop" ${one ? '' : 'disabled'}>${sure ? '確定丟棄？' : '丟棄'}</button></div>` : ''}`;
      const body = t.next ? `${card(t.has!, '目前')}${card(t.next, '新抽到')}` : t.has ? card(t.has, '目前的天賦') + alt : '<div class="talent none"><b class="grade">？</b><span>尚未覺醒天賦</span></div>';
      const acts = t.next ? '<button class="main" id="tltake">換成新天賦</button><button id="tlkeep">保留原本的</button>'
        : `${t.alt ? '<button data-tl="swap">切換到備用天賦</button>' : ''}<button class="main" id="tlroll" ${own < cost ? 'disabled' : ''}>${cost ? `重抽（金幣 ${own}/${cost}）` : '免費抽取天賦'}</button><button id="tldone">關閉（T）</button>`;
      const m = modal(`<div class="card talents"><h2>角色天賦</h2><div class="pair">${body}</div><table><tr>${[...GRADES].reverse().map((x) => `<th class="g${x}">${x}</th>`).join('')}</tr><tr>${[...GRADES].reverse().map((x) => `<td>${ODDS[x]}%</td>`).join('')}</tr></table><p>共 ${Object.keys(TALENTS).length} 種天賦，同時只有一種生效。再抽 ${PITY - t.miss} 次內必得 S 級以上。</p><p class="err" role="alert">${err}</p><div class="row">${acts}</div>${store}</div>`);
      m.querySelectorAll<HTMLElement>('[data-bank]').forEach((b) => { b.onclick = () => { const i = Number(b.dataset.bank); sure = false; pick = pick.includes(i) ? pick.filter((x) => x !== i) : [...pick, i].slice(-FUSE); sfx.pick(); draw(); }; });
      m.querySelectorAll<HTMLElement>('[data-tl]').forEach((b) => { b.onclick = () => {
        const k = b.dataset.tl!;
        if (k === 'drop' && !sure) { sure = true; return draw(); }
        const out = k === 'swap' ? swapTalent(s) : k === 'fuse' ? fuseTalent(s, pick) : k === 'drop' ? (dropTalent(s, pick[0]), null) : useTalent(s, pick[0], k as 'has' | 'alt');
        if (typeof out === 'string') { sfx.error(); return draw(out); }
        g.p.hp = Math.min(g.p.hp, R.maxHp(s)); g.checkCodex(); this.save(); sure = false; pick = [];
        if (out) { sfx.fanfare(); this.toast(`合成出 ${out.g} 級「${TALENTS[out.id].name}」：${talentText(out)}`, 'good'); } else sfx.pick();
        draw();
      }; });
      const on = (id: string, f: () => void) => { const b = m.querySelector<HTMLElement>(`#${id}`); if (b) b.onclick = f; };
      const settle = (take: boolean) => { settleTalent(s, take); g.p.hp = Math.min(g.p.hp, R.maxHp(s)); g.checkCodex(); sfx.pick(); this.save(); draw(); };
      on('tltake', () => settle(true)); on('tlkeep', () => settle(false)); on('tldone', () => this.closeTalent());
      on('tlroll', () => {
        const got = rollTalent(s);
        if (typeof got === 'string') { sfx.error(); return draw(got); }
        this.save(); // 先存結果，重新整理也不會改變
        const box = m.querySelector<HTMLElement>('.pair')!; let i = 0;
        m.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        box.innerHTML = '<div class="talent spin"><b class="grade"></b><span>抽取中…</span></div>';
        const timer = setInterval(() => {
          if (!this.talentOpen) return clearInterval(timer);
          const x = GRADES[i % GRADES.length]; box.firstElementChild!.className = `talent spin g${x}`; box.querySelector('b')!.textContent = x; sfx.reel();
          if (++i < 16) return;
          clearInterval(timer);
          if (GRADES.indexOf(got.g) >= 3) sfx.fanfare(); else sfx.craft();
          g.checkCodex(); draw();
        }, 85);
      });
    };
    draw();
  }
  outfitOpen = false;
  openOutfit() { this.closePanel(); this.g.keys.clear(); this.outfitOpen = true; this.g.paused = true; outfitPanel(this); }
  closeOutfit() { this.outfitOpen = false; closeModal(); this.g.paused = false; this.stale = true; }
  /** 主線劇情；found 為剛調查到的內容 */
  openPlot(found?: string) { if (this.g.s.week !== undefined) return this.toast('挑戰中無法使用'); this.plotOpen = true; this.g.paused = true; plotPanel(this, found); }
  closePlot() { this.plotOpen = false; closeModal(); this.g.paused = false; this.stale = true; }
  /** 職業：第一次免費，轉職要付金幣 */
  openJob() {
    const g = this.g, s = g.s;
    this.jobOpen = true; g.paused = true;
    const draw = (err = '') => {
      const cost = jobCost(s), own = count(s.inv, 'token'), low = s.player.level < JOB_LV;
      const top = document.querySelector('#modal .card')?.scrollTop ?? 0;
      const m = modal(`<div class="card wide"><h2>職業</h2><p>${low ? `等級 ${JOB_LV} 才能選擇職業。` : s.job ? `轉職需要 ${cost} 金幣（持有 ${own}）。` : '選擇一個職業，第一次免費。'}技能會隨等級變強，按 Z、X 施放。附近有敵人時施放可累積熟練度，每升一級得 1 點職業點數。轉職會清空職業樹的分配並退回點數，熟練度保留。</p>${s.job ? `<div class="job jbtree"><b>🎖️ 職業技能樹</b><small>已分配 ${treeUsed(s)} 點，還有 ${treeLeft(s)} 點可用</small><button id="jbtree" class="${treeLeft(s) > 0 ? 'main' : ''}">打開職業樹</button></div>` : ''}${s.branch === 'monarch' ? this.armyHtml(ranked(shadesOf(s))) : ''}<div class="jobs4">${[...JOB_IDS.filter((x) => s.job === x || !jobLock(s, x)), ...MYSTERY_IDS.filter((x) => unlocked(s, x))].map((id) => { const d = JOBS4[id], on = s.job === id; return `<section class="${on ? 'on' : ''}"><h3>${d.icon} ${d.name}</h3><p>${d.desc}</p>${d.powers.map((x, i) => `<div><b><kbd>${'ZX'[i]}</kbd>${POWERS[x].icon} ${POWERS[x].name}</b><small>${POWERS[x].text(s.player.level, powerMul(s, x), extraOf(s, x))}</small><small class="cd">冷卻 ${coolOf(s, x)} 秒</small></div>`).join('')}<button data-job="${id}" class="${on || s.job ? '' : 'main'}" ${on || low || own < cost ? 'disabled' : ''}>${on ? '目前的職業' : s.job ? `轉職（${cost} 金幣）` : '選擇'}</button>${isMystery(id) ? heirRow(s, realmOfJob(id)) : id === 'mage' ? `<small class="cd">轉職送魔晶 ×${MAGE.gift}（身上不足 ${MAGE.gift} 顆時）。用工作台可製作「星辰法杖」與魔晶；你拿法杖時有 ${MAGE.save * 100}% 機率不消耗魔晶。</small>${on ? `<button data-attire>${s.look?.plain ? '穿上法師長袍與尖帽' : '收起法師長袍與尖帽'}</button>` : ''}` : ''}</section>`; }).join('')}</div>${s.job !== 'mage' && jobLock(s, 'mage') ? `<p class="note">🔒 ${jobLock(s, 'mage')}</p>` : ''}${this.branchHtml()}<p class="err" role="alert">${err}</p><button id="jbdone">關閉（G）</button></div>`);
      m.querySelectorAll<HTMLElement>('[data-job]').forEach((b) => { b.onclick = () => {
        const err = chooseJob(s, b.dataset.job as JobId);
        if (err) { sfx.error(); return draw(err); }
        g.powers.reset(); sfx.fanfare(); this.toast(`成為${JOBS4[s.job!].name}！按 Z、X 使用技能`, 'good'); g.goals(); this.save(); draw();
      }; });
      m.querySelectorAll<HTMLElement>('[data-branch]').forEach((b) => { b.onclick = () => {
        const err = chooseBranch(s, b.dataset.branch as BranchId);
        if (err) { sfx.error(); return draw(err); }
        g.powers.reset(); g.p.hp = Math.min(g.p.hp, R.maxHp(s)); sfx.magic(); this.toast(`進階為${BRANCHES[s.branch!].name}！按 V 使用新技能`, 'good'); g.checkCodex(); this.save(); draw();
      }; });
      m.querySelectorAll<HTMLElement>('[data-attire]').forEach((b) => { b.onclick = () => { const l = (s.look ??= { dye: {} }); if (l.plain) delete l.plain; else l.plain = true; sfx.pick(); this.save(); draw(); }; });
      m.querySelectorAll<HTMLElement>('[data-proof]').forEach((b) => { b.onclick = () => { this.closeJob(); const err = g.elder.begin(b.dataset.proof as RealmId); if (err) { sfx.error(); this.toast(err, 'bad'); } }; });
      m.querySelectorAll<HTMLElement>('[data-robe]').forEach((b) => { b.onclick = () => { wearRobe(s, b.dataset.robe as RealmId); sfx.pick(); this.save(); draw(); }; });
      m.querySelectorAll<HTMLElement>('[data-lord]').forEach((b) => { b.onclick = () => { const err = pickLord(s, b.dataset.lord as EnemyType); if (err) { sfx.error(); this.toast(err, 'bad'); return; } sfx.pick(); this.save(); draw(); }; });
      m.querySelector('.card')!.scrollTop = top;
      const tr = document.getElementById('jbtree'); if (tr) tr.onclick = () => { this.closeJob(); this.openSkills('job'); };
      $('jbdone').onclick = () => this.closeJob();
    };
    draw();
  }
  /** 職業進階：目前職業的兩個分支 */
  private branchHtml() {
    const s = this.g.s;
    if (isMystery(s.job) && !branchesOf(s.job).length) return `<h3 class="brhead">${JOBS4[s.job].name}<small>這個神秘職業還沒有進階；舊技能的熟練度都保留著</small></h3>`;
    if (!s.job) return '';
    const cost = branchCost(s), need = branchLv(branchesOf(s.job)[0]), low = s.player.level < need, own = count(s.inv, 'token');
    return `<h3 class="brhead">${JOBS4[s.job].name}進階<small>${low ? `等級 ${need} 開放（目前 ${s.player.level}）` : s.branch ? `改選需要 ${cost} 金幣，並清空職業樹的分配` : '選一條，第一次免費'}</small></h3><div class="jobs4 branches">${branchesOf(s.job).map((id) => { const d = BRANCHES[id], x = POWERS[d.power], on = s.branch === id; return `<section class="${on ? 'on' : ''}"><h3>${d.icon} ${d.name}</h3><p>${d.desc}</p><small>被動：${d.passive}</small>${d.trait ? `<small class="trait">${d.trait}</small>` : ''}<div><b><kbd>V</kbd>${x.icon} ${x.name}</b><small>${x.text(s.player.level, powerMul(s, d.power), extraOf(s, d.power))}</small><small class="cd">冷卻 ${coolOf(s, d.power)} 秒</small></div><button data-branch="${id}" class="${on || s.branch ? '' : 'main'}" ${on || low || own < cost ? 'disabled' : ''}>${on ? '目前的分支' : s.branch ? `改選（${cost} 金幣）` : '選擇'}</button></section>`; }).join('')}</div>`;
  }
  /** 影子軍團：可出戰的將軍圖鑑與影子兵 */
  private armyHtml(army: EnemyType[]) {
    const s = this.g.s, own = lordsOf(s), squad = squadOf(s), list = [...ranked(own), ...LORDS.filter((t) => !own.includes(t))];
    return `<h3 class="brhead">影子將軍 ${own.length}/${LORDS.length}<small>打倒首領就會收服；同一隻多打幾次會升星，每星傷害 +${SQUAD.up * 100}%。每名將軍約每 ${SQUAD.art} 秒會用一次自己的招牌技，傷害 ${SQUAD.power} 倍。出戰 ${squad.length}/${SQUAD.max}，點卡片換人</small></h3><div class="lords">${list.map((t) => {
      const star = starOf(s, t), n = killsOf(s, t), next = SQUAD.stars[star], on = squad.includes(t);
      return star ? `<button data-lord="${t}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${FACE[t]}</b><strong>${foeName(t)}</strong><em>${'★'.repeat(star)}${'☆'.repeat(SQUAD.stars.length - star)}</em><small>${on ? '出戰中' : '待命'}・${next ? `擊倒 ${n}/${next}` : '滿星'}</small><small class="art" style="color:${PHASES[t]!.color}">${PHASES[t]!.move.name}</small></button>`
        : `<div class="lack"><b>${FACE[t]}</b><strong>${foeName(t)}</strong><small>${where(t)}</small></div>`; }).join('')}</div>
      <h3 class="brhead">影子兵 ${army.length}/${SHADE.max}<small>由最強的先出戰，補滿將軍以外的名額；滿員後遇到更強的敵人會自動替換</small></h3><div class="shades">${army.map((t) => `<span class="sr${shadeRank(t)}"><b>${foeName(t)}</b><small>${SHADE_RANK[shadeRank(t)]}</small></span>`).join('') || '<small>還沒有影子兵</small>'}</div>`;
  }
  /** 關閉視窗時要收拾的東西 */
  shut: (() => void) | null = null;
  closeJob() { this.shut?.(); this.shut = null; this.jobOpen = false; closeModal(); this.g.paused = false; this.stale = true; }
  openRune() { openRune(this); }
  /** 基因優化液：選一項能力永久提升；結果先存檔再顯示 */
  openGene(t: GeneTier) {
    const g = this.g, s = g.s, d = GENE_TIERS[t], lock = geneLock(s, t);
    if (lock) { sfx.error(); return this.toast(lock, 'bad'); }
    this.talentOpen = true; g.paused = true;
    const m = modal(`<div class="card wide boons genes"><h2>${item(d.id).icon} ${d.name}基因優化液</h2><p>選一項能力永久提升，喝下後不能反悔。這次輪迴已使用 ${geneUsed(s, t)}/${d.max} 瓶，背包還有 ${count(s.inv, d.id)} 瓶。${t === 3 ? `另有 ${MUTATE_UP * 100}% 機率讓目前的天賦提升一級。` : ''}</p>
      <div class="pair">${GENE_STATS.map((k) => { const x = GENES[k], v = geneValue(s, k), full = geneFull(s, k); return `<button class="talent" data-gene="${k}" ${full ? 'disabled' : ''}><b class="grade">${x.icon}</b><strong>${x.name}</strong><span>${x.text(x.gain[t - 1])}</span><small>${v ? `目前：${x.text(v)}${full ? '（已達上限）' : ''}` : '尚未強化'}</small></button>`; }).join('')}</div><div class="row"><button id="stay">先不要</button></div></div>`);
    $('stay').onclick = () => this.closeTalent();
    m.querySelectorAll<HTMLElement>('[data-gene]').forEach((b) => { b.onclick = () => {
      const k = b.dataset.gene as GeneStat, out = useGene(s, t, k);
      if (typeof out === 'string') { sfx.error(); return this.toast(out, 'bad'); }
      this.save(); sfx.magic(); this.toast(`${GENES[k].name}基因優化完成：${GENES[k].text(GENES[k].gain[t - 1])}`, 'good');
      if (out.up) this.toast(`天賦突變！「${TALENTS[out.up.id].name}」提升為 ${out.up.g} 級：${talentText(out.up)}`, 'good');
      if (count(s.inv, d.id) && !geneLock(s, t)) this.openGene(t); else this.closeTalent();
    }; });
  }
  closeTalent() { this.talentOpen = false; closeModal(); this.g.paused = false; this.stale = true; }
  openCodex() {
    if (this.g.s.week !== undefined) return this.toast('挑戰中無法使用');
    const g = this.g, s = g.s;
    this.codexOpen = true; g.paused = true; g.checkCodex();
    const draw = (top = 0) => {
      const m = modal(codexHtml(s, this.cxTab)), body = m.querySelector<HTMLElement>('.body')!;
      body.scrollTop = top;
      m.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => { b.onclick = () => { this.cxTab = b.dataset.tab as CodexTab; draw(); }; });
      m.querySelectorAll<HTMLElement>('[data-ach]').forEach((b) => { b.onclick = () => {
        const a = claimAch(s, b.dataset.ach!);
        if (typeof a === 'string') { sfx.error(); m.querySelector('.err')!.textContent = a; return; }
        sfx.quest(); this.toast(`領取「${a.name}」：金幣 ×${a.token}${a.items.map(([id, n]) => `、${item(id).name} ×${n}`).join('')}`, 'good'); g.checkCodex(); this.save(); draw(body.scrollTop);
      }; });
      const err = (t: string) => { sfx.error(); m.querySelector('.err')!.textContent = t; };
      m.querySelector<HTMLElement>('[data-rank]')?.addEventListener('click', () => {
        const r = claimRank(s);
        if (typeof r === 'string') return err(r);
        sfx.evolve(); this.toast(`成就等級提升：${r.icon} ${r.name}！`, 'good'); this.stale = true; g.checkCodex(); this.save(); draw(body.scrollTop);
      });
      m.querySelector<HTMLElement>('[data-all]')?.addEventListener('click', () => {
        const r = claimAll(s);
        if (!r.got.length) return err('背包已滿');
        sfx.quest(); this.toast(`一次領取 ${r.got.length} 項獎勵`, 'good'); this.stale = true; g.checkCodex(); this.save(); draw();
        if (r.full) document.querySelector('.codex .err')!.textContent = '背包已滿，其餘獎勵先保留';
      });
      m.querySelectorAll<HTMLElement>('[data-group]').forEach((b) => { b.onclick = () => { cx.group = b.dataset.group as typeof cx.group; draw(); }; });
      m.querySelectorAll<HTMLElement>('[data-title]').forEach((b) => { b.onclick = () => { wearTitle(s, b.dataset.title!); s.player.hp = Math.min(s.player.hp, R.maxHp(s)); this.stale = true; sfx.pick(); this.save(); draw(body.scrollTop); }; });
      $('cxdone').onclick = () => this.closeCodex();
    };
    draw();
  }
  closeCodex() { this.codexOpen = false; closeModal(); this.g.paused = false; this.stale = true; }
  closeSkills() { this.skillsOpen = false; closeModal(); this.g.paused = false; this.stale = true; this.save(); }
  /** 電梯樓層選單 */
  openLift() {
    const g = this.g, here = g.p.zone, NOTE: Record<string, string> = { base: '營區與主樓', base_b1: '兵營、醫務室與軍械庫', base_b2: '地下實驗室與特種軍械庫' };
    this.mapOpen = true; g.paused = true;
    const open = b2Open(g.s), card = count(g.s.inv, 'keycard');
    const m = modal(`<div class="card lift"><h2>電梯</h2><div class="stack">${LIFT_FLOORS.map((z) => {
      const lock = z === 'base_b2' && !open, note = z === here ? '目前樓層' : lock ? (card ? `刷門禁卡開放（持有 ${card} 張）` : '需要門禁卡，在 B1 指揮官保險箱') : NOTE[z];
      return `<button data-floor="${z}" ${z === here || (lock && !card) ? 'disabled' : ''}><b>${ZONES[z].name.split(' ')[1]}</b><span>${note}</span></button>`;
    }).join('')}</div><div class="row"><button id="stay">離開電梯</button></div></div>`);
    $('stay').onclick = () => this.closeMap();
    m.querySelectorAll<HTMLElement>('[data-floor]').forEach((b) => { b.onclick = () => {
      const z = b.dataset.floor as ZoneId;
      closeModal(); sfx.lift(); this.mapOpen = false;
      this.fade(ZONES[z].name.split(' ')[1], 1100, () => { const err = g.ride(z); if (err) this.toast(err, 'bad'); });
    }; });
  }
  /** 祭場的傳送門；首領還在時先確認 */
  private leaveAbyss() {
    if (this.g.s.proof) return this.dialog('<div class="card"><h2>離開試煉？</h2><p>進度不會保留，但不會失去任何東西，隨時可以重來。</p><div class="row"><button data-ask="quit">離開</button><button class="main" data-ask="no">繼續試煉</button></div></div>', { quit: () => { this.closeMap(); this.g.elder.leave(false); } });
    const g = this.g, go = () => { closeModal(); this.mapOpen = false; this.fade('避難所', 800, () => g.exitAbyss()); };
    if (!g.enemies.some((e) => e.id === 'overlord0')) return go();
    this.mapOpen = true; g.paused = true;
    modal('<div class="card"><h2>放棄挑戰？</h2><p>現在離開，獻上的印記不會退回。</p><div class="row"><button class="danger" id="abyes">離開祭場</button><button class="main" id="abno">繼續戰鬥</button></div></div>');
    $('abno').onclick = () => this.closeMap(); $('abyes').onclick = go;
  }
  /** 任務追蹤：fold 收合、pick 選擇 */
  openTrack(act: string) {
    if (act === 'fold') return trackFold();
    this.g.keys.clear(); this.mapOpen = true; this.g.paused = true; trackPick(this.g.s, () => this.closeMap());
  }
  /** 研究所的密碼鎖與配電盤 */
  openLock(id: LockId) {
    const g = this.g, seed = g.zone.seed, code = labCode(seed), n = [1, 1, 1]; let lit = powerStart(seed);
    this.mapOpen = true; g.paused = true;
    const m = modal(`<div class="card lock"><h2>${LOCKS[id].name}</h2><p>${id === 'code' ? '輸入三位數密碼。研究所裡有三張紙條，各寫著一碼。' : '按一格會連同上下左右一起切換，讓九盞燈全部亮起就能通電。'}</p><div class="${id === 'code' ? 'dials' : 'lamps'}"></div><p class="err" role="alert"></p><div class="row">${id === 'code' ? '<button class="main" id="lkgo">確認</button>' : '<button id="lkre">重來</button>'}<button id="lkno">離開</button></div></div>`);
    const pad = m.querySelector<HTMLElement>(id === 'code' ? '.dials' : '.lamps')!, err = m.querySelector<HTMLElement>('.err')!;
    const attempt = (a: number[] | boolean[]) => { const e = g.tryLock(id, a); if (e) { sfx.error(); err.textContent = e; } else this.closeMap(); };
    const draw = () => {
      pad.innerHTML = id === 'code' ? n.map((v, i) => `<div><button data-up="${i}" aria-label="第 ${i + 1} 碼加一">▲</button><b>${v}</b><button data-dn="${i}" aria-label="第 ${i + 1} 碼減一">▼</button><small>${noted(g.zone, i) ? `紙條：${code[i]}` : '還沒找到'}</small></div>`).join('') : lit.map((v, i) => `<button data-lp="${i}" class="${v ? 'on' : ''}" aria-label="第 ${i + 1} 盞燈：${v ? '亮' : '暗'}"></button>`).join('');
    };
    pad.onclick = (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
      err.textContent = '';
      if (b.dataset.lp) { lit = press(lit, Number(b.dataset.lp)); sfx.pick(); draw(); if (lit.every(Boolean)) attempt(lit); return; }
      const i = Number(b.dataset.up ?? b.dataset.dn), k = b.dataset.up ? 1 : -1; n[i] = (n[i] - 1 + k + 9) % 9 + 1; sfx.pick(); draw();
    };
    draw();
    const go = m.querySelector<HTMLElement>('#lkgo'), re = m.querySelector<HTMLElement>('#lkre');
    if (go) go.onclick = () => attempt(n);
    if (re) re.onclick = () => { lit = powerStart(seed); draw(); };
    m.querySelector<HTMLElement>('#lkno')!.onclick = () => this.closeMap();
  }
  /** 換樓層的轉場；期間暫停，且不受 Esc 影響 */
  fade(text: string, ms: number, go: () => void) {
    const el = document.createElement('div');
    el.id = 'fade'; el.innerHTML = `<b>${text}</b>`; document.body.append(el);
    this.g.paused = true;
    setTimeout(() => { go(); this.g.paused = false; el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms);
  }
  /** 迷宮的樓梯與傳送門 */
  openStair(k: 'up' | 'down' | 'portal') {
    if (this.g.p.zone === 'abyss') return this.leaveAbyss();
    const g = this.g, d = g.s.maze.d;
    if (inRealm(g.s)) return this.realmDoor(k);
    const floor = mineTo(g.p.zone, k);
    if (floor) { sfx.chop(); return this.fade(ZONES[floor].name, 550, () => { g.takeShaft(k); }); }
    if (g.p.zone !== 'maze') { sfx.chop(); return this.fade(g.p.zone === 'village' ? '地下競技場' : g.p.zone === 'pit' ? zoneName(g.s, 'village') : k === 'up' ? '2F' : '1F', 550, () => { g.takeStairs(); }); }
    if (g.s.week !== undefined && (k === 'portal' || (k === 'up' && d === 1))) return this.toast('挑戰中不能離開；要結束請按 Esc');
    if (k === 'up' && d === 1) return this.openMap(true);
    if (k !== 'portal') { const to = d + (k === 'up' ? -1 : 1); sfx.chop(); return this.fade(`第 ${to} 層${isHamlet(g.s, to) ? `<small>${HAMLET_NAME}・安全區</small>` : isGate(to) ? '<small>傳送門樓層</small>' : ''}`, 550, () => { g.climb(k); }); }
    this.mapOpen = true; g.paused = true;
    const others = gatesOf(g.s).filter((x) => x !== d).slice(0, 6);
    const m = modal(`<div class="card lift"><h2>傳送門</h2><p>最深到過第 ${g.s.maze.best} 層。回家後，可以從世界地圖直接回到已啟動的傳送門。${Object.keys(g.s.maze.run?.boons ?? {}).length ? '離開迷宮後，目前的祝福會消失。' : ''}</p><div class="stack"><button class="main" data-to="0"><span>回避難所（不消耗食物與水分）</span></button>${others.map((x) => `<button data-to="${x}"><b>${x}</b><span>${isHamlet(g.s, x) ? `前往${HAMLET_NAME}（安全區）` : `前往第 ${x} 層的傳送門`}</span></button>`).join('')}</div><div class="row"><button id="stay">留在這裡</button></div></div>`);
    $('stay').onclick = () => this.closeMap();
    m.querySelectorAll<HTMLElement>('[data-to]').forEach((b) => { b.onclick = () => {
      const to = Number(b.dataset.to);
      closeModal(); this.mapOpen = false; sfx.level();
      this.fade(to ? `第 ${to} 層` : '避難所', 700, () => { if (to) g.enterFloor(to, 'portal'); else g.portalHome(); });
    }; });
  }
  /** 傳送門祝福：三選一，選完才能繼續 */
  openBoon() {
    const g = this.g, s = g.s, offer = s.maze.run!.offer!;
    g.paused = true;
    const m = modal(`<div class="card wide boons"><h2>選擇一個祝福</h2><p>效果持續到離開迷宮或倒下為止，同一種可以疊加。</p><div class="pair">${offer.map((id) => { const r = boonRank(s, id); return `<button class="talent" data-boon="${id}"><b class="grade">${BOONS[id].icon}</b><strong>${BOONS[id].name}</strong><span>${boonText(id, r + 1)}</span><small>${r ? `目前：${boonText(id, r)}` : '新祝福'}・${r + 1}/${BOONS[id].max} 級</small></button>`; }).join('')}</div></div>`);
    m.querySelectorAll<HTMLElement>('[data-boon]').forEach((b) => { b.onclick = () => {
      const id = b.dataset.boon as BoonId;
      if (!takeBoon(s, id)) return;
      closeModal(); g.paused = false; sfx.magic(); this.toast(`獲得祝福「${BOONS[id].name}」`, 'good'); this.stale = true; this.save();
    }; });
  }
  /** 幾選一：選完才繼續；back 為 true 時可以先不選 */
  openPick(title: string, text: string, cards: { icon: string; name: string; text: string; note: string; color: string }[], pick: (i: number) => void, back = false) {
    const g = this.g; g.paused = true; g.keys.clear(); this.mapOpen = true; this.pickMust = !back;
    const m = modal(`<div class="card wide boons picks"><h2>${title}</h2><p>${text}</p><div class="pair">${cards.map((c, i) => `<button class="talent" data-i="${i}" style="--c:${c.color}"><b class="grade">${c.icon}</b><strong>${c.name}</strong><span>${c.text}</span><small>${c.note}</small></button>`).join('')}</div>${back ? '<div class="row"><button id="stay">再等一下</button></div>' : ''}</div>`);
    const end = () => { this.pickMust = false; this.closeMap(); };
    m.querySelectorAll<HTMLElement>('[data-i]').forEach((b) => { b.onclick = () => { end(); pick(Number(b.dataset.i)); this.stale = true; }; });
    m.querySelector<HTMLElement>('#stay')?.addEventListener('click', end);
  }
  /** 正在做一定要選的選擇，不能按 Esc 關掉 */
  pickMust = false;
  /** 航行事件：選完才能繼續 */
  openVoyage() {
    const g = this.g;
    g.paused = true;
    const m = modal(voyageHtml(g.s));
    m.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => { b.onclick = () => {
      const out = g.steer(Number(b.dataset.pick));
      if (out === null) { sfx.splash(); return this.openVoyage(); }
      if (out !== 'land' && out !== 'sunk') { sfx.error(); return this.toast(out, 'bad'); }
      closeModal(); g.paused = false; this.stale = true;
      if (out === 'sunk') sfx.thunder(); else sfx.horn();
    }; });
  }
  /** 用背包裡的醫療品治療傷勢 */
  treat(k: WoundId) {
    const i = cureSlot(this.g.s, k);
    if (i < 0) { sfx.error(); this.toast(`需要${item(WOUNDS[k].cure).name}`, 'bad'); } else if (!this.g.paused) this.g.consume(i);
  }
  /** 正在挑選派遣地點的夥伴 */
  private tripFor = 0;
  // ---------- 異世界 ----------
  private card(html: string) { this.mapOpen = true; this.g.paused = true; const m = modal(html); $('stay').onclick = () => this.closeMap(); return m; }
  /** 野外的傳送門 */
  openGate() {
    const g = this.g; if (!g.s.realm?.now) return;
    this.card(gateHtml(g.s));
    $('enter').onclick = () => {
      if (g.s.realm?.now && g.s.time >= g.s.realm.now.until) { this.closeMap(); return this.toast('傳送門已經關閉', 'bad'); }
      closeModal(); this.mapOpen = false; sfx.level();
      this.fade(REALMS[g.s.realm!.now!.w].name, 900, () => { const err = g.enterGate(); if (err) this.toast(err, 'bad'); });
    };
  }
  /** 房間之間的通道與出口 */
  private realmDoor(k: 'up' | 'down' | 'portal') {
    const g = this.g, now = g.s.realm!.now!;
    if (k === 'portal') { this.card(leaveHtml(g.s)); $('leave').onclick = () => { closeModal(); this.mapOpen = false; sfx.portal(); this.fade(ZONES[now.z].name.replace(/ (1F|B1)$/, ''), 800, () => g.exitRealm()); }; return; }
    if (k === 'down' && g.roomLeft) { sfx.error(); return this.toast(`通道被封住了，還有 ${g.roomLeft} 個敵人`, 'bad'); }
    sfx.chop(); this.fade(`第 ${now.d + (k === 'up' ? -1 : 1)} 房`, 550, () => { const err = g.stepRoom(k); if (err) this.toast(err, 'bad'); });
  }
  openRite(o: Rite) {
    const g = this.g, m = this.card(riteHtml(g.s, o));
    m.querySelectorAll<HTMLElement>('[data-luck]').forEach((b) => { b.onclick = () => {
      const id = g.pray(b.dataset.luck as 'fate' | 'chance'); if (!id) return this.closeMap();
      sfx.level(); this.card(luckHtml(id)); this.stale = true;
    }; });
  }
  /** 達成隱藏任務 */
  /** 異界主發現你；正在看別的畫面時先不打擾 */
  openHunt(): boolean { if (this.open || this.mapOpen || this.g.paused) return false; this.g.keys.clear(); sfx.portal(); this.card(huntHtml()); return true; }
  /** 前輩與試煉的對話框；沒有對應動作的按鈕就是關閉 */
  dialog(html: string, acts: Record<string, () => void>, must = false) {
    this.g.keys.clear(); this.pickMust = false; this.mapOpen = true; this.g.paused = true;
    modal(html).querySelectorAll<HTMLButtonElement>('[data-ask]').forEach((b) => { b.onclick = () => { this.pickMust = false; const f = acts[b.dataset.ask!]; if (f) f(); else this.closeMap(); }; }); this.pickMust = must;
  }
  /** 趕路時的巧遇：選完顯示結果，再繼續上路 */
  openMeet(m: Meet): boolean {
    const g = this.g; if (this.open || this.mapOpen || g.paused) return false;
    g.keys.clear(); sfx.secret(); this.mapOpen = true; g.paused = true;
    modal(meetHtml(g.s, m)).querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((b) => { b.onclick = () => {
      const r = resolveMeet(g.s, m.opts[Number(b.dataset.opt)], (id, n) => g.dropItem({ ...newStack(id), n })); if (typeof r === 'string') { sfx.error(); return this.toast(r, 'bad'); }
      if (r.foes || (r.hp ?? 0) < 0) sfx.error(); else sfx.quest();
      this.card(resultHtml(m, r)); g.met(r); this.stale = true; this.save();
    }; });
    return true;
  }
  /** 接下傳承後，前輩當場提議試煉 */
  private offerProof(w: RealmId, rest: () => void) {
    const d = ELDERS[w]; this.dialog(`<div class="card meet elder"><small class="tagline">${JOBS4[REALMS[w].job].name}・傳承試煉</small><h2><em>${d.icon}</em> ${d.who}</h2><p>「想知道這份傳承有多重，就讓我看看你的本事。」</p><p class="lead">${PROOF.sec} 秒內擊敗三波幻影，武器傷害只剩 ${PROOF.arm * 100}%，要靠職業技能取勝。倒下不會失去任何東西；通過後得到專屬外觀「${d.robe}」。之後也能從職業頁（G）開始。</p><div class="row"><button data-ask="later">之後再說</button><button class="main" data-ask="go">接受試煉</button></div></div>`,
      { later: rest, go: () => { this.closeMap(); const err = this.g.elder.begin(w); if (err) { sfx.error(); this.toast(err, 'bad'); } } }, true);
  }
  openWin(p: RealmPrize) {
    const g = this.g, s = g.s, now = s.realm!.now!, job = REALMS[now.w].job;
    const rest = () => { if (p.plans.length) this.card(winHtml(s, { ...p, job: undefined, again: undefined })); else this.closeMap(); };
    if (!p.job && !p.again) return this.card(winHtml(s, p));
    g.keys.clear(); g.paused = true; this.mapOpen = true; this.pickMust = true;
    const take = () => {
      const err = chooseJob(s, job, true); if (err) return err;
      g.powers.reset(); g.p.hp = Math.min(g.p.hp, R.maxHp(s)); this.toast(`轉職為${JOBS4[job].name}！按 Z、X 使用技能`, 'good'); g.checkCodex(); this.stale = true; this.save(); return null;
    };
    if (playHeir({ s, w: now.w, how: now.secret!, same: s.job === job, again: !!p.again, take, end: () => { this.pickMust = false; if (s.job !== job || elderOf(s, now.w).won) return rest(); this.offerProof(now.w, rest); } })) return;
    this.pickMust = false; this.card(winHtml(s, p)); const b = document.getElementById('turn');
    if (b) b.onclick = () => { const err = take(); if (err) { sfx.error(); return this.toast(err, 'bad'); } this.closeMap(); sfx.fanfare(); };
  }
  /** 播放全螢幕場景時停住遊戲，結束後呼叫 closeMap */
  freeze() { this.g.keys.clear(); this.mapOpen = true; this.g.paused = true; }
  closeMap() { if (this.pickMust) return; this.mapOpen = false; closeModal(); this.g.paused = false; }
  sync(s: SaveStatus) {
    const [t, c] = { saved: ['已存檔', 'var(--good)'], saving: ['存檔中…', 'var(--dim)'], offline: ['📴 離線・進度存在裝置', 'var(--accent)'], conflict: ['存檔衝突', 'var(--bad)'], expired: ['需要重新登入', 'var(--bad)'], error: ['存檔失敗', 'var(--bad)'] }[s];
    $('sync').textContent = t; $('sync').style.color = c;
  }

  // ---------- 物品操作 ----------
  private arr(c: Ref['c']): Slot[] | null { const g = this.g; return c === 'inv' ? g.s.inv : c === 'equip' ? g.s.equip : c === 'pet' ? PG.PET_SLOTS.map((k) => { const id = PG.wornBy(g.s.pet, k); return id ? { id, n: 1 } : null; }) : g.panel?.slots ?? null; }
  private after(err: string | null) {
    if (err) { sfx.error(); this.toast(err, 'bad'); } else sfx.pick();
    this.sel = null; this.stale = true;
    this.g.cleanBags();
    const b = this.g.panel?.build; if (b && isShow(b.t)) { this.g.drawBuild(b); this.save(); }
  }
  private mul() { return this.g.panel?.bag ? Infinity : R.storageMul(this.g.panel?.build); }
  /** 寵物裝備格目前打開的挑選清單 */
  private petPick: PG.PetSlot | null = null;
  /** 穿脫後立刻換外觀；不重開面板，捲動位置才不會跳掉 */
  private petWorn(err: string | null, msg = '') {
    const g = this.g, p = g.s.pet; this.sel = null; this.stale = true; if (err) { sfx.error(); this.toast(err, 'bad'); return; }
    if (p) p.hp = Math.min(p.hp, EV.petMaxHp(p)); g.pet?.dress(); this.petPick = null; sfx.build(); if (msg) this.toast(msg, 'good'); this.save();
  }
  private petMove(a: Ref, b: Ref) {
    const g = this.g; if (a.c === 'pet' && b.c === 'pet') return; const r = a.c === 'pet' ? b : a, slot = PG.PET_SLOTS[(a.c === 'pet' ? a : b).i], list = this.arr(r.c); if (!list || r.c === 'equip') return this.petWorn('寵物裝備只能放回背包或馱袋');
    if (a.c === 'pet') { const at = list[r.i]; return this.petWorn(at && PG.wearOf(at.id)?.slot === slot && at.id !== PG.wornBy(g.s.pet, slot) ? PG.wearPet(g.s, at.id, { list, i: r.i }) : PG.bareNow(g.s, slot, { list, i: r.i })); }
    const st = list[r.i], w = PG.wearOf(st?.id); if (!st) return;
    this.petWorn(!w ? '這不是寵物的裝備' : w.slot !== slot ? `這是${PG.PET_SLOT_NAME[w.slot]}，請放進${PG.PET_SLOT_NAME[w.slot]}格` : PG.wearPet(g.s, st.id, { list, i: r.i }));
  }
  private move(a: Ref, b: Ref) { if (a.c === 'pet' || b.c === 'pet') return this.petMove(a, b); this.after(moveSlot(this.g.s, this.g.panel?.slots ?? null, a, b, undefined, this.mul())); }
  /** 點一下只顯示說明，點兩下快速轉移；移動與交換只能用拖曳 */
  private tap(r: Ref) {
    const l = this.lastTap, now = performance.now(), st = this.arr(r.c)?.[r.i];
    if (l && l.r.c === r.c && l.r.i === r.i && now - l.t < DOUBLE_MS) { this.lastTap = null; this.sel = null; return this.quick(r); }
    this.lastTap = st ? { r, t: now } : null;
    this.sel = st ? r : null; this.stale = true;
    if (r.c === 'pet' && !st) { const k = PG.PET_SLOTS[r.i]; this.petPick = this.petPick === k ? null : k; sfx.pick(); }
  }
  /** 右鍵：有容器時轉移，否則使用、裝備或卸下 */
  private quick(r: Ref): void {
    const g = this.g, a = this.arr(r.c), st = a?.[r.i];
    if (!a || !st) return;
    if (r.c === 'pet') return this.petWorn(PG.bareNow(g.s, PG.PET_SLOTS[r.i]));
    // 工作台與熔爐只有 1 格，背包物品點兩下仍是使用或裝備；要放進去請用拖曳
    if (isNook(g.panel?.build?.t) && r.c === 'inv') return this.primary(r);
    if (g.panel?.slots && r.c === 'inv' && st.k) return this.after(LOCKED);
    if (g.panel?.slots && r.c !== 'equip') return this.after(quickMove(a, r.i, r.c === 'box' ? g.s.inv : g.panel.slots, r.c === 'box' ? bagMul(g.s) : this.mul()) ? null : '空間不足');
    this.primary(r);
  }
  private lock(r: Ref) {
    const st = this.arr(r.c)?.[r.i];
    if (!st || r.c === 'box' || r.c === 'pet') return;
    if (st.k) delete st.k; else st.k = 1;
    sfx.pick(); this.stale = true; this.save();
  }
  /** 不符合搜尋或分類的物品變暗；直接改樣式，輸入框才不會失去焦點 */
  private dim() {
    const on = !!(this.find.trim() || this.bagTab); let n = 0;
    document.querySelectorAll<HTMLElement>('#window .grid .slot[data-c]').forEach((el) => {
      const s = this.arr(el.dataset.c as Ref['c'])?.[Number(el.dataset.i)], hit = !!s && matches(s, this.find, this.bagTab);
      el.classList.toggle('miss', on && !hit); el.classList.toggle('hit', on && hit); if (hit) n++;
    });
    const t = document.getElementById('bagn'); if (t) t.textContent = on ? `找到 ${n} 格` : '';
    const b = document.getElementById('stowhit'), k = on ? this.g.s.inv.filter((s) => s && !s.k && matches(s, this.find, this.bagTab)).length : 0; if (b) { b.hidden = !k; b.textContent = `移入篩選的 ${k} 格`; }
  }
  private primary(r: Ref) {
    const g = this.g, st = this.arr(r.c)?.[r.i];
    if (!st) return;
    const d = item(st.id);
    if (r.c === 'equip') { const i = g.s.inv.indexOf(null); return this.after(i < 0 ? '背包已滿' : moveSlot(g.s, null, r, { c: 'inv', i })); }
    if (r.c === 'box') return this.quick(r);
    if (isToss(st.id)) { g.toss.pick(st.id); this.toast(touch.on ? `已選用${d.name}：按住投擲鈕拖曳瞄準` : `已選用${d.name}：按住 N 瞄準，放開丟出`); return; }
    if (d.use) { g.consume(r.i); if (!g.s.inv[r.i]) this.sel = null; return; }
    const to = slotOf(st.id);
    if (to) this.move(r, { c: 'equip', i: EQUIP_ORDER.indexOf(to) });
  }
  private act(act: string, v: string, part = '') {
    this.lastTap = null;
    if (estateAct(this.g, act, v) || powerAct(this.g, act, v)) return;
    if (act === 'vsiege') { this.g.startSiege(Number(v)); this.stale = true; return; }
    if (act === 'escort') { const err = takeEscort(this.g.s, Number(v)); if (err) { sfx.error(); this.toast(err, 'bad'); return; } sfx.quest(); this.toast(`接下護送任務！到${ZONES[this.g.s.escort!.z].name}的入口和對方會合`, 'good'); this.dirty(); this.save(); return; }
    if (act === 'escdrop') { delete this.g.s.escort; sfx.drop(); this.toast('已放棄護送任務'); this.dirty(); this.save(); return; }
    if (act === 'outfit') return this.openOutfit();
    if (act === 'sail') return this.g.sail(v as 'out' | 'back');
    if (act === 'tripopen') { this.tripFor = this.tripFor === Number(v) ? 0 : Number(v); this.stale = true; return; }
    if (act === 'trip') this.tripFor = 0;
    const magic = enchanterAct(this.g.s, act, v);
    if (magic) {
      if (magic.err) { sfx.error(); this.toast(magic.err, 'bad'); }
      else if (magic.msg) { sfx.magic(); this.g.powers.wave(act === 'enchant' ? enchantColor(`${v}1`) : '#ffd27a', 2.4); this.toast(magic.msg, 'good'); this.sel = null; this.g.syncVisitors(); this.save(); } else sfx.pick();
      this.stale = true; return;
    }
    const ped = this.g.panel?.peddler ? peddlerAct(this.g.s, this.g.zone, act, v) : null;
    if (ped) { if (ped.err) { sfx.error(); this.toast(ped.err, 'bad'); } else { sfx.pick(); this.toast(ped.msg, ped.rob ? 'bad' : 'good'); this.save(); } this.stale = true; if (ped.rob) this.g.rob(ped.rob); return; }
    if (act === 'cartrunk' && isCar(v)) { const c = carOf(this.g.s, v); if (c) { this.g.ui.openPanel({ title: '後車廂', slots: c.trunk, x: this.g.p.x, z: this.g.p.z }); sfx.open(); } return; }
    const car = carAct(this.g.s, act, v, part);
    if (car) { if (car.err) { sfx.error(); this.toast(car.err, 'bad'); } else if (car.look) sfx.pick(); else { if (car.built) { sfx.fanfare(); this.g.garage(); } else sfx.craft(); this.toast(car.msg, 'good'); this.save(); } this.stale = true; return; }
    if (act === 'boatlook') { boatLook(v); sfx.pick(); this.stale = true; return; }
    const fish = fisherAct(this.g.s, act, v) ?? bountyAct(this.g.s, act, v) ?? crossAct(this.g.s, act, v) ?? snowAct(this.g.s, act, v) ?? boatAct(this.g.s, act, v, part) ?? tripAct(this.g.s, act, v) ?? stallAct(this.g.s, act, v) ?? auctionAct(this.g.s, act, v);
    if (fish) { if (fish.err) { sfx.error(); this.toast(fish.err, 'bad'); } else if (!fish.msg) sfx.pick(); else { sfx.buy(); this.toast(fish.msg, 'good'); this.save(); } this.stale = true; return; }
    if (act === 'pittab') { pitPick.tab = v as 'bet' | 'duel'; this.stale = true; return; }
    if (act === 'pitchip') { pitPick.chip = Number(v); this.stale = true; return; }
    if (act === 'pitself') { pitPick.self = Number(v); this.stale = true; return; }
    if (act === 'pitbet') { this.g.bet(Number(v) as 0 | 1, pitPick.chip); this.stale = true; return; }
    if (act === 'pitduel') { this.g.fight(Number(v), pitPick.self); this.stale = true; return; }
    if (act === 'rentdepot') {
      const err = rentDepot(this.g.s), b = depotBoxes(this.g.s)[0];
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.buy(); this.toast(`倉庫已租用 ${DEPOT.days} 天`, 'good'); if (this.g.panel && !this.g.panel.build) { this.g.panel.build = b; this.g.panel.slots = b?.box; } this.save(); }
      this.stale = true; return;
    }
    if (act === 'depotbox') { const b = depotBoxes(this.g.s).find((o) => o.id === Number(v)); if (b && this.g.panel?.depot) { this.g.panel.build = b; this.g.panel.slots = b.box; this.sel = null; } this.stale = true; return; }
    if (act === 'bagside') { bagSide = v as typeof bagSide; sfx.pick(); this.stale = true; return; }
    if (act === 'craftfold') { setCraftShut(!craftShut()); sfx.pick(); this.stale = true; return; }
    if (act === 'fuse') { openFuse(this, Number(v) === 3 ? 3 : 2); return; }
    if (act === 'aucgo' || act === 'aucsell') { openAuction(this, act, v); return; }
    if (act === 'put') { this.putParts(v, part); return; }
    if (act === 'follow') { const r = recipeById.get(v)!, on = toggleFollow(this.g.s, item(r.out).name, r.cost); sfx.pick(); this.toast(on ? `開始追蹤「${item(r.out).name}」的材料` : `已取消追蹤「${item(r.out).name}」`); this.save(); this.stale = true; return; }
    if (act === 'kitgo') { this.packUp(); return; }
    if (act === 'kitset') { kitPage(this); return; }
    if (act === 'setsave') {
      const i = Number(v);
      if (this.g.s.sets?.[i] && this.askSet !== i) { this.askSet = i; this.stale = true; return; }
      this.askSet = -1; saveSet(this.g.s, i); sfx.build(); this.toast(`目前的裝備已存為「${SET_NAMES[i]}」組`, 'good'); this.save(); this.stale = true; return;
    }
    if (act === 'setwear') {
      const w = wearSet(this.g.s, Number(v));
      this.askSet = -1; this.sel = null; this.stale = true;
      if (!w) return;
      const lack = w.lack.length ? `，找不到${w.lack.map((id) => item(id).name).join('、')}` : '';
      if (w.n) sfx.build(); else if (lack || w.full) sfx.error();
      this.toast(w.n || lack || w.full ? `${SET_NAMES[Number(v)]}組：換了 ${w.n} 件${lack}${w.full ? '，背包已滿，有裝備沒能換下' : ''}` : `已經穿著「${SET_NAMES[Number(v)]}」組`, lack || w.full ? 'bad' : 'good');
      this.g.cleanBags(); this.save(); return;
    }
    if (act === 'bondtab') { this.bondOn = v === '1'; if (this.g.panel) this.g.panel.poker = false; this.said = ''; this.stale = true; return; }
    if (act === 'acadtab') { setAcadPage(v); sfx.pick(); this.stale = true; return; }
    if (act === 'examback') { this.openPanel({ title: '書院', lot: 'library', x: this.g.p.x, z: this.g.p.z }); return; }
    if (act === 'examgo') { const err = this.g.exam.start(v); if (err) { sfx.error(); this.toast(err, 'bad'); this.stale = true; } return; }
    if (act === 'bondopen') { this.said = ''; if (this.g.panel?.quest) { this.guildTab = 'bond'; this.bondWho = v as BondId; } else this.bondOn = true; this.stale = true; return; }
    if (act === 'bondwho') { this.said = ''; this.bondWho = isBond(v) ? v : null; this.stale = true; return; }
    if (act === 'advswap') { const err = swapBoard(this.g.s); if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.craft(); this.toast('公會長換上了一批新的委託', 'good'); this.save(); } this.stale = true; return; }
    if (act === 'advtab') { this.bondWho = null; this.guildTab = v as GuildTab; this.quitAsk = ''; this.said = ''; this.stale = true; return; }
    if (act === 'pktab') { if (this.g.panel) { this.g.panel.poker = true; this.bondOn = false; } this.stale = true; return; }
    if (act === 'cslot' && this.roll) return;
    if (this.casino.act(act, v)) { if (act === 'cslot' || act === 'cgame') { this.endSpin(); this.lastSpin = null; } return; }
    if (act === 'figure') { const b = this.g.panel?.build; if (!b || this.g.s.visit) return; const err = toggleFigure(this.g.s, b, v as EnemyType); if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.pick(); this.g.drawBuild(b); this.save(); } this.dirty(); return; }
    const ya = yardAct(this.g.s, this.g.panel?.build, act, v);
    if (ya) { if (ya.err) { sfx.error(); this.toast(ya.err, 'bad'); } else { sfx.craft(); this.toast(ya.msg!, 'good'); this.g.jobChanged(this.g.panel!.build!); } this.stale = true; return; }
    const bd = bondAct(this.g.s, act, v), out = bd ?? festAct(this.g.s, act, v) ?? townAct(this.g.s, act, v) ?? villageAct(this.g.s, act, v);
    if (bd?.said) this.said = bd.said;
    if (out) {
      if (act === 'vinvest' && !out.err) this.g.redrawHouse(v as ShopId);
      if (!out.err && (act === 'bless' || act === 'alms') && out.msgs.length) { if (act === 'bless') this.closePanel(); this.g.blessed(act === 'bless'); } // 關上面板才看得到光柱
      if (out.err) { sfx.error(); this.toast(out.err, 'bad'); }
      else { if (out.big) sfx.fanfare(); else if (act === 'wantab' || !out.msgs.length) sfx.pick(); else if (act === 'vfix') sfx.build(); else sfx.craft(); out.msgs.forEach((m) => this.toast(m, 'good')); this.sel = null; this.g.syncVisitors(); this.g.goals(); this.save(); }
      this.stale = true; return;
    }
    const g = this.g, sel = this.sel, a = sel && this.arr(sel.c), st = sel && a?.[sel.i];
    if (act === 'tab') this.tab = v as (typeof TABS)[number];
    else if (act === 'desk') { this.desk = v as Desk; this.stale = true; }
    else if (act === 'gempick') { const [c, i] = v.split(':'); this.sel = { c: c as Ref['c'], i: Number(i) }; sfx.pick(); this.stale = true; }
    else if (act === 'bagtab') { this.bagTab = this.bagTab === v ? '' : v; }
    else if (act === 'sortbag') { sortBag(g.s.inv, bagMul(g.s)); this.sel = null; sfx.pick(); this.save(); }
    else if (act === 'lock') { if (sel) this.lock(sel); return; }
    else if (act === 'close') return this.closePanel();
    else if (act === 'craft' || act === 'craft5' || act === 'craftmax') g.startCraft(recipeById.get(v)!, act === 'craft' ? 1 : act === 'craft5' ? 5 : R.CRAFT_MAX);
    else if (act === 'craftstop') g.cancelCraft();
    else if (act === 'innstay') {
      const err = stayInn(g.s);
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { this.closePanel(); this.toast('你在旅店睡到了清晨 6 點，精神飽滿', 'good'); const d = sleepDream(g.s); if (d) { sfx.craft(); const at = g.panel ?? { x: g.p.x, z: g.p.z }; g.keys.clear(); this.openPanel({ title: `${d.icon} 夢：${d.name}`, html: `<div class="dream"><p>${d.text}</p><b>${d.effect}</b><small>持續到明天清晨 6 點</small></div>`, x: at.x, z: at.z }); } this.save(); }
    }
    else if (act === 'unpitch') return g.unpitch();
    else if (act === 'job' || act === 'job5' || act === 'jobmax') {
      const b = g.panel?.build, r = recipeById.get(v)!;
      if (b) {
        const n = act === 'job5' ? 5 : act === 'jobmax' ? Math.max(1, this.jobRoom(b, r)) : 1;
        const err = R.startJob(g.s, b, r, n);
        if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.craft(); g.jobChanged(b); }
      }
    } else if (act === 'collect') {
      const b = g.panel?.build;
      if (b) {
        const out = R.collectJob(g.s, b);
        if (typeof out === 'string') { sfx.error(); this.toast(out, 'bad'); }
        else { sfx.pick(); if (out.n) this.toast(`取得 ${item(out.id).name} ×${out.n}${out.twin ? `（多收 ${out.twin}）` : ''}${out.seeds ? `、種子 ×${out.seeds}` : ''}`, 'good'); if (out.mut) { sfx.secret(); this.toast(`作物突變！多得${MUT_IDS.filter((k) => out.mut![k]).map((k) => `${item(MUTS[k].out).name} ×${out.mut![k]}`).join('、')}`, 'good'); } g.jobChanged(b); }
      }
    } else if (act === 'rainin' || act === 'rainout') {
      const b = g.panel?.build;
      if (b) {
        const n = (act === 'rainin' ? R.loadRain : R.unloadRain)(g.s, b);
        if (typeof n === 'string') { sfx.error(); this.toast(n, 'bad'); } else { sfx.pick(); this.toast(`${act === 'rainin' ? '放入' : '取回'}空瓶 ×${n}`, 'good'); g.jobChanged(b); }
      }
    } else if (act === 'trade') {
      const err = EV.doTrade(g.s, Number(v));
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.buy(); this.toast('成交！', 'good'); g.goals(); this.save(); }
    } else if (act === 'spin') {
      if (this.roll) return;
      const out = spin(g.s, g.panel!.slot ?? this.casino.machine);
      if (typeof out === 'string') { sfx.error(); this.toast(out, 'bad'); }
      else { this.roll = { r: out, end: performance.now() + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100), tick: 0 }; this.lastSpin = null; }
    } else if (act === 'salvage') {
      if (g.panel?.box) g.dismantle(g.panel.box);
    } else if (act === 'crewjob') {
      const [id, job] = v.split(':'), w = g.s.crew.find((x) => x.id === Number(id));
      if (w) { w.job = job as Job; sfx.pick(); this.save(); }
    } else if (act === 'gearpick') { this.gearAt = this.gearAt === v ? '' : v;
    } else if (act === 'geargive' || act === 'geartake') {
      const [id, at, from, k] = v.split(':').map(Number), w = g.s.crew.find((x) => x.id === id), err = !w ? '找不到這位倖存者' : act === 'geargive' ? giveGear(g.s, w, at, from, k) : takeGear(g.s, w, at);
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.pick(); this.gearAt = ''; this.save(); }
    } else if (act === 'moodopen') { this.moodAt = this.moodAt === Number(v) ? 0 : Number(v);
    } else if (act === 'crewtreat' || act === 'talehear' || act === 'taleend') {
      const [id, dish] = v.split(':'), w = g.s.crew.find((x) => x.id === Number(id)); if (!w) return;
      const i = w.tale ?? 0, r = act === 'crewtreat' ? treat(g.s, w, dish) : act === 'talehear' ? hearTale(g.s, w) : endTale(g.s, w);
      if (typeof r === 'string') { sfx.error(); this.toast(r, 'bad'); }
      else if (r) { sfx.quest(); g.gain(TALE_XP[i]); this.toast(`${crewName(w.who)}：${r.end}`, 'good'); if (friend(w)) this.toast(`你和${crewName(w.who)}成為知己`, 'good'); this.save(); }
      else { sfx.pick(); if (act === 'crewtreat') this.toast(`${crewName(w.who)}吃得很開心`, 'good'); this.save(); }
    } else if (act === 'crewperk') {
      const [id, k] = v.split(':'), w = g.s.crew.find((x) => x.id === Number(id)), err = w ? pickPerk(w, k) : '找不到這位倖存者';
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.level(); this.toast(`${crewName(w!.who)}學會「${PERKS[k as keyof typeof PERKS].name}」`, 'good'); this.save(); }
    } else if (act === 'crewsee') { this.crewAt = Number(v); this.ask = 0; sfx.pick();
    } else if (act === 'crewgo') {
      const w = g.s.crew.find((x) => x.id === Number(v));
      if (w && !w.trip && !injured(g.s, w)) { const err = toggleOut(g.s, w); if (err) { sfx.error(); this.toast(err, 'bad'); return; } sfx.pick(); this.toast(w.out ? `${crewName(w.who)}會在你離開避難所時一起出發` : `${crewName(w.who)}留在避難所`); this.save(); }
    } else if (act === 'pactfree') {
      const id = Number(v), w = g.s.crew.find((x) => x.id === id); if (!w) return;
      if (this.ask !== -id) { this.ask = -id; sfx.pick(); } else { this.ask = 0; const err = freeBeast(w); if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.rare(); this.toast(`契約撕成了兩半。${crewName(w.who)}看著你，選擇留下`, 'good'); this.save(); } }
    } else if (act === 'crewout') {
      const id = Number(v), w = g.s.crew.find((x) => x.id === id);
      if (this.ask !== id) this.ask = id;
      else if (w && stripGear(g.s, w)) { this.ask = 0; sfx.error(); this.toast('背包與儲物箱都滿了，無法收回他的裝備', 'bad'); }
      else if (w) { this.ask = 0; leaveBed(g.s, w.id); g.s.crew.splice(g.s.crew.indexOf(w), 1); this.toast(`${crewName(w.who)}${isBeast(w) ? '穿過裂縫，回到自己的世界了' : '離開了避難所'}`); this.save(); }
    } else if (act === 'recycle') {
      const box = g.panel?.slots;
      if (!box) return;
      if (box.some(precious) && this.ask !== -1) { this.ask = -1; this.stale = true; return; }
      this.ask = 0;
      const out = recycle(g.s, box);
      if (typeof out === 'string') { sfx.error(); this.toast(out, 'bad'); }
      else { sfx.break(); this.toast(`分解完成：${out.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`, 'good'); g.goals(); this.save(); }
      this.stale = true;
    } else if (act === 'ammoin') {
      const box = g.panel?.slots;
      if (box) { let any = false; g.s.inv.forEach((s, i) => { if (s?.id === 'ammo_9mm' && quickMove(g.s.inv, i, box)) any = true; }); return this.after(any ? null : '背包裡沒有 9mm 子彈'); }
    } else if (act === 'bagup') {
      const bag = st && this.sel?.c !== 'box' && isBag(st.id) ? st : g.s.equip[BAG_AT], err = upgradeBag(g.s, bag);
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.forge(); this.toast(`強化成功：${gearName(bag!)}，增加 ${bagSlots(bag!)} 格`, 'good'); this.save(); }
    } else if (act.startsWith('gem') && st) {
      const err = act === 'gemhole' ? drill(g.s, st) : act === 'gemon' ? socket(g.s, st, v) : unsocket(g.s, st, Number(v));
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { g.p.hp = Math.min(g.p.hp, R.maxHp(g.s)); sfx.build(); this.save(); }
    } else if ((act === 'modon' || act === 'modoff') && st) {
      const err = (act === 'modon' ? R.installMod : R.removeMod)(g.s, st, v as ModId);
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.build(); this.save(); }
    } else if (act === 'jobtake' || act === 'jobexam') {
      const err = act === 'jobtake' ? takeJob(g.s, v) : takeExam(g.s);
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.quest(); this.toast(act === 'jobtake' ? `接下 ${RANKS[jobOf(v).rank]} 級委託「${jobOf(v).name}」` : `報名了公會長的「${jobOf(g.s.adv.list[0].id).name}」`, 'good'); g.syncVisitors(); this.save(); }
    } else if (act === 'sagatake' || act === 'sagaside' || act === 'teamhire' || act === 'meritbuy') {
      const [i, k] = v.split(':').map(Number), err = act === 'sagatake' ? takeSaga(g.s, i) : act === 'sagaside' ? pickSide(g.s, i, k as 0 | 1) : act === 'teamhire' ? hire(g.s, i) : buyMerit(g.s, i);
      if (err) { sfx.error(); this.toast(err, 'bad'); }
      else {
        if (act === 'teamhire') sfx.buy(); else if (act === 'meritbuy') sfx.craft(); else sfx.quest();
        this.toast(act === 'sagatake' ? `接下連鎖劇情「${SAGAS[i].name}」` : act === 'sagaside' ? `你決定：${SAGAS[i].sides[k].name}` : act === 'teamhire' ? `${TEAMS[i].name}的${TEAMS[i].lead}會在你出門時同行` : `換到了${WARES[i].id ? item(WARES[i].id!).name : WARES[i].name}`, 'good');
        g.checkCodex(); g.syncVisitors(); this.save();
      }
    } else if (act === 'capewear') { const on = wearCape(g.s, Number(v)); sfx.pick(); this.toast(on ? `穿上${CAPES[Number(v)][0]}` : '脫下披風'); this.save();
    } else if (act === 'jobdone') { g.finishJob(Number(v));
    } else if (act === 'jobquit') {
      if (this.quitAsk !== v) this.quitAsk = v;
      else { this.quitAsk = ''; const r = quitJob(g.s, g.s.adv.list.findIndex((x) => x.id === v)); if (typeof r === 'string') this.toast(r, 'bad'); else { sfx.error(); this.toast(`放棄了「${jobOf(v).name}」${r.paid ? `，付出違約金 🪙${r.paid}` : ''}${r.credit ? `，信用 ${r.credit}` : ''}`, 'bad'); this.save(); } }
    } else if (act === 'appraise') {
      const r = appraise(g.s); if (typeof r === 'string') { sfx.error(); this.toast(r, 'bad'); } else { if (r.grade) sfx.rare(); else sfx.pick(); this.toast(`鑑定結果【${GRADE[r.grade]}】：${item(r.id).name} ×${r.n}`, 'good'); g.checkCodex(); this.save(); }
    } else if (act === 'qclaim') { g.claim(Number(v));
    } else if (act === 'boxup') {
      const b = g.panel?.build;
      if (b) {
        const err = R.upgradeStorage(g.s, b);
        if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.build(); this.toast(`${BUILDS[b.t].name}升級完成`, 'good'); g.jobChanged(b); }
      }
    } else if (act === 'seedin') {
      const box = g.panel?.slots;
      if (box) { let any = false; g.s.inv.forEach((s, i) => { if (s?.id === 'seeds' && quickMove(g.s.inv, i, box)) any = true; }); return this.after(any ? null : '沒有可放入的種子'); }
    } else if (act === 'botcrop') {
      const bot = g.panel?.build; if (bot?.t === 'robot' && isCrop(v)) { bot.crop = v; this.toast(`下一輪開始種${item(v.slice(7)).name}`); this.after(null); }
    } else if (act === 'layegg' || act === 'hatch') {
      const b = g.panel?.build; if (!b) return;
      const out = act === 'layegg' ? (isEgg(v) ? layEgg(g.s, b, v) : '沒有這種蛋') : hatchEgg(g.s, b);
      if (typeof out === 'string') { sfx.error(); this.toast(out, 'bad'); return; }
      if (out) { const d = EV.PETS[out.kind]; sfx.fanfare(); g.powers.wave('#ffd76a', 3); g.syncVisitors(); this.toast(out.dup ? `已經有${d.name}了，這隻送給河谷村照顧，換得金幣 ×240` : `${d.icon} ${d.name}孵出來了！${g.s.pet?.kind === out.kind ? '按 F 查看牠' : '在家按 F 可以換牠出門'}`, 'good'); }
      else { sfx.craft(); this.toast('蛋放進孵化箱了', 'good'); }
      g.drawBuild(b); this.dirty(); this.save();
    } else if (act === 'petfeed') {
      const err = EV.feedPet(g.s);
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.eat(); this.save(); }
    } else if (act === 'petopen') { this.petPick = this.petPick === v ? null : v as PG.PetSlot; sfx.pick();
    } else if (act === 'petbare') { return this.petWorn(PG.bareNow(g.s, v as PG.PetSlot));
    } else if (act === 'petgear') { return this.petWorn(PG.wearPet(g.s, v), `穿上${PG.wearOf(v) ? item(v).name : ''}了`);
    } else if (act === 'petswap') {
      const err = g.p.zone !== 'home' ? '回避難所才能換' : EV.isPet(v) ? EV.switchPet(g.s, v) : '沒有這隻寵物';
      if (err) { sfx.error(); this.toast(err, 'bad'); }
      else { sfx.build(); g.pet?.actor.dispose(); g.pet = null; g.syncVisitors(); this.closePanel(); g.petPanel(); this.save(); }
    } else if (act === 'lineopen') {
      this.lineOpen = !this.lineOpen;
    } else if (act === 'lineauto') {
      const b = g.panel?.build, err = b ? setAuto(g.s, b, v) : '沒有機器';
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.pick(); this.save(); }
    } else if (act === 'petevo') {
      const pet = g.s.pet, err = pet ? evolve(g.s, pet) : '沒有寵物';
      if (err) { sfx.error(); this.toast(err, 'bad'); }
      else { pet!.hp = EV.petMaxHp(pet!); sfx.evolve(); g.pet?.actor.dispose(); g.pet = null; g.syncVisitors(); this.closePanel(); g.showEvo(); this.toast(`進化成功！牠現在是${EV.petDef(pet!).name}`, 'good'); this.save(); }
    } else if (act === 'mountsel') {
      if ((isMount(v) && g.s.stable?.have.includes(v)) || (isCar(v) && carOf(g.s, v))) { if (g.s.stable!.sel !== v && g.s.stable!.on) g.mount.off(); g.s.stable!.sel = v; g.garage(); sfx.pick(); this.save(); }
    } else if (act === 'petlearn' || act === 'petreset') {
      const pet = g.s.pet, err = !pet ? '沒有寵物' : act === 'petreset' ? resetPet(g.s, pet) : isPetSkill(v) ? learnPet(pet, v) : '沒有這個技能';
      if (err) { sfx.error(); this.toast(err, 'bad'); } else { sfx.evolve(); pet!.hp = Math.min(pet!.hp, EV.petMaxHp(pet!)); this.sel = null; this.save(); }
    } else if (act === 'petmode') {
      const pet = g.s.pet!;
      pet.mode = pet.mode === 'follow' ? 'home' : 'follow';
      this.toast(pet.mode === 'home' ? `${EV.petDef(pet).name}會留守避難所` : `${EV.petDef(pet).name}會跟著你`);
      g.syncVisitors(); this.save();
    } else if (act === 'sort') {
      const box = g.panel?.slots;
      if (!box) return;
      sortSlots(box, this.mul()); this.sel = null; sfx.pick(); this.save();
    } else if (act === 'boxtag') {
      const b = g.panel?.build; if (b && canTag(b)) return this.openTag(b);
    } else if (act === 'dealout') {
      const r = dealOut(g.s); this.sel = null;
      if (r.moved) { sfx.pick(); this.toast(`分送了 ${r.moved} 件：${r.to.map(({ b, n }) => `${tagTitle(b) || BUILDS[b.t].name} ${n}`).join('、')}${r.full ? `；還有 ${r.full} 件放不下` : ''}`, r.full ? 'info' : 'good'); this.save(); }
      else { sfx.error(); this.toast(r.full ? '對應的箱子都滿了' : g.s.builds.some((b) => b.tag?.take) ? '背包裡沒有能分送的物品（快捷欄與鎖定的不算）' : '先打開箱子，按「標籤」設定要收哪些物品', 'bad'); }
    } else if (act === 'takeall') {
      const box = g.panel?.slots;
      if (box) { let ok = true; box.forEach((s, i) => { if (s && !quickMove(box, i, g.s.inv, bagMul(g.s))) ok = false; }); return this.after(ok && !box.some(Boolean) ? null : '背包已滿'); }
    } else if (act === 'stowhit') {
      const box = g.panel?.slots; if (!box || !(this.find.trim() || this.bagTab)) return;
      const r = stowMatches(g.s.inv, box, this.find, this.bagTab, this.mul()); this.sel = null;
      if (r.moved) { sfx.pick(); this.toast(`放入 ${r.moved} 件${r.left ? `，還有 ${r.left} 件放不下` : ''}`, r.left ? 'info' : 'good'); this.save(); } else { sfx.error(); this.toast('箱子放不下了', 'bad'); }
    } else if (act === 'stash') {
      // 只放入箱中已有的種類，方便整理
      const box = g.panel?.slots;
      if (box) { const ids = new Set(box.map((s) => s?.id)); g.s.inv.forEach((s, i) => { if (s && s.d === undefined && ids.has(s.id)) quickMove(g.s.inv, i, box, this.mul()); }); return this.after(null); }
    } else if (st && a && sel) {
      if (act === 'use') this.primary(sel);
      else if (act === 'split') { const i = a.indexOf(null); if (i < 0) this.toast('沒有空格', 'bad'); else return this.after(moveSlot(g.s, g.panel?.slots ?? null, sel, { c: sel.c, i }, Math.floor(st.n / 2), this.mul())); }
      else if (act === 'drop' && st.k) this.after(LOCKED);
      else if (act === 'drop') { a[sel.i] = null; g.dropItem(st as NonNullable<Slot>); this.sel = null; sfx.pick(); }
      else if (act === 'repair') { const err = R.repair(g.s, a, sel.i); if (err) { sfx.error(); this.toast(err, 'bad'); } else sfx.build(); }
    }
    this.stale = true;
  }

  // ---------- 繪製 ----------
  private slot(s: Slot, c: Ref['c'], i: number, extra = '', hint = '') {
    const d = s && item(s.id), on = this.sel?.c === c && this.sel.i === i;
    return `<div class="slot ${on ? 'sel' : ''} ${d?.weapon?.legend ? 'legend' : s?.a ? `rare${s.a.length}` : ''} ${isBag(s?.id ?? 'wood') ? '' : starCls(s?.u)} ${extra}" data-c="${c}" data-i="${i}" ${s ? `draggable="true" title="${gearName(s)}${s.n > 999 ? ` ×${s.n.toLocaleString()}` : ''}"` : ''}>${d?.icon ?? hint}${s && s.n > 1 ? `<em>${short(s.n)}</em>` : ''}${s?.m ? `<b class="m">${'◆'.repeat(s.m.length)}</b>` : ''}${s?.h ? `<b class="gm">${'●'.repeat(s.g?.length ?? 0)}${'○'.repeat(s.h - (s.g?.length ?? 0))}</b>` : ''}${s?.u ? `<b class="up">+${s.u}</b>` : ''}${s?.k ? '<b class="lk">🔒</b>' : ''}${s?.d !== undefined ? `<s><i style="width:${s.d / d!.dur! * 100}%"></i></s>` : ''}${c === 'inv' && i < HOTBAR ? `<u>${i + 1}</u>` : ''}</div>`;
  }
  /** 正在挑選裝備的倖存者與部位 */
  private gearAt = '';
  /** 等級、專長與同行 */
  private moodAt = 0; private crewAt = 0;
  /** 心情與個人故事 */
  /** 獸人：天生的專長、專屬技能與契約 */
  private kinRow(w: Worker) {
    const k = kinOf(w); if (!k) return ''; const d = KIN[k], art = artOf(w);
    return `<div class="job kinrow"><small>${d.icon} ${d.name}・${d.role}：${d.gift}</small><small>🏠 ${d.home}</small>${w.pact ? `<small>📜 契約生效中：傷害 +${PACT.dmg * 100}%，心情最高 ${PACT.mood}，沒有故事與專屬技能。撕毀後不能改回。</small><div class="row"><button data-act="pactfree" data-v="${w.id}">${this.ask === -w.id ? '確定撕毀契約？' : '撕毀契約，讓對方自由'}</button></div>` : `<small class="${art ? 'good' : ''}">${d.art.icon} ${d.art.name}：${d.art.text}${art ? '' : '（聽完第一段故事後學會）'}</small>`}</div>`;
  }
  private moodRow(w: Worker) {
    const s = this.g.s, n = moodOf(w), [f, name] = moodFace(n), pal = friend(w), i = w.tale ?? 0, t = taleOf(w), p = taleProg(s, w), out = away(w), dish = treats(s), fed = w.treat === dayOf(s.time), open = this.moodAt === w.id;
    const why = open ? `<div class="job moodwhy"><small>${n >= MOOD.good ? `工作 +${MOOD.work * 100}%、戰鬥傷害 +${MOOD.fight * 100}%` : n < MOOD.low ? `工作 −${MOOD.work * 100}%、戰鬥傷害 −${MOOD.fight * 100}%` : `到 ${MOOD.good} 就會更賣力`}</small>${moodWhy(s, w, CREW_FOOD).map(([x, v]) => `<small>${v > 0 ? '＋' : '－'} ${x}</small>`).join('')}
      <small>請吃一頓料理，心情 +${MOOD.treat}，每人每天一次</small><div class="row">${out ? '' : fed ? '<button disabled>今天請過了</button>' : dish.slice(0, 6).map((id) => `<button data-act="crewtreat" data-v="${w.id}:${id}">${item(id).icon} ${item(id).name}</button>`).join('') || '<button disabled>沒有料理，用廚房做一道</button>'}</div></div>` : '';
    const told = i ? `<details><summary>💬 聽過的故事 ${i}/${TALE.length}</summary>${talesFor(w.who).slice(0, i).map((x) => `<p><b>${x.title}</b>${x.say}</p><p class="ok">${x.end}</p>`).join('')}</details>` : '';
    const talk = pal ? '<small class="ok">🤍 知己：心情不會低落，工作 +25%、戰鬥傷害 +10%</small>' : p ? `<div class="job got"><b>💬 ${t!.title}</b><p>${t!.say}</p><small>${p.text} ${p.n}/${p.max}・謝禮：${item(t!.get[0]).icon} ${item(t!.get[0]).name}×${t!.get[1]}</small><div class="row"><button class="main" data-act="taleend" data-v="${w.id}" ${p.n >= p.max && !out ? '' : 'disabled'}>${p.n >= p.max ? '完成' : '進行中'}</button></div></div>`
      : w.pact ? '' : taleReady(w) ? `<div class="job got"><small>${crewName(w.who)}好像有話想說</small><div class="row"><button class="main" data-act="talehear" data-v="${w.id}" ${out ? 'disabled' : ''}>💬 聽對方說</button></div></div>` : `<small>再相處一陣子（${Math.min(TALE[i].hours, w.hours ?? 0)}/${TALE[i].hours} 小時，心情 ${TALE[i].mood} 以上）就會說起自己的故事</small>`;
    return `<div class="bar" style="--c:#b8609a"><i style="width:${n}%"></i><span>${f} 心情 ${n}・${name}</span></div><div class="row"><button class="${open ? 'on' : ''}" data-act="moodopen" data-v="${w.id}">${open ? '收起' : '看心情、請吃飯'}</button></div>${why}${talk}${told}`;
  }
  private growRow(w: Worker) {
    if (away(w)) return '';
    const lv = crewLv(w), n = perkLeft(w), from = crewNeed(lv), to = crewNeed(lv + 1), xp = w.xp ?? 0, max = lv >= CLV.max;
    return `<div class="bar" style="--c:#5f8fc8"><i style="width:${max ? 100 : (xp - from) / (to - from) * 100}%"></i><span>等級 ${lv}${max ? '（最高）' : `・經驗 ${xp}/${to}`}</span></div>${w.perk?.length ? `<small>${w.perk.map((k) => `${PERKS[k].icon} ${PERKS[k].name}：${PERKS[k].text}`).join('・')}</small>` : ''}
      ${n > 0 ? `<div class="job got"><small>可以選 ${n} 項專長，選了不能更換</small><div class="row">${PERK_IDS.filter((k) => !w.perk?.includes(k)).map((k) => `<button data-act="crewperk" data-v="${w.id}:${k}" title="${PERKS[k].text}">${PERKS[k].icon} ${PERKS[k].name}<small>${PERKS[k].text}</small></button>`).join('')}</div></div>` : ''}
      <div class="row"><button class="${w.out ? 'on' : ''}" data-act="crewgo" data-v="${w.id}" ${injured(this.g.s, w) ? 'disabled' : ''}>🤝 ${w.out ? '同行中（點一下取消）' : '帶出門'}</button><small>同行 ${this.g.s.crew.filter((x) => x.out).length}/${OUT_MAX} 位</small></div>`;
  }
  /** 守衛的武器與防具；換了工作仍可收回 */
  private gearRow(w: Worker) {
    if (away(w) || (w.job !== 'guard' && !w.gear && !w.out)) return '';
    const s = this.g.s, g = gearOf(w), a = crewArm(w), u = this.g.defense.units.find((x) => x.w === w), at = this.gearAt.startsWith(`${w.id}:`) ? Number(this.gearAt.split(':')[1]) : -1;
    const num = (n: number) => Math.round(n * 10) / 10, ammo = a?.ammo ? stores(s).reduce((n, x) => n + count(x.slots, a.ammo!), 0) : 0;
    const cell = (i: number) => { const st = g[i], n = i === RIGHT ? '武器' : EQUIP_NAME[EQUIP_ORDER[i]]; return `<button class="cg ${at === i ? 'on' : ''}" data-act="gearpick" data-v="${w.id}:${i}" title="${st ? gearName(st) : n}" aria-label="${n}：${st ? gearName(st) : '未配發'}">${st ? `${item(st.id).icon}${st.u ? `<i>+${st.u}</i>` : ''}` : `<small>${n}</small>`}</button>`; };
    const text = (st: Stack, i: number) => { if (i !== RIGHT) return `防護 ${armorVal(st)}`; const x = weaponOf(st)!; return `傷害 ${num(x.dmg)}${x.pellets ? `×${x.pellets}` : ''}・射程 ${num(x.range)}${x.ammo ? `・${item(x.ammo).name}` : ''}`; };
    let list = '';
    if (at >= 0) {
      const l = picks(s, at), now = g[at], n = at === RIGHT ? '武器' : EQUIP_NAME[EQUIP_ORDER[at]];
      list = `<div class="cglist">${now ? `<div><span>${item(now.id).icon} ${gearName(now)}<small>${text(now, at)}・使用中</small></span><button data-act="geartake" data-v="${w.id}:${at}">收回</button></div>` : ''}
        ${l.slice(0, 30).map((p) => `<div><span>${item(p.st.id).icon} ${gearName(p.st)}<small>${text(p.st, at)}・${p.from ? '儲物箱' : '背包'}</small></span><button data-act="geargive" data-v="${w.id}:${at}:${p.from}:${p.i}">配發</button></div>`).join('') || `<p>背包與儲物箱裡沒有可以配發的${n}（已鎖定的不會列出）。</p>`}</div>`;
    }
    return `<div class="cgear"><div class="row">${CREW_SLOTS.map(cell).join('')}<span>${u ? (u.rest > 0 ? `倒地，${Math.ceil(u.rest)} 秒後恢復` : `血量 ${Math.ceil(u.hp)}/${crewHp(s, w)}`) : `血量 ${crewHp(s, w)}`}・減傷 ${Math.round(crewGuard(w) * 100)}%<br>${a ? `傷害 ${num(a.dmg)}${a.pellets > 1 ? `×${a.pellets}` : ''}・射程 ${num(a.range)}・每 ${num(a.cd)} 秒${a.ammo ? `・箱子裡有${item(a.ammo).name} ${ammo}` : ''}` : `${kinOf(w) === 'fox' ? '使用自己的狐火，不需要彈藥' : '使用自備的弓，不需要箭'}・傷害 ${num(ownBow(w).dmg)}`}</span></div>${list}</div>`;
  }
  /** 拿雙手武器時，左手裝備變暗表示不生效 */
  private equipSlot(i: number) {
    const s = this.g.s.equip[i], idle = i === LEFT && s && !offhand(this.g.s.equip);
    return this.slot(s, 'equip', i, idle ? 'idle' : '', `<span class="tag">${EQUIP_NAME[EQUIP_ORDER[i]]}</span>`);
  }
  private cost(c: Cost) {
    return Object.entries(c).map(([id, n]) => { const h = stock(this.g.s, id) + wornBag(this.g.s, id); return `<span class="${h < n ? 'no' : ''}">${item(id).name} ${h}/${n}</span>`; }).join('・');
  }
  private info() {
    const st = this.sel && this.arr(this.sel.c)?.[this.sel.i];
    if (!st) return '<p>點選物品查看說明，拖曳到另一格可移動或交換。點兩下或按右鍵可快速使用、裝備或轉移；Alt＋點擊可鎖定，防止誤丟。</p>';
    const d = item(st.id), t: string[] = [], u = d.use;
    if (isToss(st.id)) t.push(`最遠 ${TOSS[st.id].range} 公尺`, `範圍 ${TOSS[st.id].r} 公尺`);
    for (const k of CURES[st.id] ?? []) t.push(`治療${WOUNDS[k].name}`);
    const wp = weaponOf(st), one = (n: number) => Math.round(n * 10) / 10;
    if (wp) t.push(`傷害 ${one(wp.dmg)}${wp.pellets ? `×${wp.pellets}` : ''}`, `射程 ${one(wp.range)}`);
    if (wp) t.push(`間隔 ${Math.round(wp.cd * 100) / 100} 秒`);
    if (wp && !wp.ammo) { const k = STANCES[stanceOf(st.id, d.weapon)]; t.push(`${k.icon} ${k.name}：${k.text}`, `重擊（${hint('按住 U')}）：${k.heavy}`); }
    if (wp) { const k = armKind(st.id, wp), lv = armLv(this.g.s, k), a = ARM_KINDS[k]; t.push(`${a.name}熟練 ${lv} 級（傷害 +${Math.round(armDmg(this.g.s, k) * 100)}%）${lv >= ARM.move ? `・${armName(this.g.s, k)}：${armAlt(this.g.s, k) ? a.altText : a.text}` : ''}`); }
    if (st.m) t.push(`配件：${st.m.map((m) => MODS[m as ModId].short).join('、')}`);
    if (st.h) t.push(`寶石孔 ${st.g?.length ?? 0}/${st.h}`);
    if (isGem(st.id)) t.push(`鑲在武器：${gemText(st.id, 'machete')}`, `鑲在防具：${gemText(st.id, 'helmet')}`);
    if (d.weapon?.ammo) t.push(`使用${item(d.weapon.ammo).name}`);
    if (d.twoHanded) t.push('雙手武器');
    if (isBag(st.id)) t.push(`共增加 ${bagSlots(st)} 格`);
    if (d.endless) t.push('單格數量無上限');
    if (d.armor) t.push(`防護 ${armorVal(st)}${d.tough ? `，減傷上限 +${d.tough * 100}%` : ''}`);
    if (d.speed) t.push(`移動速度 +${Math.round(d.speed * 100)}%`);
    if (W.WARM[st.id]) t.push(`保暖 ${W.WARM[st.id]}`);
    if (W.HOT_FOOD[st.id]) t.push(`體溫 +${W.HOT_FOOD[st.id]}`);
    if (MEALS[st.id]) t.push(`<span class="good">${MEALS[st.id].text}，持續 ${mealHours(this.g.s, st.id)} 小時</span>`);
    if (d.pet) t.push(`<span class="good">寵物${PG.PET_SLOT_NAME[d.pet.slot]}：${PG.wearText(st.id)}</span>`);
    if (d.block) t.push(`${Math.round(blockVal(st) * 100)}% 機率擋下攻擊`, `按 P 或點一下右鍵舉盾：受到的傷害 −${PARRY.cut * 100}%；在被打中前一瞬間舉起就是完美格擋，不受傷，還會讓敵人露出破綻`);
    if (d.vigor) t.push(`體力上限 +${d.vigor}`);
    if (d.veil) t.push(`潛行時被發現的距離 −${Math.round(d.veil * 100)}%`);
    if (d.grip) t.push(`攻擊與採集加快 ${Math.round(d.grip * 100)}%`);
    if (st.d !== undefined) t.push(`耐久 ${st.d}/${d.dur}`);
    if (u) for (const [k, n] of [['食物', u.food], ['水分', u.water], ['生命', R.healOf(this.g.s, st.id)], ['技能點', u.points]] as const) if (n) t.push(`${k} ${n > 0 ? '+' : ''}${n}`);
    const c = this.sel!.c; if (c === 'pet') return `<b>${d.name}</b><p>${[t.join('・'), d.desc].filter(Boolean).join('<br>')}</p><button data-act="petbare" data-v="${d.pet!.slot}">卸下</button>`;
    const verb = c === 'equip' ? '卸下' : c === 'box' ? '取出' : isToss(st.id) ? '準備投擲' : d.use ? '使用' : d.equip ? '裝備' : d.weapon ? '拿在右手' : '';
    const b = (a: string, l: string) => `<button data-act="${a}">${l}</button>`;
    const fit = modsFor(st.id), mods = fit.length ? `<small class="hint">在${isFirearm(st.id) ? '槍械工作台' : '工作台'}可加裝：${fit.map((m) => MODS[m].short).join('、')}</small>` : '';
    const kit = setOf(st.id), worn = kit ? setCount(this.g.s.equip, kit) : 0;
    const lg = d.weapon?.legend;
    const extra = [...(lg ? [`<span class="fx leg">★ ${LEGENDS[lg].name}：${LEGENDS[lg].desc}</span>`] : []), ...(st.a ?? []).map((a) => `<span class="fx">◈ ${affix(a).name}：${affix(a).desc}</span>`), ...(st.e ? [`<span class="fx" style="color:${enchantColor(st.e)}">✦ 附魔 ${enchantName(st.e)}：${enchantText(st.e)}</span>`] : []), ...(st.g ?? []).map((x) => `<span class="fx">${item(x).icon} ${item(x).name}：${gemText(x, st.id)}</span>`), ...(kit ? [`<span class="fx set">${kit.name} ${worn}/6<br><i class="${worn >= 2 ? 'ok' : ''}">2 件：${kit.text[0]}</i><br><i class="${worn >= 4 ? 'ok' : ''}">4 件：${kit.text[1]}</i><br><i class="${worn >= 6 ? 'ok' : ''}">6 件：${kit.text[2]}</i></span>`] : [])].join('');
    return `<b class="${(isBag(st.id) ? '' : starCls(st.u)) || (lg ? 'rnl' : st.a ? `rn${st.a.length}` : '')}">${gearName(st)}</b>${extra}<p>${[t.join('・'), shopText(this.g.s, d.desc ?? '')].filter(Boolean).join('<br>') || d.cat}</p>${verb ? b('use', verb) : ''}${st.n > 1 ? b('split', '拆分') : ''}${d.dur && st.d! < d.dur ? b('repair', '維修') : ''}${c !== 'box' ? b('lock', st.k ? '解除鎖定' : '鎖定') : ''}${c === 'inv' && !st.k ? b('drop', '丟棄') : ''}${mods}`;
  }
  /** 材料與排隊空位允許再放入幾份 */
  private jobRoom(b: Building, r: Recipe) {
    const free = R.jobMax(b.t) - R.jobSize(b);
    let n = 0;
    while (n < free && canPay(this.g.s, r.cost, n + 1)) n++;
    return n;
  }
  private seedNote() { const p = (n: number) => `${Math.round(n * 100)}%`, t = twinOdds(this.g.s); return `每收成 1 份有 ${p(seedOdds(this.g.s))} 機率留下 1 顆種子${t ? `，${p(t)} 機率多收一份` : ''}。`; }
  /** 作物的季節與需時、料理的加成 */
  private recipeNote(r: Recipe) {
    if (r.at === 'garden') { const t = this.g.s.time, se = W.seasonOf(t), v = cropRate(r.id, W.seasonAt(t), se.grow), fit = CROPS[r.id]?.good.includes(W.seasonAt(t)); return `<small class="${fit ? 'good' : v < 1 ? 'no' : ''}">${seasonText(r.id)}・目前約 ${Math.round(r.time / v / 6) / 10} 小時一份</small>`; }
    const m = MEALS[r.out]; return m ? `<small class="good">${m.text}（${mealHours(this.g.s, r.out)} 小時）</small>` : '';
  }
  /** needBench：配方要到工作台才能製作，僅供查看 */
  private recipe(r: Recipe, needBench = false) {
    const g = this.g, locked = g.p.level < r.lv, d = item(r.out), job = !quick(r);
    const room = job ? 0 : R.craftRoom(g.s, g.orders, r), b = g.panel?.build, more = job && !locked && b ? this.jobRoom(b, r) : 0;
    const plan = !planKnown(g.s, r.out);
    const btn = locked ? `<button disabled>等級 ${r.lv}</button>`
      : plan ? '<button disabled>需設計圖</button>'
      : needBench ? `<button disabled>需${BUILDS[r.at as Desk].name}</button>`
      : job ? `<span class="row">${([['job', r.at === 'garden' ? '播種' : r.at === 'furnace' ? '放入' : '煮 1 份', 1], ['job5', '×5', 5], ['jobmax', more > 1 ? `全部 ×${more}` : '全部', 2]] as const).map(([a, t, n]) => `<button data-act="${a}" data-v="${r.id}" ${more >= n ? '' : 'disabled'}>${t}</button>`).join('')}</span>`
        : `<span class="row">${([['craft', '製作', 1], ['craft5', '×5', 5], ['craftmax', '最多', 2]] as const).slice(0, d.stack > 1 ? 3 : 1).map(([a, t, n]) => `<button data-act="${a}" data-v="${r.id}" ${room >= n ? '' : 'disabled'}>${t}</button>`).join('')}</span>`;
    const lg = d.weapon?.legend;
    return `<div class="recipe ${locked ? 'locked' : ''}"><div class="ic">${d.icon}</div><div class="${lg ? 'rnl' : ''}">${d.name}${r.n > 1 ? ` ×${r.n}` : ''}${needBench ? `<span class="bench">${BUILDS[r.at as Desk].icon} ${BUILDS[r.at as Desk].name}</span>` : ''}<button class="pin ${following(g.s, d.name) ? 'on' : ''}" data-act="follow" data-v="${r.id}" title="${following(g.s, d.name) ? '取消追蹤' : '把缺的材料釘在畫面上'}" aria-pressed="${following(g.s, d.name)}">📌</button>${lg ? `<small class="leg">${LEGENDS[lg].desc}</small>` : ''}<small>${this.cost(r.cost)}</small>${plan ? `<small class="no">${item('blueprint').icon} 設計圖：打倒${planHint(r.out)}取得</small>` : ''}${this.recipeNote(r)}</div>${btn}</div>`;
  }
  /** 寵物狀態、護甲與其他寵物 */
  private petHead(pet: EV.Pet) {
    const g = this.g, d = EV.petDef(pet), max = EV.petMaxHp(pet), down = pet.downUntil - g.s.time;
    const bar = (v: number, top: number, c: string, t: string) => `<div class="bar" style="--c:${c}"><i style="width:${v / top * 100}%"></i><span>${t}</span></div>`;
    return `<div class="job">${d.icon} 等級 ${pet.level}・攻擊 ${EV.petDamage(g.s)}${pet.level < EV.PET_MAX_LEVEL ? `・經驗 ${pet.xp}/${EV.petXpNeed(pet)}` : ''}<p class="note">${d.trait}${pet.kind === 'cat' ? `（目前 ${Math.round((0.1 + 0.015 * pet.level) * 100)}%）` : ''}</p>${down > 0 ? `<p class="bad">重傷休養中，還要 ${Math.ceil(down / 60)} 小時</p>` : ''}
      ${bar(pet.hp, max, '#b8443a', `生命 ${Math.ceil(pet.hp)} / ${max}`)}${bar(pet.food, 100, '#b57f35', `飽足 ${Math.ceil(pet.food)}${pet.food <= 0 ? '（太餓，不肯戰鬥）' : ''}`)}
      <div class="row"><button data-act="petfeed">餵食（${d.eats}）</button><button data-act="petmode">${pet.mode === 'follow' ? '改為留守避難所' : '改為跟隨'}</button></div></div>${this.petKit(pet)}<h2>馱袋</h2>`;
  }
  /** 防具與項圈兩格；清單由物品資料產生，之後新增裝備不用改這裡 */
  private petKit(pet: EV.Pet) {
    const s = this.g.s, home = pooled(s), cell = PG.PET_SLOTS.map((k, i) => { const id = PG.wornBy(pet, k); return `<div class="pw ${this.petPick === k ? 'on' : ''}">${this.slot(id ? { id, n: 1 } : null, 'pet', i, '', `<small>${PG.PET_SLOT_NAME[k]}</small>`)}<div><b>${id ? item(id).name : `沒有${PG.PET_SLOT_NAME[k]}`}</b><small>${id ? PG.wearText(id) : '拖曳裝備到這裡，或從清單挑選'}</small><button data-act="petopen" data-v="${k}">${this.petPick === k ? '收起' : id ? '更換' : '挑選'}</button></div></div>`; }).join('');
    const k = this.petPick, list = k ? PG.wearChoices(s, pet, k) : [], now = k && PG.wornBy(pet, k);
    const pick = !k ? '' : `<div class="pwlist">${list.map(({ id, n }) => `<button data-act="petgear" data-v="${id}" ${id === now ? 'disabled' : ''}><span class="ic">${item(id).icon}</span><span><b>${item(id).name}</b> ×${n}${id === now ? '（穿著）' : ''}<small>${PG.wearText(id)}</small></span></button>`).join('') || `<p class="note">${home ? '背包和家裡的箱子' : '背包'}沒有可以穿的${PG.PET_SLOT_NAME[k]}，可以在工作台製作。</p>`}${home ? '' : '<p class="note">回到避難所時，也會列出家中箱子裡的裝備。</p>'}</div>`;
    return `<div class="petkit"><div class="pws">${cell}</div>${pick}</div>`;
  }
  /** 其他寵物，放在馱袋下面才不會把格子擠掉 */
  private petRest() {
    const g = this.g, home = g.p.zone === 'home';
    const rest = (g.s.kennel ?? []).map((p) => { const q = EV.petDef(p), k = p.kind ?? 'dog', wait = p.downUntil - g.s.time; return `<div class="recipe"><div class="ic">${q.icon}</div><div>${q.name}・等級 ${p.level}<small>${q.trait}</small>${wait > 0 ? `<small class="no">休養中，還要 ${Math.ceil(wait / 60)} 小時</small>` : ''}</div><button data-act="petswap" data-v="${k}" ${home ? '' : 'disabled'}>${home ? '換牠出門' : '回家才能換'}</button></div>`; }).join('');
    const wild = EV.PET_KINDS.filter((k) => !EV.ownsPet(g.s, k)).map((k) => EV.PETS[k].from ? `${EV.PETS[k].icon} ${EV.PETS[k].wild}：${EV.PETS[k].from}` : EV.PETS[k].egg ? `${EV.PETS[k].icon} ${EV.PETS[k].wild}：到${ZONES[EV.PETS[k].zone].name}的${nestIn(EV.PETS[k].zone)!.name}偷蛋，用孵化箱孵出` : `${EV.PETS[k].icon} ${EV.PETS[k].wild}：${ZONES[EV.PETS[k].zone].name}（${EV.PETS[k].eats}，等級 ${EV.PETS[k].lv}）`);
    return `${petEvo(g.s, g.s.pet!)}${petSkills(g.s.pet!)}${mountPanel(g.s)}${rest ? `<h3>在家休息的寵物</h3>${rest}` : ''}${wild.length ? `<p class="note">還能遇見：${wild.join('、')}</p>` : ''}`;
  }
  /** 儲物箱目前的容量與下一級升級 */
  private storeHead(b: Building) {
    const g = this.g, up = R.nextStorage(b), now = `${b.box!.length} 格・單格上限 ×${R.storageMul(b)}`;
    if (BUILDS[b.t].endless) return `<div class="job">${b.box!.length} 格・單格數量無上限</div>`;
    if (!up) return `<div class="job">${now}（已是最高等級）</div>`;
    const locked = g.p.level < up.lv;
    return `<div class="job upbox"><div>${now}<small>下一級：${up.slots} 格・單格上限 ×${up.mul}${locked ? `<br>${this.cost(up.cost)}` : '・材料可以分次放入'}</small></div><button data-act="boxup" ${!locked && canPay(g.s, restOf(g.s, `box:${b.id}`, up.cost)) ? '' : 'disabled'}>${locked ? `等級 ${up.lv}` : '升級'}</button></div>${locked ? '' : partsRow(g.s, `box:${b.id}`, up.cost)}`;
  }
  /** 製作排程與進度 */
  private orderHead() {
    const q = this.g.orders;
    if (!q.length) return '';
    return `<div class="job orders"><div class="row"><b>製作排程 ${R.orderSize(q)}/${R.CRAFT_MAX}</b><button data-act="craftstop">全部取消</button></div><div>${q.map((o) => `${item(o.r.out).icon} ${item(o.r.out).name}×${o.n}`).join(' → ')}</div><div class="bar" style="--c:var(--accent)"><i id="prog"></i><span id="progtext"></span></div></div>`;
  }
  /** 工作台與熔爐自己的儲存格 */
  /** 生產線：來源、去向與自動製作的設定 */
  private lineHead(b: Building) {
    const g = this.g; if (g.p.zone !== 'home' || g.s.visit) return '';
    const q = lineInfo(g.s, b), names = (l: Building[]) => l.map((x) => `${BUILDS[x.t].icon} ${tagTitle(x) || BUILDS[x.t].name + makeTitle(x).replace(/^⚙ (.+)/, '（$1）')}`).join('、');
    if (!isMaker(b.t) && !q.from.length && !q.to.length) return '';
    const now = b.auto && RECIPES.find((r) => r.id === b.auto), more = this.lineOpen, fold = b.t === 'furnace' && !more;
    if (fold) return `<div class="job line fold"><span><b>自動製作：${now ? `${item(now.out).icon} ${item(now.out).name}` : '關閉'}</b><small class="${now ? q.ok ? 'good' : 'no' : ''}">${now ? q.note : '接上輸送帶後，可以自己備料燒製'}</small></span><button data-act="lineopen">設定</button></div>`;
    const pick = b.t === 'furnace' ? `<div class="crops">自動製作：<button data-act="lineauto" data-v="" class="${b.auto ? '' : 'on'}">關閉</button>${autoList(g.s, b).map((r) => `<button data-act="lineauto" data-v="${r.id}" class="${b.auto === r.id ? 'on' : ''}" ${g.p.level < r.lv ? 'disabled' : ''}>${item(r.out).icon} ${item(r.out).name}<small>${Object.entries(r.cost).map(([id, n]) => `${item(id).name}×${n}`).join('、')}</small></button>`).join('')}</div>` : '';
    return `<div class="job line"><b>生產線</b> <span class="${q.ok ? 'good' : 'no'}">${q.note}</span><small>來源：${names(q.from) || '無'}　去向：${names(q.to) || '無'}</small>${pick}${b.t === 'furnace' ? '<button data-act="lineopen">收合</button>' : ''}</div>`;
  }
  private autoRow(b: Building, r: Recipe) {
    const g = this.g, on = b.auto === r.id, low = g.p.level < r.lv, d = item(r.out);
    return `<div class="recipe ${low ? 'locked' : ''}"><div class="ic">${d.icon}</div><div>${d.name}${r.n > 1 ? ` ×${r.n}` : ''}<small>${Object.entries(r.cost).map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・')}</small><small>每份約 ${Math.max(1, Math.round(R.jobTime(b, r.id) / R.MINUTES_PER_SEC))} 秒</small></div><button data-act="lineauto" data-v="${on ? '' : r.id}" class="${on ? 'main' : ''}" ${low ? 'disabled' : ''}>${low ? `等級 ${r.lv}` : on ? '停止' : '自動製作'}</button></div>`;
  }
  private benchBox(b: Building) {
    const box = b.box ?? [];
    return `<div class="job benchbox"><div class="grid">${box.map((s, i) => this.slot(s, 'box', i)).join('')}</div><div><b>${BUILDS[b.t].name}儲存格</b><small>${b.t !== 'workbench' ? '成品會自動放到這裡' : '背包滿時，成品放這裡'}；裡面的材料可直接使用</small></div><button data-act="takeall" ${box.some(Boolean) ? '' : 'disabled'}>取出</button></div>`;
  }
  /** 物品分解機：放入物品、預覽材料、確認後分解 */
  private recycler(title: string, box: Slot[]) {
    const out = preview(box), bad = box.filter((st) => st && !yields(st)?.length), sure = this.ask === -1 && box.some(precious);
    return `<h2>${title}</h2><p class="note">拖曳或點兩下，把不要的武器、裝備與製作品放進來。最多退回一半材料，耐久越低退得越少，武器配件會原樣退回。</p><div class="grid" style="grid-template-columns:repeat(6,56px)">${box.map((s, i) => this.slot(s, 'box', i)).join('')}</div>
      <div class="job" style="margin-top:12px"><b>可得到</b><div>${out.map(([id, n]) => `${item(id).icon} ${item(id).name} ×${n}`).join('、') || '—'}</div>${bad.length ? `<p class="note bad">不能分解或數量太少：${[...new Set(bad.map((st) => item(st!.id).name))].join('、')}</p>` : ''}${sure ? '<p class="note bad">裡面有強化過、帶詞綴或傳說裝備，分解後無法復原。</p>' : ''}</div>
      <div class="row" style="margin-top:12px"><button class="${sure ? 'danger' : 'main'}" data-act="recycle" ${out.length ? '' : 'disabled'}>${sure ? '確定分解' : '全部分解'}</button><button data-act="takeall" ${box.some(Boolean) ? '' : 'disabled'}>全部取回</button></div>`;
  }
  /** 武器改造；先在左側選取武器。槍械在槍械工作台，其他在工作台 */
  private modHead(gun: boolean) {
    const st = this.sel && this.sel.c !== 'box' ? this.arr(this.sel.c)?.[this.sel.i] : null, fit = st ? modsFor(st.id) : [];
    if (!st || !fit.length) return '';
    if (isFirearm(st.id) !== gun) return `<p class="note">${item(st.id).name}要在${BUILDS[gun ? 'workbench' : 'gun_bench'].name}改造。</p>`;
    return `<div class="job mods"><b>改造${item(st.id).name}</b>${fit.map((m) => { const on = st.m?.includes(m), have = stock(this.g.s, m), slot = MODS[m].slot, old = modRival(st, m); return `${slot && MODS[fit[fit.indexOf(m) - 1]]?.slot !== slot ? `<h4>${slot}<small>只能裝一種，換上時舊的會拆回背包</small></h4>` : ''}<div class="${on ? 'on' : ''}"><span>${item(m).icon} ${MODS[m].short}<small>${MODS[m].desc}</small></span><button data-act="${on ? 'modoff' : 'modon'}" data-v="${m}" ${on || have ? '' : 'disabled'}>${on ? '拆下' : have ? `${old ? '更換' : '加裝'}（${have}）` : '尚未擁有'}</button></div>`; }).join('')}</div>`;
  }
  /** 設定儲物箱的名稱與要收的種類 */
  openTag(b: Building, name = b.tag?.name ?? '', take: Kind[] = [...b.tag?.take ?? []]) {
    const g = this.g; g.paused = true;
    const m = modal(`<div class="card gatherbox"><h2>🏷️ 儲物箱標籤</h2><label class="tagname">名稱<input id="tagname" maxlength="${TAG_NAME}" placeholder="例如：建材" autocomplete="off"></label><p class="note">選要收的種類，可以選好幾種。之後在背包按「分送」，物品會自動放進對應的箱子；機器人與倖存者帶回來的東西也會優先放這裡。</p><div class="gathergrid">${KIND_IDS.map((k) => `<button data-k="${k}" class="${take.includes(k) ? 'on' : ''}" aria-pressed="${take.includes(k)}"><b>${KINDS[k]}</b>${k}</button>`).join('')}</div><div class="row"><button id="tagok" class="main">儲存</button><button id="tagno">清除標籤</button><button id="tagx">取消</button></div></div>`);
    const box = $<HTMLInputElement>('tagname'); box.value = name;
    m.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => { e.onclick = () => { const k = e.dataset.k as Kind; this.openTag(b, box.value, take.includes(k) ? take.filter((x) => x !== k) : [...take, k]); }; });
    const shut = () => { closeModal(); g.paused = false; this.stale = true; }, done = (n: string, t: Kind[]) => { setTag(b, n, t); g.drawBuild(b); sfx.build(); shut(); this.save(); };
    $('tagok').onclick = () => done(box.value, take); $('tagno').onclick = () => done('', []); $('tagx').onclick = shut;
  }
  /** 指定自動採集的素材 */
  openGather() {
    const s = this.g.s; this.g.paused = true;
    const m = modal(`<div class="card gatherbox"><h2>⛏️ 自動採集的素材</h2><p class="note">點選要採的素材，可以選好幾種；都不選就是全部都採。</p><div class="gathergrid">${GATHER_IDS.map((k) => `<button data-k="${k}" class="${s.gather?.includes(k) ? 'on' : ''}" aria-pressed="${!!s.gather?.includes(k)}"><b>${GATHER[k].icon}</b>${GATHER[k].name}</button>`).join('')}</div><p>目前：<b>${gatherText(s.gather)}</b></p><div class="row"><button id="gaall" ${s.gather ? '' : 'disabled'}>全部都採</button><button id="gago" class="main">${this.g.auto.on ? '繼續採集' : '開始自動採集'}</button><button id="gax">關閉</button></div></div>`);
    const set = (v: typeof s.gather) => { if (v) s.gather = v; else delete s.gather; this.g.auto.retarget(); this.save(); this.openGather(); };
    m.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => { b.onclick = () => set(toggleGather(s.gather, b.dataset.k as GatherId)); });
    const shut = () => { closeModal(); this.g.paused = false; };
    $('gaall').onclick = () => set(undefined); $('gax').onclick = shut; $('gago').onclick = () => { shut(); if (!this.g.auto.on) this.g.auto.toggle(); };
  }
  /** 工作台上方的背包強化；點選背包時才顯示 */
  private bagHead() {
    const s = this.g.s, sel = this.sel && this.sel.c !== 'box' ? this.arr(this.sel.c)?.[this.sel.i] : null, st = sel && isBag(sel.id) ? sel : null;
    if (!st) return '';
    const next = BAG_UP[st.u ?? 0], lock = bagUpLock(s, st), n = bagSlots(st);
    return `<div class="job mods"><b>強化${gearName(st)}</b><div><span>${item(st.id).icon} ${next ? `增加 ${n} → ${n + BAG_STEP} 格` : `增加 ${n} 格・已達最高強化`}${next ? `<small>${lock ?? this.cost(next.cost)}</small>` : ''}</span>${next ? `<button data-act="bagup" ${lock || !canPay(s, next.cost) ? 'disabled' : ''}>強化到 +${(st.u ?? 0) + 1}</button>` : ''}</div></div>`;
  }
  /** 寶石加工台：選裝備、打洞、鑲嵌與取下 */
  private gemHead() {
    const s = this.g.s, list = ([['equip', s.equip], ['inv', s.inv]] as const).flatMap(([c, a]) => a.flatMap((st, i) => (st && canSocket(st.id) ? [{ st, c, i }] : [])));
    if (!list.length) return '<p class="note">身上沒有武器、防具或盾牌。把要加工的裝備帶在身上再來。</p>';
    const now = list.find((x) => this.sel?.c === x.c && this.sel.i === x.i), st = now?.st;
    const chips = `<div class="enpick">${list.map((x) => `<button data-act="gempick" data-v="${x.c}:${x.i}" class="${x === now ? 'on' : ''}" title="${gearName(x.st)}">${item(x.st.id).icon}${x.c === 'equip' ? '<i>裝備中</i>' : ''}</button>`).join('')}</div>`;
    if (!st) return `${chips}<p class="note">先選一件裝備，再打洞或鑲嵌寶石。</p>`;
    const h = st.h ?? 0, g = st.g ?? [], next = HOLES[h], own = GEM_IDS.filter((id) => stock(s, id));
    const holes = HOLES.map((_, i) => `<i class="${g[i] ? 'set' : i < h ? 'open' : ''}" title="${g[i] ? item(g[i]).name : i < h ? '空的孔' : '尚未打洞'}">${g[i] ? item(g[i]).icon : i < h ? '' : '🔒'}</i>`).join('');
    return `${chips}<div class="job mods gems"><b>${gearName(st)}</b><span class="holes">${holes}</span>${g.map((id, i) => `<div><span>${item(id).icon} ${item(id).name}<small>${gemText(id, st.id)}</small></span><button data-act="gemoff" data-v="${i}">取下</button></div>`).join('')}
      ${h > g.length ? own.length ? own.map((id) => `<div><span>${item(id).icon} ${item(id).name}<small>${gemText(id, st.id)}</small></span><button data-act="gemon" data-v="${id}">鑲入（${stock(s, id)}）</button></div>`).join('') : '<small>還沒有寶石可以鑲入。</small>' : ''}
      ${next ? `<div><span>打第 ${h + 1} 個洞<small>${this.cost(next)}</small></span><button data-act="gemhole" ${canPay(s, next) ? '' : 'disabled'}>打洞</button></div>` : ''}</div>`;
  }
  /** 裝備預設組：換上或存下目前的裝備 */
  private setsRow() {
    const sets = this.g.s.sets;
    return `<div class="sets">${Array.from({ length: SETS }, (_, i) => { const has = sets?.[i], ask = this.askSet === i; return `<span><button data-act="setwear" data-v="${i}" ${has ? '' : 'disabled'} title="${has ? `換上：${has.filter(Boolean).map((w) => item(w!.id).name).join('、') || '不穿裝備'}` : '還沒存過'}">${SET_NAMES[i]}</button><button class="mini" data-act="setsave" data-v="${i}" title="把目前身上的裝備存成這一組">${ask ? '覆蓋？' : '存'}</button></span>`; }).join('')}</div>`;
  }
  /** 村莊倉庫：租期與箱櫃切換 */
  private depotHead() {
    const s = this.g.s, left = depotLeft(s), lock = depotLock(s), price = depotPrice(s), have = stock(s, 'token'), list = left ? depotBoxes(s) : [], now = this.g.panel?.build?.id;
    const names = new Map<string, number>();
    const tabs = list.map((b) => { const n = (names.get(b.t) ?? 0) + 1; names.set(b.t, n); return `<button data-act="depotbox" data-v="${b.id}" class="${b.id === now ? 'on' : ''}">${BUILDS[b.t].icon} ${BUILDS[b.t].name} ${n}<small>${b.box!.filter(Boolean).length}/${b.box!.length}</small></button>`; }).join('');
    return `<div class="job"><b>${left ? `租用中・剩 ${left >= 1 ? `${Math.ceil(left)} 天` : `${Math.ceil(left * 24)} 小時`}` : '尚未租用'}</b><p>租用期間，在河谷村就能存取避難所的箱櫃；公共工作台、店鋪、旅店與漁販也會用到箱內的東西。</p><button class="${left ? '' : 'main'}" data-act="rentdepot" ${lock || have < price ? 'disabled' : ''}>${lock ?? `${left ? '續租' : '租用'} ${DEPOT.days} 天・🪙 ${price}`}</button></div>${left && !list.length ? '<p class="note bad">避難所還沒有儲物箱或大櫃子。</p>' : tabs ? `<div class="tabs boxes">${tabs}</div>` : ''}`;
  }
  /** 提示目前會連同箱子一起計算材料 */
  private poolNote() {
    const n = (pooled(this.g.s) ? stores(this.g.s).length : 0);
    return n > 0 ? `<p class="note">材料已包含 ${n} 個箱櫃的庫存，會優先使用背包。</p>` : '';
  }
  private right() {
    const g = this.g, p = g.panel, b = p?.build;
    if (p?.html) return `<h2>${p.title}</h2>${p.html}`;
    if (b && isPower(b.t)) return powerPanel(g, b);
    if (b?.t === 'cellar') { const up = R.nextStorage(b); return `<h2>擴建地下室</h2>${up ? `<div class="job">目前 ${cellarSize(g.s)}×${cellarSize(g.s)} 格，擴建後 ${CELLAR_SIZE[(b.lv ?? 0) + 1]}×${CELLAR_SIZE[(b.lv ?? 0) + 1]} 格<p class="note">材料可以分次放入。</p></div>${this.storeHead(b)}` : '<p>地下室已經是最大了。</p>'}`; }
    if (b && isEstate(b.t)) return estatePanel(g, b, (c) => this.cost(c), (b.box ?? []).map((s, i) => this.slot(s, 'box', i)).join(''));
    if (p?.fest) return `<h2>${p.title}</h2>${festPanel(g.s)}`;
    if (p?.bond) return `<h2>${p.title}</h2>${bondPanel(g.s, p.bond, this.said)}`;
    if (p?.quest) { const t = this.guildTab; return `<h2>${p.title}</h2>${guildTabs(g.s, t, BOND_IDS.some((id) => BONDS[id].at === '冒險者公會' && errandReady(g.s, id)) ? '❗' : '')}${t === 'want' ? bountyPanel(g.s) : t === 'bond' ? (this.bondWho ? shopText(g.s, bondPage(g.s, this.bondWho, this.said)) : shopText(g.s, rosterPanel(g.s))) : `${TAB_HOST[t] ? bondStrip(g.s, TAB_HOST[t]!) : ''}${guildPanel(g.s, t, this.playerName, this.quitAsk)}`}`; }
    const who = p?.shop ?? null;
    const tabs = who ? `<div class="tabs"><button data-act="bondtab" data-v="0" class="${this.bondOn || p!.poker ? '' : 'on'}">店鋪</button>${p!.shop === 'tavern' ? `<button data-act="pktab" data-v="" class="${p!.poker ? 'on' : ''}">🃏 德州撲克</button>` : ''}<button data-act="bondtab" data-v="1" class="${this.bondOn ? 'on' : ''}">交情 ${hearts(heartsOf(g.s, who))}${errandReady(g.s, who) ? ' ❗' : ''}</button></div>` : '';
    const headed = (html: string) => (who === 'store' ? shopText(g.s, html) : who === 'chief' ? html.replaceAll('村長', headName(g.s)).replaceAll('村公所', p!.title) : html);
    if (who && this.bondOn) return headed(`<h2>${p!.title}</h2>${tabs}${bondPanel(g.s, who, this.said)}`);
    if (p?.lot) return withBond(g.s, LOT_HOST[p.lot], lotPanel(g.s, p.lot), this.bondOn, p.title, this.said);
    if (p?.shop === 'tavern' && p.poker) return `<h2>${p.title}</h2>${tabs}${this.casino.pokerHtml()}`;
    if (p?.cross) return `<h2>${p.title}</h2>${crossPanel(g.s, (c) => this.cost(c))}`;
    if (p?.pit) return pitPanel(g.s);
    if (p?.enchanter) return enchanterPanel(g.s, (c) => this.cost(c));
    if (p?.stall) return `<h2>${p.title}</h2>${stallPanel(g.s)}`;
    if (p?.fisher) return fisherPanel(g.s);
    if (p?.peddler) return peddlerPanel(g.s, g.zone);
    if (p?.snow) return snowPanel(g.s);
    if (p?.boat) return boatPanel(g.s, g.p.zone === 'island');
    if (p?.casino) return withBond(g.s, 'dealer', this.casino.html(() => this.slotHtml(this.casino.machine)), this.bondOn, p.title, this.said);
    if (p?.inn) {
      const why = innLock(g.s); this.innWhy = why;
      return withBond(g.s, 'inn', `<h2>${p.title}</h2><p class="note">「樓上有乾淨的床，外面有人守夜，放心睡。」</p><p class="note">💬 ${shopText(g.s, rumor(g.s))}</p><div class="job"><b>住宿一晚・🪙 ${innPrice(g.s)}</b><p>睡到清晨 6 點，生命全滿、身體回暖。食物與水分照常消耗。有時會做夢，醒來後得到一天的增益。</p>${dreamOf(g.s) ? `<p class="good">${dreamOf(g.s)!.icon} 昨晚的夢「${dreamOf(g.s)!.name}」：${dreamOf(g.s)!.effect}</p>` : ''}${innSkips(g.s) ? '<p class="note bad">今晚避難所有屍潮。住在這裡時不會發生，會順延到下次在家過夜。</p>' : ''}</div><div class="row" style="margin-top:12px"><button class="main" data-act="innstay" ${why ? 'disabled' : ''}>${why ?? '投宿'}</button></div>`, this.bondOn, p.title, this.said);
    }
    if (p?.shop) { this.shopOpen = shopOpen(p.shop, g.s.time); return headed(tabs + villagePanel(g.s, p.shop, (c) => this.cost(c))); }
    if (p?.slot !== undefined) return this.slotHtml(p.slot);
    if (p?.crew) {
      const boxes = stores(g.s).length, food = CREW_FOOD.some((id) => stores(g.s).some((x) => count(x.slots, id)));
      const warn = [boxes ? '' : '需要儲物箱存放成果與食物', boxes && !food ? '箱子裡沒有倖存者能吃的食物' : '', g.s.crew.some((w) => w.job === 'cook') && !hasFire(g.s) ? '烹飪需要營火或廚房' : ''].filter(Boolean);
      // 人多時一次只顯示一位，用上方的名牌切換
      const many = g.s.crew.length > 3, cur = g.s.crew.find((w) => w.id === this.crewAt) ?? g.s.crew[0], tag = (w: Worker) => { const n = isBeast(w) ? crewName(w.who).split('・')[1] : crewName(w.who); return `<button class="${w === cur ? 'on' : ''}" data-act="crewsee" data-v="${w.id}" aria-label="${crewName(w.who)}">${isBeast(w) ? KIN[kinOf(w)!].icon : '🧑'} ${n}<small>${tripState(g.s, w) ? '⏳ 外出或休養' : w.food <= 0 ? '⚠ 太餓' : `${JOBS[w.job].icon} ${JOBS[w.job].name}`}${w.out ? '・🤝' : ''}${taleReady(w) || taleOf(w) && (taleProg(g.s, w)?.n ?? 0) >= (taleProg(g.s, w)?.max ?? 1) || perkLeft(w) > 0 || w.bring?.length ? '・❗' : ''}</small></button>`; };
      const strip = many ? `<div class="crewtabs">${g.s.crew.map(tag).join('')}</div>` : '';
      const rows = (many ? [cur] : g.s.crew).map((w) => `<div class="crew ${away(w) ? 'away' : ''}"><div class="row"><b>${isBeast(w) ? `${KIN[kinOf(w)!].icon} ` : ''}${crewName(w.who)}${w.sp ? `<small class="sp">專長 ${JOBS[w.sp].icon}</small>` : ''}</b><span class="${w.food <= 0 || injured(g.s, w) ? 'no' : ''}">${tripState(g.s, w) ?? (w.food <= 0 ? '太餓，停止工作' : JOBS[w.job].desc)}</span></div>
        <div class="bar" style="--c:#b57f35"><i style="width:${w.food}%"></i><span>飽足 ${Math.ceil(w.food)}</span></div>
        <small class="bedline ${bedOf(g.s, w) ? '' : 'no'}">🛏️ ${bedText(g.s, w)}</small>${tripRow(g.s, w, this.tripFor === w.id)}${this.kinRow(w)}${this.moodRow(w)}${this.growRow(w)}${this.gearRow(w)}
        <div class="row" ${away(w) ? 'hidden' : ''}>${(Object.keys(JOBS) as Job[]).map((j) => `<button data-act="crewjob" data-v="${w.id}:${j}" class="${w.job === j ? 'on' : ''}">${JOBS[j].icon} ${JOBS[j].name}</button>`).join('')}<button data-act="crewout" data-v="${w.id}">${isBeast(w) ? this.ask === w.id ? '確定送對方回去？' : '送回異世界' : this.ask === w.id ? '確定請離？' : '請離'}</button></div></div>`).join('');
      return `<h2>${p.title} ${humans(g.s)}/${CREW_MAX}${beastsIn(g.s).length ? `<small>・獸人夥伴 ${beastsIn(g.s).length}/${BEAST_MAX}</small>` : ''}</h2><p class="note">成果與食物都使用避難所的儲物箱，每人一天約吃掉 48 點飽足。</p>${warn.map((x) => `<p class="note bad">⚠ ${x}</p>`).join('')}${strip}<div class="scroll">${rows || '<p>目前沒有倖存者。</p>'}</div>`;
    }
    if (p?.trader) {
      const gambler = g.visitor?.k === 'gambler';
      const rows = EV.tradeOffers(R.dayOf(g.s.time)).map((o, i) => {
        const left = o.stock - EV.tradeUsed(g.s, i), have = stock(g.s, o.give);
        return `<div class="recipe ${left ? '' : 'locked'}"><div class="ic">${item(o.get).icon}</div><div>${item(o.get).name}${o.getN > 1 ? ` ×${o.getN}` : ''}<small>用 ${item(o.give).icon} <span class="${have < o.giveN ? 'no' : ''}">${item(o.give).name} ${have}/${o.giveN}</span>・剩 ${left} 次</small></div><button data-act="trade" data-v="${i}" ${left && have >= o.giveN ? '' : 'disabled'}>${left ? '交換' : '換完'}</button></div>`;
      }).join('');
      return `<h2>${p.title}</h2><p class="note">${gambler ? `以金幣交易稀有物資，也收購你的東西。19:00 離開。持有 🪙 ${stock(g.s, 'token')}。` : '只收物資，不收錢。每 3 天帶新貨來，18:00 離開。'}數量以背包加避難所箱櫃合計，先用背包的。</p><div class="scroll">${rows}</div>`;
    }
    const pet = p?.pet && g.s.pet;
    const petHead = pet ? this.petHead(pet) : '';
    const botHead = b?.t === 'robot' ? `<div class="job">照顧 3 格內的菜圃：<b>${gardensOf(g.s, b).length}</b> 塊${sharesFields(g.s, b) ? '（和旁邊的機器人平分）' : ''}・種子 <b>${count(b.box!, 'seeds')}</b>・儲物箱種子 <b>${stores(g.s).reduce((a, x) => a + count(x.slots, 'seeds'), 0)}</b><p class="note">自動播種與收成，你離家或睡覺時也會繼續；身上沒有種子時會從儲物箱拿。作物會放進避難所的儲物箱，箱子滿了才留在機器人身上；${this.seedNote()}</p><div class="crops">種植：${Object.keys(CROPS).map((id) => `<button data-act="botcrop" data-v="${id}" class="${cropOf(b).id === id ? 'on' : ''}" title="${seasonText(id)}">${item(id.slice(7)).icon} ${item(id.slice(7)).name}</button>`).join('')}</div><p class="note">每台機器人各自指定作物，正在長的收成後才會換。</p><button data-act="seedin">放入所有種子</button></div>` : '';
    const dp = p?.depot ? this.depotHead() : '';
    if (p?.depot && !p.slots) return `<h2>${p.title}</h2>${dp}`;
    const store = b && BUILDS[b.t].storage && !p?.depot ? this.storeHead(b) : '', gunHead = b?.t === 'turret' ? `<div class="job">9mm 子彈 <b>${turretAmmo(b)}</b> 發${turretAmmo(b) ? '' : '（無法射擊）'}<p class="note">放入 9mm 子彈就會自動射擊附近的喪屍。</p><button data-act="ammoin">放入所有 9mm 子彈</button></div>` : '';
    if (p?.slots && b?.t === 'recycler') return this.recycler(p.title, p.slots);
    if (p?.slots && !isNook(b?.t)) return `<h2>${b && tagTitle(b) ? `${tagTitle(b)}<small class="was">${p.title}</small>` : p.title}${store && !BUILDS[b!.t].endless ? ` 等級 ${(b!.lv ?? 0) + 1}` : ''}</h2>${petHead}${botHead}${gunHead}${store}${b && !p.depot ? this.lineHead(b) : ''}${dp}<div class="grid scroll${p.slots.length > 5 ? ' two' : ''}" style="grid-template-columns:repeat(5,56px)">${p.slots.map((s, i) => this.slot(s, 'box', i)).join('')}</div><div class="row" style="margin-top:12px"><button data-act="takeall">全部拿取</button><button data-act="sort" ${p.slots.some(Boolean) ? '' : 'disabled'}>整理</button>${b ? '<button data-act="stash">放入同類物品</button><button class="main" id="stowhit" data-act="stowhit" hidden></button>' : ''}${b && canTag(b) ? '<button data-act="boxtag">🏷️ 標籤</button>' : ''}${p.box && !p.slots.some(Boolean) ? `<button class="main" data-act="salvage">拆解空箱（${SALVAGE[p.box.t].map((x) => item(x[0]).name).join('、')}）</button>` : ''}</div>${pet ? this.petRest() : ''}`;
    if (p?.mount) return `<h2>${p.title}</h2>${mountPanel(g.s)}`;
    if (b?.t === 'garage') return garagePanel(g.s);
    if (b?.t === 'incubator') return `<h2>${p!.title}</h2>${hatchPanel(g.s, b)}`;
    const yd = b && yardPanel(g.s, b); if (yd) return `<h2>${p!.title}</h2>${yd}`;
    if (b?.t === 'boss_shelf') return `<h2>${p!.title}</h2>${shelfPanel(g.s, b)}`;
    if (b?.t === 'dummy') return `<h2>${p!.title}</h2>${dummyPanel(g.dummies.log)}`;
    if (b && !isDesk(b.t)) {
      const j = b.job;
      let head = '';
      if (b.t === 'rain') {
        const full = b.full ?? 0, left = j?.left ?? 0, tank = j?.out ?? 0, own = stock(g.s, 'empty_bottle'), room = R.RAIN_BOTTLES - full - left;
        const row = Array.from({ length: Math.max(R.RAIN_BOTTLES, full + left) }, (_, i) => `<div class="slot ${i < full ? 'wet' : i < full + left ? 'dry' : ''}" title="${i < full ? '乾淨的水' : i < full + left ? '等待裝水的空瓶' : '空位'}">${i < full ? item('water').icon : i < full + left ? item('empty_bottle').icon : ''}</div>`).join('');
        head = `<div class="job">已裝滿 <b>${full}</b> 瓶・等待裝水 <b>${left}</b> 瓶・桶內存水 <b>${tank}/${R.RAIN_CAP}</b><div class="bar" style="--c:var(--water)"><i id="jobbar"></i><span id="jobtext"></span></div><div class="bottles">${row}</div><div class="row"><button class="${full || tank ? '' : 'main'}" data-act="rainin" ${own && room > 0 ? '' : 'disabled'}>放入空瓶（有 ${own}）</button><button class="${full ? 'main' : ''}" data-act="collect" ${full || (tank && count(g.s.inv, 'empty_bottle')) ? '' : 'disabled'}>取出水</button><button data-act="rainout" ${left ? '' : 'disabled'}>取回空瓶</button></div><p class="note">先放好空瓶，之後收集到的水會自動裝瓶，你離家時也會繼續。</p></div>`;
      }
      else if (j) { const r = recipeById.get(j.r)!; head = `<div class="job">${item(r.out).icon} ${item(r.out).name}：排隊 ${R.jobSize(b)}/${R.jobMax(b.t)}（剩餘 ${j.left}・完成 ${j.out}）<div class="bar" style="--c:var(--accent)"><i id="jobbar"></i><span id="jobtext"></span></div><button data-act="collect" ${j.out || (isMaker(b.t) && count(b.box ?? [], r.out)) ? '' : 'disabled'}>取出成品</button></div>`; }
      const camp = b === campOf(g.s) ? `<div class="row"><button data-act="unpitch" ${j ? 'disabled' : ''}>收起營火</button></div><p class="note">${inRealm(g.s) ? '離開房間後仍會繼續煮。傳送門關閉時' : '離開地圖後仍會繼續煮。這張地圖重生時'}，營火和還沒取出的食物會一起消失。</p>` : '';
      return `<h2>${p!.title}</h2>${camp}${isNook(b.t) ? this.benchBox(b) : ''}${head}${b.t === 'garden' ? `<p class="note">${this.seedNote()}</p>${careRow(g.s, b)}` : ''}${b.t === 'assembler' ? '' : this.poolNote()}<div class="scroll">${this.lineHead(b)}${(b.t === 'assembler' ? autoList(g.s, b).map((r) => this.autoRow(b, r)) : RECIPES.filter((r) => r.at === b.t).map((r) => this.recipe(r))).join('')}</div>`;
    }
    // 沒站在工作台旁時列出全部配方，先排能動手的；站在哪一種工作台，就只列那一種能做的
    const at: Desk | undefined = isDesk(b?.t) ? b.t : p?.bench ? this.desk : undefined, tabs2 = !at || at === 'workbench', tab = (this.tab === '手工' && !at) || !tabs2 ? '全部' : this.tab;
    const list = RECIPES.filter((r) => (at ? r.at === at || (at === 'workbench' && r.at === 'hand') : quick(r)) && recipeOpen(this.g.s, r)).sort((x, y) => (at ? 0 : Number(y.at === 'hand') - Number(x.at === 'hand')) || x.lv - y.lv).filter((r) => {
      const c = item(r.out).cat;
      return tab === '全部' || (tab === '手工' ? r.at === 'hand' : tab === '其他' ? ['食物', '醫療', '彈藥'].includes(c) : c === tab);
    });
    const head = at === 'gem_bench' ? this.gemHead() : at === 'gun_bench' ? this.modHead(true) || '<p class="note">點左側的槍械，可以加裝或拆下配件。</p>' : at ? this.modHead(false) + this.bagHead() || '<p class="note">點左側的武器或背包，可以在這裡改造或強化。</p>' : '';
    // 寶石與配件清單可能很長，和配方一起捲動；放在外面時，視窗底下的項目會按不到
    const shared = p?.bench ? `<div class="tabs desks">${DESKS.map((d) => `<button data-act="desk" data-v="${d}" class="${d === at ? 'on' : ''}">${BUILDS[d].icon} ${BUILDS[d].name}</button>`).join('')}</div><p class="note">村民共用，沒有儲存格。${pooled(g.s) ? '' : '只能使用身上的材料；向倉庫管理員租用倉庫後，也能用到避難所箱櫃裡的東西。'}</p>` : '';
    return `<h2>${b ? BUILDS[b.t].name : p?.bench ? p.title : '製作'}</h2>${this.orderHead()}${shared}${b && at === 'workbench' ? this.benchBox(b) : ''}${tabs2 ? head : ''}${this.poolNote()}${at === 'gem_bench' ? fuseBar(g) : ''}${tabs2 ? `<div class="tabs">${TABS.filter((t) => at || t !== '手工').map((t) => `<button data-act="tab" data-v="${t}" class="${t === tab ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}<div class="scroll">${tabs2 ? '' : `${head}<h3>${at === 'gem_bench' ? '合成' : '製作'}</h3>`}${list.map((r) => this.recipe(r, !at && r.at !== 'hand')).join('') || '<p>這個分類沒有配方。</p>'}</div>`;
  }
  private bagTools() {
    return `<div class="bagtools"><input id="bagfind" type="search" placeholder="搜尋物品" aria-label="搜尋背包與箱子" autocomplete="off" maxlength="20"><button data-act="sortbag" title="快捷欄與鎖定的物品留在原位">整理</button>${this.g.p.zone === 'home' && this.g.s.builds.some(canTag) ? '<button data-act="dealout" title="把背包物品放進對應的箱子；快捷欄與鎖定的物品不動">分送</button>' : ''}${this.g.p.zone === 'home' ? '<button data-act="kitgo" title="照出門清單從箱子補齊，多的收回去">補貨</button><button data-act="kitset" class="mini" title="出門清單" aria-label="設定出門清單">⚙️</button>' : ''}<div>${Object.keys(BAG_TABS).map((t) => `<button data-act="bagtab" data-v="${t}" class="${t === this.bagTab ? 'on' : ''}" aria-pressed="${t === this.bagTab}">${t}</button>`).join('')}</div><small id="bagn"></small></div>`;
  }
  private slotHtml(i: number) {
    const g = this.g, m = MACHINES[i], have = stock(g.s, 'token'), last = this.lastSpin;
    const pc = (n: number) => `${+(n * 100).toFixed(1)}%`, tiers = Object.keys(WINS) as Tier[], kind = last?.kind, none = 1 - m.back - tiers.reduce((a, k) => a + m.odds[k], 0);
    const text = this.roll ? '轉動中…' : !last ? '三個圖案相同就中獎' : kind === 'none' ? '沒中，再接再厲' : `${kind === 'back' ? '小獎：' : `${WINS[kind as Tier].name}！`}${item(last.id!).name} ×${last.n}`;
    return `<h2>${m.name}<small class="purse">${m.theme}</small></h2><div class="reels ${last && !this.roll ? last.kind : ''}">${this.faces(m).map((f) => `<b>${f}</b>`).join('')}</div><p class="spinmsg" role="status">${text}</p>
      <button class="main spin" data-act="spin" ${this.roll || have < m.bet ? 'disabled' : ''}>投入 ${m.bet} 金幣（持有 ${have}）</button>
      <div class="scroll odds">${tiers.map((k) => `<div class="${k}"><b>${WINS[k].icon} ${WINS[k].name} ${pc(m.odds[k])}</b>${m.pool[k].map(([id, n]) => `<span title="${item(id).desc ?? ''}">${item(id).icon} ${item(id).name}${n > 1 ? `×${n}` : ''}</span>`).join('')}</div>`).join('')}<div><b>🪙 小獎 ${pc(m.back)}</b><span>金幣 ×${m.tokens}</span></div><div><b>沒中 ${pc(none)}</b></div></div>`;
  }
  /** 三個轉輪目前的圖案：直接用這台機器的獎品 */
  private faces(m: Machine): string[] {
    const all = [...m.pool.legend, ...m.pool.jackpot, ...m.pool.rare].map(([id]) => item(id).icon), at = (i: number) => all[i % all.length];
    if (this.roll) return [0, 1, 2].map((i) => at(this.roll!.tick + i * 5));
    const r = this.lastSpin;
    return !r ? ['👑', '💎', '⭐'] : r.kind === 'none' ? ['💀', at(0), at(m.pool.legend.length)] : Array<string>(3).fill(item(r.id!).icon);
  }
  private endSpin() {
    const r = this.roll?.r;
    if (!r) return;
    this.roll = null; this.lastSpin = r;
    const big = r.kind === 'jackpot' || r.kind === 'legend';
    if (big) count1(this.g.s, 'jackpot');
    if (r.id) { if (canAffix(r.id)) this.g.giveRare(undefined, r.id); else this.g.give(r.id, r.n); if (big) { sfx.jackpot(); if (r.kind === 'legend') this.g.powers.wave('#ffd23a', 4, this.g.p.x, this.g.p.z); this.toast(`${WINS[r.kind as Tier].name}！獲得${item(r.id).name}${r.n > 1 ? ` ×${r.n}` : ''}`, 'good'); } else sfx.craft(); }
    this.stale = true; this.save();
  }
  private render() {
    const g = this.g, w = $('window');
    const main = g.handItem, ammo = main && item(main.id).weapon?.ammo;
    $('hotbar').innerHTML = `<div class="held">${this.equipSlot(LEFT)}<small>左手</small></div><div class="held gap">${this.equipSlot(RIGHT)}<small>${ammo ? `${count(g.s.inv, ammo)} 發` : '右手'}</small></div>${g.s.inv.slice(0, HOTBAR).map((s, i) => this.slot(s, 'inv', i)).join('')}`;
    const again = !w.hidden; // 視窗原本就開著，不是剛打開
    w.classList.toggle('gaming', !!(g.panel?.casino || g.panel?.poker)); w.classList.toggle('study', g.panel?.lot === 'library' || g.panel?.title === '測驗結果' || !!g.panel?.quest || !!g.panel?.bond || (g.panel?.shop === 'store' && isWan(g.s)) || this.bondOn); w.hidden = !this.open; document.body.classList.toggle('winopen', this.open);
    if (this.open) {
      const top = w.querySelector('.right .scroll')?.scrollTop ?? 0, side = w.querySelector('.right')?.scrollTop ?? 0, was = document.activeElement?.id === 'bagfind' ? document.activeElement as HTMLInputElement : null, caret = was?.selectionStart ?? 0;
      // 重畫會換掉所有元素，先記下各區的捲動位置
      const kept = ['.left', '.hero', '.left > .info'].map((q) => [q, w.querySelector(q)?.scrollTop ?? 0] as const), page = w.scrollTop;
      const used = g.s.inv.filter(Boolean).length, craft = !g.panel, fold = craft && craftShut(), slim = craft && !fold && narrow(), page2 = slim ? (g.s.guide === undefined ? bagSide : 'craft') : null, hero = craft && !(narrow() && fold) && page2 !== 'craft';
      const tabs = slim ? `<div class="tabs bagside">${([['hero', '角色'], ['craft', '製作']] as const).map(([k, n]) => `<button data-act="bagside" data-v="${k}" class="${page2 === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : '';
      const body = hero ? `<section class="hero">${tabs}${heroHtml(g, (i) => this.equipSlot(i), this.setsRow())}</section>` : '';
      w.classList.toggle('folded', fold); w.classList.toggle('withhero', hero);
      w.innerHTML = `<div class="left"><h2>背包 ${used}/${capacity(g.s)}</h2>${hero ? '' : `<div class="equip">${EQUIP_VIEW.map((i) => this.equipSlot(i)).join('')}<span title="減少受到的傷害">防護 ${Math.round(R.armorOf(g.s.equip) * 10) / 10}<i>・</i><br>減傷 ${Math.round(R.guardAll(g.s) * 100)}%<i>・</i><br>保暖 ${W.warmth(g.s.equip)}/${W.WARM_FULL}<br><button data-act="outfit" class="mini">外觀染色</button></span></div>${this.setsRow()}${setLines(g)}`}${this.bagTools()}<div class="grid ${g.s.inv.length > 35 ? 'big huge' : g.s.inv.length > 25 ? 'big' : ''}">${g.s.inv.map((s, i) => this.slot(s, 'inv', i)).join('')}</div><div class="info ${this.sel ? '' : 'idle'}">${hint(this.info())}</div></div>${body}${page2 === 'hero' ? '' : `<div class="right">${tabs}${fold ? '<button data-act="craftfold" class="foldbtn" aria-expanded="false">◂ 製作</button>' : hint(craft ? this.right().replace('<h2>製作</h2>', '<h2 class="foldhead">製作<button data-act="craftfold" class="mini" aria-expanded="true">收合 ▸</button></h2>') : this.right())}<div class="row" style="margin-top:12px;justify-content:flex-end"><button data-act="close">關閉${fold ? '' : '（Esc）'}</button></div></div>`}`;
      const sc = w.querySelector('.right .scroll');
      const box3 = w.querySelector<HTMLElement>('#hero3d'); if (box3) drawHero(g, box3);
      if (sc) sc.scrollTop = top;
      const rt = w.querySelector('.right'); if (rt) rt.scrollTop = side;
      const box = $<HTMLInputElement>('bagfind'); box.value = this.find;
      if (was) { box.focus({ preventScroll: true }); box.setSelectionRange(caret, caret); }
      this.dim();
      for (const [q, y] of kept) { const el = w.querySelector(q); if (el && y && again) el.scrollTop = y; }
      w.scrollTop = again ? page : 0;
    }
    this.renderBuildbar();
  }
  private renderBuildbar() {
    const g = this.g, t = g.buildTool, el = $('buildbar');
    el.hidden = !t;
    if (!t) return;
    const btn = (id: string, icon: string, name: string, locked = false) => `<button data-b="${id}" class="${id === t ? 'on' : ''} ${locked ? 'locked' : ''}"><b>${icon}</b>${name}</button>`;
    const note = t === 'upgrade' ? '點選建築：受損時修補，完好時升級（儲物箱擴充容量、地板鋪成石造）。牆與門有三級：木 → 石 → 鐵' + `<br>石造：牆 ${this.cost(BUILDS.wall.upgrade!)}　門 ${this.cost(BUILDS.door.upgrade!)}<br>鐵造${g.p.level < R.STEEL_LV ? `<span class="no">（等級 ${R.STEEL_LV} 解鎖）</span>` : ''}：牆 ${this.cost(BUILDS.wall.steel!)}　門 ${this.cost(BUILDS.door.steel!)}` : t === 'demolish' ? '點選建築拆除，退回一半材料' : t === 'paint' ? '選顏色，再點選家具、牆、門或地板換色（免費）'
      : t === 'move' ? (g.moving ? `正在移動：${BUILDS[g.moving.t].icon} ${BUILDS[g.moving.t].name}。選擇新位置` : '點選牆、門、床、家具或設施，再點新位置（免費，箱內物品與進度會保留）')
      : `${BUILDS[t].desc}${g.p.level < BUILDS[t].lv ? `<span class="no">（等級 ${BUILDS[t].lv} 解鎖）</span>` : ''}<br>需要：${this.cost(R.buildCost(g.s, t))}`;
const groups = (['結構', '設施', '家具'] as const).map((k) => `<div class="group"><h3>${k}</h3><div class="list">${(Object.keys(BUILDS) as BuildType[]).filter((b) => BUILDS[b].group === k).map((b) => btn(b, BUILDS[b].icon, BUILDS[b].name, g.p.level < BUILDS[b].lv)).join('')}</div></div>`).join('');
    const at = el.querySelector('.groups')?.scrollLeft ?? 0, cat = el.querySelector('.paints')?.scrollLeft ?? 0;
    const sw = (v: string, name: string, c: string) => { const on = v === String(g.buildColor ?? ''); return `<button data-color="${v}" class="${on ? 'on' : ''} ${v ? '' : 'raw'}" style="--c:${c}" title="${name}" aria-label="${name}" aria-pressed="${on}">${v ? '' : '原'}</button>`; };
    const paints = t === 'paint' || (t !== 'upgrade' && t !== 'demolish' && t !== 'move' && canPaint(t)) ? `<p class="hue">顏色：${g.buildColor === null ? '原色' : COLORS[g.buildColor][0]}</p><div class="paints">${sw('', '原色', '#4a4238')}${COLORS.map(([n, c], i) => sw(String(i), n, c)).join('')}</div>` : '';
    const reach = t === 'paint' ? `<div class="reach"><span>範圍</span>${(Object.keys(REACHES) as Reach[]).map((r) => `<button data-reach="${r}" class="${r === g.reach ? 'on' : ''}" aria-pressed="${r === g.reach}">${REACHES[r]}</button>`).join('')}</div>` : '';
    const hurt = t === 'upgrade' ? R.damaged(g.s) : [], need = hurt.reduce<Record<string, number>>((a, b) => { for (const [id, n] of Object.entries(R.fixCost(b))) a[id] = (a[id] ?? 0) + n; return a; }, {});
    const fix = t === 'upgrade' ? `<div class="reach"><button data-fixall="1" ${hurt.length ? '' : 'disabled'}>🔧 全部修補${hurt.length ? `（${hurt.length} 處）` : ''}</button>${hurt.length ? `<span>${this.cost(need)}</span>` : '<span>目前沒有受損的建築</span>'}</div>` : '';
    el.innerHTML = `<div class="groups"><div class="group"><h3>工具</h3><div class="list">${btn('move', '✋', '移動')}${btn('demolish', '❌', '拆除')}${btn('upgrade', '🔨', '升級修補')}${btn('paint', '🎨', '配色')}<button data-plans="1"><b>📐</b>藍圖</button><button data-rooms="1"><b>🏠</b>套組</button></div></div>${groups}</div><div class="note"><p>${note}</p>${fix}${reach}${paints}<p class="tip">${touch.on ? t === 'paint' ? '點要換色的東西，再點「執行」' : t === 'move' ? g.moving ? '點新位置，再點「執行」；換工具可取消' : '點要移動的東西，再點「執行」' : '點地面選位置，再點「執行」' : t === 'paint' ? '左鍵換色・B 或右鍵結束' : t === 'move' ? g.moving ? '左鍵放下・R 旋轉家具・B 或右鍵取消' : '左鍵拿起・B 或右鍵結束' : '左鍵放置・R 旋轉家具・B 或右鍵結束'}</p></div>`;
    el.querySelector('.groups')!.scrollLeft = at; const pr = el.querySelector('.paints'); if (pr) pr.scrollLeft = cat;
  }
  frame(dt: number) {
    const g = this.g, p = g.p;
    // 正在捲動時先不重畫，否則手指捲到一半會被打斷
    if (this.stale && !this.drag && !this.hold && !this.typing && performance.now() - this.scrolled > 200) { this.stale = false; this.render(); }
    this.casino.frame();
    if (this.roll) {
      const now = performance.now(), k = Math.floor(now / 90);
      if (now >= this.roll.end) { sfx.stop(); this.endSpin(); }
      else if (k !== this.roll.tick) { this.roll.tick = k; sfx.reel(); const f = this.faces(MACHINES[g.panel?.slot ?? this.casino.machine]); document.querySelectorAll('.reels b').forEach((el, i) => { el.innerHTML = f[i]; }); }
    }
    const prog = document.getElementById('prog');
    if (prog && g.orders.length) {
      const all = g.orders.reduce((a, o) => a + o.n * g.craftTime(o.r), 0) - g.craftTime(g.orders[0].r) + g.craftT;
      prog.style.width = `${(1 - g.craftT / g.craftTime(g.orders[0].r)) * 100}%`;
      document.getElementById('progtext')!.textContent = `全部約 ${Math.ceil(all)} 秒`;
    }
    const j = g.panel?.build?.job, jb = document.getElementById('jobbar');
    if (jb && j) {
      const run = j.r === 'rain' ? j.out < R.RAIN_CAP : j.left > 0, pg = R.jobProgress(g.panel!.build!, g.s.time), f = run ? pg.f : 0;
      jb.style.width = `${f * 100}%`;
      const jt = document.getElementById('jobtext');
      if (jt) jt.textContent = run ? `下一個約 ${Math.ceil(pg.next / R.MINUTES_PER_SEC)} 秒${j.left > 1 ? `・全部約 ${Math.ceil(pg.all / R.MINUTES_PER_SEC)} 秒` : ''}` : j.r === 'rain' ? '桶子滿了，放入空瓶才會繼續收集' : '已完成';
    }
    if ((this.hudT -= dt) > 0) return;
    this.hudT = 0.12;
    if (g.panel?.inn && innLock(g.s) !== this.innWhy) this.stale = true;
    if (g.panel?.shop && shopOpen(g.panel.shop, g.s.time) !== this.shopOpen) this.stale = true;
    const mhp = R.maxHp(g.s), need = R.xpNeed(p.level);
    const bar = (l: string, v: number, m: number, c: string, warn = true) => `<div class="bar ${warn && v / m < 0.25 ? 'low' : ''}" style="--c:${c}"><i style="width:${v / m * 100}%"></i><span><b>${l}</b>${Math.ceil(v)}${warn ? '' : ` / ${m}`}</span></div>`;
    const title = titleOf(g.s);
    const tl = g.s.talent.has;
    $('vitals').innerHTML = (title || tl ? `<small class="title">${tl ? `<b class="g${tl.g}">${tl.g}</b> ${TALENTS[tl.id].name}` : ''}${title ? `「${title}」` : ''}</small>` : '') + bar('生命', p.hp, mhp, '#b8443a') + bar('體力', g.stamina, R.maxStamina(g.s), '#c9a53a', false) + bar('食物', p.food, R.maxFood(g.s), '#b57f35') + bar('水分', p.water, R.maxFood(g.s), '#3f86ab') + (W.seasonOf(g.s.time).cold || W.warmOf(g.s) < 99 ? bar('體溫', W.warmOf(g.s), 100, '#c9743a') : '') + bar(`等級 ${p.level}`, p.xp, need, '#6d8f4e', false) + (g.pet ? `<div class="bar" style="--c:#a5744a"><i style="width:${g.pet.hpRatio * 100}%"></i><span><b>${EV.petDef(g.s.pet!).name}</b>${g.s.pet!.food < 20 ? '肚子餓' : `等級 ${g.s.pet!.level}`}</span></div>` : '') + (g.sneak ? `<b class="sneak">潛行中・${g.enemies.some((e) => e.mode !== 'idle' && Math.hypot(e.x - p.x, e.z - p.z) < 14) ? '已被發現' : '未被發現'}</b>` : '') + this.boons();
    $('vitals').innerHTML += g.charms.chip + woundChips(g.s);
    const vit = $('vitals'), rows = `${vit.childElementCount}:${innerWidth}:${document.body.classList.contains('touch')}`; // 數值列數會變，地點與動態要接在它下方
    if (vit.dataset.rows !== rows) { vit.dataset.rows = rows; document.body.style.setProperty('--vh', `${vit.offsetHeight}px`); }
    $('clock').innerHTML = `<b>${g.place}</b>第 ${R.dayOf(g.s.time)} 天 ${R.clock(g.s.time)}${R.isNight(g.s.time) ? '・夜晚' : ''}${this.sky()}${this.moon()}${this.news()}`;
    $('goal').innerHTML = g.s.goal < R.GOALS.length ? `<small>目標 ${g.s.goal + 1}/${R.GOALS.length}</small>${R.GOALS[g.s.goal].text}` : '<small>目標全數完成</small>繼續活下去';
    const step = nextStep(g.s, g.clue && { x: g.clue.x - g.p.x, z: g.clue.z - g.p.z }); if (step) $('goal').innerHTML += `<div class="way">📍 ${step.text}</div>`;
    const ch = chapterOf(g.s), ready = plotReady(g.s);
    $('goal').innerHTML += `<div class="quests plothud"><small>${ch ? `主線・${PLOTS[g.s.plot!.id].name}` : '主線劇情'}（L）</small>${!ch ? g.s.plot ? '已結束・可選新主線' : '尚未選擇' : ready ? '<div class="ok">目標完成，按 L 推進劇情</div>' : `<div>${ch.name}</div>${ch.goals.map((x, i) => { const t = goalText(g.s, x, i); return `<div class="${t.ok ? 'ok' : ''}">${t.text}${t.ok ? ' ✓' : ''}</div>`; }).join('')}`}</div>`;
    const rule = ruleOf(g.s), busy = !!rule || !!g.s.mode; if (rule) $('goal').innerHTML = `<small>${g.rush ? `${g.rush.i >= RUSH_BOSSES.length ? '無限挑戰' : '首領連戰'}・已打倒 ${g.rush.i} 隻・${Math.floor(g.trial.sec / 60)}:${String(Math.floor(g.trial.sec % 60)).padStart(2, '0')}` : `每週挑戰・最深第 ${g.s.maze.best} 層`}</small>${rule.icon} ${rule.name}<div class="quests">${rule.text}</div>`; if (rule && g.race?.rival) { const el = document.createElement('div'); el.className = 'rivalhud'; el.textContent = `👻 ${g.race.rival.name}：${g.race.text}`; $('goal').append(el); }
    if (inRealm(g.s)) $('goal').innerHTML = realmHud(g.s, g.roomLeft);
    if (g.extraHud) $('goal').innerHTML = g.extraHud;
    if (g.raidBoss) { const left = Math.max(0, RAID_SEC - g.trial.sec); $('goal').innerHTML = `<small>世界首領</small>剩餘 ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}<div class="quests">本場傷害 ${g.raidHit.dmg.toLocaleString()}${g.raidStage ? `<br><b class="no">狂暴 ${g.raidStage} 級</b>` : ''}</div>`; }
    const trk = this.open || g.buildTool || busy || g.raidBoss || inRealm(g.s) ? '' : hint(trackHtml(g.s)), box = $('track');
    const mark = trk + innerWidth; // 轉向時高度會變
    if (box.dataset.h !== mark) { box.dataset.h = mark; box.innerHTML = trk; box.hidden = !trk; document.body.style.setProperty('--tk', `${box.offsetHeight}px`); }
    const pts = skillPoints(g.s);
    $('skillbtn').hidden = this.open || !!g.buildTool;
    const gain = uniqueReady(g.s);
    $('skillbtn').textContent = gain ? '👑 技能（K）：可領悟' : pts ? `⭐ 技能（K）：${pts} 點可用` : '⭐ 技能（K）';
    $('skillbtn').classList.toggle('main', gain || pts > 0);
    $('talentbtn').hidden = this.open || !!g.buildTool || !!g.s.talent.has || busy;
    const ups = Math.max(0, treeLeft(g.s));
    $('jobbtn').hidden = this.open || !!g.buildTool || p.level < JOB_LV || (!!g.s.job && !ups);
    $('jobbtn').textContent = g.s.job ? `🎖️ 職業樹（K）：${ups} 點可用` : '⚔️ 選擇職業（G）';
    this.powerbar(); squadBar(this.g, $('squad'), this.open || !!g.buildTool);
    const prize = prizeCount(g.s);
    $('codexbtn').hidden = this.open || !!g.buildTool || busy;
    $('codexbtn').textContent = prize ? `🏆 成就（J）：${prize} 個可領獎` : '🏆 成就與圖鑑（J）';
    $('codexbtn').classList.toggle('main', prize > 0);
    const bed = this.open || g.buildTool || this.jobOpen ? null : bedNear(g), bt0 = bed ? `🛏️ 指定床位（${bedOwner(g.s, bed) ?? '公用床'}）` : ''; $('bedbtn').hidden = !bed; if ($('bedbtn').textContent !== bt0) $('bedbtn').textContent = bt0;
    $('autobtn').hidden = this.open || !!g.buildTool;
    const at = g.auto.on ? '⛏️ 自動採集中…（Q 停止）' : `⛏️ 自動採集（Q）${g.s.gather ? `：${g.s.gather.map((k) => GATHER[k].icon).join('')}` : ''}`;
    if ($('autobtn').dataset.t !== at) { $('autobtn').dataset.t = at; $('autobtn').innerHTML = `${at}<i data-set title="指定要採的素材（Y）">⚙️</i>`; }
    $('autobtn').classList.toggle('main', g.auto.on);
    const camp = g.campable, fire = camp && campOf(g.s); $('buildbtn').hidden = (p.zone !== 'home' && (!camp || !!fire)) || !!g.buildTool || this.open;
    const bt = camp ? `🔥 架營火（B）：原木 ${CAMP_COST.wood}、石塊 ${CAMP_COST.stone}` : '🔨 建造與家具（B）'; if ($('buildbtn').textContent !== bt) $('buildbtn').textContent = bt;
    $('prompt').textContent = this.open || g.buildTool ? '' : hint(g.prompt());
    $('vignette').style.opacity = String(Math.max(0, 0.75 - p.hp / mhp * 1.9));
    this.bossbar();
    // 觸控的視窗會蓋住整個畫面，左上角另外顯示生命與食物
    if (touch.on && this.open) $('winbar').innerHTML = bar('生命', p.hp, mhp, '#b8443a') + bar('食物', p.food, R.maxFood(g.s), '#b57f35') + woundChips(g.s);
    $('aim').textContent = hint(`◎ 瞄準：${PART_NAME[g.part]}（H）`); $('aim').hidden = this.open || !!g.buildTool; $('aim').classList.toggle('on', g.part !== 'body');
    this.minimap();
    this.alerts = { skill: pts > 0 || uniqueReady(g.s), talent: !g.s.talent.has && !rule, job: p.level >= JOB_LV && (!g.s.job || ups > 0), plot: ready, prize: prize > 0 && !rule };
    if (touch.on && $('goal').innerHTML !== hint($('goal').innerHTML)) $('goal').innerHTML = hint($('goal').innerHTML);
    padFrame(g, Object.values(this.alerts).some(Boolean));
  }
  /** 畫面中央的登場字幕，幾秒後自動消失 */
  banner(top: string, name: string, sub: string, color: string) {
    document.getElementById('banner')?.remove(); const o = document.createElement('div'); o.id = 'banner'; o.setAttribute('role', 'status'); o.style.setProperty('--c', color);
    o.innerHTML = `<small>${top}</small><b>${name}</b><i>${sub}</i>`; document.body.append(o); setTimeout(() => o.remove(), 4200);
  }
  /** 交戰中的首領血條 */
  private bossbar() {
    const g = this.g, e = g.enemies.find((x) => (isBoss(x.t) || bountyIndex(x.id) >= 0) && x.id !== 'pit' && x.mode !== 'idle' && Math.hypot(x.x - g.p.x, x.z - g.p.z) < 32), el = $('boss');
    el.hidden = !e;
    const d = g.dummies.live, dl = $('dps'); dl.hidden = !d || !!e; if (d) dl.innerHTML = `<small>${d.icon} ${d.name}</small><b>${d.dps.toFixed(1)}</b><small>每秒傷害・最高 ${d.top}・${d.hits} 擊</small>`;
    if (g.den.on) { dl.hidden = false; dl.innerHTML = `<small>怪物屋</small><b>${g.den.left ? `剩 ${g.den.left}` : '來襲中'}</b>`; }
    if (e) el.innerHTML = `<b>${e === g.raidBoss ? `${bossOf(g.s.week!).name}・${Math.ceil(e.hp).toLocaleString()}` : `${e.phase ? `${e.wake ? WAKES[e.wake].name : PHASES[e.t]!.pre}・` : ''}${e.title ?? foeName(e.t)}`}</b>${weakKnown(g.s, e.t) ? `<span title="弱點">弱點 ${weakIcons(e.t)}</span>` : ''}${e.open ? '<span>破綻！</span>' : ''}${e.t === 'ringmaster' ? `<span>${MASKS[e.form].icon} ${MASKS[e.form].name}</span>` : ''}${isBoss(e.t) && SPOILS[e.t] ? `<span class="limbs">${(['head', 'arm', 'leg'] as const).map((k) => { const no = k === 'head' ? e.hurt.noHead : k === 'arm' ? e.hurt.noArm : e.hurt.noLeg, n = Math.min(1, (e.hurt[k] ?? 0) / e.max / (k === 'head' ? LIMB.head : LIMB.at.big)); return `<i class="${no ? 'no' : ''} ${g.part === k ? 'aim' : ''}" style="--n:${Math.round(n * 100)}%">${SPOILS[e.t]![k][0]}</i>`; }).join('')}</span>` : `${e.hurt.noArm ? '<span>斷臂</span>' : ''}${e.hurt.noLeg ? '<span>斷腿</span>' : ''}`}${duo(e.hp / e.max, e.rage === undefined && e !== g.raidBoss && isBoss(e.t) && !!PHASES[e.t] ? PHASES[e.t]!.color : '')}`;
  }
  /** 季節與天氣 */
  private sky() {
    const g = this.g, t = g.s.time, snow = g.p.zone === 'snowcamp', se = W.seasonOf(t), w = W.WEATHERS[g.s.mode ? g.weather : snow ? W.weatherIn('snowcamp', t) : W.weatherAt(t)], wd = WORLDS[worldOf(g.s)], tag = g.s.plot ? `<span style="color:${wd.color}">${wd.icon} ${wd.name}</span>・` : '';
    return `<div class="sky">${tag}${snow ? '❄️ 雪嶺終年寒冬' : `${se.icon} ${se.name}季・剩 ${W.seasonLeft(t)} 天`}・${W.outdoor(g.p.zone) ? `${w.icon} ${w.name}` : '不受天氣影響'}</div>`;
  }
  /** 快捷欄右側的職業技能與冷卻 */
  private powerbar() {
    const g = this.g, el = $('powers'), list = g.powers.list;
    el.hidden = !list.length || !!g.buildTool || this.open;
    const ch = $('chain'), c = g.chainNow; ch.hidden = !c || this.open; if (c) { const t = `${c.name}:${c.n}/${c.of}`; if (ch.dataset.k !== t) { ch.dataset.k = t; ch.classList.toggle('fin', c.n >= c.of); ch.innerHTML = `<small>${c.n >= c.of ? `${c.name}！` : c.name}</small>${Array.from({ length: c.of }, (_, i) => `<i class="${i < c.n ? 'on' : ''}"></i>`).join('')}`; } }
    const key = `${g.s.job ?? ''}:${g.s.branch ?? ''}`;
    if (el.dataset.job !== key) {
      el.dataset.job = key;
      el.innerHTML = list.map((id, i) => `<button data-p="${i}" title="${POWERS[id].name}"><kbd>${'ZXV'[i]}</kbd><b>${POWERS[id].icon}</b><small>${POWERS[id].name}</small><i></i><em></em></button>`).join('');
      el.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => { const i = Number(b.dataset.p); b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); if (!this.g.paused) this.g.powers.press(i); }; b.onpointerup = b.onpointercancel = () => this.g.powers.release(); b.onclick = (e) => { if (!e.detail && !this.g.paused) this.g.powers.cast(i); }; });
    }
    const lg = g.powers.legion, od = $('order'); od.hidden = !lg.units.length || !!g.buildTool || this.open;
    if (!od.hidden) { const o = ORDERS[lg.order], t = `${o.icon} ${o.name}`; if (od.dataset.k !== t) { od.dataset.k = t; od.title = o.text; od.innerHTML = `<kbd>'</kbd>${t}`; } od.onclick ??= (e) => { if (e.detail && !document.body.classList.contains('touch') && !this.g.paused) this.g.powers.legion.cycle(); }; }
    list.forEach((id, i) => {
      const swap = id === 'arise' && lg.shades.length > 0 && !g.exam.on, b = el.children[i], cd = swap ? lg.swapCd : g.powers.cd[i], top = swap ? SWAP.cd : coolOf(g.s, id);
      if (id === 'arise') { const n = swap ? '影子換位' : POWERS.arise.name, f = b.querySelector('small')!; if (f.textContent !== n) { f.textContent = n; b.querySelector('b')!.textContent = swap ? '🔄' : POWERS.arise.icon; (b as HTMLElement).title = swap ? '影子換位；長按重新召喚' : n; } b.classList.toggle('again', swap && g.powers.cd[i] <= 0); (b as HTMLElement).dataset.left = swap && g.powers.cd[i] > 0 ? `${Math.ceil(g.powers.cd[i])}` : ''; }
      b.querySelector('i')!.style.height = `${Math.min(100, cd / top * 100)}%`; b.querySelector('em')!.textContent = cd > 0 ? `${Math.ceil(cd)}` : '';
      if (id === 'orbs') { const q = ELEM[g.powers.elem], f = b.querySelector('b')!; if (f.textContent !== q.icon) { f.textContent = q.icon; (b as HTMLElement).title = `${POWERS.orbs.name}・下一發：${q.name}`; } }
      b.classList.toggle('surge', g.powers.over);
      b.classList.toggle('on', (id === 'nova' && g.powers.barrier > 0) || (id === 'roar' || id === 'whirl' || id === 'bastion' || id === 'rescue') && g.powers[id] > 0 || ((id === 'siphon' || id === 'breath' || id === 'flurry' || id === 'myriad' || id === 'ascend') && g.powers[id] > 0) || (id === 'vanish' && g.powers.hidden > 0));
    });
  }
  /** 左上角：這趟迷宮已取得的祝福 */
  private boons() {
    const s = this.g.s, own = Object.entries(s.maze.run?.boons ?? {}) as [BoonId, number][];
    if (inRealm(this.g.s)) return luckTag(this.g.s);
    return own.length ? `<div class="boonbar">${own.map(([id, n]) => `<span class="${id === 'phoenix' && s.maze.run!.used ? 'used' : ''}">${BOONS[id].icon}${BOONS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('')}</div>` : '';
  }
  /** 畫面上方的屍潮與商人動態 */
  /** 血月預告：當天與前一天才顯示 */
  private moon() {
    const s = this.g.s; if (s.week !== undefined || s.mode || s.visit || s.arena || s.rush) return '';
    const n = bloodIn(s.time); return isBlood(s.time) ? `<div class="alarm" style="background:#7a1018ee">🩸 血月之夜・${s.player.zone === 'home' && hordeNight(s) ? '今晚有屍潮，避難所不受影響' : `敵人變強、掉落 ×${BLOOD.drop}`}</div>` : n <= 1 ? `<div class="festbar" style="color:#ff8a80">🩸 血月：${n ? '明晚' : '今晚'} 20:00</div>` : '';
  }
  private news() {
    const s = this.g.s, h = s.horde, d = h.next - R.dayOf(s.time), sg = this.g.siege;
    if (sg) return `<div class="alarm">${sg.raid ? '支援村莊' : '村莊防衛'} 第 ${sg.wave + 1}/${sg.waves} 波・${sg.rest ? `${sg.rest} 秒後來襲` : `剩餘 ${sg.left}`}・評分 ${sg.grade}</div><div class="parts">${[sg.gate, ...sg.houses].map((x) => `<span class="${x.hp <= 0 ? 'down' : x.hp < x.max / 2 ? 'low' : ''}">${x.name}<i style="width:${x.hp / x.max * 100}%"></i></span>`).join('')}</div>`;
    if (this.g.show || this.g.duel) return pitBar(this.g);
    if (h.wave) return `<div class="alarm">${h.w ? `${REALMS[h.w].icon} ${REALMS[h.w].name}來襲` : '屍潮'} 第 ${h.wave}/${EV.HORDE_WAVES} 波・剩餘 ${h.left}</div>`;
    const raid = raidNow(s), warn = raid ? `<div class="alarm" data-go="village">🚨 河谷村遇襲・剩 ${Math.floor(raid.left / 60)} 小時 ${raid.left % 60} 分（路程 ${ZONES.village.travel.minutes} 分）</div>` : '';
    const ev = eventNow(s), left = ev ? Math.max(0, Math.floor(ev.until - s.time)) : 0;
    const hap = ev ? `<div class="alarm event" ${ev.z === this.g.p.zone ? '' : `data-go="${ev.z}"`}>${EVENTS[ev.k].icon} ${EVENTS[ev.k].name}・${ZONES[ev.z].name.replace(/ (1F|B1)$/, '')}${ev.z === this.g.p.zone ? '' : `・剩 ${Math.floor(left / 60)} 小時 ${left % 60} 分`}</div>` : '';
    const urg = urgentNow(s), ul = urg ? Math.max(0, Math.floor(urg.until - s.time)) : 0, hot = urg ? `<div class="alarm" ${urg.z === this.g.p.zone ? '' : `data-go="${urg.z}"`}>${URGENTS[urg.k].icon} 緊急委託・${ZONES[urg.z].name.replace(/ (1F|B1)$/, '')}${urg.z === this.g.p.zone ? '' : `・剩 ${Math.floor(ul / 60)} 小時 ${ul % 60} 分`}</div>` : '';
    const k = EV.traderIn(s.time), v = EV.gamblerIn(s.time);
    const fd = festOf(s), fest = fd ? `<div class="festbar" ${hallOpen(s) ? 'data-go="festhall"' : ''} style="color:${fd.color}">${fd.icon} ${fd.name}活動・剩 ${s.fest!.to - dayKey(Date.now()) + 1} 天${giftReady(s, Date.now()) ? '・今日禮物未領' : ''}</div>` : '';
    const gts = s.week === undefined ? gatesOpen(s) : [], short = (z: ZoneId) => ZONES[z].name.replace(/ (1F|B1)$/, ''), here = (x: typeof gts[number]) => inRealm(s) && x === s.realm!.now;
    const rift = !gts.length ? '' : gts.length === 1 ? `<div class="alarm event" ${here(gts[0]) ? '' : `data-go="${gts[0].z}"`} style="background:#1d1a2be8;color:${REALM_GRADES[gts[0].g].color}">🌀 ${gts[0].g} 級傳送門・${here(gts[0]) ? `入口在${short(gts[0].z)}，暫停倒數` : `${short(gts[0].z)}・剩 ${leftText(gts[0].until - s.time)}`}</div>`
      : `<div class="alarm event rifts">${gts.slice().sort((a, b) => a.id - b.id).map((x) => `<span ${here(x) ? '' : `data-go="${x.z}"`} style="color:${REALM_GRADES[x.g].color}">🌀 ${x.g}・${short(x.z)}<small>${here(x) ? '暫停倒數' : leftText(x.until - s.time)}</small></span>`).join('')}</div>`;
    const ml = mealNow(s), meal = ml ? `<div class="festbar" style="color:#ffd08a">${item(ml.id).icon} ${ml.text}${ml.plus ? `（配菜 +${Math.round(ml.plus * 100)}%）` : ''}・剩 ${Math.ceil((ml.until - s.time) / 6) / 10} 小時</div>` : '';
    const bl = blessNow(s), holy = bl ? `<div class="festbar holy" title="${bl.text}" style="color:${bl.color}">${bl.icon} ${bl.name}・${bl.grade}・剩 ${Math.ceil((bl.until - s.time) / 6) / 10} 小時</div>` : '';
    const dm = dreamOf(s), dream = meal + holy + (dm ? `<div class="festbar" style="color:#c9b8ff">${dm.icon} 夢境：${dm.effect}</div>` : '');
    const wn = s.week === undefined ? warning(s) : null, bare = wn?.on && exposed(s, this.g.indoors), wx = !wn ? '' : `<div class="alarm" ${wn.on && !bare ? 'style="background:#2f4a3add"' : wn.on ? '' : 'style="background:#5a4a22dd"'} title="${wn.text}">${W.EXTREMES[wn.k].icon} ${wn.on ? `${W.EXTREMES[wn.k].name}・${bare ? '你暴露在戶外！' : '目前安全'}・剩 ${span(W.nextExtreme(s.time)!.end - s.time)}` : `${span(wn.at - s.time)}後有${W.EXTREMES[wn.k].name}`}</div>`;
    const st = this.g.storm, storm = st ? `<div class="alarm" ${st.on ? '' : 'style="background:#22455cdd"'}>🌩️ ${st.on ? `暴風雨中・還有 ${span(st.left)}` : `暴風雨 ${span(st.left)}後來襲`}</div>` : '';
    if (s.mode) return wx; // 模式裡不會有屍潮與商人
    return `${warn}${hot}${wx}${storm}${rift}${hap}${fest}${dream}<div class="news"><span class="${d <= 0 ? 'soon' : ''}">屍潮：${d <= 0 ? '今晚 21:00' : `${d} 天後`}</span>・<span>行動商人：${EV.traderHere(s.time) ? '在避難所' : k ? `${k} 天後` : '今天 9:00'}</span>・<span>旅行商人：${EV.gamblerHere(s.time) ? '在避難所' : v ? `${v} 天後` : '今天 9:00'}</span>${tripNews(s)}</div>`;
  }
  /** 小地圖上「北」的位置，貼著邊框 */
  private north(r: number): [number, number] { const a = this.g.view.yaw, f = (v: number) => Math.max(-r, Math.min(r, v * r * 1.42)); return [75 + f(Math.sin(a)), 75 - f(Math.cos(a))]; }
  /** 新畫面的小地圖：羊皮紙底，方向與斜角鏡頭一致 */
  private artMap(c: CanvasRenderingContext2D, dot: (x: number, z: number, r: number, col: string) => void, k: number) {
    const g = this.g;
    c.save(); c.fillStyle = '#b79a6b'; c.fillRect(0, 0, 150, 150); c.strokeStyle = '#6b4f2e'; c.lineWidth = 5; c.strokeRect(0, 0, 150, 150);
    c.translate(75, 75); c.rotate(g.view.yaw); c.scale(0.86, 0.86); c.translate(-75, -75);
    c.strokeStyle = '#7d623c'; c.lineWidth = 1.5; c.strokeRect(1, 1, 148, 148);
    if (g.world.pond) dot(g.world.pond.x, g.world.pond.z, g.world.pond.r * k, '#5f7f86');
    for (const n of g.world.nodes) if (VEIN[n.t]) dot(n.x, n.z, 1.6, VEIN[n.t]![0]);
    for (const b of g.s.builds) if (BUILDS[b.t].kind !== 'edge') { c.fillStyle = b.t === 'floor' ? '#8a6842' : '#4a3420'; c.fillRect(75 + b.x * 2 * k, 75 + b.z * 2 * k, 2 * k, 2 * k); }
    c.fillStyle = '#3a2818'; for (const b of g.s.builds) if (BUILDS[b.t].kind === 'edge') c.fillRect(75 + b.x * 2 * k - 0.6, 75 + b.z * 2 * k - 0.6, b.dir ? 1.4 : 2 * k, b.dir ? 2 * k : 1.4);
    for (const b of g.s.builds) if (b.t === 'bed') { const x = b.x * 2 + 1, z = b.z * 2 + 1; if (g.bedMark === b) { dot(x, z, 6, '#fff'); dot(x, z, 4.6, '#e0402c'); } else if (b.by !== undefined) dot(x, z, 1.9, '#e0709c'); }
    for (const b of g.world.boxes) dot(b.x, b.z, 2.2, '#d8782c');
    for (const b of g.s.bags) if (bagHere(g.s, b)) { if (b.prize === 1) prizeDot(c, 75 + b.x * k, 75 + b.z * k); else dot(b.x, b.z, 3, '#a03a5a'); }
    for (const e of g.enemies) if (!isDummy(e.id) && e.seen >= 0.3 && Math.hypot(e.x - g.p.x, e.z - g.p.z) < (isAnimal(e.t) ? 18 : ENEMIES[e.t].sight * 1.6)) dot(e.x, e.z, 2.8, isMeek(e.t) ? '#7a4a22' : '#c01f1a');
    if (g.pet) dot(g.pet.x, g.pet.z, 2.4, '#e0a040');
    if (g.visitor) dot(g.visitor.x, g.visitor.z, 3.4, '#2f7a3a');
    c.font = '700 13px "Microsoft JhengHei", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.lineJoin = 'round';
    for (const n of g.npcs) { dot(n.x, n.z, 3.8, '#1f5a6a'); c.save(); c.translate(75 + n.x * k, 75 + n.z * k); c.rotate(-g.view.yaw); c.strokeStyle = '#d9c090'; c.strokeText(NPC_TAG[n.k][0], 0, -10); c.fillStyle = '#3a2410'; c.fillText(NPC_TAG[n.k][0], 0, -10); c.restore(); }
    dot(g.p.x, g.p.z, 4.6, '#3a2818'); dot(g.p.x, g.p.z, 3.2, '#fff'); c.restore();
    c.fillStyle = '#3a2410'; c.font = '700 12px "Microsoft JhengHei", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('北', ...this.north(56));
  }
  /** 其他地圖沿用原本的內容，整張轉成與鏡頭相同的方向；文字保持水平並留在框內 */
  private turnMap(c: CanvasRenderingContext2D) {
    const yaw = this.g.view.yaw, k = 0.8, s = Math.sin(yaw) * k, q = Math.cos(yaw) * k;
    const flat = (draw: (t: string, x: number, y: number) => void) => (t: string, x: number, y: number) => {
      const dx = x - 75, dy = y - 75, w = c.measureText(t).width, l = c.textAlign === 'left' ? 0 : c.textAlign === 'right' ? w : w / 2;
      const px = Math.max(3 + l, Math.min(147 + l - w, 75 + dx * q - dy * s)), py = Math.max(8, Math.min(142, 75 + dx * s + dy * q));
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); draw.call(c, t, px, py); c.restore();
    };
    c.save(); c.fillStyle = '#14110e'; c.fillRect(0, 0, 150, 150); c.setTransform(q, s, -s, q, 75 - 75 * q + 75 * s, 75 - 75 * s - 75 * q);
    c.fillText = flat(CanvasRenderingContext2D.prototype.fillText); c.strokeText = flat(CanvasRenderingContext2D.prototype.strokeText);
    try { this.minimap(true); } finally { Reflect.deleteProperty(c, 'fillText'); Reflect.deleteProperty(c, 'strokeText'); c.restore();
      c.fillStyle = '#e8d8b0'; c.font = '700 12px "Microsoft JhengHei", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('北', ...this.north(61)); }
  }
  private minimap(turned = false) {
    const g = this.g, c = $<HTMLCanvasElement>('mini').getContext('2d')!, h = g.def.half, k = 75 / h;
    const dot = (x: number, z: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(75 + x * k, 75 + z * k, r, 0, 7); c.fill(); };
    if (g.cellar.below) return g.cellar.map(c);
    if (g.view.art && g.p.zone === 'home') return this.artMap(c, dot, k);
    if (g.view.yaw && !turned) return this.turnMap(c);
    c.fillStyle = g.def.ground[0]; c.fillRect(0, 0, 150, 150);
    const tint = worldOf(g.s); if (tint !== 'doom') { c.fillStyle = tint === 'tech' ? '#2f7f9a77' : '#6a45b077'; c.fillRect(0, 0, 150, 150); }
    if (g.world.sea) { c.fillStyle = '#2f6277'; for (const r of g.world.sea) c.fillRect(75 + (r.x - r.w / 2) * k, 75 + (r.z - r.d / 2) * k, r.w * k, r.d * k); }
    if (g.world.pond) dot(g.world.pond.x, g.world.pond.z, g.world.pond.r * k, '#3d7188');
    for (const n of g.world.nodes) if (VEIN[n.t]) dot(n.x, n.z, 1.5, VEIN[n.t]![1]);
    c.fillStyle = '#d8d0bc';
    for (const r of g.world.walls) if (!r.hid) c.fillRect(75 + (r.x - r.w / 2) * k, 75 + (r.z - r.d / 2) * k, Math.max(1.5, r.w * k), Math.max(1.5, r.d * k));
    for (const p of g.world.stairs ?? []) dot(p.x, p.z, 4, { up: '#6fe08a', down: '#ff9a48', portal: '#b7a6ff' }[p.k]);
    if (g.world.lift) { const r = g.world.lift; c.fillStyle = '#6fd0ff'; c.fillRect(75 + (r.x - r.w / 2) * k, 75 + (r.z - r.d / 2) * k, r.w * k, r.d * k); c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#000b'; c.strokeText('電梯', 75 + 3 * k, 75 + r.z * k); c.fillText('電梯', 75 + 3 * k, 75 + r.z * k); }
    if (g.gate) { const now = g.s.realm!.now!, left = g.gate.x > 0, x = 75 + g.gate.x * k + (left ? -8 : 8), y = 75 + g.gate.z * k, col = REALM_GRADES[now.g].color; dot(g.gate.x, g.gate.z, 5, '#fff'); dot(g.gate.x, g.gate.z, 3.6, col); c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#000b'; c.fillStyle = col; c.textAlign = left ? 'right' : 'left'; c.strokeText('傳送門', x, y); c.fillText('傳送門', x, y); }
    for (const o of g.world.rites ?? []) if (o.k !== 'relic' || Math.hypot(o.x - g.p.x, o.z - g.p.z) < 12) dot(o.x, o.z, 3.4, o.k === 'altar' ? '#ffd23a' : o.k === 'stele' ? '#cfc8dc' : '#8ff0e0');
    if (g.p.zone !== 'maze' && g.p.zone !== 'realm' && g.world.stairs) { c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#000b'; c.fillStyle = '#fff'; const label0 = g.p.zone === 'village' ? '競技場' : g.p.zone === 'pit' || g.p.zone === 'abyss' ? '出口' : '樓梯', far = g.p.zone === 'village'; if (far) c.textAlign = 'right'; for (const p of g.world.stairs) { const name = mineTo(g.p.zone, p.k) ? (p.k === 'up' ? '上一層' : '下一層') : label0; const x = 75 + p.x * k + (far ? -6 : 6); c.strokeText(name, x, 75 + p.z * k); c.fillText(name, x, 75 + p.z * k); } }
    const label = (x: number, z: number, name: string, col: string) => { const px = 75 + x * k, py = 75 + z * k, left = px > 105; dot(x, z, 3.6, col); c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textAlign = left ? 'right' : 'left'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#000b'; c.fillStyle = '#fff'; const tx = px + (left ? -7 : 7); c.strokeText(name, tx, py); c.fillText(name, tx, py); };
    for (const q of [...g.shaft.marks, ...g.extraMarks]) label(q.x, q.z, q.name, q.color);
    for (const w of g.ranch.wild) if (Math.hypot(w.x - g.p.x, w.z - g.p.z) < 26) dot(w.x, w.z, 2.6, '#8fe0a0');
    const ship = g.world.decor.find((d) => d.t === 'skiff'); if (ship) label(ship.x, ship.z, '漁船', '#7fd0ff');
    for (const l of g.world.locks ?? []) if (!opened(g.zone, l.id)) label(l.x, l.z + (l.id === 'power' ? 5 : 0), LOCKS[l.id].name, LOCKS[l.id].color);
    for (const n of g.world.notes ?? []) if (!noted(g.zone, n.i)) dot(n.x, n.z, 3.2, '#ffd23a');
    if (g.chest) label(g.chest.x, g.chest.z, '寶藏', '#ffd23a');
    const pb = g.world.decor.find((d) => d.t === 'bench'); if (pb) dot(pb.x, pb.z, 3, '#ffd9a0');
    c.fillStyle = '#b98f5a';
    for (const r of g.world.houses ?? []) { const hp = g.siege?.houses.find((x) => x.id === r.id); c.fillStyle = !hp || hp.hp >= hp.max / 2 ? '#b98f5a' : hp.hp ? '#d2463c' : '#3d342c'; c.fillRect(75 + (r.x - r.w / 2) * k, 75 + (r.z - r.d / 2) * k, r.w * k, r.d * k); }
    if (g.siege && g.siege.gate.hp > 0) { const r = g.siege.gate; c.fillStyle = '#e0b84a'; c.fillRect(75 + (r.x - r.w / 2) * k, 75 + r.z * k - 1, r.w * k, 2.5); }
    c.fillStyle = '#c9a06a';
    if (g.p.zone === 'home') for (const b of g.s.builds) c.fillRect(75 + b.x * 2 * k, 75 + b.z * 2 * k, 2 * k, 2 * k);
    const fire = campOf(g.s); if (fire) dot(fire.x * 2 + 1, fire.z * 2 + 1, 3.2, '#ff7a2a');
    g.world.tunnels?.forEach((t, i) => { if (spotted(g.zone, `t${i}`)) label(t.x, t.z, '密道', '#b7a6ff'); });
    for (const e of g.enemies) if (e.title && (e.mode !== 'idle' || Math.hypot(e.x - g.p.x, e.z - g.p.z) < 22)) label(e.x, e.z, e.title.split('・')[1], STARS[/^★*/.exec(e.title)![0].length - 1]?.color ?? '#ff6a4a');
    if (g.p.zone === 'base_b1') for (const b of g.world.boxes) if (b.t === 'safe' && g.boxState(b) !== 'empty') label(b.x, b.z, '指揮官保險箱', '#6fd0ff');
    for (const b of g.world.boxes) if (b.t === 'cellar') { if (spotted(g.zone, CELLAR) && g.boxState(b) !== 'empty') label(b.x, b.z, '地窖', '#ffd23a'); } else dot(b.x, b.z, 2.2, { closed: b.t === 'stash' || b.t === 'airdrop' || b.t === 'warchest' ? '#ff9d3c' : b.t === 'skillchest' ? '#c58bff' : b.t === 'safe' || b.t === 'labsafe' ? '#6fe08a' : b.t === 'armory' || b.t === 'evidence' || b.t === 'gunrack' || b.t === 'modcase' ? '#ff8a5c' : b.t === 'jewel' || b.t === 'seachest' || b.t === 'prizebox' ? '#ff8ab8' : '#f0d060', opened: '#a8905a', empty: '#6b665c' }[g.boxState(b)]);
    for (const e of g.enemies) {
      const d = Math.hypot(e.x - g.p.x, e.z - g.p.z);
      if (e.seen < 0.3 || isDummy(e.id)) continue; // 隱身中的潛伏者
      if (isAnimal(e.t) ? d < 18 : g.siege || (inRealm(g.s) && g.roomLeft <= 4) || EV.petWith(g.s, 'hawk') || d < Math.max(ENEMIES[e.t].sight * 1.6, g.kin.scout)) dot(e.x, e.z, 2.6, isMeek(e.t) ? '#c98a4a' : '#ff4a38');
    }
    for (const e of [g.boss?.e, g.festBoss, g.bloodLord]) if (e) { const left = e.x > 0, x = 75 + e.x * k + (left ? -7 : 7), y = 75 + e.z * k; dot(e.x, e.z, 5, '#c81e3a'); c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textBaseline = 'middle'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = '#000b'; c.fillStyle = '#ff8a7a'; c.textAlign = left ? 'right' : 'left'; c.strokeText(foeName(e.t), x, y); c.fillText(foeName(e.t), x, y); }
    if (g.scene && eventNow(g.s)) { c.strokeStyle = '#ff9a48'; c.lineWidth = 2; c.beginPath(); c.arc(75 + g.scene.x * k, 75 + g.scene.z * k, 8, 0, 7); c.stroke(); }
    const cl = g.clue;
    if (cl) { const left = cl.x > 0, x = 75 + cl.x * k + (left ? -6 : 6), y = 75 + cl.z * k; dot(cl.x, cl.z, 4, '#ffd23a'); c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textBaseline = 'middle'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = '#000b'; c.textAlign = left ? 'right' : 'left'; c.strokeText('線索', x, y); c.fillText('線索', x, y); }
    for (const b of g.s.bags) if (bagHere(g.s, b)) { if (b.prize === 1) prizeDot(c, 75 + b.x * k, 75 + b.z * k); else dot(b.x, b.z, 3, b.corpse ? '#ff9ad0' : '#d8b878'); }
    for (const u of g.defense.units) dot(u.x, u.z, 2.4, '#7cc8ff');
    if (g.p.zone === 'home') for (const b of g.s.builds) if (b.t === 'bed') { if (g.bedMark === b) label(b.x * 2 + 1, b.z * 2 + 1, '這張床', '#ffd23a'); else if (b.by !== undefined) dot(b.x * 2 + 1, b.z * 2 + 1, 1.8, '#ff9ac4'); }
    if (g.visitor) dot(g.visitor.x, g.visitor.z, 3.4, g.visitor.k !== 'stray' ? '#6fe08a' : '#ffc27a');
    if (g.pet) dot(g.pet.x, g.pet.z, 2.4, '#ffc27a');
    c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; c.textBaseline = 'middle'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = '#000b';
    for (const a of g.siege?.archers ?? []) dot(a.x, a.z, 2.4, '#7cc8ff');
    const shops = g.town.icons(), nearest = shops.map((h) => ({ h, d: Math.hypot(h.x - g.p.x, h.z - g.p.z) })).sort((a, b) => a.d - b.d)[0];
    if (!g.siege) for (const h of shops) { c.fillStyle = `${h.color}66`; c.fillRect(75 + (h.x - h.w / 2) * k, 75 + (h.z - h.d / 2) * k, h.w * k, h.d * k); c.textAlign = 'center'; c.font = '11px system-ui, sans-serif'; c.fillStyle = '#fff'; c.fillText(h.icon, 75 + h.x * k, 75 + h.z * k); c.font = '700 11px "Microsoft JhengHei", system-ui, sans-serif'; }
    if (!g.siege && nearest && nearest.d < 13) { const h = nearest.h; c.textAlign = 'center'; c.fillStyle = h.color; const x = Math.max(34, Math.min(116, 75 + h.x * k)), y = 75 + (h.z + h.d / 2) * k + 6; c.strokeText(h.name, x, y); c.fillText(h.name, x, y); }
    if (!g.siege) for (const n of g.npcs) {
      if (g.p.zone === 'village' && roomOf(n.k)) continue;
      const [tag, color] = NPC_TAG[n.k], name = n.k === 'giver' ? '冒險者公會' : tag, left = n.k === 'host' || n.x * k > 38, x = 75 + n.x * k + (left ? -6 : 6), y = 75 + n.z * k;
      dot(n.x, n.z, 3.8, color); if (n.k === 'master' || n.k === 'judge' || (g.p.zone === 'village' && Math.hypot(n.x - g.p.x, n.z - g.p.z) > 7)) continue;
      c.textAlign = left ? 'right' : 'left'; c.strokeText(name, x, y); c.fillText(name, x, y);
    }
    const tip = g.world.boxes.find((b) => b.t === 'stash' && g.boxState(b) === 'closed');
    if (tip) { const left = tip.x > 0, x = 75 + tip.x * k + (left ? -6 : 6), y = 75 + tip.z * k; dot(tip.x, tip.z, 4, '#ff9d3c'); c.textAlign = left ? 'right' : 'left'; c.strokeText('藏匿箱', x, y); c.fillText('藏匿箱', x, y); }
    dot(g.p.x, g.p.z, 3.4, '#fff');
  }
}
