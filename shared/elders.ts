import { questDay } from './quests.ts';
import type { ItemId } from './items.ts';
import { JOBS4 } from './job.ts';
import type { PowerId } from './job.ts';
import { REALM_IDS, REALMS, unlocked } from './realm.ts';
import type { RealmId } from './realm.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay } from './stock.ts';
import { ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 神秘職業的前輩：解鎖後偶爾來訪，交代四件事；另外還有一場傳承試煉 */
export interface ElderLog { /** 完成幾件事 */ n: number; /** 已接下目前這件 */ on?: 1; prog?: number; /** 上次完成的日子 */ day?: number; /** 通過傳承試煉 */ won?: 1 }
/** 正在進行的試煉；離開後回到原本的位置與狀態 */
export interface Proof { w: RealmId; zone: ZoneId; x: number; z: number; hp: number; food: number; water: number }
export interface ElderTask { name: string; text: string; kill?: [EnemyType, number]; cast?: number; boss?: number; bring?: Cost; done: string }
export interface ElderDef { who: string; icon: string; actor: EnemyType; hello: string; bye: string; /** 前三件事依序教的第二變招 */ teach: [PowerId, PowerId, PowerId]; tasks: [ElderTask, ElderTask, ElderTask, ElderTask]; keep: { name: string; stat: string; v: number; text: string }; robe: string }
export const ELDERS: Record<RealmId, ElderDef> = {
  xian: {
    who: '劍尊・清虛', icon: '⛰️', actor: 'fallen', hello: '山門無事，我便下山走走，看看你的劍長進了沒有。', bye: '該教的都教了。往後的劍，要你自己去悟。', teach: ['swords', 'array', 'myriad'], robe: '青鋒法衣',
    tasks: [
      { name: '快劍', text: '劍要比腳步先到。去和那些跑得最快的東西比一比。', kill: ['runner', 20], done: '不錯，你出劍時已經不看自己的腳了。' },
      { name: '養劍', text: '劍意不練會散。面對敵人，把職業技能用熟。', cast: 40, done: '劍鳴比上次沉了，這是好事。' },
      { name: '問心', text: '打倒三名首領。站在比你強的人面前，才看得見自己的心。', boss: 3, done: '你沒有退。這一關，我當年是閉著眼睛過的。' },
      { name: '鑄匣', text: '我想替三位師兄打一只劍匣，還缺這些材料。', bring: { titan_bar: 6, rift_shard: 6, spirit_carp: 2 }, done: '劍匣就放在山門前。他們總算有個歸處了。' },
    ], keep: { name: '清虛的劍穗', stat: 'swift', v: 0.03, text: '移動速度 +3%' },
  },
  war: {
    who: '大將軍・破陣', icon: '🏯', actor: 'wargod', hello: '本將如今無仗可打，閒得發慌。來，讓我瞧瞧你帶兵的本事！', bye: '軍中再無可教之事。去打你自己的仗吧！', teach: ['crush', 'souls', 'legion'], robe: '破陣戰甲',
    tasks: [
      { name: '破軍', text: '軍事基地裡有一營殘兵，忘了自己早已陣亡。送他們卸甲。', kill: ['soldier', 15], done: '好，收隊。這聲號令，他們等很久了。' },
      { name: '操練', text: '三日不練，刀就鈍了。面對敵人，把職業技能操練四十回。', cast: 40, done: '這才像話！鼓點都踩準了。' },
      { name: '斬將', text: '擒賊先擒王。去給我斬下三名首領。', boss: 3, done: '三戰三捷。當年我帳下也沒幾個人辦得到。' },
      { name: '犒軍', text: '弟兄們要回鄉了，總不能讓他們空著手走。', bring: { iron_bar: 20, cooked_meat: 20, rift_shard: 6 }, done: '他們走的時候唱著歌。很難聽，本將聽了一整夜。' },
    ], keep: { name: '破陣令旗', stat: 'melee', v: 0.05, text: '近戰傷害 +5%' },
  },
  dead: {
    who: '巫妖王・無名', icon: '💀', actor: 'lich', hello: '別怕，今天沒有人的名字要寫。我只是……想出來走走。', bye: '冊子已經交給你了。我很放心，這種感覺，很久沒有了。', teach: ['bones', 'siphon', 'arise'], robe: '引魂長袍',
    tasks: [
      { name: '安息', text: '外頭還有許多人醒著，卻不知道自己已經死了。讓他們睡吧。', kill: ['walker', 30], done: '三十個名字，我都補上了。謝謝你。' },
      { name: '低語', text: '亡者聽得見你，但你得常開口。面對敵人，多用職業技能。', cast: 40, done: '他們說你的聲音變溫柔了。這是他們的原話。' },
      { name: '王座', text: '有些首領賴在生死之間不肯走。去請走三個。', boss: 3, done: '三張空椅子。你會慢慢明白，空著比坐滿好。' },
      { name: '點燈', text: '引魂燈的燈油快用完了，替我找些會發光的東西來。', bring: { mushroom: 20, silver_bar: 6, rift_shard: 6 }, done: '燈又亮了。那個找不到墓的孩子，今晚睡得很好。' },
    ], keep: { name: '無名的書籤', stat: 'regen', v: 0.5, text: '自然恢復速度 +50%' },
  },
  ember: {
    who: '炎龍與霜龍', icon: '🌋', actor: 'pyro', hello: '霜龍留下來顧孩子，換我出門。別告訴牠我飛得有點喘。', bye: '火與冰你都站穩了。那孩子說，長大想跟你一樣。', teach: ['breath', 'freeze', 'ascend'], robe: '冰火龍鱗甲',
    tasks: [
      { name: '巢穴', text: '有群爬來爬去的東西佔了怪物洞穴，那味道連龍都受不了。', kill: ['crawler', 20], done: '總算清淨了。龍的鼻子很靈的，你不懂。' },
      { name: '龍息', text: '龍息要常練，不然會嗆到。面對敵人，多用職業技能。', cast: 40, done: '沒嗆到。比我小時候強。' },
      { name: '龍威', text: '打倒三名首領，讓牠們記住誰站在中間。', boss: 3, done: '整片天空都聽說了。霜龍還裝作不在意。' },
      { name: '鱗片', text: '孩子開始換鱗了，需要一些好東西墊窩。', bring: { meteor_bar: 4, hide: 12, rift_shard: 6 }, done: '牠在新窩裡滾了三圈，一半結霜，一半冒煙。' },
    ], keep: { name: '雙龍的鱗片', stat: 'guard', v: 0.03, text: '受到的傷害 −3%' },
  },
};
export const ELDER_PAY = [30, 40, 60, 100];
export const elderOf = (s: SaveData, w: RealmId): ElderLog => s.elder?.[w] ?? { n: 0 };
const log = (s: SaveData, w: RealmId): ElderLog => ((s.elder ??= {})[w] ??= { n: 0 });
export const elderTask = (s: SaveData, w: RealmId): ElderTask | null => ELDERS[w].tasks[elderOf(s, w).n] ?? null;
/** 已學會這個技能的第二種變招 */
export const taught = (s: Pick<SaveData, 'elder'>, id: PowerId) => REALM_IDS.some((w) => { const i = ELDERS[w].teach.indexOf(id); return i >= 0 && (s.elder?.[w]?.n ?? 0) > i; });
export const elderBonus = (s: SaveData, stat: string) => { let v = 0; if (s.elder) for (const w of REALM_IDS) if ((s.elder[w]?.n ?? 0) >= 4 && ELDERS[w].keep.stat === stat) v += ELDERS[w].keep.v; return v; };

/** 今天來訪的前輩：有交代的事就一直等你；否則做完事的隔天，由下一位輪流來 */
export function elderToday(s: SaveData): RealmId | null {
  const mine = REALM_IDS.filter((w) => unlocked(s, REALMS[w].job)), busy = mine.find((w) => elderOf(s, w).on);
  if (busy) return busy;
  const today = questDay(s.time), list = mine.filter((w) => elderOf(s, w).n < 4);
  return !list.length || mine.some((w) => elderOf(s, w).day === today) ? null : list[today % list.length];
}
export const taskMax = (t: ElderTask) => t.kill?.[1] ?? t.cast ?? t.boss ?? 0;
export const elderReady = (s: SaveData, w: RealmId) => { const t = elderTask(s, w), l = elderOf(s, w); return !!t && !!l.on && (t.bring ? canPay(s, t.bring) : (l.prog ?? 0) >= taskMax(t)); };
export function takeElder(s: SaveData, w: RealmId): string | null {
  if (elderToday(s) !== w || !elderTask(s, w)) return '現在沒有要交代的事';
  const l = log(s, w); if (l.on) return '已經接下了';
  l.on = 1; delete l.prog; return null;
}
/** 交差；回傳第幾件（從 0 開始） */
export function doneElder(s: SaveData, w: RealmId): string | number {
  const t = elderTask(s, w); if (!t || !elderReady(s, w)) return t?.bring ? '材料還不夠' : '還沒完成';
  if (t.bring && !pay(s, t.bring)) return '材料還不夠';
  const l = log(s, w), i = l.n; l.n++; delete l.on; delete l.prog; l.day = questDay(s.time); return i;
}
function step(s: SaveData, want: (t: ElderTask) => boolean): RealmId[] {
  const out: RealmId[] = [];
  for (const w of REALM_IDS) { const l = s.elder?.[w], t = l?.on ? ELDERS[w].tasks[l.n] : undefined; if (!l || !t || !want(t) || (l.prog ?? 0) >= taskMax(t)) continue; l.prog = (l.prog ?? 0) + 1; out.push(w); }
  return out;
}
export const elderKill = (s: SaveData, k: EnemyType, boss: boolean) => step(s, (t) => t.kill?.[0] === k || (!!t.boss && boss));
export const elderCast = (s: SaveData) => step(s, (t) => !!t.cast);

// ---------- 傳承試煉 ----------
/** 時限、武器傷害倍率、職業技能冷卻的加速倍數、兩波之間的秒數 */
export const PROOF = { sec: 150, arm: 0.2, cool: 2, rest: 1.6, foe: { hp: 4, dmg: 0.5 }, boss: { hp: 5, dmg: 0.55 } };
/** 三波敵人：六隻、八隻、該世界的首領 */
export function proofWaves(w: RealmId): EnemyType[][] {
  const kinds = REALMS[w].foes.map((f) => f[0]), row = (n: number) => Array.from({ length: n }, (_, i) => kinds[i % kinds.length]);
  return [row(6), row(8), [...REALMS[w].bosses]];
}
export function proofLock(s: SaveData, w: RealmId): string | null {
  const d = REALMS[w], z = s.player.zone;
  if (!unlocked(s, d.job)) return '還沒有得到這份傳承';
  if (s.job !== d.job) return `要先轉職為${JOBS4[d.job].name}`;
  if (s.week !== undefined || s.mode || s.arena || s.rush || s.visit) return '挑戰中不能開始';
  if (s.horde.wave) return '屍潮進行中，不能離開';
  if (z === 'maze' || z === 'abyss') return '這裡不能開始試煉';
  return z === 'realm' && !s.realm?.now?.won ? '先打倒這裡的首領' : null;
}
export function beginProof(s: SaveData, w: RealmId): string | null {
  const why = proofLock(s, w); if (why) return why;
  const { zone, x, z, hp, food, water } = s.player; s.proof = { w, zone, x, z, hp, food, water }; delete s.zones.abyss; return null;
}
/** 離開試煉：回到原本的位置；地上的東西搬回避難所。回傳是否通過過 */
export function endProof(s: SaveData, won: boolean): void {
  const p = s.proof; if (!p) return;
  delete s.proof; delete s.zones.abyss;
  s.bags.filter((b) => b.zone === 'abyss').forEach((b, i) => Object.assign(b, { zone: 'home', x: -3 + (i % 6) * 1.2, z: 24.5 }));
  const { w, ...back } = p, gone = back.zone === 'realm' && !s.realm?.now; Object.assign(s.player, back, gone ? { zone: 'home', x: 0, z: 3 } : {});
  if (won) { log(s, w).won = 1; (s.look ??= { dye: {} }).robe = w; }
}
export function wearRobe(s: SaveData, w: RealmId): boolean {
  if (!elderOf(s, w).won) return false;
  const l = (s.look ??= { dye: {} }); if (l.robe === w) delete l.robe; else l.robe = w; return true;
}
export function validElder(s: Pick<SaveData, 'elder' | 'proof' | 'look' | 'realm' | 'player' | 'summon'>): boolean {
  const int = (n: unknown, hi: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= hi, has = (w: string) => Object.hasOwn(REALMS, w), e = s.elder, p = s.proof, r = s.look?.robe;
  if (e !== undefined && (typeof e !== 'object' || e === null || Array.isArray(e) || !Object.entries(e).every(([w, l]) => has(w) && typeof l === 'object' && l !== null && int(l.n, 4) && (l.on === undefined || (l.on === 1 && l.n < 4)) && (l.prog === undefined || (!!l.on && int(l.prog, taskMax(ELDERS[w as RealmId].tasks[l.n])))) && (l.day === undefined || int(l.day, 1e7)) && (l.won === undefined || l.won === 1)))) return false;
  if (r !== undefined && !(typeof r === 'string' && has(r) && e?.[r]?.won)) return false;
  if (p === undefined) return true;
  return typeof p === 'object' && p !== null && has(p.w) && Object.hasOwn(ZONES, p.zone) && p.zone !== 'abyss' && p.zone !== 'maze' && [p.x, p.z, p.hp, p.food, p.water].every((n) => Number.isFinite(n)) && p.hp > 0 && p.hp <= 1e5 && Math.abs(p.x) < 200 && Math.abs(p.z) < 200 && [p.food, p.water].every((n) => n >= 0 && n <= 100) && s.player.zone === 'abyss' && s.summon?.now === undefined;
}
export const isRobe = (x: unknown): x is RealmId => typeof x === 'string' && Object.hasOwn(REALMS, x);
export const elderPrize = (i: number): [ItemId, number][] => [['token', ELDER_PAY[i]], ...(i === 3 ? [['skill_book', 1] as [ItemId, number]] : [])];
