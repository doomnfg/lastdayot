import { item } from '../../shared/items.ts';
import * as P from '../../shared/pit.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { RING } from '../../shared/worldgen.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { Actor } from './models.ts';

const CX = (RING.x0 + RING.x1) / 2, CZ = (RING.z0 + RING.z1) / 2;
export const RING_MID = { x: CX, z: CZ };

/** 觀戰中的比賽：依模擬結果演出，賽果在下注時已決定 */
export class Show {
  readonly t: P.Ticket;
  hp: [number, number];
  readonly max: [number, number];
  private g: Game;
  private actors: Actor[];
  private i = 0;
  private wait = 1.6;
  private angle = 0;
  private lunge = [0, 0];
  private dodge = [0, 0];
  private end = 0;
  constructor(g: Game, t: P.Ticket) {
    this.g = g; this.t = t;
    const f = [P.FIGHTERS[t.bout.a], P.FIGHTERS[t.bout.b]];
    this.max = [P.fightHp(f[0]), P.fightHp(f[1])]; this.hp = [...this.max];
    this.actors = f.map((x) => { const a = new Actor(x.body); a.hold(x.arm); a.root.scale.setScalar(x.body === 'raidlord' ? 1.25 : 1.05); g.view.world.add(a.root); return a; });
    this.pose(0);
  }
  get names() { return [P.FIGHTERS[this.t.bout.a].name, P.FIGHTERS[this.t.bout.b].name]; }
  private pose(dt: number) {
    const done = this.i >= this.t.log.length;
    if (!done) this.angle += dt * 0.35;
    this.actors.forEach((a, k) => {
      this.lunge[k] = Math.max(0, this.lunge[k] - dt * 3); this.dodge[k] = Math.max(0, this.dodge[k] - dt * 3);
      const t = this.angle + k * Math.PI, r = 1.35 - this.lunge[k] * 0.55 + this.dodge[k] * 0.6;
      a.root.position.set(CX + Math.sin(t) * r, 0, CZ + Math.cos(t) * r); a.root.rotation.y = t + Math.PI;
      a.update(dt, done ? 0 : 0.8, { aim: false });
      if (done && k !== this.t.win) { const q = Math.min(1, this.end * 2.5); a.root.rotation.x = -q * 1.5; a.root.position.y = q * 0.25; }
    });
  }
  /** 回傳 true 表示比賽結束 */
  update(dt: number): boolean {
    this.pose(dt);
    if (this.i >= this.t.log.length) { if (!this.end) { sfx.horn(); this.g.view.shake = 0.6; } this.end += dt; return this.end > 2; }
    if ((this.wait -= dt) > 0) return false;
    const b = this.t.log[this.i++], foe = 1 - b.who, at = this.actors[foe].root.position;
    this.wait = 0.62 + Math.random() * 0.4; this.hp = [...b.hp]; this.lunge[b.who] = 1; this.actors[b.who].attack();
    if (b.k === 'miss') { this.dodge[foe] = 1; sfx.swing(); this.g.ui.float('閃過', at.x, at.z, 'gain'); }
    else { if (b.k === 'block') sfx.mine(); else { this.actors[foe].hit(); sfx.hit(); } if (b.k === 'crit') this.g.view.shake = 0.5; this.g.ui.float(b.k === 'crit' ? `重擊 ${b.dmg}` : b.k === 'block' ? `格擋 ${b.dmg}` : `${b.dmg}`, at.x, at.z, b.k === 'crit' ? 'crit' : 'dmg'); }
    return false;
  }
  skip() { this.i = this.t.log.length; this.hp = [...this.t.log.at(-1)!.hp]; this.end = 99; }
  dispose() { for (const a of this.actors) a.dispose(); }
}

/** 面板狀態：分頁與選好的籌碼 */
export const pick = { tab: 'bet' as 'bet' | 'duel', chip: 10, self: 0 };
const x = (n: number) => n.toFixed(2);
const chips = (act: string, list: number[], on: number, have: number) => `<div class="chips">${list.map((c) => `<button data-act="${act}" data-v="${c}" class="${c === on ? 'on' : ''}" ${c <= have ? '' : 'disabled'}>${c || '不押'}</button>`).join('')}</div>`;
const stat = (l: string, v: number, m: number) => `<span class="pst">${l}<i style="--v:${Math.min(100, v / m * 100)}%"></i></span>`;
export function pitPanel(s: SaveData): string {
  const have = stock(s, 'token'), p = s.pit, F = P.FIGHTERS;
  const head = `<h2>地下競技場</h2><div class="tabs"><button data-act="pittab" data-v="bet" class="${pick.tab === 'bet' ? 'on' : ''}">🎫 觀戰下注</button><button data-act="pittab" data-v="duel" class="${pick.tab === 'duel' ? 'on' : ''}">🥊 下場單挑</button></div>`;
  if (pick.tab === 'bet') {
    const b = P.boutOf(s);
    if (!b) return `${head}<p class="note">今天的 ${P.BOUTS} 場比賽都打完了，明天 6:00 再來。</p>`;
    const side = (k: 0 | 1) => { const f = F[k ? b.b : b.a]; return `<div class="fighter"><b>${f.icon} ${f.title}・${f.name}</b><p>${f.say}</p>${stat('力量', f.pow, 26)}${stat('速度', f.spd, 20)}${stat('防守', f.def, 20)}${stat('暴擊', f.luck, 20)}${stat('體力', P.fightHp(f), 230)}<button class="main" data-act="pitbet" data-v="${k}" ${have >= pick.chip ? '' : 'disabled'}>押 ${f.name}<small>賠率 ${x(b.odds[k])}・贏得 ${Math.floor(pick.chip * b.odds[k])}</small></button></div>`; };
    return `${head}<p class="note">🪙 ${have}・今天第 ${b.n + 1}/${P.BOUTS} 場。賠率含本金，只使用遊戲內金幣。</p>${chips('pitchip', P.PIT_CHIPS, pick.chip, have)}<div class="versus">${side(0)}<span>VS</span>${side(1)}</div>`;
  }
  const left = P.duelsLeft(s), best = p?.best ?? 0;
  const rows = F.map((f, i) => {
    const lock = P.duelLock(s, i), done = i < best, odds = P.selfOdds(s, i);
    return `<div class="recipe ${i > best ? 'locked' : ''}"><div class="ic">${i > best ? '🔒' : f.icon}</div><div>${f.title}・${f.name}${done ? '<span class="bench">已擊敗</span>' : ''}<small>建議等級 ${f.lv}・${f.body === 'gunner' ? '槍手' : f.body === 'raidlord' ? '重擊型' : f.body === 'raven' ? '會用多種招式' : '近身快攻'}・生命 ${f.hp}</small>${i > best ? '' : `<small>${done ? `獎金 🪙 ${Math.ceil(f.token * 0.15)}` : `首勝 🪙 ${f.token}・${item(f.prize[0]).icon} ${item(f.prize[0]).name} ×${f.prize[1]}`}${pick.self ? `・押自己贏得 ${Math.floor(pick.self * odds)}（賠率 ${x(odds)}）` : ''}</small>`}</div><button data-act="pitduel" data-v="${i}" class="${i === best ? 'main' : ''}" ${lock || have < pick.self ? 'disabled' : ''}>${lock && i <= best ? '明天再來' : lock ?? '下場'}</button></div>`;
  }).join('');
  return `${head}<p class="note">🪙 ${have}・今天還能打 ${left} 場・戰績 ${p?.won ?? 0} 勝 ${p?.lost ?? 0} 敗。一對一，寵物不能上場；倒下只算輸，不會掉落物品，但彈藥、藥品與裝備耐久會照常消耗。</p><p class="note">押自己贏：</p>${chips('pitself', [0, ...P.PIT_CHIPS.filter((c) => c <= P.SELF_MAX)], pick.self, have)}<div class="scroll">${rows}</div>`;
}
/** 畫面上方的對戰資訊 */
export function pitBar(g: Game): string {
  const w = g.show, d = g.duel, bar = (n: string, hp: number, max: number) => `<span><i style="width:${Math.max(0, hp / max * 100)}%"></i><u>${n} ${Math.ceil(Math.max(0, hp))}</u></span>`;
  if (w) return `<div class="alarm event">🎫 押 ${w.names[w.t.side]} ${w.t.bet} 金幣・對主持人按 E 可直接看結果</div><div class="parts duel">${bar(w.names[0], w.hp[0], w.max[0])}${bar(w.names[1], w.hp[1], w.max[1])}</div>`;
  if (d) { const e = g.enemies.find((o) => o.id === 'pit'), f = P.FIGHTERS[d.i]; return `<div class="alarm">🥊 對戰 ${f.title}・${f.name}${d.bet ? `・押自己 ${d.bet}（${x(d.odds)}）` : ''}</div>${e ? `<div class="parts duel">${bar(f.name, e.hp, e.max)}</div>` : ''}`; }
  return '';
}
