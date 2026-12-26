import { ACAD, armFull, armGain, bookMax, claimCourse, courseGain, courseReady, crewClass, crewGain, armClass, donateTome, drill, EXAM, examLock, examPicks, examSec, feeOf, gainOf, markOf, mastered, openJobs, pointLeft, pointMax, readBook, supports, takeCourse, termOf } from '../../shared/academy.ts';
import type { Grade, Learnt, Pick } from '../../shared/academy.ts';
import { ARM_IDS, ARM_KINDS, ARM_STEPS, armHits, armLv } from '../../shared/armsman.ts';
import type { ArmKind } from '../../shared/armsman.ts';
import { crewName } from '../../shared/crew.ts';
import { CLV, crewLv, crewNeed } from '../../shared/crewlv.ts';
import { item } from '../../shared/items.ts';
import { JOBS4, POWERS } from '../../shared/job.ts';
import type { PowerId } from '../../shared/job.ts';
import { powersOf } from '../../shared/jobtree.ts';
import { masteryOf, rankOf, STEPS } from '../../shared/mastery.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { given, TOME_IDS, tomeOf } from '../../shared/tomes.ts';
import * as T from '../../shared/town.ts';
import { usedToday } from '../../shared/village.ts';

const PAGES = { class: '課程', course: '進修', tome: '藏書閣', exam: '考場' };
type Page = keyof typeof PAGES;
let page: Page = 'class';
export const setAcadPage = (v: string) => { if (Object.hasOwn(PAGES, v)) page = v as Page; };

const btn = (act: string, v: string | number, label: string, on: boolean) => `<button data-act="${act}" data-v="${v}" class="${on ? 'main' : ''}" ${on ? '' : 'disabled'}>${label}</button>`;
const row = (icon: string, name: string, note: string, button: string, f?: number, off = false) => `<div class="recipe ${off ? 'acoff' : ''}"><div class="ic">${icon}</div><div>${name}<small>${note}</small>${f === undefined ? '' : `<div class="acbar"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></div>`}</div>${button}</div>`;
/** 累積值在各級門檻中的等級與進度 */
const span = (steps: number[], n: number) => { const lv = steps.filter((x) => n >= x).length; return { lv, to: steps[lv], f: lv >= steps.length ? 1 : (n - (steps[lv - 1] ?? 0)) / (steps[lv] - (steps[lv - 1] ?? 0)) }; };
/** 「目前 → 上完後」的說明 */
const step = (steps: number[], n: number, add: number) => { const a = span(steps, n), b = span(steps, n + add); return `${a.lv} 級・${n}/${a.to ?? n} → ${n + add}${b.lv > a.lv ? `<b class="gain">　升到 ${b.lv} 級</b>` : ''}`; };
const crewSteps = Array.from({ length: CLV.max - 1 }, (_, i) => crewNeed(i + 2));

function power(s: SaveData, act: string, id: PowerId, n: number, label: string, can: boolean, pre = '', more = ''): string {
  const m = masteryOf(s, id).n, full = mastered(s, id), p = POWERS[id];
  return row(p.icon, `${pre}${p.name}`, full ? `${STEPS.length} 級・已精通` : `熟練度 ${step(STEPS, m, gainOf(s, id, n))}${more}`, btn(act, id, full ? '已精通' : label, can && !full), span(STEPS, m).f, full);
}
const none = (t: string) => `<p class="note acnone">${t}</p>`;

function classes(s: SaveData, coin: number): string {
  const left = pointLeft(s), fee = (n: number) => feeOf(s, n), ok = (n: number) => left > 0 && coin >= fee(n), done = usedToday(s, 'lesson'), copies = T.copyMax(s) - usedToday(s, 'copy'), p = fee(T.STUDY.price), q = fee(T.STUDY.shard);
  const crew = s.crew.map((w) => { const lv = crewLv(w), add = crewGain(s, w), xp = w.xp ?? 0, at = span(crewSteps, xp + add).lv + 1; return row('🧑‍🏫', crewName(w.who), add ? `${lv} 級・經驗 ${xp}/${crewNeed(lv + 1)} → ${xp + add}${at > lv ? `<b class="gain">　升到 ${at} 級</b>` : ''}` : `${lv} 級・已精通`, btn('accrew', w.id, add ? `上課 🪙${fee(ACAD.crewFee)}` : '已精通', !!add && ok(ACAD.crewFee)), span(crewSteps, xp).f, !add); }).join('');
  return `<h3>每日講堂<small>不用學習點</small></h3>${row('📖', '每日講課', `獲得 ${T.lessonXp(s)} 經驗・每天一堂`, btn('lesson', '', done ? '明天再來' : `上課 🪙${p}`, !done && coin >= p))}${row(item('blueprint').icon, '抄錄圖紙碎片', `今天還能抄 ${Math.max(0, copies)} 份・持有 ${stock(s, 'blueprint')}`, btn('copyshard', '', copies > 0 ? `抄錄 🪙${q}` : '抄完了', copies > 0 && coin >= q))}
    <h3>職業研修<small>熟練度 +${ACAD.drill}・1 點</small></h3>${powersOf(s).map((id) => power(s, 'acdrill', id, ACAD.drill, `研修 🪙${fee(ACAD.drillFee)}`, ok(ACAD.drillFee))).join('') || none('選擇職業後（G），可以在這裡加強職業技能。')}
    <h3>武器講座<small>這一級所需的一成・1 點</small></h3>${ARM_IDS.map((k: ArmKind) => { const n = armHits(s, k), full = armFull(s, k); return row(ARM_KINDS[k].icon, ARM_KINDS[k].name, full ? `${armLv(s, k)} 級・已精通` : `熟練 ${step(ARM_STEPS, n, armGain(s, k))}`, btn('acarm', k, full ? '已精通' : `聽講 🪙${fee(ACAD.armFee)}`, !full && ok(ACAD.armFee)), span(ARM_STEPS, n).f, full); }).join('')}
    <h3>同伴課堂<small>1 點</small></h3>${crew || none('有倖存者或異界獸人同住時，可以送來上課。')}`;
}
const hours = (m: number) => (m >= 1440 ? `${Math.floor(m / 1440)} 天${m % 1440 >= 60 ? ` ${Math.floor((m % 1440) / 60)} 小時` : ''}` : m >= 60 ? `${Math.floor(m / 60)} 小時` : `${Math.max(1, Math.ceil(m))} 分鐘`);
function courses(s: SaveData, coin: number): string {
  const c = s.acad?.on, books = stock(s, 'skill_book'), left = bookMax(s) - usedToday(s, 'read'), jobs = openJobs(s), tf = feeOf(s, ACAD.topicFee), af = feeOf(s, ACAD.auditFee);
  const now = c ? `<div class="job accourse"><b>${courseReady(s) ? '🎓 課程完成' : '📝 進修中'}・${POWERS[c.id].icon} ${POWERS[c.id].name}</b><div class="acbar"><i style="width:${Math.min(100, Math.round((s.time - c.from) / Math.max(1, c.until - c.from) * 100))}%"></i></div><p>${courseReady(s) ? `可以領取熟練度 +${gainOf(s, c.id, courseGain(c.k))}` : `再過 ${hours(c.until - s.time)}（遊戲時間），期間照常遊玩就好`}</p>${courseReady(s) ? btn('acclaim', '', '領取成果', true) : ''}</div>` : '';
  const audit = jobs.flatMap((j) => JOBS4[j].powers.map((id) => power(s, 'acaudit', id, ACAD.audit, `旁聽 🪙${af}`, !c && coin >= af, `<em>${JOBS4[j].name}</em> `))).join('');
  return `${now}<h3>技能書研讀<small>熟練度 +${ACAD.book}・立即完成・持有 ${books} 本・今天還能讀 ${Math.max(0, left)} 本</small></h3>${powersOf(s).map((id) => power(s, 'acread', id, ACAD.book, '交 1 本', books > 0 && left > 0)).join('') || none('選擇職業後才能研讀。')}
    <h3>職業專題<small>熟練度 +${ACAD.topic}・${hours(termOf(s, 'topic'))}</small></h3>${powersOf(s).map((id) => power(s, 'actopic', id, ACAD.topic, `進修 🪙${tf}`, !c && coin >= tf)).join('') || none('還沒有職業。')}
    <h3>跨職業旁聽<small>熟練度 +${ACAD.audit}・${hours(termOf(s, 'audit'))}・轉職後就能用上</small></h3>${audit}`;
}
function tomes(s: SaveData): string {
  const got = given(s);
  return `<p class="note">捐出的古籍永遠留在書院，輪迴後加成仍然有效。已收藏 <b>${got.length}/${TOME_IDS.length}</b>，集滿得到稱號「萬卷樓主」。</p><div class="actomes">${TOME_IDS.map((id) => { const t = tomeOf(id), on = got.includes(id), own = !on && stock(s, id) > 0; return `<div class="${on ? 'on' : own ? 'own' : ''}"><div class="ic">${item(id).icon}</div><div><b>${t.name}</b><small>${t.text}</small><small>${on ? '✓ 已收藏' : own ? '你帶著這本書' : `線索：${t.from.at}`}</small></div>${own ? btn('acgive', id, '捐贈', true) : ''}</div>`; }).join('')}</div>`;
}
export const pickName = (p: Pick) => (p.k === 'power' ? `${POWERS[p.id].icon} ${POWERS[p.id].name}` : `${ARM_KINDS[p.id].icon} ${ARM_KINDS[p.id].name}`);
function exam(s: SaveData): string {
  const why = examLock(s), list = examPicks(s), k = list[0]?.k ?? 'arm', m = markOf(k), pr = EXAM.prize, u = k === 'power' ? '' : '%';
  return `<div class="job"><b>🎯 書院後院・實技測驗</b><p>${examSec(s)} 秒內盡量擊中亮起的靶子，擊中後換下一個。${k === 'power' ? `指定的職業技能在考場裡最多 ${EXAM.cool} 秒就能再用，每次施放最多算一個靶。` : `每個靶要用指定的武器命中 ${EXAM.hits} 次（槍械 ${EXAM.shots} 次）。`}每天一次、免費；不消耗彈藥與耐久，也不計入任何紀錄。中途離開以當時的成績計算。</p>
    <div class="acgrades">${(['S', 'A', 'B', 'C'] as Grade[]).map((g) => `<span class="g${g}"><b>${g}</b>${m[g]} 靶以上<small>熟練 +${pr[g]}${u}</small></span>`).join('')}</div><p class="note">${s.acad?.ace ? '已經考過 S 級。' : '第一次拿到 S 級，另外得到 1 本技能書。'}</p></div>${why ? `<p class="miss">${why}</p>` : ''}
    <h3>${k === 'power' ? '選擇要考的技能' : '選擇要考的武器<small>沒有職業，或職業技能都已精通時改考武器</small>'}</h3>${list.map((p) => row(pickName(p).split(' ')[0], pickName(p).split(' ')[1], p.k === 'power' ? supports(p.id) ? `輔助技能：在靶子 ${EXAM.aura} 公尺內施放就算擊中` : '用這個技能打中靶子' : '請先裝備這類武器', btn('examgo', `${p.k}:${p.id}`, why ? '明天再來' : '開始考試', !why))).join('') || none('全部都已精通，沒有需要考的項目。')}`;
}
/** 書院面板：四個分頁 */
export function academyPanel(s: SaveData): string {
  const coin = stock(s, 'token'), ready = courseReady(s), own = TOME_IDS.some((id) => !given(s).includes(id) && stock(s, id) > 0), dot: Record<Page, boolean> = { class: false, course: ready, tome: own, exam: !examLock(s) && examPicks(s).length > 0 };
  const body = { class: () => classes(s, coin), course: () => courses(s, coin), tome: () => tomes(s), exam: () => exam(s) }[page]();
  return `<h2>書院<small class="purse">🪙 ${coin}</small></h2><div class="tabs">${(Object.keys(PAGES) as Page[]).map((k) => `<button data-act="acadtab" data-v="${k}" class="${k === page ? 'on' : ''}" aria-pressed="${k === page}">${PAGES[k]}${dot[k] ? ' <i class="acdot">●</i>' : ''}</button>`).join('')}</div><p class="note acpoint">${page === 'class' ? `今天的學習點 <b>${'●'.repeat(pointLeft(s))}${'○'.repeat(Math.max(0, pointMax(s) - pointLeft(s)))}</b>（${pointLeft(s)}/${pointMax(s)}）` : page === 'course' ? '學者伊蓮：「一次只收一門課，貪多嚼不爛。」' : page === 'tome' ? '學者伊蓮：「書不怕舊，只怕沒有人翻。」' : '學者伊蓮：「紙上寫得再好，也要動手才算數。」'}</p><div class="scroll">${body}</div>`;
}
/** 熟練度提升的說明；升級時附上職業點數 */
export const gainText = (s: SaveData, id: PowerId, r: Learnt) => `${POWERS[id].name}熟練度 +${r.gain!.add}${r.gain!.up ? `，升到 ${r.gain!.lv} 級！職業點數 +${r.gain!.up}${powersOf(s).includes(id) ? '，按 K 到職業樹分配' : '（換到該職業後使用）'}` : `（${masteryOf(s, id).n}/${STEPS[rankOf(masteryOf(s, id))] ?? STEPS.at(-1)}）`}`;
export function academyAct(s: SaveData, act: string, v: string): { err?: string; msgs: string[]; big?: boolean } | null {
  const out = (r: Learnt, msg: () => string) => (r.err ? { err: r.err, msgs: [] } : { msgs: [msg()], big: !!(r.lv || r.gain?.up) }), id = v as PowerId;
  if (act === 'acdrill') { const r = drill(s, v); return out(r, () => gainText(s, id, r)); }
  if (act === 'acread') { const r = readBook(s, v); return out(r, () => gainText(s, id, r)); }
  if (act === 'acarm') { const r = armClass(s, v); return out(r, () => `${ARM_KINDS[v as ArmKind].name}熟練 +${r.add}${r.lv ? `，升到 ${r.lv} 級` : ''}`); }
  if (act === 'accrew') { const r = crewClass(s, Number(v)); return out(r, () => `${crewName(s.crew.find((w) => w.id === Number(v))!.who)}得到 ${r.add} 經驗${r.lv ? `，升到 ${r.lv} 級` : ''}`); }
  if (act === 'actopic' || act === 'acaudit') { const k = act === 'actopic' ? 'topic' : 'audit', err = takeCourse(s, k, v); return err ? { err, msgs: [] } : { msgs: [`開始進修「${POWERS[id].name}」，${hours(termOf(s, k))}後回來領取`] }; }
  if (act === 'acclaim') { const r = claimCourse(s); return out(r, () => gainText(s, r.id!, r)); }
  if (act === 'acgive') { const err = donateTome(s, v); return err ? { err, msgs: [] } : { msgs: [`${item(v).name}收入藏書閣：${tomeOf(v as (typeof TOME_IDS)[number]).text}`], big: true }; }
  return null;
}
