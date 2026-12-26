import { goalName, jobOf, jobReady, KINDS, progOf, RANKS } from '../../shared/adventure.ts';
import { bountyOf, DIRS } from '../../shared/bounty.ts';
import { BONDS, bondOf, errandOf, errandReady, errandText } from '../../shared/bond.ts';
import type { BondId } from '../../shared/bond.ts';
import { festOf } from '../../shared/festival.ts';
import { questNow } from '../../shared/festquest.ts';
import { eventNow, EVENTS } from '../../shared/happen.ts';
import { questName, questOf, questProg } from '../../shared/quests.ts';
import { owned, whereFrom } from '../../shared/follow.ts';
import { courseReady } from '../../shared/academy.ts';
import { POWERS } from '../../shared/job.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { storyOf, storyReady, storyText } from '../../shared/village.ts';
import { progress, ready, UNIQUES } from '../../shared/unique.ts';
import { urgentNow, URGENTS } from '../../shared/urgent.ts';
import { ZONES } from '../../shared/zones.ts';
import { modal } from './ui.ts';

/** 任務追蹤：同時最多顯示三項；釘選的優先，其餘依急迫程度補上 */
export interface Track { id: string; icon: string; name: string; text: string; /** 0–1 */ f?: number; ok?: boolean }
export const TRACKS = 3;
const KEY = 'ld.track';
interface Pref { shut: boolean; pins: string[] }
const load = (): Pref => { try { const p = JSON.parse(localStorage.getItem(KEY) ?? '') as Pref; return { shut: !!p.shut, pins: Array.isArray(p.pins) ? p.pins.map(String).slice(0, TRACKS) : [] }; } catch { return { shut: document.body.classList.contains('touch'), pins: [] }; } };
let pref: Pref | null = null;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch { /* 無法儲存時只影響下次開啟 */ } };

/** 目前可以追蹤的所有任務，依急迫程度排列 */
export function tracks(s: SaveData): Track[] {
  const out: Track[] = [], ev = eventNow(s), fq = questNow(s), story = s.village.on ? storyOf(s) : undefined;
  if (ev) {
    const here = ev.z === s.player.zone, hp = ev.k === 'rescue' ? ev.hp : undefined;
    out.push({ id: 'event', icon: EVENTS[ev.k].icon, name: EVENTS[ev.k].name, text: hp !== undefined ? `倖存者生命 ${Math.ceil(hp)}%${here ? '，快清掉喪屍' : ''}` : here ? '就在這張地圖' : `前往${ZONES[ev.z].name.replace(' 1F', '')}`, f: hp === undefined ? undefined : hp / 100 });
  }
  const urg = urgentNow(s);
  if (urg) out.push({ id: 'urgent', icon: URGENTS[urg.k].icon, name: `緊急委託・${URGENTS[urg.k].name}`, text: urg.z === s.player.zone ? `守住三波 ${urg.wave}/3` : `前往${ZONES[urg.z].name.replace(' 1F', '')}`, f: urg.wave / 3 });
  if (fq) out.push({ id: 'fest', icon: festOf(s)!.icon, name: fq.title, text: `${fq.text}${fq.max > 1 && !fq.hand ? ` ${fq.n}/${fq.max}` : ''}`, f: fq.max > 1 ? fq.n / fq.max : undefined, ok: fq.ok });
  for (const f of s.follow ?? []) {
    const c = Object.entries(f.cost), lack = c.filter(([id, n]) => owned(s, id) < n!);
    out.push({ id: `f:${f.name}`, icon: '🧰', name: f.name, text: lack.length ? lack.slice(0, 3).map(([id, n]) => `${item(id).name} ${owned(s, id)}/${n}${whereFrom(id) ? `（${whereFrom(id)}）` : ''}`).join('、') + (lack.length > 3 ? '…' : '') : '材料齊了，回去製作', f: c.reduce((a, [id, n]) => a + Math.min(1, owned(s, id) / n!), 0) / c.length, ok: !lack.length });
  }
  if (courseReady(s)) out.push({ id: 'study', icon: '🎓', name: `進修・${POWERS[s.acad!.on!.id].name}`, text: '課程完成，回書院領取', f: 1, ok: true });
  if (story) out.push({ id: 'story', icon: '🏘️', name: story.name, text: storyReady(s) ? '回河谷村回報' : storyText(s, story), ok: storyReady(s) });
  s.quests.list.forEach((q, i) => {
    if (!q.on || q.done) return;
    const d = questOf(q), n = questProg(s, q);
    out.push({ id: `daily${i}`, icon: '📋', name: '舊任務', text: `${questName(d)} ${Math.min(n, d.n)}/${d.n}`, f: Math.min(1, n / d.n), ok: n >= d.n });
  });
  s.adv.list.forEach((st) => {
    const j = jobOf(st.id), p = progOf(s, st), ok = jobReady(s, st), left = j.goals.map((g, i) => [g, i] as const).filter(([g, i]) => p[i] < g.n);
    out.push({ id: `job:${st.id}`, icon: j.exam ? '🏅' : j.saga ? '📖' : KINDS[j.kind].icon, name: `${j.exam ? '' : `[${RANKS[j.rank]}] `}${j.name}`, text: ok ? '回冒險者公會交件' : left.map(([g, i]) => `${goalName(g)} ${p[i]}/${g.n}`).join('、'), f: j.goals.reduce((a, g, i) => a + p[i] / g.n, 0) / j.goals.length, ok });
  });
  s.bounty?.list.forEach((q, i) => { if (!q.on || q.done) return; const b = bountyOf(q); out.push({ id: `bounty${i}`, icon: '☠️', name: `懸賞・${b.name}`, text: `${ZONES[b.z].name.replace(' 1F', '')}的${DIRS[b.dir]}${b.z === s.player.zone ? '，就在這張地圖' : ''}` }); });
  for (const id of Object.keys(BONDS) as BondId[]) if (bondOf(s, id).on && errandOf(s, id)) out.push({ id: `bond:${id}`, icon: BONDS[id].icon, name: errandOf(s, id)!.name, text: errandReady(s, id) ? '回去找對方' : errandText(s, id), ok: errandReady(s, id) });
  const u = s.uniq?.on?.id;
  if (u) { const g = UNIQUES[u].goals, p = progress(s, u); out.push({ id: 'uniq', icon: UNIQUES[u].icon, name: `試煉・${UNIQUES[u].name}`, text: ready(s) ? '到技能頁領悟' : g.map((x, i) => `${x.text} ${p[i]}/${x.n}`).join('、'), f: g.reduce((a, x, i) => a + p[i] / x.n, 0) / g.length, ok: ready(s) }); }
  return out;
}
export const shown = (all: Track[], pins: string[]) => [...all.filter((t) => pins.includes(t.id)), ...all.filter((t) => !pins.includes(t.id))].slice(0, TRACKS);

export function trackHtml(s: SaveData): string {
  pref ??= load();
  const all = tracks(s);
  if (!all.length) return '';
  const list = shown(all, pref.pins), row = (t: Track) => `<div class="trk ${t.ok ? 'ok' : ''}"><b><em>${t.icon}</em> ${t.name}</b><span>${t.text}${t.ok ? ' ✓' : ''}</span>${t.f !== undefined ? `<i><u style="width:${Math.round(t.f * 100)}%"></u></i>` : ''}</div>`;
  return `<div class="trkhead"><button data-trk="fold" aria-expanded="${!pref.shut}">📌 任務 ${all.length}${all.some((t) => t.ok) ? '・可回報' : ''} ${pref.shut ? '▸' : '▾'}</button>${pref.shut ? '' : '<button data-trk="pick" aria-label="選擇要追蹤的任務">⚙</button>'}</div>${pref.shut ? '' : list.map(row).join('')}`;
}
/** 展開收合與選擇要追蹤的任務 */
export function trackFold() { pref ??= load(); pref.shut = !pref.shut; keep(); }
export function trackPick(s: SaveData, done: () => void) {
  pref ??= load();
  const m = modal('<div class="card trkpick"><h2>任務追蹤</h2><p>釘選最多三項，其餘自動依急迫程度補上。</p><div class="stack"></div><button class="main" id="trkok">完成</button></div>'), box = m.querySelector<HTMLElement>('.stack')!;
  const draw = () => {
    const all = tracks(s); pref!.pins = pref!.pins.filter((id) => all.some((t) => t.id === id));
    box.innerHTML = all.map((t) => { const on = pref!.pins.includes(t.id); return `<button data-pin="${t.id}" aria-pressed="${on}" class="${on ? 'on' : ''}" ${!on && pref!.pins.length >= TRACKS ? 'disabled' : ''}><b>${on ? '📌' : '　'} ${t.icon} ${t.name}</b><small>${t.text}</small></button>`; }).join('');
  };
  box.onclick = (e) => { const id = (e.target as HTMLElement).closest<HTMLElement>('[data-pin]')?.dataset.pin; if (!id) return; pref!.pins = pref!.pins.includes(id) ? pref!.pins.filter((x) => x !== id) : [...pref!.pins, id]; keep(); draw(); };
  m.querySelector<HTMLElement>('#trkok')!.onclick = done;
  draw();
}
