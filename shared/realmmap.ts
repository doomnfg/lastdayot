import { REALM_CASTS } from './fishing.ts';
import { rollGem } from './gem.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { isMystery } from './job.ts';
import { dropPlans } from './learn.ts';
import { teach } from './mentor.ts';
import type { Taught } from './mentor.ts';
import { gateCorpse, GATES, gatesOpen, GRADE_IDS, gradeRank, LUCK_IDS, LUCKS, REALM_GRADES, REALM_IDS, REALM_LV, realmLog, REALMS, secretDone } from './realm.ts';
import type { LuckId, Realm, RealmGrade, RealmId } from './realm.ts';
import { maxHp } from './rules.ts';
import type { Bag, SaveData, ZoneState } from './save.ts';
import { pay, stock } from './stock.ts';
import { arrival, CAVE_CELL, hash, irand, openSpot, rng } from './worldgen.ts';
import type { Decor, World } from './worldgen.ts';
import { ZONES } from './zones.ts';
import type { ZoneId } from './zones.ts';

type Rand = () => number;
/** 傳送門會出現的地圖 */
const PLACES: ZoneId[] = ['forest', 'quarry', 'gas', 'hospital', 'mall', 'base'];
/** 隔幾個遊戲小時出現下一座；已經開滿時，等有一座關閉再重新計時 */
const GAP: [number, number] = [3, 8];
const gap = (s: SaveData, r: Rand) => s.time + (GAP[0] + r() * (GAP[1] - GAP[0])) * 60;
const placesFor = (s: SaveData) => PLACES.filter((z) => z !== s.event?.z && !gatesOpen(s).some((g) => g.z === z) && s.player.level >= Math.max(ZONES[z].lv ?? 1, ZONES[z].danger * 2 - 1));

/** 只會出現建議等級不超過目前等級 3 級的傳送門；愈接近自己等級的愈常見 */
export function rollGrade(lv: number, r: Rand = Math.random): RealmGrade {
  const can = GRADE_IDS.filter((g) => REALM_GRADES[g].lv <= lv + 3), w = can.map((_, i) => (i === can.length - 1 ? 3 : i === can.length - 2 ? 4 : 1.5));
  let k = r() * w.reduce((a, b) => a + b, 0);
  return can.find((_, i) => (k -= w[i]) < 0) ?? 'D';
}
export function openRealm(s: SaveData, r: Rand = Math.random, g = rollGrade(s.player.level, r), world?: RealmId): Realm | null {
  const at = placesFor(s), log = realmLog(s);
  if (!at.length || gatesOpen(s).length >= GATES) return null;
  const d = REALM_GRADES[g], gate: Realm = {
    id: s.nextId++, g, w: world ?? REALM_IDS[Math.floor(r() * REALM_IDS.length)], z: at[Math.floor(r() * at.length)], seed: Math.floor(r() * 2 ** 31), until: s.time + d.hours * 60,
    rooms: r() < 0.5 ? 1 : d.rooms, d: 1, floors: {}, relics: [], ...(gradeRank(g) >= 2 ? { secret: r() < 0.5 ? 'spare' as const : 'relic' as const } : {}),
  };
  if (log.now) (log.more ??= []).push(gate); else log.now = gate;
  return gate;
}
/** 把目前這座換成玩家所在地圖的傳送門；留在裡面的物品跟著各自的傳送門走 */
export function focusGate(s: SaveData) {
  const log = s.realm, more = log?.more;
  if (!log || !more?.length || s.player.zone === 'realm') return;
  const i = log.now?.z === s.player.zone ? -1 : more.findIndex((g) => g.z === s.player.zone), at = i >= 0 ? i : log.now ? -1 : 0;
  if (at < 0) return;
  const [to] = more.splice(at, 1), old = log.now;
  if (old) { const left = s.bags.filter((b) => b.zone === 'realm'); if (left.length) old.bags = left; more.push(old); }
  s.bags = [...s.bags.filter((b) => b.zone !== 'realm'), ...(to.bags ?? [])];
  delete to.bags; log.now = to; if (!more.length) delete log.more;
}
/** 界門羅盤：各級要花的異界結晶，比打倒首領拿回的多一些；指定世界再加 */
export const COMPASS: Record<RealmGrade, number> = { D: 2, C: 3, B: 5, A: 7, S: 10 };
export const COMPASS_WORLD = 1;
export const compassCost = (g: RealmGrade, w?: RealmId) => COMPASS[g] + (w ? COMPASS_WORLD : 0);
export function compassLock(s: SaveData, g: RealmGrade, w?: RealmId): string | null {
  if (s.week !== undefined || s.arena) return '挑戰中不能使用';
  if (gatesOpen(s).length >= GATES) return `最多同時開 ${GATES} 座，要等一座關閉`;
  if (s.player.level < REALM_GRADES[g].lv - 3) return `等級 ${REALM_GRADES[g].lv - 3} 才能開啟`;
  if (!placesFor(s).length) return '附近還沒有適合開門的地方';
  return stock(s, 'rift_shard') < compassCost(g, w) ? '異界結晶不足' : null;
}
/** 付出異界結晶，打開指定等級（與世界）的傳送門 */
export function useCompass(s: SaveData, g: RealmGrade, w?: RealmId, r: Rand = Math.random): string | null {
  const err = compassLock(s, g, w);
  if (err) return err;
  if (!pay(s, { rift_shard: compassCost(g, w) })) return '異界結晶不足';
  return openRealm(s, r, g, w) ? null : '傳送門沒有打開';
}
/** 傳送門消失：裡面的遺物與掉落物一起消失；回傳是否有遺物不見 */
export function closeRealm(s: SaveData, r: Rand = Math.random, gate = s.realm?.now): boolean {
  const log = realmLog(s), lost = !!gate && gateCorpse(s, gate);
  if (gate === log.now) { s.bags = s.bags.filter((b) => b.zone !== 'realm'); delete log.now; focusGate(s); }
  else if (log.more) { log.more = log.more.filter((g) => g !== gate); if (!log.more.length) delete log.more; }
  if (log.next <= s.time) log.next = gap(s, r);
  return lost;
}
export interface GateNews { k: 'open' | 'soon' | 'close' | 'lost'; gate: Realm }
/** 每隔一段時間呼叫；min 為經過的遊戲分鐘。人在裡面的那座不倒數，其他的照常 */
export function tickRealm(s: SaveData, min: number, r: Rand = Math.random): GateNews[] {
  if (s.week !== undefined || s.arena) return [];
  const log = realmLog(s), inside = s.player.zone === 'realm', out: GateNews[] = [];
  if (inside && log.now) log.now.until += min;
  for (const gate of gatesOpen(s)) {
    if (inside && gate === log.now) continue;
    if (s.time >= gate.until) out.push({ k: closeRealm(s, r, gate) ? 'lost' : 'close', gate });
    else if (!gate.warned && gate.until - s.time <= 60) { gate.warned = true; out.push({ k: 'soon', gate }); }
  }
  if (!inside && s.player.level >= REALM_LV && s.time >= log.next && gatesOpen(s).length < GATES) { const gate = openRealm(s, r); if (gate) { log.next = gap(s, r); out.push({ k: 'open', gate }); } }
  return out;
}
/** 傳送門在野外地圖上的位置 */
export const portalSpot = (now: Realm, w: World) => openSpot(now.z, w, now.seed + 77, 3) ?? openSpot(now.z, w, now.seed + 77, 1.6) ?? { x: arrival(now.z).x + 5, z: arrival(now.z).z };

/** 目前房間的狀態 */
export function realmRoom(s: SaveData): ZoneState {
  const now = s.realm!.now!;
  return now.floors[now.d] ??= { seed: (now.seed ^ hash(`room${now.d}`)) >>> 0, resetAt: Number.MAX_SAFE_INTEGER, gone: [], killed: [], loot: {} };
}
export function enterRealm(s: SaveData): string | null {
  focusGate(s);
  const now = s.realm?.now;
  if (!now || s.time >= now.until) return '傳送門已經關閉';
  if (s.player.zone !== now.z) return '傳送門不在這裡';
  now.d = 1; now.entered = true; s.player.zone = 'realm'; s.stats.visited.realm = (s.stats.visited.realm ?? 0) + 1;
  return null;
}
/** 打倒首領後離開：回到傳送門所在的地圖，傳送門隨即消失 */
export function leaveRealm(s: SaveData, r: Rand = Math.random): string | null {
  const now = s.realm?.now;
  if (!now?.won) return '打倒首領後，出口才會出現';
  Object.assign(s.player, { zone: now.z }, arrival(now.z));
  closeRealm(s, r); s.player.hp = Math.min(s.player.hp, maxHp(s));
  return null;
}

// ---------- 地圖 ----------
export interface Rite { k: 'altar' | 'stele' | 'relic'; x: number; z: number; i: number }
const SCENERY: Record<string, Decor['t']> = { xian: 'rsword', war: 'rbanner', dead: 'rgrave', ember: 'rcrystal' };
/** 一般敵人的數量：直達型一次全部，房間型每間 */
const foesIn = (now: Realm, d: number) => { const k = gradeRank(now.g); return now.rooms === 1 ? 12 + k * 2 : d === now.rooms ? 2 : Math.min(11, 5 + k + Math.floor(d / 2)); };
/** 祭壇所在的房間，以及不該殺的敵人所在的房間 */
export const altarRoom = (now: Realm) => (now.rooms === 1 ? 1 : Math.ceil(now.rooms / 2));
const mercyRoom = (now: Realm) => (now.rooms === 1 ? 1 : now.rooms - 1);

/** 魚池所在的房間與半徑 */
export const pondRoom = (now: Realm) => (now.rooms === 1 ? 1 : 2);
const POND_R = 2.2;

export function realmWorld(now: Realm): World {
  const d = now.d, def = REALMS[now.w], R = rng((now.seed ^ hash(`realm${d}`)) >>> 0), half = ZONES.realm.half, N = half * 2 / CAVE_CELL, solo = now.rooms === 1, last = d === now.rooms;
  const w: World = { nodes: [], boxes: [], enemies: [], walls: [], pumps: [], decor: [], realm: now.w, rites: [] };
  const at = (c: number, r: number) => ({ x: (c + 0.5) * CAVE_CELL - half, z: (r + 0.5) * CAVE_CELL - half });
  const mid = (N - 1) / 2, rx = solo ? 6 : 3 + Math.floor(R() * 2), rz = solo ? 6 : 3 + Math.floor(R() * 2), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [sc, sr] = [mid, mid + rz], [ec, er] = [mid, mid - rz], lord = { c: mid, r: solo ? er + 2 : mid - 1 };
  const inside = (c: number, r: number) => Math.abs(c - mid) <= rx && Math.abs(r - mid) <= rz;
  // 起點、終點與首領周圍保持淨空；岩塊擋住通路就重排
  const keep = (c: number, r: number) => Math.abs(c - sc) + Math.abs(r - sr) < 3 || Math.abs(c - ec) + Math.abs(r - er) < 2 || (last && Math.max(Math.abs(c - lord.c), Math.abs(r - lord.r)) < 3);
  let open: boolean[][] = [], dist: number[][] = [], queue: [number, number][] = [];
  for (let k = 0; k < 24; k++) {
    const dense = k > 20 ? 0 : solo ? 0.24 : 0.12;
    open = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => { const x = R(); return inside(c, r) && (keep(c, r) || x > dense); }));
    dist = open.map((x) => x.map(() => -1)); queue = [[sc, sr]]; dist[sr][sc] = 0;
    for (const [c, r] of queue) for (const [dc, dr] of dirs) if (open[r + dr]?.[c + dc] && dist[r + dr][c + dc] < 0) { dist[r + dr][c + dc] = dist[r][c] + 1; queue.push([c + dc, r + dr]); }
    if (dist[er][ec] >= 0 && queue.length > (rx * 2 + 1) * (rz * 2 + 1) * 0.68) break;
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (dist[r][c] < 0) open[r][c] = false;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (open[r][c]) continue;
    let e = c; while (e + 1 < N && !open[r][e + 1]) e++;
    w.walls.push({ x: (at(c, r).x + at(e, r).x) / 2, z: at(c, r).z, w: (e - c + 1) * CAVE_CELL, d: CAVE_CELL });
    c = e;
  }
  const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const start = at(sc, sr), end = at(ec, er), boss = at(lord.c, lord.r), far = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
  w.start = start; w.stairs = [];
  if (d > 1) w.stairs.push({ k: 'up', x: start.x, z: start.z + 1.2 });
  if (!last) w.stairs.push({ k: 'down', x: end.x, z: end.z - 1 });
  if (last) w.exit = { x: boss.x, z: boss.z + 3 };
  if (last && now.won) w.stairs.push({ k: 'portal', ...w.exit! });
  const taken = new Set([`${sc},${sr}`, `${ec},${er}`, `${lord.c},${lord.r}`, `${lord.c},${lord.r + 1}`]);
  const free = shuffle(queue.filter(([c, r]) => !taken.has(`${c},${r}`)));
  const take = (ok: (p: { x: number; z: number }) => boolean) => { let i = free.findIndex(([c, r]) => ok(at(c, r))); if (i < 0) i = 0; const [c, r] = free.splice(i, 1)[0]; return at(c, r); };
  const byWall = (gap: number) => {
    const i = free.findIndex(([c, r]) => dirs.some(([dc, dr]) => !open[r + dr][c + dc]));
    if (i < 0) return null;
    const [c, r] = free.splice(i, 1)[0], [dc, dr] = shuffle([...dirs]).find(([x, z]) => !open[r + z][c + x])!, p = at(c, r);
    return { x: p.x + dc * gap, z: p.z + dr * gap, rot: Math.atan2(-dc, -dr) };
  };
  const rites = w.rites!, spots: { x: number; z: number }[] = []; // 用過的祭壇與遺物仍佔位置，重新進房時其他東西才不會移動
  if (d === 1 && now.secret) rites.push({ k: 'stele', x: start.x + 2.6, z: start.z - 1.4, i: 0 });
  if (d === altarRoom(now)) { const p = take((q) => far(q, start) > 9 && far(q, boss) > 9); spots.push(p); if (!now.altar) rites.push({ k: 'altar', ...p, i: 0 }); }
  // 遺物分散在首領以外的房間；同一間時彼此離遠一點
  if (now.secret === 'relic') for (let i = 0; i < 3; i++) if (solo || d === 1 + i % (now.rooms - 1)) { const p = take((q) => far(q, start) > 10 && spots.every((o) => far(o, q) > 12)); spots.push(p); if (!now.relics.includes(i)) rites.push({ k: 'relic', ...p, i }); }
  for (let i = 0; i < (solo ? 4 + gradeRank(now.g) : last ? 2 : 1 + Number(gradeRank(now.g) > 1)); i++) { const p = byWall(1.4); if (p) w.boxes.push({ id: `r${i}`, t: 'relicbox', ...p }); }
  for (let i = 0; i < (solo ? 9 : 4); i++) { const p = byWall(1.6); if (p) w.decor.push({ t: 'torch', ...p }); }
  for (let i = 0; i < (solo ? 12 : 5); i++) { const p = byWall(1.3); if (p) w.decor.push({ t: SCENERY[now.w], ...p, rot: R() * 6.28 }); }
  const total = def.foes.reduce((a, f) => a + f[1], 0), dens = shuffle(queue.map(([c, r]) => at(c, r)).filter((p) => far(p, start) > (solo ? 13 : 9) && (!last || far(p, boss) > 5)));
  for (let i = 0; i < foesIn(now, d); i++) {
    let k = R() * total;
    const t = (def.foes.find((f) => (k -= f[1]) < 0) ?? def.foes[0])[0], p = dens[i % dens.length];
    w.enemies.push({ id: `${t}${i}`, t, x: p.x + (R() - 0.5) * 1.6, z: p.z + (R() - 0.5) * 1.6 });
  }
  if (now.secret === 'spare' && d === mercyRoom(now) && !now.slain) { const p = dens.at(-1)!; w.enemies.push({ id: 'mercy', t: def.mercy, x: p.x, z: p.z }); }
  if (last) def.bosses.forEach((t, i) => w.enemies.push({ id: `lord${i}`, t, x: boss.x + (def.bosses.length > 1 ? (i ? 4 : -4) : 0), z: boss.z }));
  // 魚池最後才放，不影響其他東西的位置；選四周都空著的一格，周圍才走得過去
  if (d === pondRoom(now)) {
    const around = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i, j]));
    const put = [...spots, ...w.boxes, ...w.stairs, start, end, ...(last ? [boss] : [])];
    const can = queue.filter(([c, r]) => around.every(([i, j]) => open[r + j]?.[c + i])).map(([c, r]) => at(c, r)).filter((p) => far(p, start) > 7 && put.every((o) => far(o, p) > POND_R + 1.6) && (!last || far(p, boss) > 9));
    if (can.length) {
      const p = w.pond = { ...can[Math.floor(R() * can.length)], r: POND_R };
      for (const e of w.enemies) { const l = far(e, p); if (l < POND_R + 1) { const a = l ? Math.atan2(e.x - p.x, e.z - p.z) : 0; e.x = p.x + Math.sin(a) * (POND_R + 1); e.z = p.z + Math.cos(a) * (POND_R + 1); } }
    }
  }
  return w;
}

// ---------- 祭壇、任務與獎勵 ----------
/** 命運二選一後抽出結果；命運好壞各半 */
export function takeLuck(s: SaveData, kind: 'fate' | 'chance', r: Rand = Math.random): LuckId | null {
  const now = s.realm?.now;
  if (!now || now.altar) return null;
  const good = kind === 'chance' || r() < 0.5, pool = LUCK_IDS.filter((id) => LUCKS[id].kind === kind && LUCKS[id].good === good);
  now.altar = true; now.luck = pool[Math.floor(r() * pool.length)];
  s.player.hp = now.luck === 'spring' ? maxHp(s) : Math.min(s.player.hp, maxHp(s));
  return now.luck;
}
/** 各級獎勵：金幣、寶石數與等級、稀有武器與詞綴數、專屬裝備機率 */
const PRIZE: Record<RealmGrade, { token: [number, number]; gems: number; depth: number; rare: number; affix: number; items: [ItemId, number][]; gear: number }> = {
  D: { token: [20, 30], gems: 1, depth: 4, rare: 0.35, affix: 1, items: [['rift_shard', 1], ['medkit', 1], ['parts', 3]], gear: 0 },
  C: { token: [35, 50], gems: 1, depth: 9, rare: 1, affix: 1, items: [['rift_shard', 2], ['medkit', 2], ['parts', 5], ['blueprint', 1]], gear: 0 },
  B: { token: [60, 85], gems: 2, depth: 14, rare: 1, affix: 2, items: [['rift_shard', 3], ['medkit', 2], ['blueprint', 2], ['skill_book', 1], ['gene1', 1]], gear: 0 },
  A: { token: [100, 140], gems: 2, depth: 22, rare: 2, affix: 2, items: [['rift_shard', 4], ['adrenaline', 2], ['blueprint', 4], ['skill_book', 2], ['gene2', 1]], gear: 0.4 },
  S: { token: [160, 220], gems: 3, depth: 32, rare: 2, affix: 2, items: [['rift_shard', 6], ['adrenaline', 3], ['blueprint', 6], ['skill_book', 3], ['gene3', 1]], gear: 1 },
};
export interface RealmPrize { items: [ItemId, number][]; /** 稀有武器的把數與詞綴數 */ rare: number; affix: number; gear?: ItemId; /** 這次解鎖的神秘職業 */ job?: typeof REALMS[keyof typeof REALMS]['job']; /** 隱藏任務達成，但職業早已解鎖：前輩改為指點技能 */ again?: Taught; /** 這次學會的套裝設計圖 */ plans: ItemId[] }
/** 首領全部倒下：結算一次，記錄通關、隱藏任務與獎勵 */
export function winRealm(s: SaveData, r: Rand = Math.random): RealmPrize | null {
  const log = s.realm, now = log?.now;
  if (!now || now.won) return null;
  now.won = true; log.clear[now.g] = (log.clear[now.g] ?? 0) + 1;
  const p = PRIZE[now.g], def = REALMS[now.w], mul = now.luck === 'fortune' ? 2 : 1;
  const out: RealmPrize = { items: [['token', irand(r, ...p.token) * mul], ...Array.from({ length: p.gems * mul }, (): [ItemId, number] => [rollGem(p.depth, r), 1]), ...p.items], rare: Math.floor(p.rare) + Number(r() < p.rare % 1), affix: p.affix, plans: [] };
  if (r() < p.gear) out.gear = def.gear;
  out.plans = dropPlans(s, now.w, now.g, r);
  return secretDone(now) ? reward(s, out, r) : out;
}
/** 隱藏任務的獎勵：解鎖神秘職業，已解鎖過則由前輩指點，另給技能書與金幣 */
function reward(s: SaveData, out: RealmPrize, r: Rand): RealmPrize {
  const log = s.realm!, now = log.now!, { job } = REALMS[now.w]; now.paid = true;
  if (log.jobs.includes(job)) { out.again = teach(s, now.w, now.g, r); out.items.push(...out.again.items); } else { log.jobs.push(job); out.job = job; }
  return out;
}
/** 首領倒下之後才找齊遺物：補發隱藏任務的獎勵，每座異世界只給一次 */
export function lateSecret(s: SaveData, r: Rand = Math.random): RealmPrize | null {
  const log = s.realm, now = log?.now;
  return now?.won && !now.paid && now.secret === 'relic' && secretDone(now) ? reward(s, { items: [], rare: 0, affix: 0, plans: [] }, r) : null;
}
export const prizeText = (p: RealmPrize) => p.items.map(([id, n]) => `${item(id).name} ×${n}`).join('、');

export function validRealm(x: unknown, area: (z: unknown) => boolean, bags: (b: unknown) => boolean): boolean {
  const o = x as { next: number; jobs: unknown[]; clear: Record<string, number>; now?: Realm; more?: Realm[]; hunt?: number }, int = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
  if (typeof o !== 'object' || o === null || !Number.isFinite(o.next) || o.next < 0 || !Array.isArray(o.jobs) || new Set(o.jobs).size !== o.jobs.length || !o.jobs.every(isMystery)
    || typeof o.clear !== 'object' || o.clear === null || !Object.entries(o.clear).every(([k, n]) => Object.hasOwn(REALM_GRADES, k) && int(n, 0, 1e7))) return false;
  if (o.hunt !== undefined && o.hunt !== 1 && o.hunt !== 2) return false;
  const more = o.more ?? [];
  if (!Array.isArray(more) || more.length > GATES - (o.now ? 1 : 0)) return false;
  const all = o.now === undefined ? more : [o.now, ...more];
  if (!all.every((n) => validGate(n, area, int)) || new Set(all.map((n) => n.z)).size !== all.length || new Set(all.map((n) => n.id)).size !== all.length) return false;
  return o.now?.bags === undefined && more.every((n) => n.bags === undefined || (bags(n.bags) && n.bags.every((b: Bag) => b.zone === 'realm')));
}
function validGate(n: Realm, area: (z: unknown) => boolean, int: (n: unknown, lo: number, hi: number) => boolean): boolean {
  const flag = (v: unknown) => v === undefined || v === true;
  return typeof n === 'object' && n !== null && int(n.id, 0, 1e9) && Object.hasOwn(REALM_GRADES, String(n.g)) && Object.hasOwn(REALMS, String(n.w)) && PLACES.includes(n.z) && int(n.seed, 0, 2 ** 32) && Number.isFinite(n.until)
    && (n.rooms === 1 || n.rooms === REALM_GRADES[n.g].rooms) && int(n.d, 1, n.rooms) && typeof n.floors === 'object' && n.floors !== null && Object.entries(n.floors).every(([k, z]) => int(Number(k), 1, n.rooms) && area(z))
    && (n.fished === undefined || int(n.fished, 0, REALM_CASTS)) && [n.entered, n.won, n.altar, n.slain, n.warned, n.paid].every(flag) && (n.luck === undefined || Object.hasOwn(LUCKS, n.luck)) && (n.secret === undefined || n.secret === 'spare' || n.secret === 'relic')
    && Array.isArray(n.relics) && n.relics.length <= 3 && new Set(n.relics).size === n.relics.length && n.relics.every((i) => int(i, 0, 2));
}
