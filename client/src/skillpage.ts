import { ARM, ARM_IDS, ARM_KINDS, ARM_STEPS, armAlt, armDmg, armHits, armLv, swapArm, type ArmKind } from '../../shared/armsman.ts';
import { GENE_STATS, GENE_TIERS, GENES, geneUsed, geneValue } from '../../shared/gene.ts';
import { item } from '../../shared/items.ts';
import { JOBS4, POWERS, XTRA, type PowerId } from '../../shared/job.ts';
import { BRANCHES, branchesOf, branchLv } from '../../shared/branch.ts';
import { taught } from '../../shared/elders.ts';
import { growNode, KEYS, type NodeKind, nodeLock, nodeMax, nodeRank, POOL_MAX, powersOf, resetTree, ROOTS, TREE, treeLeft, treeUsed, swapTwist, twistOf, TWISTS, TWISTS2, twistText } from '../../shared/jobtree.ts';
import { COOL_UP, coolOf, extraOf, masteryOf, POWER_UP, powerMul, rankOf, STEPS } from '../../shared/mastery.ts';
import { COMBO_IDS, COMBOS, type ComboId, GROUPS, hasCombo, hasUlt, PEAKS, pickUlt, spentIn, ultDef, type UltGroup, ultLock, type UltNo, ultNow, ultRule } from '../../shared/perks.ts';
import { costOf, isPreset, namePreset, PRESET_NAME, PRESET_NAMES, PRESETS, savePreset, usePreset } from '../../shared/preset.ts';
import { maxHp } from '../../shared/rules.ts';
import { learn, missing, rank, skillPoints, SKILL_IDS, SKILLS, type SkillId } from '../../shared/skills.ts';
import { TALENTS, talentText } from '../../shared/talent.ts';
import { abandon, accept, awaken, has as knows, progress, ready as uniqueReady, UNIQUE_IDS, UNIQUES, type UniqueId } from '../../shared/unique.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { modal } from './ui.ts';

type UltPick = `ult:${UltGroup}:${UltNo}`;
type Pick = SkillId | UniqueId | ComboId | UltPick;
type NodePick = `${NodeKind}:${PowerId | ''}`;
export type Page = 'tree' | 'job' | 'arms' | 'mine';
/** 技能頁要用到的外部動作 */
export interface SkillHost { close(): void; job(): void; talent(): void; save(): void; toast(text: string, kind?: 'good' | 'bad' | 'info'): void }

const BOOKS = [['戰鬥', '⚔️', 'red'], ['採集', '🌲', 'green'], ['生存', '❤️', 'blue'], ['製作', '🔧', 'purple'], ['獨特', '👑', 'gold'], ['組合', '🔗', 'teal']] as const;
const isU = (i: Pick): i is UniqueId => Object.hasOwn(UNIQUES, i);
const isC = (i: Pick): i is ComboId => Object.hasOwn(COMBOS, i);
const isT = (i: Pick): i is UltPick => i.startsWith('ult:');
const ultAt = (i: UltPick) => { const [, k, n] = i.split(':'); return [k as UltGroup, Number(n) as UltNo] as const; };
const bookOf = (i: Pick) => (isU(i) ? '獨特' : isC(i) ? '組合' : isT(i) ? ultAt(i)[0] : SKILLS[i].group);
const color = (i: Pick) => BOOKS.find(([k]) => k === bookOf(i))![2];
const def = (i: Pick): { name: string; icon: string } => (isU(i) ? UNIQUES[i] : isC(i) ? COMBOS[i] : isT(i) ? ultDef(...ultAt(i)) : SKILLS[i]);
const pips = (n: number, max: number) => `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
/** 由前置關係排成一欄一條的技能樹 */
const chain = (root: SkillId): SkillId[] => { const out = [root]; for (let i = 0; i < out.length; i++) for (const k of SKILL_IDS) if (!out.includes(k) && SKILLS[k].need && Object.hasOwn(SKILLS[k].need, out[i])) out.push(k); return out; };
/** 上次停在哪一頁、哪一類；重新打開時接著看 */
const last: { page: Page; tab: string; node: NodePick } = { page: 'tree', tab: '戰鬥', node: 'r:' };
/** 指定下次打開時停在哪一頁 */
export const turnTo = (page: Page) => { last.page = page; };

/** 技能頁：技能樹、武器大師、我的能力三個分頁 */
export function skillPage(g: Game, host: SkillHost) {
  const s = g.s; let { page, tab, node } = last, naming = -1, pick: Pick = s.uniq?.on?.id ?? SKILL_IDS[0], top = 0, armed = '';
  const firstOf = (k: string): Pick => (k === '組合' ? COMBO_IDS[0] : k === '獨特' ? s.uniq?.on?.id ?? UNIQUE_IDS[0] : SKILL_IDS.find((i) => SKILLS[i].group === k)!);
  if (tab) pick = firstOf(tab);

  const needs = (i: ComboId) => (Object.entries(COMBOS[i].need) as [SkillId, number][]).map(([k, n]) => `${SKILLS[k].name} ${n}`).join('、');
  const tree = (pts: number) => {
    const can = (i: Pick) => isC(i) ? false : isT(i) ? ultNow(s, ultAt(i)[0], ultAt(i)[1] > 1) === undefined && !ultLock(s, ultAt(i)[0], pts, ultAt(i)[1]) : (isU(i) ? s.uniq?.on?.id === i && uniqueReady(s) : pts > 0 && rank(s, i) < SKILLS[i].max && !missing(s, i).length);
    const has = (i: Pick) => isC(i) ? hasCombo(s, i) : isT(i) ? hasUlt(s, ...ultAt(i)) : (isU(i) ? knows(s, i) : rank(s, i) > 0);
    const row = (i: Pick): string => {
      if (isC(i) || isT(i)) {
        const on = has(i), rule = isT(i) ? ultRule(ultAt(i)[1]) : null, lock = isT(i) && !!ultLock(s, ultAt(i)[0], rule!.cost, ultAt(i)[1]), sub = isC(i) ? (on ? '已生效' : needs(i)) : on ? '使用中' : lock ? `🔒 投入 ${rule!.need} 點` : ultNow(s, ultAt(i)[0], ultAt(i)[1] > 1) !== undefined ? '可免費改選' : `${rule!.cost} 點學習`;
        return `<button data-s="${i}" class="skrow ${color(i)} ${on ? '' : 'off'} ${lock ? 'lock' : ''} ${can(i) ? 'can' : ''} ${i === pick ? 'sel' : ''}" aria-pressed="${i === pick}"><b>${def(i).icon}</b><span>${def(i).name}<small>${sub}</small></span></button>`;
      }
      const miss = isU(i) ? [] : missing(s, i), sub = isU(i) ? (knows(s, i) ? '已領悟' : s.uniq?.on?.id === i ? (uniqueReady(s) ? '可以領悟！' : '試煉進行中') : `試煉・等級 ${UNIQUES[i].lv}`)
        : miss.length ? `🔒 ${miss.map(([k, n]) => `${SKILLS[k].name} ${n}`).join('、')}` : rank(s, i) >= SKILLS[i].max ? '已滿級' : `${rank(s, i)} / ${SKILLS[i].max}`;
      return `<button data-s="${i}" class="skrow ${color(i)} ${has(i) ? '' : 'off'} ${miss.length ? 'lock' : ''} ${can(i) ? 'can' : ''} ${i === pick ? 'sel' : ''}" aria-pressed="${i === pick}"><b>${def(i).icon}</b><span>${def(i).name}<small>${sub}</small></span>${isU(i) ? '' : `<u style="width:${rank(s, i) / SKILLS[i].max * 100}%"></u>`}</button>`;
    };
    const ult = (k: UltGroup) => ([[0, 1], [2, 3]] as const).map((two) => `<div class="ults"><strong>${two[0] ? '第二組' : ''}終極技能<small>二選一・${k}已投入 ${spentIn(s, k)}/${ultRule(two[0]).need} 點</small></strong><div>${two.map((n) => row(`ult:${k}:${n}`)).join('')}</div></div>`).join('');
    const body = (k: string) => k === '組合' ? `<div>${COMBO_IDS.map(row).join('')}</div>` : k === '獨特' ? `<div>${UNIQUE_IDS.map(row).join('')}</div>` : `<div class="tree">${SKILL_IDS.filter((i) => SKILLS[i].group === k && !SKILLS[i].need).map((i) => `<div>${chain(i).map(row).join('<em>▼</em>')}</div>`).join('')}</div>${ult(k as UltGroup)}`;
    const ofBook = (k: string): Pick[] => (k === '組合' ? COMBO_IDS : k === '獨特' ? UNIQUE_IDS : SKILL_IDS.filter((i) => SKILLS[i].group === k));
    let info: string, act: string, kind: string;
    if (isC(pick)) {
      const d = COMBOS[pick], on = hasCombo(s, pick); kind = '組合技';
      info = `<p>${d.text}</p>${(Object.entries(d.need) as [SkillId, number][]).map(([k, n]) => `<p class="${rank(s, k) >= n ? 'ok' : 'miss'}">${rank(s, k) >= n ? '✓' : '✗'} ${SKILLS[k].name} ${n} 級（目前 ${rank(s, k)}）</p>`).join('')}<p class="next">條件都達到就自動生效，不花技能點</p>`;
      act = `<button disabled>${on ? '已生效' : '尚未達成'}</button>`;
    } else if (isT(pick)) {
      const [k, n] = ultAt(pick), on = hasUlt(s, k, n), why = ultLock(s, k, pts, n), swap = !on && ultNow(s, k, n > 1) !== undefined; kind = `${k}分支・${n > 1 ? '第二組' : ''}終極技能`;
      info = `<p>${ultDef(k, n).text}</p><p class="next">兩個只能選一個，學會後可以隨時免費改選</p>${why && !on ? `<p class="miss">${why}</p>` : ''}`;
      act = `<button class="main" id="skult" ${on || why ? 'disabled' : ''}>${on ? '使用中' : swap ? '改選這個' : `學習（${ultRule(n).cost} 點）`}</button>`;
    } else if (isU(pick)) {
      kind = '獨特技能';
      const d = UNIQUES[pick], own = knows(s, pick), on = s.uniq?.on?.id === pick, now = progress(s, pick);
      info = `<p>${d.text}</p><p class="next">${own ? '已領悟，永久生效' : `試煉：${d.goals.map((x, i) => `${x.text} ${on ? `${now[i]}/${x.n}` : x.n}`).join('、')}`}</p>`;
      act = own ? '<button disabled>已領悟</button>' : on ? (uniqueReady(s) ? '<button class="main" id="skgain">領悟</button>' : `<button id="skdrop" class="${armed === 'drop' ? 'danger' : ''}">${armed === 'drop' ? '確定放棄？' : '放棄試煉'}</button>`)
        : `<button class="main" id="sktrial" ${s.player.level < d.lv || s.uniq?.on || s.week !== undefined ? 'disabled' : ''}>${s.player.level < d.lv ? `等級 ${d.lv} 開放` : s.uniq?.on ? '已有試煉進行中' : '接下試煉'}</button>`;
    } else {
      const d = SKILLS[pick], r = rank(s, pick), full = r >= d.max, miss = missing(s, pick), peak = PEAKS[pick]; kind = `${d.group}・${r}/${d.max} 級`;
      info = `${pips(r, d.max)}<p>${r ? `目前：${d.desc(r)}` : '尚未學習'}</p><p class="next">${full ? '已達最高級' : `${r ? '下一級' : '學會後'}：${d.desc(r + 1)}`}</p>${miss.length ? `<p class="miss">需要先學會：${miss.map(([k, n]) => `${SKILLS[k].name} ${n} 級（目前 ${rank(s, k)}）`).join('、')}</p>` : ''}${peak ? `<p class="peak ${r >= peak[0] ? 'on' : ''}">★ ${peak[0]} 級：${peak[1]}</p>` : ''}`;
      act = `<button class="main" id="sklearn" ${full || pts < 1 || miss.length ? 'disabled' : ''}>${full ? '已滿級' : miss.length ? '尚未解鎖' : pts < 1 ? '技能點不足' : r ? '升級（1 點）' : '學習（1 點）'}</button>`;
    }
    return `<nav class="skcats"><button data-tab="" class="${tab ? '' : 'on'}"><b>📖</b><small>全部</small></button>${BOOKS.map(([k, icon, c]) => { const all = ofBook(k); return `<button data-tab="${k}" class="${c} ${tab === k ? 'on' : ''}"><b>${icon}</b><small>${k}<i>${all.filter(has).length}/${all.length}</i></small></button>`; }).join('')}</nav>
      <div class="sklist skbody">${BOOKS.filter(([k]) => !tab || tab === k).map(([k, , c]) => `${tab && k !== '獨特' && k !== '組合' ? '' : `<h3 class="${c}">${k}${k === '獨特' ? '<small>完成試煉才能領悟，不用技能點</small>' : k === '組合' ? '<small>兩個技能都到位就自動生效</small>' : ''}</h3>`}${body(k)}`).join('')}</div>
      <aside class="skinfo ${color(pick)}"><b class="ic">${def(pick).icon}</b><strong>${def(pick).name}<small>${kind}</small></strong><div>${info}</div>${act}</aside>`;
  };

  /** 變招說明；向前輩學會第二種後可以切換 */
  const twists = (id: PowerId, has: boolean) => {
    const two = TWISTS2[id], known = !!two && taught(s, id), now = s.mastery?.[id]?.f === 2 ? 2 : 1, lv = s.player.level;
    const one = (no: 1 | 2, name: string) => `<button data-twist="${no}" class="${has && now === no ? 'on' : ''}" aria-pressed="${has && now === no}" ${has && (no === 1 || known) && now !== no ? '' : 'disabled'}><b>${name}${has && now === no ? '<em>使用中</em>' : ''}</b><small>${twistText(id, lv, no === 2)}</small>${no === 2 && !known ? '<small class="no">🔒 完成前輩交代的事後學會</small>' : ''}</button>`;
    return two ? `<div class="twists">${one(1, TWISTS[id][0])}${one(2, two[0])}</div>` : `<p>${twistText(id, lv)}</p><p class="next">「${POWERS[id].name}」施放時附帶的新效果</p>`;
  };

  /** 職業樹：每個技能一條路線，最後是奧義與進階 */
  const jobs = () => {
    const job = s.job; if (!job) return `<div class="skbody jtree"><div class="jtnone"><b>⚔️</b><p>選擇職業後，施放職業技能累積熟練度，就能得到職業點數來培養這棵樹。</p><button class="main" id="skjob">選擇職業（G）</button></div></div>`;
    const mine = powersOf(s), left = treeLeft(s), used = treeUsed(s), root = ROOTS[job], br = s.branch && BRANCHES[s.branch], next = branchesOf(job);
    let [k, id] = node.split(':') as [NodeKind, PowerId]; if ((id && !mine.includes(id)) || (k === 'b' && !br)) { node = 'r:'; k = 'r'; id = '' as PowerId; }
    const face = (k: NodeKind, id: PowerId): [string, string] => k === 'r' ? ['🎖️', root.name] : k === 'b' ? [br!.icon, `${br!.name}本領`] : k === 'k' ? [KEYS[job].icon, KEYS[job].name] : k === 'p' ? ['💪', `${POWERS[id].gain}提升`] : k === 'c' ? ['⏱️', '縮短冷卻'] : k === 'x' ? ['➕', XTRA[id].name.replace(/（.*/, '')] : ['🔀', twistOf(s, id)[0]];
    const cell = (k: NodeKind, id = '' as PowerId) => {
      const [icon, name] = face(k, id), r = nodeRank(s, k, id), max = nodeMax(k, id), lock = nodeLock(s, k, id), me = `${k}:${id}`;
      return `<button data-node="${me}" class="skrow ${r ? '' : 'off'} ${lock && !r ? 'lock' : ''} ${!lock && left > 0 && r < max ? 'can' : ''} ${me === node ? 'sel' : ''} ${k === 'k' || k === 'f' ? 'big' : ''}" aria-pressed="${me === node}"><b>${icon}</b><span>${name}<small>${lock && !r ? '🔒 ' : ''}${k === 'f' ? r ? '已學會' : '變招' : k === 'k' ? r ? '已學會' : '奧義' : `${r} / ${max}`}</small></span><u style="width:${r / max * 100}%"></u></button>`;
    };
    const lanes = mine.map((id, i) => {
      const m = masteryOf(s, id), r = rankOf(m), to = STEPS[r], from = STEPS[r - 1] ?? 0;
      return `<section><header><kbd>${'ZXV'[i]}</kbd><b>${POWERS[id].icon}</b><strong>${POWERS[id].name}<small>熟練度 ${r}/${STEPS.length} 級${to ? `・${m.n}/${to}・書院可進修` : ''}</small></strong><i><u style="width:${to ? (m.n - from) / (to - from) * 100 : 100}%"></u></i></header>${cell('p', id)}${cell('c', id)}${cell('x', id)}<em>▼</em>${cell('f', id)}</section>`;
    }).join('');
    const r = nodeRank(s, k, id), max = nodeMax(k, id), lock = nodeLock(s, k, id), full = r >= max, pc = (n: number) => `${Math.round(n * 1000) / 10}%`;
    const amt = (n: number) => (XTRA[id].pct ? pc(n * XTRA[id].unit) : `${Math.round(n * XTRA[id].unit * 10) / 10}`), plus = (f: (n: number) => string) => `<p>${r ? `目前：${f(r)}` : '尚未投入'}</p><p class="next">${full ? '已達上限' : `下一級：${f(r + 1)}`}</p>`;
    const info = k === 'r' ? plus((n) => `${root.text} +${pc(root.unit * n)}`) : k === 'b' ? `<p>${br!.passive}</p>${plus((n) => `被動效果 ×${1 + TREE.branch * n}`)}` : k === 'k' ? `<p>${KEYS[job].text}</p>`
      : k === 'f' ? twists(id, r > 0) : `${plus(k === 'p' ? (n) => `${POWERS[id].gain} +${Math.round(n * POWER_UP * 100)}%` : k === 'c' ? (n) => `冷卻 −${Math.round(n * COOL_UP * 100)}%（${Math.round(POWERS[id].cd * (1 - n * COOL_UP) * 10) / 10} 秒）` : (n) => `${XTRA[id].name} +${amt(n)}`)}<p class="next">${POWERS[id].text(s.player.level, powerMul(s, id), extraOf(s, id))}</p>`;
    const [icon, name] = face(k, id);
    return `<div class="skbody jtree"><div class="jthead"><strong>${JOBS4[job].icon} ${JOBS4[job].name}${br ? `・${br.icon} ${br.name}` : ''}</strong><span>已分配 <b>${used}</b> 點・上限 ${POOL_MAX(s)}</span><button id="jtjob" class="main">轉職／改進階（G）</button><button id="jtreset" class="${armed === 'tree' ? 'danger' : ''}" ${used ? '' : 'disabled'}>${armed === 'tree' ? '確定重置？' : `重置（🪙 ${TREE.cost}）`}</button></div>
      <p class="lead">附近有敵人時施放職業技能會提升熟練度，每升一級得 1 點，可以分配到任何一條路線。鎮上的書院也能用課程、技能書與測驗提升。轉職時分配會清空並退回點數，熟練度保留。</p>
      <div class="jtroot">${cell('r')}${br ? cell('b') : ''}</div><em class="jtdown">▼</em><div class="jtlanes n${mine.length}">${lanes}</div><em class="jtdown">▼</em><div class="jtroot">${cell('k')}</div>
      ${br ? '' : next.length ? `<div class="jtbranch"><strong>職業進階<small>等級 ${branchLv(next[0])} 開放，得到第三條路線</small></strong><span>${next.map((x) => `${BRANCHES[x].icon} ${BRANCHES[x].name}`).join('、')}</span><button id="skjob" ${s.player.level < branchLv(next[0]) ? 'disabled' : ''}>選擇進階（G）</button></div>` : ''}</div>
      <aside class="skinfo gold"><b class="ic">${icon}</b><strong>${name}<small>${k === 'k' ? '奧義' : id ? POWERS[id].name : '職業本領'}・${r}/${max}</small></strong><div>${pips(r, max)}${info}${lock && !r ? `<p class="miss">${lock}</p>` : ''}</div><button class="main" id="jtgrow" ${full || lock || left < 1 ? 'disabled' : ''}>${full ? '已達上限' : lock ? '尚未解鎖' : left < 1 ? '職業點數不足' : '投入 1 點'}</button></aside>`;
  };

  /** 配點存檔 */
  const sets = () => `<section class="skown sksets"><h3>配點存檔<small>技能、職業樹、身上的裝備與快捷列一起換，免費</small></h3><div>${Array.from({ length: PRESETS }, (_, i) => {
    const p = s.presets?.[i], on = !!p && isPreset(s, i);
    const sum = p ? GROUPS.map((k) => { const n = SKILL_IDS.reduce((a, x) => a + (SKILLS[x].group === k ? p.skills[x] ?? 0 : 0), 0); return n ? `${k} ${n}` : ''; }).filter(Boolean).join('・') || '沒有分配技能' : '';
    return `<article class="${on ? 'on' : ''}">${naming === i ? `<label><input id="skname" maxlength="${PRESET_NAME}" autocomplete="off" aria-label="配點名稱"></label><div class="row"><button class="main" id="sknameok">確定</button><button id="sknameno">取消</button></div>`
      : `<strong><span></span>${on ? '<em>使用中</em>' : ''}</strong><small>${p ? `${sum}<br>共 ${costOf(p)} 點${p.job ? `・${JOBS4[p.job].name}${p.branch ? `／${BRANCHES[p.branch].name}` : ''}` : ''}${p.gear ? `<br><span class="skgear">${p.gear.map((w) => (w ? `<i title="${item(w.id).name}">${item(w.id).icon}</i>` : '')).join('') || '沒有裝備'}</span>` : '<br>沒有記錄裝備，覆蓋後才會一起換'}` : '還沒有存檔'}</small><div class="row"><button class="main" data-use="${i}" ${!p || on ? 'disabled' : ''}>套用</button><button data-keep="${i}" class="${armed === `keep${i}` ? 'danger' : ''}" ${on ? 'disabled' : ''}>${armed === `keep${i}` ? '確定覆蓋？' : p ? '覆蓋' : '存入目前'}</button><button data-name="${i}" ${p ? '' : 'disabled'}>改名</button></div>`}</article>`;
  }).join('')}</div></section>`;

  const arms = () => {
    const held = g.arm, order = [held, ...ARM_IDS.filter((k) => k !== held)];
    return `<div class="skarms skbody"><p class="lead">用同一類武器命中敵人就會熟練，每級傷害 +${Math.round(ARM.dmg * 100)}%。${ARM.move} 級學會招式，${ARM.top} 級可改用第二招。</p>${order.map((k) => {
      const lv = armLv(s, k), a = ARM_KINDS[k], n = armHits(s, k), to = ARM_STEPS[lv], from = ARM_STEPS[lv - 1] ?? 0, alt = armAlt(s, k), free = lv >= ARM.top;
      const move = (name: string, text: string, need: number, second: boolean) => { const ok = lv >= need, on = ok && alt === second; return `<${free ? `button ${on ? 'disabled' : `data-arm="${k}"`}` : 'div'} class="mv ${ok ? '' : 'lock'} ${on ? 'on' : ''}"><strong>${ok ? '' : '🔒 '}${name}<small>${!ok ? `${need} 級解鎖` : on ? '使用中' : '點一下改用'}</small></strong><span>${text}</span></${free ? 'button' : 'div'}>`; };
      return `<section class="${k === held ? 'inhand' : ''}"><header><b>${a.icon}</b><div><strong>${a.name}${k === held ? '<em>手上的武器</em>' : ''}</strong>${pips(lv, ARM_STEPS.length)}</div><span>${lv} 級<small>傷害 +${Math.round(armDmg(s, k) * 100)}%</small></span></header>
        <div class="meter"><i style="width:${to ? (n - from) / (to - from) * 100 : 100}%"></i></div><small class="hits">${to ? `命中 ${n} / ${to} 次升下一級` : '已滿級'}</small>${move(a.move, a.text, ARM.move, false)}${move(a.alt, a.altText, ARM.top, true)}</section>`;
    }).join('')}</div>`;
  };

  const mine = () => {
    const t = s.talent.has, got: Pick[] = [...UNIQUE_IDS.filter((i) => knows(s, i)), ...GROUPS.flatMap((k) => [false, true].flatMap((two) => { const n = ultNow(s, k, two); return n === undefined ? [] : [`ult:${k}:${n}` as UltPick]; })), ...COMBO_IDS.filter((i) => hasCombo(s, i)), ...SKILL_IDS.filter((i) => rank(s, i))];
    return `<div class="skmine skbody">${sets()}
      <section class="skact"><h3>主動技能<button id="skjob">${s.job ? '職業（G）' : '選擇職業（G）'}</button></h3>${g.powers.list.map((id, i) => `<p><b>${POWERS[id].icon}</b><span>${POWERS[id].name}<small>${'ZXV'[i]} 鍵・冷卻 ${coolOf(s, id)} 秒・熟練度 ${rankOf(masteryOf(s, id))} 級</small></span></p>`).join('') || '<p class="none">選擇職業後會有主動技能</p>'}</section>
      <section class="skact"><h3>天賦<button id="sktalent">${t ? '查看（T）' : '免費抽取（T）'}</button></h3>${t ? `<p><b>${TALENTS[t.id].icon}</b><span><em class="g${t.g}">${t.g}</em> ${TALENTS[t.id].name}<small>${talentText(t)}</small></span></p>` : '<p class="none">尚未抽取</p>'}</section>
      <section class="skact"><h3>基因優化<small>${([1, 2, 3] as const).map((x) => `${GENE_TIERS[x].name} ${geneUsed(s, x)}/${GENE_TIERS[x].max}`).join('・')}</small></h3>${GENE_STATS.filter((k) => geneValue(s, k)).map((k) => `<p><b>${GENES[k].icon}</b><span>${GENES[k].name}<small>${GENES[k].text(geneValue(s, k))}</small></span></p>`).join('') || '<p class="none">還沒喝過基因優化液</p>'}</section>
      <section class="skown"><h3>已學會<small>${got.length} 種・點一下前往技能樹</small></h3><div>${got.map((i) => `<button data-see="${i}" class="skchip ${color(i)}"><b>${def(i).icon}</b><span>${def(i).name}<small>${isU(i) ? '獨特技能' : isC(i) ? COMBOS[i].text : isT(i) ? ultDef(...ultAt(i)).text : SKILLS[i].desc(rank(s, i))}</small></span><i>${isU(i) || isC(i) || isT(i) ? '★' : rank(s, i)}</i></button>`).join('') || '<p class="none">到「技能樹」選一個技能開始</p>'}</div>
        <button id="skreset" class="${armed === 'reset' ? 'danger' : ''}" ${Object.keys(s.skills).length ? '' : 'disabled'}>${armed === 'reset' ? '確定全部重置？' : '重新分配技能點'}</button></section></div>`;
  };

  const draw = () => {
    last.page = page; last.tab = tab; last.node = node;
    const pts = skillPoints(s), tabs: [Page, string, string][] = [['tree', '🌳', '技能樹'], ['job', '🎖️', '職業樹'], ['arms', '⚔️', '武器大師'], ['mine', '👤', '我的能力']];
    const m = modal(`<div class="card skillbook p-${page}"><header><h2>技能</h2><nav class="skpages" role="tablist">${tabs.map(([k, icon, name]) => `<button role="tab" data-page="${k}" aria-selected="${page === k}" class="${page === k ? 'on' : ''}">${icon} ${name}</button>`).join('')}</nav>${page === 'job' ? `<span class="skpts" title="職業技能的熟練度每升一級獲得 1 點">職業點 <b class="pts">${s.job ? treeLeft(s) : 0}</b></span>` : `<span class="skpts" title="每升一級獲得 1 點，閱讀技能書也能獲得（已讀 ${s.books} 本）">技能點 <b class="pts">${pts}</b></span>`}<button id="skdone">關閉<span class="key">（K）</span></button></header>
      ${page === 'tree' ? tree(pts) : page === 'job' ? jobs() : page === 'arms' ? arms() : mine()}</div>`);
    const body = m.querySelector<HTMLElement>('.skbody')!; body.scrollTop = top; body.onscroll = () => { top = body.scrollTop; };
    const on = (id: string, f: () => void) => { const b = document.getElementById(id); if (b) b.onclick = f; };
    const all = (key: string, f: (v: string) => void) => m.querySelectorAll<HTMLElement>(`[data-${key}]`).forEach((b) => { b.onclick = () => f(b.dataset[key]!); });
    const done = (err: string | null) => { armed = ''; if (err) host.toast(err, 'bad'); else sfx.magic(); draw(); };
    m.querySelectorAll<HTMLElement>('.sksets strong > span').forEach((e) => { const i = Number(e.closest('article')!.querySelector<HTMLElement>('[data-use]')!.dataset.use); e.textContent = s.presets?.[i]?.name ?? PRESET_NAMES[i]; });
    all('node', (v) => { node = v as NodePick; armed = ''; sfx.pick(); draw(); });
    m.querySelectorAll<HTMLElement>('[data-twist]').forEach((b) => { b.onclick = () => { const err = swapTwist(s, node.split(':')[1] as PowerId, Number(b.dataset.twist) as 1 | 2); if (!err) { sfx.pick(); host.save(); } done(err); }; });
    on('jtgrow', () => { const [k, id] = node.split(':') as [NodeKind, PowerId], err = growNode(s, k, id); if (!err) { sfx.craft(); host.save(); } done(err); });
    on('jtjob', () => host.job());
    on('jtreset', () => { if (armed !== 'tree') { armed = 'tree'; return draw(); } const err = resetTree(s); done(err); host.save(); });
    on('skult', () => { const [k, n] = ultAt(pick as UltPick); done(pickUlt(s, k, n, skillPoints(s))); host.save(); });
    all('use', (v) => { const out = usePreset(s, Number(v)); if (typeof out === 'string') return done(out); done(null); host.toast(`已套用配點「${s.presets![Number(v)]!.name}」${out.note ? `；${out.note}` : ''}`, out.note ? 'info' : 'good'); host.save(); });
    all('keep', (v) => { const i = Number(v); if (s.presets?.[i] && armed !== `keep${i}`) { armed = `keep${i}`; return draw(); } done(savePreset(s, i)); host.save(); });
    all('name', (v) => { naming = Number(v); draw(); });
    const box = document.getElementById('skname') as HTMLInputElement | null;
    if (box) {
      box.value = s.presets?.[naming]?.name ?? ''; box.focus();
      const ok = () => { const err = namePreset(s, naming, box.value); if (!err) naming = -1; done(err); host.save(); };
      box.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) ok(); if (e.key === 'Escape') { naming = -1; draw(); } };
      on('sknameok', ok); on('sknameno', () => { naming = -1; draw(); });
    }
    all('page', (v) => { page = v as Page; top = 0; armed = ''; sfx.pick(); draw(); });
    all('s', (v) => { pick = v as Pick; armed = ''; sfx.pick(); draw(); });
    all('see', (v) => { pick = v as Pick; page = 'tree'; tab = bookOf(pick); top = 0; armed = ''; sfx.pick(); draw(); m.ownerDocument.querySelector('.skrow.sel')?.scrollIntoView({ block: 'nearest' }); });
    all('tab', (v) => { tab = v; top = 0; armed = ''; if (tab && bookOf(pick) !== tab) pick = firstOf(tab); draw(); });
    all('arm', (v) => { done(swapArm(s, v as ArmKind)); host.save(); });
    on('sklearn', () => done(learn(s, pick as SkillId)));
    on('sktrial', () => { done(accept(s, pick as UniqueId)); host.save(); });
    on('skgain', () => { const id = awaken(s); done(null); if (id) host.toast(`領悟了獨特技能「${UNIQUES[id].name}」！`, 'good'); host.save(); });
    on('skdrop', () => { if (armed !== 'drop') { armed = 'drop'; return draw(); } armed = ''; abandon(s); draw(); });
    on('sktalent', host.talent); on('skjob', host.job); on('skdone', host.close);
    on('skreset', () => { if (armed !== 'reset') { armed = 'reset'; return draw(); } armed = ''; s.skills = {}; delete s.ults; delete s.ults2; g.p.hp = Math.min(g.p.hp, maxHp(s)); draw(); });
  };
  draw();
}
