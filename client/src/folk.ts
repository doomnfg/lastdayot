import { hallOpen, HALLS, FURN, PLAZA, SPOTS } from '../../shared/townmap.ts';
import type { HallId, Tier } from '../../shared/townmap.ts';
import type { Game } from './game.ts';
import { Actor, nameTag } from './models.ts';

/** 街上的居民：沿著街道走去逛店、聊天、坐長椅、看攤位，晚上大多回屋裡 */
type P = [number, number];
const RING = 5;
/** 街道的節點與連線；門口另外接到最近的街道 */
const NODE: Record<string, P> = { gate: [0, 32.2], m1: [0, 25.4], s: [0, 17.3], ps: [0, PLAZA.z + RING], pn: [0, PLAZA.z - RING - 0.4], pe: [RING + 0.4, -0.9], pw: [-RING - 0.4, -0.9], n: [0, -18.5], qe: [3.9, 4.4], qw: [-3.9, 4.4], ne: [3.8, -3.6], nw: [-3.8, -3.6], shop: [-3, 32], k1: [10, 25.4], k2: [17, 25.4], k3: [22.8, 25.2] };
const LINK: [string, string][] = [['gate', 'm1'], ['m1', 's'], ['s', 'ps'], ['ps', 'qe'], ['qe', 'pe'], ['ps', 'qw'], ['qw', 'pw'], ['pe', 'ne'], ['ne', 'pn'], ['pw', 'nw'], ['nw', 'pn'], ['pn', 'n'], ['gate', 'shop'], ['m1', 'k1'], ['k1', 'k2'], ['k2', 'k3']];
/** 各條橫街：街道的 z、中間的節點與沿街的建築 */
const ROWS: [number, string, string, HallId[]][] = [[-18.5, 'n', 'n', ['inn', 'casino']], [-1.4, 'pw', 'pe', ['guild', 'bakery', 'clinic', 'library']], [17.3, 's', 's', ['smith', 'bank', 'tavern', 'temple']]];
const door = (id: HallId): P => { const h = HALLS.find((x) => x.id === id)!; return [h.x, h.z + h.d / 2 + 0.7]; };
function graph(tier: Tier) {
  const at: Record<string, P> = { ...NODE }, near: Record<string, string[]> = {}, link = (a: string, b: string) => { (near[a] ??= []).push(b); (near[b] ??= []).push(a); };
  for (const [a, b] of LINK) link(a, b);
  for (const [z, west, east, ids] of ROWS) for (const k of [-1, 1]) {
    let last = k < 0 ? west : east;
    for (const id of ids.filter((x) => door(x)[0] * k > 0 && hallOpen(x, tier)).sort((a, b) => Math.abs(door(a)[0]) - Math.abs(door(b)[0]))) { at[`w:${id}`] = [door(id)[0], z]; at[`d:${id}`] = door(id); link(last, `w:${id}`); link(`w:${id}`, `d:${id}`); last = `w:${id}`; }
  }
  at['d:chief'] = door('chief'); link('n', 'd:chief'); at['w:store'] = [-16, 32]; at['d:store'] = door('store'); link('shop', 'w:store'); link('w:store', 'd:store'); if (hallOpen('auction', tier)) { at['w:auction'] = [-28.5, 32]; at['d:auction'] = door('auction'); link('w:store', 'w:auction'); link('w:auction', 'd:auction'); }
  return { at, near };
}
/** 聊天的位置，兩兩一組；最後的數字是接上街道的節點 */
const TALK: [P, P, string][] = [[[-5.6, 3.2], [-4.4, 4.2], 'pw'], [[4.6, 4.4], [5.7, 3.4], 'pe'], [[-4.7, -4], [-5.7, -2.9], 'pw'], [[5.2, -3.4], [4.1, -4.4], 'pe'], [[-1.9, 27.6], [-1.9, 29], 'm1'], [[8.6, 27.2], [9.9, 27.2], 'k1'], [[1.6, -16.9], [2.9, -16.9], 'n'], [[-20.5, 18.4], [-19.2, 18.4], 'w:smith']];
/** 長椅：位置、面向與接上的節點 */
const BENCH: [number, number, number, string][] = [[-6.6, -3.9, 0, 'pw'], [6.6, -3.9, 0, 'pe'], [9, 19.6, 0, 's']];
const LINES = {
  talk: ['今天的麵包好香！', '聽說北邊又有屍潮', '公會又貼新單子了', '你家屋頂修好了嗎？', '晚上去喝一杯？', '這陣子安全多了', '哈哈，真的假的？', '井水比以前乾淨', '孩子們長得真快', '多虧有你們守城', '下週一起去釣魚吧', '我昨天夢到大海'],
  hi: ['早安！', '辛苦了！', '你好呀～', '是你！謝謝你', '路上小心喔', '今天天氣不錯'],
  look: ['這個怎麼賣？', '品質不錯嘛！', '讓我想一想……', '有沒有便宜一點？'], buy: ['我要這個！', '划算，買了！', '下次再來！'],
};
const any = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const KINDS = ['crew1', 'crew4', 'crew0', 'crew5', 'crew6', 'crew7', 'crew2', 'crew8', 'tenant', 'crew9', 'crew3'] as const;
type Goal = 'shop' | 'talk' | 'sit' | 'stall' | 'stroll' | 'home';
class Walker {
  actor: Actor; goal: Goal = 'stroll'; seat = -1; /** 停留的秒數；大於 0 時正在做事 */ busy = 0; inside = false;
  x = 0; z = 0; private path: P[] = []; private node: string; private face: number | null = null; private stuck = 0; private pace: number; private bubble: ReturnType<typeof nameTag> | null = null; private hush = 0; private greet = 0;
  readonly kid: boolean; readonly pet: boolean; private t: Folk; private i: number;
  constructor(t: Folk, i: number, kind: 'person' | 'kid' | 'dog' | 'cat') {
    this.t = t; this.i = i; this.kid = kind === 'kid'; this.pet = kind === 'dog' || kind === 'cat'; this.pace = this.kid ? 2.6 : this.pet ? 1.9 : 1.15 + (i % 4) * 0.18;
    this.actor = new Actor(kind === 'dog' || kind === 'cat' ? kind : KINDS[i % KINDS.length], true); if (this.kid) this.actor.root.scale.setScalar(0.7);
    t.g.view.world.add(this.actor.root); this.node = any(Object.keys(t.map.at)); [this.x, this.z] = t.map.at[this.node]; this.pick();
  }
  /** 沿著街道靠右走到目標節點，最後走到指定的位置 */
  private route(to: string, end?: P) {
    const { at, near } = this.t.map, from: Record<string, string> = { [this.node]: '' }, q = [this.node];
    while (q.length && !(to in from)) { const a = q.shift()!; for (const b of near[a] ?? []) if (!(b in from)) { from[b] = a; q.push(b); } }
    const list: string[] = []; for (let a = to; a; a = from[a] ?? '') list.unshift(a);
    const lane = this.kid ? 0.5 : 0.75 + (this.i % 3) * 0.3; this.path = [];
    list.forEach((id, i) => { const p = at[id]; if (id.startsWith('d:')) { this.path.push(p); return; } const a = at[list[i - 1]] ?? [this.x, this.z], b = at[list[i + 1]] ?? p, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; this.path.push([p[0] - (dz / L) * lane, p[1] + (dx / L) * lane]); });
    if (end) this.path.push(end); this.node = to;
  }
  private pick() {
    const { map } = this.t, r = Math.random(), doors = Object.keys(map.at).filter((k) => k.startsWith('d:')); this.t.free(this); this.face = null;
    if (this.pet || this.kid) { this.goal = 'stroll'; return this.route(any(['ps', 'pn', 'pe', 'pw', 's', 'm1', 'n', 'k1']), undefined); }
    if (this.t.night && this.i % 3) { this.goal = 'home'; return this.route(any(doors)); }
    if (this.t.shop && this.t.queue() < 2 && r < (this.t.queue() ? 0.15 : 0.45)) { this.goal = 'stall'; this.seat = this.t.queue(); return this.route('k1', [SPOTS.booth.x + (this.seat ? 1.2 : -0.6), SPOTS.booth.z + 1.7]); }
    if (r < 0.58) { const k = this.t.seat('talk', TALK.length * 2, (n) => TALK[n >> 1][2] in map.at); if (k >= 0) { this.goal = 'talk'; this.seat = k; const [a, b, id] = TALK[k >> 1]; return this.route(id, k % 2 ? b : a); } }
    if (r < 0.7) { const k = this.t.seat('sit', BENCH.length * (this.t.tier ? 1 : 0), () => true); if (k >= 0) { this.goal = 'sit'; this.seat = k; const [x, z, , id] = BENCH[k]; return this.route(id, [x, z + 0.75]); } }
    if (r < 0.92) { this.goal = 'shop'; return this.route(any(doors)); }
    this.goal = 'stroll'; this.route(any(['gate', 'ps', 'pn', 'k3', 'n']));
  }
  private arrive() {
    const w = (a: number, b: number) => a + Math.random() * (b - a); this.busy = { shop: w(6, 16), talk: w(14, 26), sit: w(15, 30), stall: w(7, 12), stroll: this.kid ? 0.4 : w(1, 4), home: w(40, 80) }[this.goal];
    if (this.goal === 'shop' || this.goal === 'home') this.inside = true;
    if (this.goal === 'talk') { const [a, b] = TALK[this.seat >> 1], [me, you] = this.seat % 2 ? [b, a] : [a, b]; this.face = Math.atan2(you[0] - me[0], you[1] - me[1]); }
    if (this.goal === 'stall') { this.face = Math.PI; this.hush = 1; }
    if (this.goal === 'sit') { const [x, z, a] = BENCH[this.seat]; this.x = x; this.z = z + 0.12; this.face = a; }
  }
  say(text: string, s = 2.6) { this.quiet(); this.bubble = nameTag(text, '#fffdf2'); this.bubble.position.y = this.kid ? 2.9 : 2.3; this.actor.root.add(this.bubble); this.hush = s; }
  private quiet() { this.bubble?.removeFromParent(); this.bubble = null; }
  update(dt: number) {
    const g = this.t.g, p = g.p, d = Math.hypot(p.x - this.x, p.z - this.z), root = this.actor.root; let v = 0;
    this.hush -= dt; this.greet -= dt; if (this.bubble && this.hush <= 0) { this.quiet(); this.hush = 2 + Math.random() * 3; }
    if (this.busy > 0) {
      if ((this.busy -= dt) <= 0) { if (this.goal === 'sit') this.z += 0.65; this.inside = false; this.pick(); }
      else if (!this.bubble && this.hush <= 0 && d < 11 && !this.inside) { if (this.goal === 'talk' && this.t.pair(this)) this.say(any(LINES.talk)); else if (this.goal === 'stall') this.say(any(LINES.look)); }
    } else if (!this.path.length) this.arrive();
    else {
      const [tx, tz] = this.path[0], dx = tx - this.x, dz = tz - this.z, L = Math.hypot(dx, dz), ahead = d < 1.05 && dx * (p.x - this.x) + dz * (p.z - this.z) > 0;
      if (ahead && (this.stuck += dt) < 1.4) { if (!this.pet && this.greet <= 0) { this.greet = 25; this.say(any(LINES.hi), 1.8); } }
      else { if (!ahead) this.stuck = 0; v = this.pace; const s = Math.min(L, v * dt); if (L > 0.01) { this.x += (dx / L) * s; this.z += (dz / L) * s; this.face = Math.atan2(dx, dz); } if (L - s < 0.12) this.path.shift(); }
    }
    const show = !this.inside && d < 30; root.visible = show; if (!show) return;
    root.position.set(this.x, 0, this.z);
    if (this.face !== null) { const a = Math.atan2(Math.sin(this.face - root.rotation.y), Math.cos(this.face - root.rotation.y)); root.rotation.y += a * Math.min(1, dt * 7); }
    this.actor.update(dt, v, {}); if (this.goal === 'sit' && this.busy > 0) this.actor.rest(0.5);
  }
}
/** 坐在店裡的客人：[建築, 坐姿] */
const GUESTS: [HallId, number][] = [['guild', 3], ['tavern', 4], ['inn', 1], ['chief', 1], ['bakery', 1], ['library', 1], ['auction', 6]];
export class Folk {
  g: Game; tier: Tier; map: ReturnType<typeof graph>; list: Walker[] = []; private guests: { a: Actor; id: HallId; x: number; z: number }[] = [];
  constructor(g: Game, tier: Tier) {
    this.g = g; this.tier = tier; this.map = graph(tier);
    const n = [8, 14, 20][tier]; for (let i = 0; i < n; i++) this.list.push(new Walker(this, i, i === n - 1 ? 'kid' : i === n - 2 ? 'kid' : 'person'));
    this.list.push(new Walker(this, n, 'dog')); if (tier) this.list.push(new Walker(this, n + 1, 'cat'));
    let k = 3;
    for (const [id, m] of GUESTS) if (hallOpen(id, tier)) {
      const h = HALLS.find((x) => x.id === id)!, at = FURN[id].filter((q) => q.k === 'table').flatMap((q) => [[q.x - 0.45, q.z + q.d / 2 + 0.3, Math.PI], [q.x + 0.45, q.z - q.d / 2 - 0.3, 0]]); if (id === 'auction') at.push(...FURN[id].filter((q) => q.k === 'pew').flatMap((q) => [[q.x - 0.7, q.z + 0.05, Math.PI], [q.x + 0.7, q.z + 0.05, Math.PI]]));
      for (const [x, z, r] of [...at].sort((a, b) => ((a[0] * 7 + a[1] * 3) % 5) - ((b[0] * 7 + b[1] * 3) % 5)).slice(0, m)) { const a = new Actor(KINDS[k++ % KINDS.length], true); a.root.position.set(h.x + x, 0, h.z + z); a.root.rotation.y = r; g.view.world.add(a.root); a.root.visible = false; this.guests.push({ a, id, x: h.x + x, z: h.z + z }); }
    }
  }
  get night() { const h = (this.g.s.time / 60) % 24; return h >= 21 || h < 6; }
  get shop() { return !!this.g.s.stall?.lots.length; }
  queue() { return this.list.filter((w) => w.goal === 'stall' && w.seat >= 0).length; }
  /** 找空位；聊天優先補滿已經有人等的那一組 */
  seat(goal: Goal, n: number, ok: (k: number) => boolean) {
    const used = new Set(this.list.filter((w) => w.goal === goal && w.seat >= 0).map((w) => w.seat)), free = Array.from({ length: n }, (_, k) => k).filter((k) => ok(k) && !used.has(k)), half = free.filter((k) => used.has(k ^ 1));
    return goal === 'talk' && half.length ? any(half) : free.length ? any(free) : -1;
  }
  free(w: Walker) { w.seat = -1; w.goal = 'stroll'; }
  pair(w: Walker) { const o = this.list.find((x) => x !== w && x.goal === 'talk' && x.seat === (w.seat ^ 1)); return !!o && o.busy > 0; }
  /** 攤位賣出東西時，由正在看貨的客人開口 */
  sold() { const w = this.list.find((x) => x.goal === 'stall' && x.busy > 0); w?.say(any(LINES.buy)); }
  update(dt: number, room: HallId | undefined, siege: boolean) {
    for (const w of this.list) { if (siege) w.actor.root.visible = false; else w.update(Math.min(dt, 0.1)); }
    for (const q of this.guests) { const on = q.id === room && !siege; q.a.root.visible = on; if (on) { q.a.root.position.set(q.x, 0, q.z); q.a.update(dt, 0, {}); q.a.rest(0.5); } }
  }
  dispose() { for (const w of this.list) w.actor.dispose(); for (const q of this.guests) q.a.dispose(); this.list = []; this.guests = []; }
}
