import { Meter, dummyId, isDummy, isExam } from '../../shared/dummy.ts';
import { item } from '../../shared/items.ts';
import { MINUTES_PER_SEC } from '../../shared/rules.ts';
import type { Building } from '../../shared/save.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';

export interface Trial { name: string; icon: string; dps: number; top: number; hits: number; total: number; sec: number }
/** 避難所的練習木樁：以不會倒下的目標接受所有攻擊，並測量每秒傷害 */
export class Dummies {
  /** 最近的測量結果，最新的在最前面 */
  log: Trial[] = [];
  private g: Game; private meter = new Meter(); private wob = new Map<string, number>();
  constructor(g: Game) { this.g = g; }
  private get now() { return this.g.s.time / MINUTES_PER_SEC; }
  /** 放置、移動或拆除後，讓目標和木樁一致 */
  sync(home: boolean) {
    const g = this.g, want = new Map((home ? g.s.builds : []).filter((b) => b.t === 'dummy').map((b) => [dummyId(b.id), b]));
    for (const e of g.enemies.filter((x) => isDummy(x.id) && !isExam(x.id))) { const b = want.get(e.id); if (!b) g.vanish(e); else { this.place(e, b); want.delete(e.id); } }
    for (const [id, b] of want) { g.spawnFoe('walker', b.x * 2 + 1, b.z * 2 + 1, id); const e = g.enemies.at(-1)!; e.actor.root.visible = false; this.place(e, b); }
  }
  private place(e: Enemy, b: Building) { e.x = e.tx = b.x * 2 + 1; e.z = e.tz = b.z * 2 + 1; e.mode = 'idle'; }
  hit(e: Enemy, dmg: number) {
    const g = this.g, m = this.meter, st = g.handItem;
    m.add(this.now, dmg); this.wob.set(e.id, 1); sfx.hit();
    if (m.hits === 1) { const d = st && item(st.id); this.log.unshift({ name: d ? `${d.name}${st!.u ? ` +${st!.u}` : ''}` : '徒手', icon: d?.icon ?? '👊', dps: 0, top: 0, hits: 0, total: 0, sec: 0 }); this.log.length = Math.min(6, this.log.length); if (g.panel?.build?.t === 'dummy') g.ui.dirty(); }
    Object.assign(this.log[0], { dps: m.dps, top: m.top, hits: m.hits, total: m.total, sec: m.sec });
  }
  /** 目標固定不動；燃燒的傷害也算進去 */
  tick(e: Enemy, dt: number) {
    e.x = e.tx; e.z = e.tz; e.hp = e.max; e.mode = 'idle'; e.slow = Math.max(0, e.slow - dt); e.stun = Math.max(0, e.stun - dt); e.bar.visible = false;
    if (e.burn > 0) { const was = Math.ceil(e.burn); e.burn -= dt; if (Math.ceil(e.burn) < was) { const n = Math.max(1, Math.round(e.burnD)); this.hit(e, n); this.g.ui.float(`🔥${n}`, e.x, e.z, 'dmg'); if (e.burn <= 0) e.burnD = 0; } }
    const k = this.wob.get(e.id) ?? 0, o = this.g.drawn(`d${e.id.split(':')[1]}`);
    if (k > 0) { const n = Math.max(0, k - dt * 2.4); this.wob.set(e.id, n); if (o) { o.rotation.x = Math.sin((1 - n) * 22) * 0.16 * n; o.rotation.z = Math.cos((1 - n) * 19) * 0.12 * n; } }
  }
  /** 畫面上的即時數字；停手一段時間後收起 */
  get live(): Trial | null { return this.log[0] && this.meter.idle(this.now) < 8 ? this.log[0] : null; }
}
/** 點木樁開啟的比較表 */
export function dummyPanel(log: Trial[]): string {
  const best = Math.max(1, ...log.map((x) => x.dps));
  return `<p class="note">木樁不會倒下，近戰打它不耗損武器（射擊仍會用掉彈藥）。停手 4 秒後，下一擊會開始新的一筆，可以換武器、附魔或寶石來比較。</p>${log.length ? `<div class="scroll trials">${log.map((x) => `<div class="recipe"><div class="ic">${x.icon}</div><div>${x.name}<small>單擊最高 ${x.top}・${x.hits} 擊・共 ${Math.round(x.total)}（${x.sec.toFixed(1)} 秒）</small><div class="bar" style="--c:var(--accent)"><i style="width:${x.dps / best * 100}%"></i><span>每秒 ${x.dps.toFixed(1)}</span></div></div></div>`).join('')}</div>` : '<p>還沒有紀錄。對木樁攻擊幾秒看看。</p>'}`;
}
