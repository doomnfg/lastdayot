import * as THREE from 'three';
import { isWan, shopLv, shopName } from '../../shared/village.ts';
import { isShop } from '../../shared/village.ts';
import { TIERS, townTier, wealth } from '../../shared/growth.ts';
import type { BondId } from '../../shared/bond.ts';
import * as T from '../../shared/town.ts';
import { BOUND, hallColliders, hallOpen, HALLS, inHall, isLot, LOT_TIER, PLAZA, SPOTS, STREETS } from '../../shared/townmap.ts';
import type { Hall, HallId, LotId, Tier } from '../../shared/townmap.ts';
import { item } from '../../shared/items.ts';
import { MEALS } from '../../shared/meal.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { RANKS, usedToday, villageDay } from '../../shared/village.ts';
import { academyAct, academyPanel } from './academy.ts';
import { auctionPanel } from './auction.ts';
import { newsOf } from '../../shared/auction.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark } from './extra.ts';
import type { Game, Npc } from './game.ts';
import { Folk } from './folk.ts';
import { MAT, mesh, nameTag, nodeGeo } from './models.ts';
import type { Collider } from './physics.ts';
import { cutGeo, fieldGeo, HALL_STYLE, lampGeo, lotGeo, planterGeo, plazaGeo, roomGeo, seatGeo, shellGeo, towerGeo } from './townart.ts';
import { plaque, wanRoom, wanShell } from './wanart.ts';
import { playWan } from './wanscene.ts';

/** 在建築裡的村民：[身分, 建築, 第幾張櫃台] */
export const KEEPERS: [Npc['k'], HallId, number][] = [['chief', 'chief', 0], ['store', 'store', 0], ['clinic', 'clinic', 0], ['smith', 'smith', 0], ['tavern', 'tavern', 0], ['inn', 'inn', 0], ['dealer', 'casino', 0], ['giver', 'guild', 0], ['master', 'guild', 1], ['judge', 'guild', 2], ['baker', 'bakery', 0], ['scholar', 'library', 0], ['banker', 'bank', 0], ['priest', 'temple', 0], ['auctioneer', 'auction', 0]];
export const roomOf = (k: Npc['k']): HallId | undefined => KEEPERS.find((x) => x[0] === k)?.[1];
export const LOT_OF: Partial<Record<Npc['k'], LotId>> = { baker: 'bakery', scholar: 'library', banker: 'bank', priest: 'temple', auctioneer: 'auction' };
interface House { h: Hall; shell: THREE.Mesh; cut: THREE.Group; tag: THREE.Sprite; alert: THREE.Sprite }
const LAMPS = [[-3.4, 26], [3.4, 26], [-3.4, 12], [3.4, 12], [-3.4, -8], [3.4, -8], [-3.4, -14], [3.4, -14], [-20, 0.8], [20, 0.8], [-31, 0.8], [31, 0.8], [-13, 19.6], [13, 19.6], [-29, 19.6], [29, 19.6], [-12, -16.4], [12, -16.4], [-30, -16.4], [30, -16.4]];
const TREES = [[-33.6, -19], [33.4, -30], [-33.4, -29], [33.2, 17.6], [9, -31], [-9.8, -31], [31, 30], [33, 33], [-33.4, 33.6], [8, 33.4]];
const PLANTERS = [[-9, 2.2], [9, 2.2], [-4.6, 8], [4.6, 8], [-24.6, 0.9], [25.6, 0.9], [-9.6, -20.7], [11.8, -21.2]], SEATS = [[-6.6, -3.9], [0, 9.4], [6.6, -3.9], [9, 19.6]];
/** 河谷村的街景：建築、升格外觀、走進室內時的剖面與路人 */
export class TownRun implements Extra {
  private g: Game; private on = false; private list: House[] = []; folk: Folk | null = null; private t = 0;
  /** 玩家目前所在的建築 */
  room: HallId | undefined;
  constructor(g: Game) { this.g = g; }
  get tier(): Tier { return this.g.world.tier ?? 0; }
  private put(o: THREE.Object3D, x: number, z: number, rot = 0) { o.position.set(x, 0, z); o.rotation.y = rot; this.g.view.world.add(o); return o; }
  /** 數量多的擺設共用一次繪製 */
  private many(geo: THREE.BufferGeometry, at: number[][], s = 1) { const o = new THREE.InstancedMesh(geo, MAT, at.length), m = new THREE.Matrix4(); at.forEach(([x, z, r = 0], i) => o.setMatrixAt(i, m.makeRotationY(r).scale(new THREE.Vector3(s, s, s)).setPosition(x, 0, z))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.g.view.world.add(o); this.g.view.own(o); }
  load() {
    const g = this.g; this.folk?.dispose(); this.folk = null; this.list = []; this.room = undefined;
    this.on = g.p.zone === 'village'; if (!this.on) return;
    const k = this.tier;
    // 舊存檔可能停在新櫃台後面，移到店門內側
    const home = HALLS.find((h) => hallOpen(h.id, k) && inHall(h, g.p.x, g.p.z, 0)); if (home) { g.p.x = home.x; g.p.z = home.z + home.d / 2 - 1.4; }
    for (const h of HALLS) {
      const st = HALL_STYLE[h.id];
      if (!hallOpen(h.id, k)) { this.put(mesh(h.id === 'auction' ? fieldGeo() : lotGeo(h.w, h.d)), h.x, h.z); const tag = nameTag(`${st.name}（${LOT_TIER[h.id as LotId] === 1 ? '鎮' : '城'}開放）`, '#c8bda8'); tag.position.set(h.x, 2.3, h.z + h.d / 2); g.view.world.add(tag); continue; }
      const wan = h.id === 'store' && isWan(g.s), shell = mesh(wan ? wanShell(h) : shellGeo(h, isShop(h.id) ? shopLv(g.s, h.id) : 0, k)), cut = new THREE.Group(), tag = nameTag(h.id === 'chief' ? ['村公所', '鎮公所', '城主府'][k] : h.id === 'auction' && newsOf(g.s, villageDay(g.s)) ? `${st.name}・今天有${newsOf(g.s, villageDay(g.s))}`  : wan ? shopName(g.s, 'store') : st.name, wan ? '#ffd76a' : st.color), alert = nameTag('❗', '#ffd23a');
      cut.add(mesh(cutGeo(h, k, wan)), mesh(wan ? wanRoom(h) : roomGeo(h, k))); if (wan) { const p = plaque(); p.position.z += h.d / 2; shell.add(p); g.view.own(p.geometry); } cut.visible = false; this.put(shell, h.x, h.z); this.put(cut, h.x, h.z);
      tag.position.set(h.x, 3.7, h.z + h.d / 2 + 0.7); alert.position.set(h.x, 4.6, h.z + h.d / 2 + 0.7); alert.visible = false; g.view.world.add(tag, alert);
      if (isShop(h.id)) g.view.houses.set(h.id, shell); this.list.push({ h, shell, cut, tag, alert });
    }
    for (const x of [-1, 1]) this.put(mesh(towerGeo(k, true)), x * (BOUND.gate / 2 + 1.2), BOUND.s);
    if (k) for (const x of [-1, 1]) for (const z of [BOUND.n, BOUND.s]) this.put(mesh(towerGeo(k, false)), x * BOUND.x, z);
    if (k) { this.put(mesh(plazaGeo(k)), PLAZA.x, PLAZA.z); this.many(lampGeo(k), LAMPS); this.many(planterGeo(), PLANTERS); this.many(seatGeo(), SEATS); this.pave(k); }
    this.many(nodeGeo('tree'), TREES, 1);
    this.folk = new Folk(g, k);
    const depot = nameTag('村莊倉庫', '#d8c48a'); depot.position.set(SPOTS.depot.x, 2.6, SPOTS.depot.z - 0.6);
  }
  /** 石板路 */
  private pave(k: Tier) {
    const at: [number, number, number, number?][] = [], w = k > 1 ? 1 : 0.8, d = k > 1 ? 1 : 0.62;
    STREETS.forEach(([x, z, sw, sd], n) => { for (let i = 0; i < Math.floor(sw / w); i++) for (let j = 0; j < Math.floor(sd / d); j++) { const px = x - sw / 2 + (i + 0.5 + (k > 1 || j % 2 ? 0 : 0.4)) * w, pz = z - sd / 2 + (j + 0.5) * d; if (Math.hypot(px - PLAZA.x, pz - PLAZA.z) > PLAZA.r && !STREETS.slice(0, n).some(([a, b, c, e]) => Math.abs(px - a) < c / 2 && Math.abs(pz - b) < e / 2)) at.push([px, pz, i * 7 + j * 13]); } });
    for (let r = 3; r < PLAZA.r; r += 0.95) for (let i = 0, n = Math.round(r * 6.28 / 1.05); i < n; i++) at.push([PLAZA.x + Math.sin((i / n) * 6.28) * r, PLAZA.z + Math.cos((i / n) * 6.28) * r, i * 5 + Math.round(r * 9), (i / n) * 6.28]);
    const o = new THREE.InstancedMesh(new THREE.BoxGeometry(w * 0.93, 0.05, d * 0.92), new THREE.MeshLambertMaterial(), at.length), m = new THREE.Matrix4(), c = new THREE.Color(), base = new THREE.Color(k > 1 ? '#c2bbab' : '#99938a');
    at.forEach(([x, z, s, a = 0], i) => { const v = ((Math.sin(s * 12.9) * 43758.5) % 1 + 1) % 1; o.setMatrixAt(i, m.makeRotationY(a).setPosition(x, 0.045 + v * 0.015, z)); o.setColorAt(i, c.copy(base).multiplyScalar(0.84 + v * 0.24)); });
    o.receiveShadow = true; o.frustumCulled = false; this.g.view.world.add(o); this.g.view.own(o); this.g.view.own(o.geometry); this.g.view.own(o.material as THREE.Material);
  }
  /** 投資後換上新外觀 */
  redraw(id: HallId) { const x = this.list.find((o) => o.h.id === id); if (id === 'store' && isWan(this.g.s)) return this.openWan(); if (x && isShop(id)) x.shell.geometry = shellGeo(x.h, shopLv(this.g.s, id), this.tier); }
  update(dt: number) {
    if (!this.on) return;
    const g = this.g, { x, z } = g.p, siege = !!g.siege, inside = this.room; this.room = undefined;
    for (const o of this.list) {
      const open = inHall(o.h, x, z, inside === o.h.id ? 0.5 : 0.1); if (open) this.room = o.h.id;
      // 待在室內時，擋在鏡頭前的鄰近建築也掀開屋頂
      const cam = g.view.camera.position, vx = cam.x - x, vz = cam.z - z, dx = o.h.x - x, dz = o.h.z - z, L = Math.hypot(vx, vz) || 1, far = (dx * vx + dz * vz) / L;
      const see = open || (!!inside && inside !== o.h.id && far > 0 && far < 24 && Math.abs(dx * vz - dz * vx) / L < 11);
      if (see !== o.cut.visible) { o.cut.visible = see; o.shell.visible = !see; o.tag.visible = !see; }
      let mark = false; for (const n of g.npcs) if (roomOf(n.k) === o.h.id) { n.actor.root.visible = open && !siege; mark ||= n.mark.visible; }
      o.alert.visible = mark && !open && !siege;
    }
    this.folk?.update(dt, this.room, siege);
    if ((this.t -= dt) > 0) return; this.t = 1;
    if (siege) return; const up = T.tierUp(g.s); if (up) this.celebrate(up);
  }
  /** 改建成萬寶閣：重新佈置並播放開張場景 */
  private openWan() {
    const g = this.g, w = (g.s.village.wan ??= { spent: 0 }); g.ui.closePanel(); g.load(); const first = !w.seen; w.seen = true; g.ui.dirty(); g.ui.save(); if (!first) return;
    g.ui.freeze();
    const end = () => { g.ui.closeMap(); g.keys.clear(); sfx.rare(); g.ui.toast('萬寶閣開張了！珍寶櫃與鎮店之寶都在櫃台', 'good'); };
    if (!playWan(end)) end();
  }
  private celebrate(k: 1 | 2) {
    const g = this.g, q = TIERS[k]; g.ui.closePanel(); g.load(); sfx.fanfare(); g.view.shake = 0.4; g.powers.wave('#ffd76a', 6); g.ui.dirty(); g.ui.save();
    g.ui.openPanel({ title: `${q.name}成立！`, html: `<div class="result"><b style="font-size:30px">${TIERS[k - 1].name} → ${q.name}</b><p>${k === 1 ? '石牆立了起來，第一盞街燈在廣場亮起。村長把舊名牌翻過來，背面寫著「鎮長」。' : '城牆合攏，鐘樓敲響第一聲。鎮長站在廣場的雕像前說：「從今天起，這裡是一座城。」'}</p><p>${q.perk}。</p><p class="note">${k === 1 ? '新居民：烘焙師阿麥、學者伊蓮' : '新居民：銀行家白朗、祭司露西亞、拍賣官賽蓮'}</p></div>`, x: g.p.x, z: g.p.z });
  }
  get colliders(): Collider[] {
    if (!this.on) return []; const k = this.tier;
    return [...hallColliders(k), ...[-1, 1].map((x) => ({ x: x * (BOUND.gate / 2 + 1.2), z: BOUND.s, r: k ? 1.3 : 0.95, tall: true })), ...TREES.map(([x, z]) => ({ x, z, r: 0.5, tall: false })), ...(k ? [{ x: PLAZA.x, z: PLAZA.z, r: k > 1 ? 2.9 : 2.3, tall: false }, ...PLANTERS.map(([x, z]) => ({ x, z, w: 1.5, d: 0.6, tall: false })), ...LAMPS.map(([x, z]) => ({ x, z, r: 0.16, tall: false }))] : [])];
  }
  /** 小地圖：建築用圖示，靠近時才顯示名稱 */
  get marks(): Mark[] { return []; }
  icons(): { x: number; z: number; w: number; d: number; icon: string; name: string; color: string }[] { return this.on ? this.list.map(({ h }) => ({ x: h.x, z: h.z, w: h.w, d: h.d, icon: h.id === 'store' && isWan(this.g.s) ? '🏯' : HALL_STYLE[h.id].icon, name: h.id === 'store' ? shopName(this.g.s, 'store') : h.id === 'chief' ? ['村公所', '鎮公所', '城主府'][this.tier] : HALL_STYLE[h.id].name, color: HALL_STYLE[h.id].color })) : []; }
}

// ---------- 面板 ----------
const btn = (act: string, v: string | number, label: string, on: boolean, main = false) => `<button data-act="${act}" data-v="${v}" class="${main ? 'main' : ''}" ${on ? '' : 'disabled'}>${label}</button>`;
const row = (icon: string, name: string, note: string, button: string) => `<div class="recipe"><div class="ic">${icon}</div><div>${name}<small>${note}</small></div>${button}</div>`;
/** 各棟建築的主人 */
export const LOT_HOST: Record<LotId, BondId> = { bakery: 'baker', library: 'scholar', bank: 'banker', temple: 'priest', auction: 'auctioneer' };
export const LOT_TITLE: Record<LotId, string> = { bakery: '烘焙坊', library: '書院', bank: '河谷銀行', temple: '神殿', auction: '友克鑫拍賣會' };
export function lotPanel(s: SaveData, id: LotId): string {
  const coin = stock(s, 'token'), head = (t: string) => `<h2>${LOT_TITLE[id]}</h2><p class="note">${t}</p>`;
  if (id === 'auction') return auctionPanel(s);
  if (id === 'bakery') return `${head('烘焙師阿麥：「剛出爐，小心燙！料理吃下去會有一段時間的加成，出門前吃最划算。」')}<div class="scroll">${row('🌽', '每日試吃・烤玉米', T.freeLeft(s) > 1 ? '每天免費兩份' : `今天還有 ${T.freeLeft(s)} 份免費`, btn('bakefree', '', T.freeLeft(s) ? '領取' : '吃過了', T.freeLeft(s) > 0, true))}<h3>今天出爐</h3>${T.bakeOf(villageDay(s)).map((m, i) => { const left = T.BAKE.stock - usedToday(s, `bake:${i}`), p = T.bakePrice(s, m); return row(item(m).icon, item(m).name, `${MEALS[m].text}<br>🪙 ${p}・剩 ${left} 份`, btn('bakebuy', i, left ? '購買' : '賣完', left > 0 && coin >= p)); }).join('')}</div>`;
  if (id === 'library') return academyPanel(s);
  if (id === 'bank') { const { n, gain } = T.bankNow(s), day = T.dayGain(s, n), rt = T.rateOf(s); return `${head('銀行家白朗：「放在身上會掉，放在我這裡只會變多。」')}<div class="job"><b>存款 🪙 ${n}</b><p>${gain ? `其中利息 ${gain}・` : ''}目前每天利息 ${day} 金幣（${Math.round(rt.rate * 1000) / 10}%，每天最多 ${rt.day}，最多累積 ${T.BANK.days} 天）。上限 ${T.BANK.max.toLocaleString()}，倒下時不會損失。</p></div><h3>存入（持有 ${coin}）</h3><div class="tabs">${[50, 200, 1000].map((k) => btn('bankin', k, String(k), coin >= k && n + k <= T.BANK.max)).join('')}${btn('bankin', Math.min(coin, T.BANK.max - n), '全部', coin > 0 && n < T.BANK.max, true)}</div><h3>提領</h3><div class="tabs">${[50, 200, 1000].map((k) => btn('bankout', k, String(k), n >= k)).join('')}${btn('bankout', n, '全部', n > 0)}</div>`; }
  const now = T.blessNow(s); return `${head('祭司露西亞：「我不能替你走那條路，但可以為你點一盞燈。」')}${now ? `<div class="job"><b>${now.icon} ${now.name}的祝福</b><p>${now.text}・剩 ${Math.ceil((now.until - s.time) / 6) / 10} 小時（遊戲時間）</p></div>` : ''}<div class="scroll">${T.BLESS.map((b, i) => row(b.icon, `${b.name}的祝福`, `${b.text}・持續 ${T.blessMin(s) / 60} 小時`, btn('bless', i, now ? '生效中' : '祈求', !now, true))).join('')}</div>`;
}
/** 公所裡的城鎮建設 */
export function growthHtml(s: SaveData, parts: string): string {
  const k = townTier(s), w = wealth(s), next = TIERS[k + 1], from = TIERS[k].need, lock = T.fundLock(s);
  return `<h3>城鎮建設</h3><div class="job upbox"><div><b>${TIERS[k].name}・繁榮度 ${w}${next ? `/${next.need}` : ''}</b><div class="bar" style="--c:#5fae4a"><i style="width:${next ? ((w - from) / (next.need - from)) * 100 : 100}%"></i><span>${next ? `再 ${next.need - w} 點升格為${next.name}` : '已是最高等級'}</span></div>${next ? `<small>升格後：${next.perk}</small><small>投資店鋪第一次 +10、第二次 +20，建設基金每份 +10、聲望 +${T.FUND_REP}</small>` : ''}</div>${lock ? '' : btn('townfund', '', '投入基金', parts.startsWith('1'), true)}</div>${lock ? '' : parts.slice(1)}`;
}
export function townAct(s: SaveData, act: string, v: string): { err?: string; msgs: string[]; big?: boolean } | null {
  const done = (err: string | null, msg: string, big = false) => (err ? { err, msgs: [] } : { msgs: [msg], big });
  const study = academyAct(s, act, v); if (study) return study;
  if (act === 'townfund') { const r = T.fund(s); return r.err ? { err: r.err, msgs: [] } : { msgs: [`建設基金 +1，繁榮度 ${wealth(s)}`, ...(r.up ? [`聲望提升為「${r.up}」（${RANKS.find((x) => x.name === r.up)?.perk}）`] : [])] }; }
  if (act === 'treat') return done(T.treat(s), `荷官推來 ${T.TREAT} 枚金幣：「拿去喝點東西。」`);
  if (act === 'bakefree') return done(T.bakeFree(s), '收下烤玉米');
  if (act === 'bakebuy') { const id = T.bakeOf(villageDay(s))[Number(v)]; return done(T.bakeBuy(s, Number(v)), `買到${item(id).name}`); }
  if (act === 'lesson') { const r = T.lesson(s); return done(r.err ?? null, `聽完一堂課，經驗 +${r.xp}${r.up ? `，升到 ${s.player.level} 級` : ''}`, !!r.up); }
  if (act === 'copyshard') return done(T.copyShard(s), '抄好一份圖紙碎片');
  if (act === 'bankin') return done(T.deposit(s, Number(v)), `存入 ${v} 金幣`);
  if (act === 'bankout') return done(T.bankOut(s, Number(v)), `領出 ${v} 金幣`);
  if (act === 'bless') return done(T.bless(s, Number(v)), `獲得${T.BLESS[Number(v)]?.name}的祝福`, true);
  return null;
}
/** 名牌上的稱呼：村長、鎮長、城主 */
export const headName = (s: SaveData) => TIERS[townTier(s)].head;
export { isLot };
