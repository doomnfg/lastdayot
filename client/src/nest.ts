import { alarmRate, EGG, EGG_KEY, EGGS, HATCH_COST, hatchLeft, isEgg, nestIn, NEST_GUARD } from '../../shared/nest.ts';
import type { EggId } from '../../shared/nest.ts';
import { count1 } from '../../shared/codex.ts';
import { PETS } from '../../shared/events.ts';
import { item } from '../../shared/items.ts';
import { removeItem } from '../../shared/inventory.ts';
import type { Building, SaveData } from '../../shared/save.ts';
import { canPay, stock } from '../../shared/stock.ts';
import { ENEMIES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { mesh, nestGeo } from './models.ts';

/** 偷蛋：睡著的守護者、警覺值與抱著蛋逃跑 */
export class NestRun implements Extra {
  /** 抱著的蛋；離開地圖才算到手 */
  carry: EggId | null = null;
  private asleep = true; private alarm = 0; private cracks = 0; private zed = 0; private idle = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  private get nest() { return this.g.s.week === undefined && !this.g.s.visit ? nestIn(this.g.p.zone) : undefined; }
  private get guard() { return this.g.enemies.find((e) => e.id === NEST_GUARD); }
  private get full() { return !this.g.zone.gone.includes(EGG_KEY); }
  load() {
    if (this.carry) this.away();
    this.carry = null; this.asleep = true; this.alarm = 0; this.cracks = 0;
    const n = this.nest; if (n) this.g.put('nest', mesh(nestGeo(this.full ? n.egg : '')), n.x, n.z);
  }
  private away() {
    const g = this.g, id = this.carry!; this.carry = null;
    if (!g.s.inv.some((x) => x?.id === id)) return;
    count1(g.s, 'egg'); sfx.fanfare(); g.ui.toast(`帶著${item(id).name}逃出來了！放進避難所的孵化箱，${EGG.hours} 小時後就會孵出${EGGS[id].name}`, 'good'); g.gain(120);
  }
  get spots(): Spot[] {
    const n = this.nest; if (!n || !this.full) return [];
    return [{ x: n.x, z: n.z, r: 1.7, hint: `E 偷走${item(n.egg).name}（${this.asleep ? '守護者睡著了' : '守護者醒著！'}）`, use: () => this.steal() }];
  }
  get marks(): Mark[] { const n = this.nest; return n ? [{ x: n.x, z: n.z, name: n.name, color: '#ffd76a' }] : []; }
  get pace() { return this.carry ? EGG.slow : 1; }
  get lock() { return this.carry ? '抱著蛋不能傳送，跑到地圖邊緣離開' : null; }
  get hud() {
    const n = this.nest; if (!n) return '';
    if (this.carry) return `<small>偷蛋逃亡</small>跑到地圖邊緣！<div class="quests">蛋殼 ${'🥚'.repeat(EGG.cracks - this.cracks)}${'💥'.repeat(this.cracks)}<br>被守護者打中 ${EGG.cracks} 次就會破</div>`;
    if (!this.alarm) return '';
    return `<small>${n.name}</small>守護者的警覺 ${Math.round(this.alarm)}<div class="meter"><i style="width:${this.alarm}%;background:${this.alarm > 60 ? '#ff5a48' : '#ffb84a'}"></i></div><div class="quests">潛行慢慢靠近，停下來會讓牠睡得更沉</div>`;
  }
  private steal() {
    const g = this.g, n = this.nest!;
    if (!g.s.inv.includes(null)) { sfx.error(); g.ui.toast('背包要空出一格才能抱走蛋', 'bad'); return; }
    g.give(n.egg, 1);
    g.zone.gone.push(EGG_KEY); this.carry = n.egg; this.cracks = 0; g.put('nest', mesh(nestGeo('')), n.x, n.z);
    sfx.rare(); if (this.guard) this.wake('蛋被偷了！守護者醒來追著你，快跑！'); else g.ui.toast('守護者不在，趁現在離開', 'good');
    g.ui.dirty(); g.ui.save();
  }
  private wake(say: string) {
    const g = this.g, e = this.guard; if (!e) return;
    this.asleep = false; this.alarm = 100; e.mode = 'chase'; e.moveCd = 2; e.lost = 0; sfx.roar(); g.view.shake = 1; g.powers.wave('#ffb04a', 4, e.x, e.z); g.ui.toast(say, 'bad');
  }
  /** 睡著時不執行一般行為 */
  holds(e: Enemy) { if (e.id !== NEST_GUARD || !this.asleep) return false; if (e.hp < e.max) { this.wake('你驚醒了守護者！'); return false; } return true; }
  hurt(from?: Enemy) {
    if (!this.carry || from?.id !== NEST_GUARD) return;
    const g = this.g; this.cracks++;
    if (this.cracks < EGG.cracks) { g.ui.toast(`蛋殼裂開了（${this.cracks}/${EGG.cracks}）`, 'bad'); return; }
    removeItem(g.s.inv, this.carry, 1); this.carry = null; sfx.break(); g.ui.toast('蛋破了……下次再來吧', 'bad'); g.ui.dirty();
  }
  update(dt: number, speed: number) {
    const g = this.g, n = this.nest, e = this.guard; if (!n) return;
    if (this.carry && !g.s.inv.some((x) => x?.id === this.carry)) this.carry = null;
    if (this.carry && g.mount.def) g.mount.off('抱著蛋沒辦法騎乘');
    if (!e) { this.alarm = 0; return; }
    if (this.asleep) {
      e.actor.root.rotation.y = e.dir; e.actor.root.position.set(e.x, 0, e.z); e.bar.visible = false; e.actor.update(dt * 0.25, 0);
      const d = Math.hypot(g.p.x - n.x, g.p.z - n.z), move = speed < 0.3 ? 'still' : g.sneak ? 'sneak' : g.running || g.mount.def ? 'run' : 'walk';
      this.alarm = Math.max(0, this.alarm + alarmRate(d, move) * dt);
      if ((this.zed -= dt) <= 0 && d < 18) { this.zed = 1.8; g.ui.float(this.alarm > 60 ? '…？' : 'Zzz', e.x, e.z, this.alarm > 60 ? 'crit' : 'gain'); }
      if (this.alarm >= EGG.alarm) this.wake('守護者被你吵醒了！');
      return;
    }
    if (this.carry) {
      if (e.mode === 'idle') e.mode = 'chase'; e.lost = 0;
      // 依玩家目前的速度調整，加速再多也甩不開，但永遠慢一點
      const mine = Math.max(4.4, speed) * EGG.pace; e.fast = Math.max(1, mine / ENEMIES[e.t].speed);
      return;
    }
    e.fast = 1; this.idle = e.mode === 'idle' ? this.idle + dt : 0;
    if (this.idle > 4) { e.tx = n.x + 2.6; e.tz = n.z + 1.4; e.timer = 2; if (Math.hypot(e.tx - e.x, e.tz - e.z) < 1.5) { this.asleep = true; this.alarm = 0; this.idle = 0; e.hp = e.max; } }
  }
}
/** 孵化箱的面板 */
export function hatchPanel(s: SaveData, b: Building): string {
  const cost = Object.entries(HATCH_COST).map(([id, n]) => `<span class="${stock(s, id) >= n! ? '' : 'no'}">${item(id).name} ${stock(s, id)}/${n}</span>`).join('、');
  if (b.egg && isEgg(b.egg.id)) {
    const left = hatchLeft(s, b), k = EGGS[b.egg.id].kind, pc = Math.round((1 - left / (EGG.hours * 60)) * 100);
    return `<div class="job"><div class="egg">${item(b.egg.id).icon}</div>${left ? `孵化中，還要 <b>${Math.floor(left / 60)} 小時 ${Math.ceil(left % 60)} 分</b>` : `<b>蛋殼在動了！</b>`}<div class="bar" style="--c:var(--accent)"><i style="width:${pc}%"></i><span>${pc}%</span></div><button class="main" data-act="hatch" ${left ? 'disabled' : ''}>迎接${PETS[k].name}</button></div>`;
  }
  return `<div class="job">放入一顆蛋，保溫 ${EGG.hours} 小時就會孵化。<p class="note">每次需要：${cost}（避難所箱櫃也算）</p>${(Object.keys(EGGS) as EggId[]).map((id) => `<div class="recipe ${stock(s, id) ? '' : 'locked'}"><div class="ic">${item(id).icon}</div><div>${item(id).name}<small>${PETS[EGGS[id].kind].icon} ${PETS[EGGS[id].kind].name}：${PETS[EGGS[id].kind].trait}</small></div><button data-act="layegg" data-v="${id}" ${stock(s, id) && canPay(s, HATCH_COST) ? '' : 'disabled'}>${stock(s, id) ? '放入' : '還沒有'}</button></div>`).join('')}</div>`;
}
