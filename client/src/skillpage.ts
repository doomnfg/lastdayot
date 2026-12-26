import { ARM, ARM_IDS, ARM_KINDS, ARM_STEPS, armAlt, armDmg, armHits, armLv, swapArm, type ArmKind } from '../../shared/armsman.ts';
import { GENE_STATS, GENE_TIERS, GENES, geneUsed, geneValue } from '../../shared/gene.ts';
import { POWERS } from '../../shared/job.ts';
import { coolOf, masteryOf, rankOf } from '../../shared/mastery.ts';
import { maxHp } from '../../shared/rules.ts';
import { learn, missing, rank, skillPoints, SKILL_IDS, SKILLS, type SkillId } from '../../shared/skills.ts';
import { TALENTS, talentText } from '../../shared/talent.ts';
import { abandon, accept, awaken, has as knows, progress, ready as uniqueReady, UNIQUE_IDS, UNIQUES, type UniqueId } from '../../shared/unique.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { modal } from './ui.ts';

type Pick = SkillId | UniqueId;
type Page = 'tree' | 'arms' | 'mine';
/** 技能頁要用到的外部動作 */
export interface SkillHost { close(): void; job(): void; talent(): void; save(): void; toast(text: string, kind?: 'good' | 'bad' | 'info'): void }

const BOOKS = [['戰鬥', '⚔️', 'red'], ['採集', '🌲', 'green'], ['生存', '❤️', 'blue'], ['製作', '🔧', 'purple'], ['獨特', '👑', 'gold']] as const;
const isU = (i: Pick): i is UniqueId => Object.hasOwn(UNIQUES, i);
const bookOf = (i: Pick) => (isU(i) ? '獨特' : SKILLS[i].group);
const color = (i: Pick) => BOOKS.find(([k]) => k === bookOf(i))![2];
const def = (i: Pick) => (isU(i) ? UNIQUES[i] : SKILLS[i]);
const pips = (n: number, max: number) => `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
/** 由前置關係排成一欄一條的技能樹 */
const chain = (root: SkillId): SkillId[] => { const out = [root]; for (let i = 0; i < out.length; i++) for (const k of SKILL_IDS) if (!out.includes(k) && SKILLS[k].need && Object.hasOwn(SKILLS[k].need, out[i])) out.push(k); return out; };
/** 上次停在哪一頁、哪一類；重新打開時接著看 */
const last: { page: Page; tab: string } = { page: 'tree', tab: '戰鬥' };

/** 技能頁：技能樹、武器大師、我的能力三個分頁 */
export function skillPage(g: Game, host: SkillHost) {
  const s = g.s; let { page, tab } = last, pick: Pick = s.uniq?.on?.id ?? SKILL_IDS[0], top = 0, armed = '';
  const firstOf = (k: string): Pick => (k === '獨特' ? s.uniq?.on?.id ?? UNIQUE_IDS[0] : SKILL_IDS.find((i) => SKILLS[i].group === k)!);
  if (tab) pick = firstOf(tab);

  const tree = (pts: number) => {
    const can = (i: Pick) => (isU(i) ? s.uniq?.on?.id === i && uniqueReady(s) : pts > 0 && rank(s, i) < SKILLS[i].max && !missing(s, i).length);
    const has = (i: Pick) => (isU(i) ? knows(s, i) : rank(s, i) > 0);
    const row = (i: Pick) => {
      const miss = isU(i) ? [] : missing(s, i), sub = isU(i) ? (knows(s, i) ? '已領悟' : s.uniq?.on?.id === i ? (uniqueReady(s) ? '可以領悟！' : '試煉進行中') : `試煉・等級 ${UNIQUES[i].lv}`)
        : miss.length ? `🔒 ${miss.map(([k, n]) => `${SKILLS[k].name} ${n}`).join('、')}` : rank(s, i) >= SKILLS[i].max ? '已滿級' : `${rank(s, i)} / ${SKILLS[i].max}`;
      return `<button data-s="${i}" class="skrow ${color(i)} ${has(i) ? '' : 'off'} ${miss.length ? 'lock' : ''} ${can(i) ? 'can' : ''} ${i === pick ? 'sel' : ''}" aria-pressed="${i === pick}"><b>${def(i).icon}</b><span>${def(i).name}<small>${sub}</small></span>${isU(i) ? '' : `<u style="width:${rank(s, i) / SKILLS[i].max * 100}%"></u>`}</button>`;
    };
    const body = (k: string) => k === '獨特' ? `<div>${UNIQUE_IDS.map(row).join('')}</div>` : `<div class="tree">${SKILL_IDS.filter((i) => SKILLS[i].group === k && !SKILLS[i].need).map((i) => `<div>${chain(i).map(row).join('<em>▼</em>')}</div>`).join('')}</div>`;
    const ofBook = (k: string): Pick[] => (k === '獨特' ? UNIQUE_IDS : SKILL_IDS.filter((i) => SKILLS[i].group === k));
    let info: string, act: string;
    if (isU(pick)) {
      const d = UNIQUES[pick], own = knows(s, pick), on = s.uniq?.on?.id === pick, now = progress(s, pick);
      info = `<p>${d.text}</p><p class="next">${own ? '已領悟，永久生效' : `試煉：${d.goals.map((x, i) => `${x.text} ${on ? `${now[i]}/${x.n}` : x.n}`).join('、')}`}</p>`;
      act = own ? '<button disabled>已領悟</button>' : on ? (uniqueReady(s) ? '<button class="main" id="skgain">領悟</button>' : `<button id="skdrop" class="${armed === 'drop' ? 'danger' : ''}">${armed === 'drop' ? '確定放棄？' : '放棄試煉'}</button>`)
        : `<button class="main" id="sktrial" ${s.player.level < d.lv || s.uniq?.on || s.week !== undefined ? 'disabled' : ''}>${s.player.level < d.lv ? `等級 ${d.lv} 開放` : s.uniq?.on ? '已有試煉進行中' : '接下試煉'}</button>`;
    } else {
      const d = SKILLS[pick], r = rank(s, pick), full = r >= d.max, miss = missing(s, pick);
      info = `${pips(r, d.max)}<p>${r ? `目前：${d.desc(r)}` : '尚未學習'}</p><p class="next">${full ? '已達最高級' : `${r ? '下一級' : '學會後'}：${d.desc(r + 1)}`}</p>${miss.length ? `<p class="miss">需要先學會：${miss.map(([k, n]) => `${SKILLS[k].name} ${n} 級（目前 ${rank(s, k)}）`).join('、')}</p>` : ''}`;
      act = `<button class="main" id="sklearn" ${full || pts < 1 || miss.length ? 'disabled' : ''}>${full ? '已滿級' : miss.length ? '尚未解鎖' : pts < 1 ? '技能點不足' : r ? '升級（1 點）' : '學習（1 點）'}</button>`;
    }
    return `<nav class="skcats"><button data-tab="" class="${tab ? '' : 'on'}"><b>📖</b><small>全部</small></button>${BOOKS.map(([k, icon, c]) => { const all = ofBook(k); return `<button data-tab="${k}" class="${c} ${tab === k ? 'on' : ''}"><b>${icon}</b><small>${k}<i>${all.filter(has).length}/${all.length}</i></small></button>`; }).join('')}</nav>
      <div class="sklist skbody">${BOOKS.filter(([k]) => !tab || tab === k).map(([k, , c]) => `${tab && k !== '獨特' ? '' : `<h3 class="${c}">${k}${k === '獨特' ? '<small>完成試煉才能領悟，不用技能點</small>' : ''}</h3>`}${body(k)}`).join('')}</div>
      <aside class="skinfo ${color(pick)}"><b class="ic">${def(pick).icon}</b><strong>${def(pick).name}<small>${isU(pick) ? '獨特技能' : `${bookOf(pick)}・${rank(s, pick)}/${SKILLS[pick].max} 級`}</small></strong><div>${info}</div>${act}</aside>`;
  };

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
    const t = s.talent.has, got: Pick[] = [...UNIQUE_IDS.filter((i) => knows(s, i)), ...SKILL_IDS.filter((i) => rank(s, i))];
    return `<div class="skmine skbody">
      <section class="skact"><h3>主動技能<button id="skjob">${s.job ? '職業（G）' : '選擇職業（G）'}</button></h3>${g.powers.list.map((id, i) => `<p><b>${POWERS[id].icon}</b><span>${POWERS[id].name}<small>${'ZXV'[i]} 鍵・冷卻 ${coolOf(s, id)} 秒・熟練度 ${rankOf(masteryOf(s, id))} 級</small></span></p>`).join('') || '<p class="none">選擇職業後會有主動技能</p>'}</section>
      <section class="skact"><h3>天賦<button id="sktalent">${t ? '查看（T）' : '免費抽取（T）'}</button></h3>${t ? `<p><b>${TALENTS[t.id].icon}</b><span><em class="g${t.g}">${t.g}</em> ${TALENTS[t.id].name}<small>${talentText(t)}</small></span></p>` : '<p class="none">尚未抽取</p>'}</section>
      <section class="skact"><h3>基因優化<small>${([1, 2, 3] as const).map((x) => `${GENE_TIERS[x].name} ${geneUsed(s, x)}/${GENE_TIERS[x].max}`).join('・')}</small></h3>${GENE_STATS.filter((k) => geneValue(s, k)).map((k) => `<p><b>${GENES[k].icon}</b><span>${GENES[k].name}<small>${GENES[k].text(geneValue(s, k))}</small></span></p>`).join('') || '<p class="none">還沒喝過基因優化液</p>'}</section>
      <section class="skown"><h3>已學會<small>${got.length} 種・點一下前往技能樹</small></h3><div>${got.map((i) => `<button data-see="${i}" class="skchip ${color(i)}"><b>${def(i).icon}</b><span>${def(i).name}<small>${isU(i) ? '獨特技能' : SKILLS[i].desc(rank(s, i))}</small></span><i>${isU(i) ? '★' : rank(s, i)}</i></button>`).join('') || '<p class="none">到「技能樹」選一個技能開始</p>'}</div>
        <button id="skreset" class="${armed === 'reset' ? 'danger' : ''}" ${Object.keys(s.skills).length ? '' : 'disabled'}>${armed === 'reset' ? '確定全部重置？' : '重新分配技能點'}</button></section></div>`;
  };

  const draw = () => {
    last.page = page; last.tab = tab;
    const pts = skillPoints(s), tabs: [Page, string, string][] = [['tree', '🌳', '技能樹'], ['arms', '⚔️', '武器大師'], ['mine', '👤', '我的能力']];
    const m = modal(`<div class="card skillbook p-${page}"><header><h2>技能</h2><nav class="skpages" role="tablist">${tabs.map(([k, icon, name]) => `<button role="tab" data-page="${k}" aria-selected="${page === k}" class="${page === k ? 'on' : ''}">${icon} ${name}</button>`).join('')}</nav><span class="skpts" title="每升一級獲得 1 點，閱讀技能書也能獲得（已讀 ${s.books} 本）">技能點 <b class="pts">${pts}</b></span><button id="skdone">關閉<span class="key">（K）</span></button></header>
      ${page === 'tree' ? tree(pts) : page === 'arms' ? arms() : mine()}</div>`);
    const body = m.querySelector<HTMLElement>('.skbody')!; body.scrollTop = top; body.onscroll = () => { top = body.scrollTop; };
    const on = (id: string, f: () => void) => { const b = document.getElementById(id); if (b) b.onclick = f; };
    const all = (key: string, f: (v: string) => void) => m.querySelectorAll<HTMLElement>(`[data-${key}]`).forEach((b) => { b.onclick = () => f(b.dataset[key]!); });
    const done = (err: string | null) => { armed = ''; if (err) host.toast(err, 'bad'); else sfx.magic(); draw(); };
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
    on('skreset', () => { if (armed !== 'reset') { armed = 'reset'; return draw(); } armed = ''; s.skills = {}; g.p.hp = Math.min(g.p.hp, maxHp(s)); draw(); });
  };
  draw();
}
