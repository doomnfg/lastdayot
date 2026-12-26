import { goalHint, goalName, jobOf, jobReady, KINDS, progOf, RANKS } from './adventure.ts';
import type { Goal } from './adventure.ts';
import { courseReady } from './academy.ts';
import { POWERS } from './job.ts';
import { bountyOf } from './bounty.ts';
import { questName, questOf, questProg } from './quests.ts';
import { GRADE_IDS, gatesOpen } from './realm.ts';
import type { EnemyType } from './zones.ts';
import type { SaveData } from './save.ts';
import { storyOf, storyReady, storyText } from './village.ts';
import { ZONE_IDS, ZONES } from './zones.ts';
import type { ZoneId } from './zones.ts';

/** 已接的任務要去哪裡，標在世界地圖上 */
export interface Errand { icon: string; name: string; text: string; /** 地圖上的地點；空的代表不限地點 */ z: ZoneId[]; ok?: boolean; note?: string }
const up = (z: ZoneId): ZoneId => ZONES[z].up ?? z;
/** 出沒最多的地點，最多三處；優先挑等級已開放的 */
export function hauntsOf(t: readonly EnemyType[], lv: number): ZoneId[] {
  const n = new Map<ZoneId, number>();
  for (const id of ZONE_IDS) { if (id === 'festhall') continue; const c = t.reduce((a, k) => a + (ZONES[id].enemies[k] ?? 0), 0); if (c) n.set(up(id), (n.get(up(id)) ?? 0) + c); }
  const all = [...n], open = all.filter(([z]) => lv >= (ZONES[z].lv ?? 1)), use = (open.length ? open : all).sort((a, b) => b[1] - a[1]);
  return use.filter(([, c]) => c >= use[0][1] * 0.4).slice(0, 3).map(([z]) => z);
}
function whereGoal(s: SaveData, g: Goal): { z: ZoneId[]; note?: string } {
  switch (g.k) {
    case 'kill': { const z = hauntsOf(g.t, s.player.level); return { z, note: goalHint(g) || undefined }; }
    case 'search': case 'mail': return { z: [up(g.z)] };
    case 'maze': return { z: ['maze'] };
    case 'realm': { const z = gatesOpen(s).filter((r) => GRADE_IDS.indexOf(r.g) >= GRADE_IDS.indexOf(g.g)).map((r) => r.z); return z.length ? { z } : { z, note: '等待符合等級的傳送門出現' }; }
    case 'horde': return { z: ['home'] };
    case 'escort': return s.escort ? { z: [up(s.escort.z)] } : { z: ['village'], note: goalHint(g) };
    case 'siege': case 'bounty': return { z: ['village'], note: goalHint(g) || undefined };
    case 'bring': return { z: [], note: '材料來源不限，備齊後到公會交件' };
  }
}
export function errands(s: SaveData): Errand[] {
  const out: Errand[] = [], story = s.village.on ? storyOf(s) : undefined;
  for (const st of s.adv.list) {
    const j = jobOf(st.id), p = progOf(s, st), icon = j.exam ? '🏅' : j.saga ? '📖' : KINDS[j.kind].icon, name = `[${RANKS[j.rank]}] ${j.name}`;
    if (jobReady(s, st)) { out.push({ icon, name, text: '回冒險者公會交件', z: ['village'], ok: true }); continue; }
    const left = j.goals.map((g, i) => ({ g, i })).filter(({ g, i }) => p[i] < g.n), at = left.map(({ g }) => whereGoal(s, g));
    out.push({ icon, name, text: left.map(({ g, i }) => `${goalName(g)} ${p[i]}/${g.n}`).join('、'), z: [...new Set(at.flatMap((x) => x.z))], note: at.map((x) => x.note).filter(Boolean).join('；') || undefined });
  }
  if (courseReady(s)) out.push({ icon: '🎓', name: `進修・${POWERS[s.acad!.on!.id].name}`, text: '課程完成，回書院領取', z: ['village'], ok: true });
  if (story) { const ok = storyReady(s); out.push({ icon: '🏘️', name: story.name, text: ok ? '回河谷村回報' : storyText(s, story), z: ok ? ['village'] : story.kill ? hauntsOf([story.kill[0]], s.player.level) : [], ok }); }
  for (const q of s.quests.list) {
    if (!q.on || q.done) continue;
    const d = questOf(q), n = questProg(s, q), ok = n >= d.n;
    out.push({ icon: '📋', name: '舊任務', text: ok ? `${questName(d)}・回公會領獎` : `${questName(d)} ${n}/${d.n}`, z: ok ? ['village'] : d.k === 'kill' ? hauntsOf([d.t], s.player.level) : d.k === 'mail' ? [up(d.z)] : [], ok });
  }
  for (const q of s.bounty?.list ?? []) if (q.on && !q.done) { const b = bountyOf(q); out.push({ icon: '☠️', name: `懸賞・${b.name}`, text: '找出並擊倒目標', z: [up(b.z)] }); }
  return out;
}
