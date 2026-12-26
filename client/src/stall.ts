import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { gearName } from '../../shared/forge.ts';
import { alike, canSell, collect, dropLot, gearsFor, gearWorth, goodsFor, lotHours, lotTotal, newStall, priceEach, PRICES, putGear, putLot, settle, STALL, stallSlots } from '../../shared/stall.ts';
import { SPOTS } from '../../shared/townmap.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Game } from './game.ts';
import { boothGeo, mesh, nameTag } from './models.ts';
import type { Collider } from './physics.ts';

const AT = SPOTS.booth, TAG = '我的攤位';
const pick = { id: '', n: 10, p: 1, /** 選中的裝備位置，與上架件數 */ gear: '', all: false };
const wear = (x: { id: string; d?: number }) => Math.round(((x.d ?? 1) / (item(x.id).dur ?? 1)) * 100);
const coin = (n: number) => (n >= 10 ? Math.round(n).toLocaleString() : (Math.round(n * 100) / 100).toString()), span = (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} 分鐘` : h < 48 ? `${Math.round(h * 10) / 10} 小時` : `${Math.round(h / 24)} 天`);
/** 村莊裡屬於玩家的攤位 */
export class StallRun implements Extra {
  private g: Game; private on = false; private t = 0;
  constructor(g: Game) { this.g = g; }
  load() {
    const g = this.g, n = g.s.visit || g.s.week !== undefined ? 0 : settle(g.s, Date.now());
    if (n) { g.ui.toast(`攤位賣出了 ${n} 件東西，貨款在河谷村的攤位`, 'good'); g.ui.save(); }
    this.on = g.p.zone === 'village'; if (!this.on) return;
    const o = mesh(boothGeo()), tag = nameTag(TAG, '#ffd890'); o.position.set(AT.x, 0, AT.z); tag.position.y = 2.9; o.add(tag); g.view.world.add(o);
  }
  update(dt: number) { if ((this.t -= dt) > 0 || !this.g.s.stall?.lots.length) return; this.t = 5; const n = settle(this.g.s, Date.now()); if (!n) return; if (this.on) { this.g.town.folk?.sold(); this.g.ui.float(`賣出 ${n} 件`, AT.x, AT.z, 'gain'); } if (this.g.panel?.stall) this.g.ui.dirty(); }
  get colliders(): Collider[] { return this.on ? [{ ...AT, w: 2.5, d: 1, tall: false }] : []; }
  get marks(): Mark[] { return this.on ? [{ ...AT, name: '攤位', color: '#ffd890' }] : []; }
  get spots(): Spot[] {
    const g = this.g, cash = Math.floor(g.s.stall?.cash ?? 0);
    return this.on && !g.siege ? [{ x: AT.x, z: AT.z + 0.8, r: 1.1, hint: cash ? `我的攤位（貨款 ${cash} 代幣）` : '我的攤位', use: () => { settle(g.s, Date.now()); sfx.pick(); g.ui.openPanel({ title: '我的攤位', stall: true, x: AT.x, z: AT.z }); } }] : [];
  }
}
export function stallPanel(s: SaveData): string {
  const t = s.stall ?? newStall(Date.now()), cash = Math.floor(t.cash + 1e-6), max = stallSlots(s), goods = goodsFor(s), have = goods.find(([id]) => id === pick.id)?.[1] ?? 0; if (!have) pick.id = '';
  const lots = t.lots.map((l, i) => `<div class="recipe"><div class="ic">${item(l.id).icon}</div><div><b>${l.g ? gearName(l.g[0]) : item(l.id).name} ×${l.n}</b><small>${l.g ? '目前這件' : '單價'} 🪙${coin(priceEach(l))}・賣完約 ${span(lotHours(l))}</small></div><button data-act="lotback" data-v="${i}">收回</button></div>`).join('');
  const one = pick.id ? { id: pick.id as keyof object, p: pick.p } : null, n = Math.min(pick.n, have, STALL.max), h = one ? lotHours({ ...one, n, acc: 0 }) : 0;
  const form = one ? `<div class="job lotform"><b>${item(pick.id).icon} ${item(pick.id).name}（持有 ${have}）</b><div class="tabs">${[1, 10, 50, STALL.max].map((k) => `<button data-act="lotn" data-v="${k}" class="${pick.n === k ? 'on' : ''}" ${have < k && k !== STALL.max ? 'disabled' : ''}>${k === STALL.max ? '全部' : k}</button>`).join('')}</div><div class="tabs">${PRICES.map((p) => `<button data-act="lotp" data-v="${p}" class="${pick.p === p ? 'on' : ''}">${p === 0.7 ? '出清' : p === 1 ? '原價' : `${p} 倍`}</button>`).join('')}</div><small>${n} 件・單價 🪙${coin(priceEach(one))}・全部賣完可得約 🪙${coin(n * priceEach(one))}，約需 ${span(h)}（真實時間）</small><button class="main" data-act="lotput" data-v="" ${t.lots.length >= max ? 'disabled' : ''}>${t.lots.length >= max ? '攤位滿了' : `上架 ${n} 件`}</button></div>` : '';
  const gears = gearsFor(s), same = alike(s, pick.gear), me = same[0]?.st; if (!me) pick.gear = '';
  const batch = pick.all ? same : same.slice(0, 1), gl = me ? { id: me.id as keyof object, p: pick.p, n: batch.length, acc: 0, g: batch.map((x) => x.st) } : null;
  const gform = gl && me ? `<div class="job lotform"><b>${item(me.id).icon} ${gearName(me)}（耐久 ${wear(me)}%）</b><div class="tabs"><button data-act="lotall" data-v="" class="${pick.all ? '' : 'on'}">只賣這件</button>${same.length > 1 ? `<button data-act="lotall" data-v="1" class="${pick.all ? 'on' : ''}">同款 ${same.length} 件一起賣</button>` : ''}</div><div class="tabs">${PRICES.map((p) => `<button data-act="lotp" data-v="${p}" class="${pick.p === p ? 'on' : ''}">${p === 0.7 ? '出清' : p === 1 ? '原價' : `${p} 倍`}</button>`).join('')}</div><small>${gl.n} 件・全部賣完可得約 🪙${coin(lotTotal(gl))}，約需 ${span(lotHours(gl))}（真實時間）</small><button class="main" data-act="lotgear" data-v="" ${t.lots.length >= max ? 'disabled' : ''}>${t.lots.length >= max ? '攤位滿了' : `上架 ${gl.n} 件`}</button></div>` : '';
  return `<p class="note">放上攤位的東西會依<b>真實時間</b>慢慢賣掉，關掉遊戲也照賣，一次最多補算 ${STALL.cap} 小時。價格越高賣得越慢，攤位格數隨聲望與城鎮等級增加。</p>
    <div class="job upbox"><div>貨款 <b>🪙 ${cash}</b><small>攤位 ${t.lots.length}/${max} 格・累計賣出 ${t.sold.toLocaleString()} 件</small></div><button data-act="stallcash" data-v="" ${cash ? 'class="main"' : 'disabled'}>收錢</button></div>
    <div class="scroll">${lots}${form}${gform}<h3>武器・防具・工具</h3>${gears.length ? `<div class="lotpick">${gears.map(({ key, st }) => `<button data-act="lotpickg" data-v="${key}" class="${pick.gear === key ? 'on' : ''}" title="${gearName(st)}・耐久 ${wear(st)}%">${item(st.id).icon}<small>${gearName(st)}</small><em>🪙${coin(Math.round(gearWorth(st)))}</em></button>`).join('')}</div>` : '<p>沒有能賣的裝備。</p>'}<p class="note">已鎖定、穿在身上的裝備不會列出；異世界、節慶與設計圖限定的裝備不能賣。</p><h3>物資</h3>${goods.length ? `<div class="lotpick">${goods.map(([id, k]) => `<button data-act="lotpick" data-v="${id}" class="${pick.id === id ? 'on' : ''}" title="${item(id).name}">${item(id).icon}<small>${item(id).name}</small><em>${k}</em></button>`).join('')}</div>` : '<p>背包裡沒有能賣的東西。租用村莊倉庫後，也能直接賣避難所箱子裡的物資。</p>'}</div>`;
}
/** 面板動作；不是攤位的動作時回傳 null */
export function stallAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  const now = Date.now();
  if (act === 'lotpick') { if (canSell(v)) { pick.id = pick.id === v ? '' : v; pick.gear = ''; } return { msg: '' }; }
  if (act === 'lotpickg') { pick.gear = pick.gear === v ? '' : v; pick.id = ''; pick.all = false; return { msg: '' }; }
  if (act === 'lotall') { pick.all = !!v; return { msg: '' }; }
  if (act === 'lotgear') { const same = alike(s, pick.gear), list = pick.all ? same : same.slice(0, 1), name = list[0] ? gearName(list[0].st) : '', err = putGear(s, list.map((x) => x.key), pick.p, now); pick.gear = ''; return err ? { err, msg: '' } : { msg: `上架了 ${list.length} 件${name}` }; }
  if (act === 'lotn') { pick.n = Number(v); return { msg: '' }; }
  if (act === 'lotp') { pick.p = Number(v); return { msg: '' }; }
  if (act === 'lotput') { const have = goodsFor(s).find(([id]) => id === pick.id)?.[1] ?? 0, n = Math.min(pick.n, have, STALL.max), err = putLot(s, pick.id, n, pick.p, now); return err ? { err, msg: '' } : { msg: `上架了 ${n} 件${item(pick.id).name}` }; }
  if (act === 'lotback') { const err = dropLot(s, Number(v), now); return err ? { err, msg: '' } : { msg: '已收回背包' }; }
  if (act === 'stallcash') { const n = collect(s, now); return typeof n === 'string' ? { err: n, msg: '' } : { msg: `收到貨款 🪙${n}` }; }
  return null;
}
