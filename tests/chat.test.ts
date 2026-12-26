import { expect, it } from 'vitest';
import { BEASTS } from '../shared/beast.ts';
import * as C from '../shared/chat.ts';
import { CREW_NAMES } from '../shared/crew.ts';
import type { Worker } from '../shared/crew.ts';
import { moodOf } from '../shared/mood.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { CTX, VOICES } from '../shared/voice.ts';

const r = () => 0.4;
const man = (id: number, who: number, o: Partial<Worker> = {}): Worker => ({ id, who, job: 'guard', food: 80, last: 0, mood: 60, hours: 0, ...o }) as Worker;
const base = (...crew: Worker[]): SaveData => { const s = newSave(); s.time = 10 * 1440 + 720; for (const w of crew) w.last = s.time; s.crew = crew; s.nextId = 9999; return s; };
const said = (s: SaveData, w: Worker, n = 30) => Array.from({ length: n }, () => C.speak(s, w));

it('十七位同伴各有完整台詞與三個話題，彼此沒有共用的句子', () => {
  expect(VOICES).toHaveLength(CREW_NAMES.length + BEASTS.length); const all: string[] = [];
  for (const [i, v] of VOICES.entries()) {
    for (const c of CTX) { expect(v.l[c]?.length, `${i} ${c}`).toBeGreaterThan(0); all.push(...v.l[c]); }
    if (i >= CREW_NAMES.length) { expect(v.l.pact!.length).toBeGreaterThan(0); all.push(...v.l.pact!); }
    expect(v.talk).toHaveLength(3);
    for (const t of v.talk) { all.push(t.say, ...t.r.map((x) => x[1])); expect(t.r.length === 2 || t.r.length === 3).toBe(true); for (const x of t.r) { expect(Math.abs(x[2])).toBeLessThanOrEqual(6); expect(x[3]).toBeTruthy(); } expect(Math.max(...t.r.map((x) => x[2]))).toBeGreaterThan(0); }
  }
  expect(all.filter((x, i) => all.indexOf(x) !== i)).toEqual([]);
});
it('台詞依狀態選擇：受傷與太餓最優先，其次是剛發生的事，最後才是日常', () => {
  const w = man(1, 0), s = base(w), v = VOICES[0].l;
  w.hurt = s.time + 500; expect(v.hurt).toContain(C.speak(s, w, r)); delete w.hurt; delete w.talk; w.food = 0; expect(v.hungry).toContain(C.speak(s, w, r));
  w.food = 80; delete w.talk; C.tell(s, 'boss', { name: '屠夫' }); const line = C.speak(s, w, r); expect(v.boss.map((x) => x.replaceAll('{b}', '屠夫'))).toContain(line); expect(line).not.toContain('{');
  s.time += C.FRESH + 1; delete w.talk; expect(C.contexts(s, w)).toHaveLength(1); // 隔天就不再提
  const m = man(2, 5, { hurt: s.time + 500 }); s.crew.push(m); delete w.talk; const t = C.speak(s, w, r); expect(v.mate.map((x) => x.replaceAll('{m}', CREW_NAMES[5]))).toContain(t);
});
it('最近說過的不會馬上重複，也不會留下沒填好的名字', () => {
  for (const who of [0, 6, 11, 100, 104]) {
    const w = man(1, who, { job: 'cook' }), s = base(w), l = said(s, w); for (let i = 1; i < l.length; i++) expect(l[i]).not.toBe(l[i - 1]);
    expect(new Set(l.slice(0, 3)).size).toBe(3); expect(l.join()).not.toMatch(/[{}]/); expect(w.talk!.seen!.length).toBeLessThanOrEqual(C.CHAT.keep);
  }
});
it('每人每天第一次聊天才會改變心情，隔天恢復；三個話題輪流', () => {
  const w = man(1, 3), o = man(2, 4), s = base(w, o), was = moodOf(w), a = C.topicOf(w, r), one = C.reply(s, w, a, 0);
  expect(typeof one).toBe('object'); if (typeof one === 'string') return; expect(moodOf(w) - was).toBe(one.add); expect(one.why).toBeTruthy();
  const now = moodOf(w), two = C.reply(s, w, C.topicOf(w, r), 0); expect(two).toMatchObject({ add: 0 }); expect(moodOf(w)).toBe(now); expect(C.chatted(s, o)).toBe(false);
  s.time += 1440; expect(C.chatted(s, w)).toBe(false); expect(C.reply(s, w, 9, 0)).toBe('沒有這個回應'); w.trip = { i: 0, to: s.time + 9, seed: 1 }; expect(typeof C.reply(s, w, 0, 0)).toBe('string');
  const n = man(3, 2), seen = [0, 1, 2].map(() => C.topicOf(n, r)); expect(new Set(seen).size).toBe(3);
});
it('契約還在的獸人心情不會超過上限，也只說契約期間的話', () => {
  const w = man(1, 100, { pact: true, mood: 60 }), s = base(w); for (let d = 0; d < 6; d++) { const x = C.reply(s, w, C.topicOf(w), 0); expect(typeof x).toBe('object'); expect(moodOf(w)).toBeLessThanOrEqual(60); s.time += 1440; }
  expect(C.contexts(s, w).flat()).toContain('pact'); expect(C.contexts(s, w).flat()).not.toContain('pal');
});
it('待處理的事指向正確的小分頁；外出時不提醒', () => {
  const w = man(1, 0, { xp: 500 }), s = base(w); expect(C.matters(s, w).map((m) => [m.k, m.tab])).toContainEqual(['perk', 'grow']);
  w.hurt = s.time + 100; w.bring = [{ id: 'wood', n: 1 }] as Worker['bring']; const k = C.matters(s, w); expect(k[0]).toMatchObject({ k: 'bring', tab: 'job' }); expect(k.map((m) => m.k)).toContain('hurt');
  w.trip = { i: 0, to: s.time + 9, seed: 1 }; expect(C.matters(s, w)).toEqual([]);
});
it('全員改守衛後可以恢復原本的工作', () => {
  const s = base(man(1, 0, { job: 'cook' }), man(2, 1), man(3, 2, { job: 'mend' })); expect(C.allGuard(s)).toBe(2); expect(s.crew.every((w) => w.job === 'guard')).toBe(true); expect(validateSave(s)).toBeNull();
  expect(C.allBack(s)).toBe(2); expect(s.crew.map((w) => w.job)).toEqual(['cook', 'guard', 'mend']); expect(s.crew.some((w) => w.was)).toBe(false);
});
it('舊存檔可以直接使用；聊天紀錄與近況有檢查', () => {
  const s = base(man(1, 0)); expect(validateSave(s)).toBeNull(); C.speak(s, s.crew[0]); C.reply(s, s.crew[0], 0, 0); C.tell(s, 'horde'); C.tell(s, 'boss', { name: '屠夫' }); C.tell(s, 'bed', { id: 1 }); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
  const bad = (f: (x: SaveData) => void) => { const x = structuredClone(s); f(x); expect(validateSave(x)).not.toBeNull(); };
  bad((x) => { x.crew[0].talk = { day: -1 }; }); bad((x) => { x.crew[0].talk = { seen: Array(99).fill('hi0') }; }); bad((x) => { (x.crew[0] as { was?: string }).was = 'king'; }); bad((x) => { (x as unknown as { buzz: unknown }).buzz = { nope: { at: 1 } }; }); bad((x) => { x.buzz = { boss: { at: -5 } }; });
});
