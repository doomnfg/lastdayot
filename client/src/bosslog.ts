import { LOG, validRun } from '../../shared/bosslog.ts';
import type { BossMode, BossRun } from '../../shared/bosslog.ts';
import { bountyIndex } from '../../shared/bounty.ts';
import { DIFFICULTY } from '../../shared/difficulty.ts';
import { inRealm } from '../../shared/realm.ts';
import * as R from '../../shared/rules.ts';
import { TIERS, tierOf } from '../../shared/tier.ts';
import { ENEMIES, isBoss } from '../../shared/zones.ts';
import { CHANGELOG } from './changelog.ts';
import { noteFight, shares } from '../../shared/fights.ts';
import type { FightNote } from '../../shared/fights.ts';
import { ORACLE, oracle } from '../../shared/bless.ts';
import { gradeOf } from '../../shared/bosschest.ts';
import type { Quality } from '../../shared/bosschest.ts';
import { brokenN } from '../../shared/spoils.ts';
import { fightCard } from './fightcard.ts';
import type { Enemy, Game } from './game.ts';
import { ApiError, bosslog } from './net.ts';

const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const key = (p: number) => `lastdawn:bosslog:${p}`;
/** 待上傳的紀錄；離線時留在這台裝置，下次連線再送 */
export const outbox = {
  player: 0, busy: false,
  read(): BossRun[] { try { const x = JSON.parse(localStorage.getItem(key(this.player)) ?? '[]') as unknown; return Array.isArray(x) ? x.filter(validRun) : []; } catch { return []; } },
  write(l: BossRun[]) { try { if (l.length) localStorage.setItem(key(this.player), JSON.stringify(l.slice(-LOG.queue))); else localStorage.removeItem(key(this.player)); } catch { /* 空間不足時放棄紀錄，不影響遊戲 */ } },
  add(r: BossRun) { if (!this.player || !validRun(r)) return; this.write([...this.read(), r]); void this.flush(); },
  async flush() {
    if (this.busy || !this.player) return;
    this.busy = true;
    const p = this.player;
    try {
      for (let l = this.read(); l.length && this.player === p; l = this.read()) {
        const part = l.slice(0, LOG.batch), sent = new Set(part.map((r) => r.run));
        try { await bosslog.send(p, part); } catch (e) { if (!(e instanceof ApiError) || e.status !== 400) break; /* 格式不被接受就丟棄，避免卡住後面的紀錄 */ }
        if (this.player !== p) break;
        this.write(this.read().filter((r) => !sent.has(r.run)));
      }
    } finally { this.busy = false; }
  },
};

interface Fight { t0: number; last: number; hits: number; base: number; mine: number; aid: number; taken: number; from: number; arms: Map<string, { n: number; up: number }>; lv: number; /** 各來源的傷害 */ src: Map<string, { n: number; hits: number }>; hurts: number }
/** 追蹤進行中的首領戰；擊倒或倒下時寫成一筆紀錄 */
export class BossLog {
  /** 剛結束的那一場的評等，用來決定寶箱品質 */
  last: { e: Enemy; q: Quality } | null = null;
  private on = new Map<Enemy, Fight>();
  private now = 0;
  private g: Game;
  constructor(g: Game) { this.g = g; }
  update(dt: number) {
    this.now += dt;
    for (const [e, f] of this.on) if (!this.g.enemies.includes(e) || this.now - f.last > 60) this.on.delete(e);
  }
  private skip(e: Enemy) { return !isBoss(e.t) || e.id === 'pit' || e.id === 'arena' || e.id.startsWith('heir') || !!this.g.s.visit; }
  /** base：親手命中時的基礎傷害，其他來源為 0；real：實際扣掉的生命 */
  hit(e: Enemy, real: number, was: number, base: number, from: string) {
    if (this.skip(e)) return;
    let f = this.on.get(e);
    if (!f) this.on.set(e, f = { t0: this.now, last: this.now, hits: 0, base: 0, mine: 0, aid: 0, taken: 0, from: was / e.max, arms: new Map(), lv: this.g.p.level, src: new Map(), hurts: 0 });
    f.last = this.now; const n = Math.min(real, was), k = f.src.get(from) ?? { n: 0, hits: 0 };
    k.n += n; k.hits++; f.src.set(from, k);
    if (!base) { f.aid += n; return; }
    f.hits++; f.base += base; f.mine += n;
    const st = this.g.handItem, id = st?.id ?? 'fist', a = f.arms.get(id) ?? { n: 0, up: 0 };
    a.n += n; a.up = st?.u ?? 0; f.arms.set(id, a);
  }
  hurt(real: number) { for (const f of this.on.values()) if (this.now - f.last < 20) { f.taken += real; f.hurts++; f.last = this.now; } }
  won(e: Enemy) { this.end(e, true); }
  /** 玩家倒下：只算正在交手的首領 */
  lost() { for (const [e, f] of [...this.on]) if (e.hp > 0 && this.now - f.last < 20) this.end(e, false); this.on.clear(); }
  private where(e: Enemy): [BossMode, string] {
    const s = this.g.s, z = s.player.zone;
    if (s.rush) return ['rush', '']; if (s.week !== undefined) return ['weekly', ''];
    if (inRealm(s)) return ['realm', `${s.realm?.now?.g ?? ''} 級`];
    if (z === 'abyss') return ['summon', `第 ${s.summon?.now ?? 1} 階段`];
    if (e.id === 'plotboss') return ['story', '']; if (bountyIndex(e.id) >= 0) return ['bounty', ''];
    if (e.id === 'festboss' || e.id.startsWith('hallboss')) return ['fest', ''];
    if (z === 'maze') { const d = Math.floor((s.maze.d - 1) / 10) * 10; return ['maze', `${d + 1}–${d + 10} 層`]; }
    return ['world', TIERS[tierOf(s, z)].name];
  }
  private end(e: Enemy, win: boolean) {
    const f = this.on.get(e); this.on.delete(e);
    if (!f) return;
    const s = this.g.s, sec = Math.max(1, Math.round(this.now - f.t0)), all = f.mine + f.aid, [mode, sub] = this.where(e), arm = [...f.arms].sort((a, b) => b[1].n - a[1].n)[0], max = R.maxHp(s), pct = (n: number) => Math.max(0, Math.min(100, Math.round(n * 100)));
    const note: FightNote = { t: e.t, win, sec, dmg: Math.round(all), hurts: f.hurts, taken: Math.round(f.taken), lv: f.lv, wp: arm && arm[0] !== 'fist' ? arm[0] : '', src: shares(f.src), day: Math.floor(s.time / 1440) + 1, full: f.from >= 0.98, parts: brokenN(e.hurt), ...(e.cap ? { g: 1 as const } : {}) };
    if (win) { note.q = gradeOf({ sec, hurts: f.hurts, parts: note.parts!, full: note.full }, this.g.charms.score + (oracle(this.g.s, 'fortune') ? ORACLE.score : 0)); this.last = { e, q: note.q }; }
    const best = noteFight(s, note); if (win) fightCard(s, note, best);
    outbox.add({
      run: hex(), v: CHANGELOG[0].version, at: Date.now(), t: e.t, win, mode, sub, diff: DIFFICULTY[s.diff ?? 'normal'].name, lv: f.lv, loop: s.loop ?? 0, hp: Math.round(max), guard: pct(R.guardAll(s)), job: s.job ?? '',
      wp: arm?.[0] ?? '', up: arm?.[1].up ?? 0, atk: f.hits ? Math.round(f.base / f.hits) : 0, dps: Math.round(all / sec), aid: all ? pct(f.aid / all) : 0,
      bhp: Math.max(1, Math.round(e.max)), bdmg: Math.round(ENEMIES[e.t].dmg * e.pow), from: pct(f.from), sec, taken: Math.round(f.taken), left: win ? pct(s.player.hp / max) : 0, rest: win ? 0 : pct(e.hp / e.max),
    });
  }
}
