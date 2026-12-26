import { expect, test } from 'vitest';
import * as B from '../client/src/binds.ts';
import { blocked } from '../client/src/physics.ts';
import * as BO from '../shared/bounty.ts';
import * as C from '../shared/crosstrade.ts';
import { petDamage, petMaxHp } from '../shared/events.ts';
import type { Pet } from '../shared/events.ts';
import * as L from '../shared/lord.ts';
import { MOVE_LOOK } from '../shared/movelook.ts';
import { MOVES } from '../shared/moves.ts';
import { REALM_GRADES, REALMS } from '../shared/realm.ts';
import { hurtPlayer } from '../shared/rules.ts';
import { MACHINES } from '../shared/slots.ts';
import { PRIZES } from '../shared/tier.ts';
import { FESTS, waresOf } from '../shared/festival.ts';
import { homeView, visitSave } from '../shared/homes.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { isItem, item, ITEMS } from '../shared/items.ts';
import * as P from '../shared/petskill.ts';
import { decode, encode, capture } from '../shared/plans.ts';
import { demolish, placeBuild } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import * as S from '../shared/secret.ts';
import { lined, stanceOf } from '../shared/stance.ts';
import { enterZone, generate } from '../shared/worldgen.ts';
import { villageDay } from '../shared/village.ts';
import { ENEMIES, ZONES } from '../shared/zones.ts';

test('自訂按鍵：互換、還原、不合理的設定會忽略，說明文字跟著改', () => {
  let m = B.rebind({}, 'KeyF', 'Minus'); expect(B.toAction('Minus', m)).toBe('KeyF'); expect(B.toAction('KeyF', m)).toBe(B.OFF);
  m = B.rebind({}, 'KeyE', 'KeyQ'); expect([B.toAction('KeyQ', m), B.toAction('KeyE', m)]).toEqual(['KeyE', 'KeyQ']); expect(B.rebind(m, 'KeyE', 'KeyE')).toEqual({});
  expect(B.parseBinds('壞掉')).toEqual({}); expect(B.parseBinds('{"KeyE":"Escape"}')).toEqual({}); expect(B.parseBinds('{"KeyE":"KeyQ"}')).toEqual({}); expect(B.toAction('ArrowUp', m)).toBe('ArrowUp');
  expect(B.bindText('E 採集樹枝', m)).toBe('Q 採集樹枝'); expect(B.bindText('按住 E 挖掘（K）', m)).toBe('按住 Q 挖掘（K）');
});
test('按鍵定義：I 不屬於任何功能（固定開背包）；P 舉盾、R 坐騎；舊的自訂按鍵依功能搬過去', () => {
  const name = Object.fromEntries(B.BINDS.flatMap(([, l]) => l));
  expect(name.KeyI).toBeUndefined(); expect(B.toAction('KeyI', {})).toBe('KeyI'); expect(name.KeyP).toContain('舉盾'); expect(name.KeyR).toContain('坐騎'); expect(name.Semicolon).toBe('裝水'); expect(B.keyBar()).toContain('Tab／I 背包');
  expect(B.parseBinds('{"KeyP":"Minus","KeyR":"Slash"}')).toEqual({ KeyR: 'Minus', Semicolon: 'Slash' }); // 0.82.0 以前：坐騎、裝水
  expect(B.parseBinds('{"KeyP":"KeyR","KeyR":"KeyP"}')).toEqual({ Semicolon: 'KeyP', KeyP: 'Semicolon' });
  expect(B.parseBinds('{"KeyP":"Quote","v":"2"}')).toEqual({ KeyP: 'Quote', Quote: 'KeyP' }); // 召喚物指令改用空出來的鍵，保留玩家的設定
  expect(B.parseBinds('{"Space":"BracketLeft"}')).toEqual({ Space: 'BracketLeft', BracketLeft: 'Space' }); // 新功能的預設鍵被占用時換成空出來的鍵
  expect(B.parseBinds('{"KeyF":"Semicolon","KeyE":"KeyF"}')).toEqual({ KeyF: 'Semicolon', KeyE: 'KeyF', Semicolon: 'KeyE' });
  expect(B.bindText('E 拋竿釣魚・; 裝髒水', { Semicolon: 'Slash' })).toBe('E 拋竿釣魚・/ 裝髒水');
});
test('每把近戰武器都有招式；突刺只打同一直線', () => {
  for (const id of Object.keys(ITEMS)) if (isItem(id) && item(id).weapon) expect(stanceOf(id, item(id).weapon) !== 'fist', id).toBe(!item(id).weapon!.ammo);
  expect(lined([{ x: 0, z: 3 }, { x: 0.4, z: 1 }, { x: 2, z: 2 }, { x: 0, z: -2 }], 0, 0, 0, 1, 4, 0.75)).toEqual([{ x: 0.4, z: 1 }, { x: 0, z: 3 }]);
});
test('賞金：每天五隻，同一天固定，地點不重複也符合等級；位置在公告的方位', () => {
  let hit = 0, all = 0;
  for (let d = 0; d < 40; d++) for (const lv of [1, 8, 30]) {
    const l = BO.bountiesOf(d, lv); expect(l).toEqual(BO.bountiesOf(d, lv)); expect(new Set(l.map((b) => b.z)).size).toBe(5); expect(l.map((b) => b.stars)).toEqual([1, 2, 3, 4, 5]);
    for (const b of l.slice(0, 3)) { expect(ENEMIES[b.t]).toBeTruthy(); expect(ZONES[b.z].danger).toBeLessThanOrEqual(lv < 8 ? 3 : 5); }
    if (d < 6) { const s = newSave(); s.time = d * 1440 + 720; s.player.level = lv; BO.refreshBounty(s); s.bounty!.list.forEach((q, i) => { const b = BO.bountyOf(q), p = BO.bountySpot(s, i, generate(b.z, 5 + d)); all++; if (BO.dirOf(p.x, p.z) === b.dir) hit++; }); }
  }
  expect(hit / all).toBeGreaterThan(0.9); expect([BO.dirOf(0, -5), BO.dirOf(5, 0), BO.dirOf(0, 5), BO.dirOf(-5, 0)]).toEqual([0, 2, 4, 6]);
});
test('賞金：接下、結案一次、隔天作廢、徽章兌換', () => {
  const s = newSave(); expect(validateSave(s)).toBeNull(); expect(BO.refreshBounty(s)).toBe(true); expect(BO.refreshBounty(s)).toBe(false); expect(validateSave(s)).toBeNull();
  expect(BO.beatBounty(s, 0)).toBeNull(); expect(BO.takeBounty(s, 0)).toBeNull(); expect(BO.takeBounty(s, 0)).toBeTruthy(); const z = BO.bountyOf(s.bounty!.list[0]).z; expect(BO.bountyIn(s, z)).toEqual([0]);
  expect(BO.beatBounty(s, 0)).toBeTruthy(); expect(BO.beatBounty(s, 0)).toBeNull(); expect(BO.bountyIn(s, z)).toEqual([]); expect(s.bounty!.total).toBe(1);
  expect([BO.bountyIndex('bounty2'), BO.bountyIndex('bountyk1_0'), BO.bountyIndex('walker1')]).toEqual([2, -1, -1]);
  s.time += 1440; expect(BO.refreshBounty(s)).toBe(true); expect(s.bounty!.list.every((q) => !q.on)).toBe(true); expect(s.bounty!.total).toBe(1);
  s.inv.fill(null); expect(BO.buyBadge(s, 0)).toBeTruthy(); addItem(s.inv, 'hunter_badge', 43); BO.BADGE_SHOP.forEach((o, i) => { if (o.id === 'blueprint' || o.id === 'hunter_blade') expect(BO.buyBadge(s, i)).toBeNull(); }); expect(count(s.inv, 'hunter_badge')).toBe(0); expect(count(s.inv, 'hunter_blade')).toBe(1);
  s.bounty!.list[0].done = true; expect(validateSave(s)).toBe('賞金錯誤');
});
test('萬界交易：每天四個世界，要的是買得到的材料；換完就沒有，隔天重來', () => {
  const rare = new Set<string>(), seen = new Set<string>();
  for (let d = 0; d < 60; d++) { const l = C.dealsOf(d).filter((x) => x.kind === 'swap'); expect(l).toHaveLength(4); expect(new Set(l.map((x) => x.w)).size).toBe(4); expect(l.filter((x) => x.stock === 1)).toHaveLength(1); for (const x of l) { seen.add(JSON.stringify(x.want)); if (x.stock === 1) rare.add(x.get); for (const [id, n] of Object.entries(x.want)) { expect(isItem(id), id).toBe(true); expect(n).toBeGreaterThan(0); } } }
  expect(rare.has('gene1')).toBe(true); expect(rare.size).toBeGreaterThan(2); expect(seen.size).toBeGreaterThan(60);
  const s = newSave(); s.inv.fill(null); expect(C.crossTrade(s, 0)).toBe('材料不足'); expect(s.cross).toBeUndefined();
  const day = villageDay(s), i = C.dealsOf(day).findIndex((d) => d.stock === 2), d = C.dealsOf(day)[i]; for (const [id, n] of Object.entries(d.want)) addItem(s.inv, id, n * 2);
  expect(C.crossTrade(s, i)).toBeNull(); expect(C.crossTrade(s, i)).toBeNull(); expect(C.crossTrade(s, i)).toContain('換夠'); expect(count(s.inv, d.get)).toBe(2); expect(validateSave(s)).toBeNull(); s.time += 1440; expect(C.crossLeft(s, i)).toBeGreaterThan(0);
  s.cross!.used = [1]; expect(validateSave(s)).toBe('萬界交易錯誤');
});
test('隱藏地點：原有的箱子與敵人不變，殘牆擋在正面，走得進去', () => {
  for (const z of S.SECRET_ZONES) for (let seed = 1; seed <= 25; seed++) {
    const w = generate(z, seed), b = w.boxes.filter((x) => x.id === S.CELLAR); expect(b, `${z}${seed}`).toHaveLength(1); expect(w.boxes.at(-1)).toBe(b[0]);
    const hid = w.walls.filter((r) => r.hid), cs = w.walls.map((r) => ({ ...r, tall: true })); expect(hid.length === 2 || hid.length === 6).toBe(true);
    for (const p of [b[0], ...(w.tunnels ?? [])]) { expect(!!blocked(cs, p.x, p.z, p.x, p.z + 4), '南面有牆').toBe(true); expect(!!blocked(cs, p.x, p.z, p.x - 1.6, p.z - 1.6), '西北進得去').toBe(false); for (const e of w.enemies) expect(Math.hypot(e.x - p.x, e.z - p.z)).toBeGreaterThan(3.9); }
    if (w.tunnels) expect(w.tunnels.map((t) => t.to)).toEqual([1, 0]);
  }
  expect(generate('cave', 3).tunnels).toBeUndefined();
  const s = newSave(), st = enterZone(s, 'forest', 4); expect(S.spot(st, 't0')).toBe(true); expect(S.spot(st, 't0')).toBe(false); expect(S.firstFind(s, 'forest')).toBe(S.FIRST_FIND); expect(S.firstFind(s, 'forest')).toBe(0); expect(validateSave(s)).toBeNull();
  const n = Array.from({ length: 400 }, (_, i) => S.lurkers('forest', i)).filter((l) => l.length).length; expect(n / 400).toBeGreaterThan(0.25); expect(n / 400).toBeLessThan(0.45);
});
test('展示架：參觀時看得到物品，只公開種類；拆除前要清空；藍圖可用', () => {
  const s = newSave(); s.player.level = 9; addItem(s.inv, 'plank', 40); addItem(s.inv, 'iron_bar', 9); addItem(s.inv, 'cloth', 9); addItem(s.inv, 'nails', 9); addItem(s.inv, 'leather', 9);
  const a = placeBuild(s, 'stand', 4, 4, 0), b = placeBuild(s, 'trophy', 6, 4, 0); if (typeof a === 'string' || typeof b === 'string') throw new Error(`${a}${b}`);
  a.box![0] = { ...newStack('hunter_blade'), a: ['crit'] }; b.box![4] = newStack('mark_might', 3); expect(validateSave(s)).toBeNull(); expect(demolish(s, a)).toBeTruthy();
  const v = homeView({ id: 1, name: '甲', builds: 2, level: 9, time: 0, likes: 0, liked: 0, gifted: 0, data: JSON.stringify(s.builds) }); expect(JSON.stringify(v)).not.toContain('crit');
  const g = visitSave(newSave(), v), seen = g.builds.filter((x) => x.t === 'stand' || x.t === 'trophy'); expect(seen.map((x) => x.box?.map((q) => q?.id ?? 0))).toEqual([['hunter_blade'], [0, 0, 0, 0, 'mark_might', 0]]);
  visitSave(newSave(), { ...v, show: undefined }); visitSave(newSave(), { ...v, show: [[0, ['constructor', 'nope']], [99, ['wood']]] }); expect(decode(encode(capture(s.builds)))).toEqual(capture(s.builds));
});
test('寵物技能：點數、加大馱袋、重置時東西不會不見', () => {
  const s = newSave(), p: Pet = { hp: 50, food: 80, level: 1, xp: 0, mode: 'follow', downUntil: 0, pack: Array(6).fill(null) }; s.pet = p; expect([1, 2, 4, 5, 8, 10].map(P.petPoints)).toEqual([0, 1, 1, 2, 3, 3]);
  expect(P.learnPet(p, 'saddle')).toBeTruthy(); p.level = 8; const hp = petMaxHp(p), dmg = petDamage(s); for (const k of ['saddle', 'tough', 'fierce'] as const) expect(P.learnPet(p, k)).toBeNull(); expect(P.learnPet(p, 'pounce')).toBeTruthy();
  expect(p.pack).toHaveLength(12); expect(petMaxHp(p)).toBeGreaterThan(hp); expect(petDamage(s)).toBeGreaterThan(dmg); expect(validateSave(s)).toBeNull();
  p.pack.forEach((_, i) => { p.pack[i] = { id: 'wood', n: i + 1 }; }); addItem(s.inv, 'token', 50); expect(P.resetPet(s, p)).toContain('馱袋'); for (let i = 0; i < 6; i++) p.pack[i] = null;
  expect(P.resetPet(s, p)).toBeNull(); expect(p.pack.map((x) => x?.n)).toEqual([7, 8, 9, 10, 11, 12]); expect(count(s.inv, 'token')).toBe(30); expect(validateSave(s)).toBeNull();
  p.sk = ['tough', 'tough']; expect(validateSave(s)).toBe('pet 錯誤');
});
test('S 級異世界：每隻首領都有狂暴絕招與手下，減傷有上限，其他等級不受影響', () => {
  for (const w of Object.values(REALMS)) for (const b of w.bosses) { const own = L.LORD_MOVES[b]!; expect(L.LORD_KIN[b]).toBeTruthy(); expect(own.length).toBeGreaterThan(0); for (const m of own) { expect(MOVE_LOOK[m.name], m.name).toBeTruthy(); expect(m.wind).toBeGreaterThanOrEqual(0.75); expect(MOVES[b]!.some((x) => x.name === m.name)).toBe(false); } }
  expect([1, 0.61, 0.6, 0.31, 0.3, 0.01].map((h) => L.lordStage(h))).toEqual([0, 0, 1, 1, 2, 2]); expect(L.lordStage(1, true)).toBe(1);
  const { S, A } = REALM_GRADES; expect(A.press).toBeUndefined(); expect(S.boss / A.boss).toBeGreaterThan(3); expect(S.press!.guard).toBeLessThan(0.8);
  const s = newSave(); s.equip = s.equip.map((_, i) => [newStack('meteor_helmet'), newStack('meteor_vest'), newStack('meteor_boots')][i] ?? null); s.player.hp = 100; const free = hurtPlayer(s, 100, 1); s.player.hp = 100; expect(hurtPlayer(s, 100, 1, 0.3)).toBe(70); expect(free).toBeLessThan(70);
});
test('門禁卡是進場用的，不出現在任何獎品裡', () => {
  const all = [...MACHINES.flatMap((m) => Object.values(m.pool).flat().map((p) => p[0])), ...PRIZES.map((p) => p[0]), ...Object.values(FESTS).flatMap((f) => waresOf(f).map((x) => x.id))];
  expect(all).not.toContain('keycard'); expect(all).not.toContain('lab_card');
});
