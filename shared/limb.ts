import { ARM_KINDS } from './armsman.ts';
import { POWERS, type PowerId } from './job.ts';
import { TWISTS, TWISTS2 } from './jobtree.ts';
import { PHASES } from './phase.ts';

/** 技能對瞄準部位累積的傷勢比例。以傷害來源的名稱判斷，與首領戰紀錄用同一個名稱；不在表上的（寵物、夥伴、護身符、附魔、燃燒）都不算 */
export const SUMMON_SHARE = 0.5;
export const SQUAD_NAME = '合擊';
/** 武器大師招式的來源名稱；加上前綴，才不會和同名的職業技能（旋風斬）混在一起 */
export const artName = (move: string) => `招式・${move}`;
const SUMMONS: PowerId[] = ['turret', 'drone', 'souls', 'bones', 'arise'];
const SHARE = new Map<string, number>([
  ...Object.values(PHASES).map((p) => [p!.move.name, SUMMON_SHARE] as const), // 影子首領的招牌技
  ...[...Object.values(TWISTS), ...Object.values(TWISTS2)].map(([name]) => [name, 1] as const),
  ...Object.values(ARM_KINDS).flatMap((a) => [[artName(a.move), 1], [artName(a.alt), 1]] as const),
  ...['穿雲', '破軍', SQUAD_NAME].map((n) => [n, 1] as const), // 終極技能與合擊
  ...(Object.keys(POWERS) as PowerId[]).filter((k) => k !== 'gas').map((k) => [POWERS[k].name, SUMMONS.includes(k) ? SUMMON_SHARE : 1] as const), // 毒霧是持續傷害，不算
]);
export const limbShare = (src: string | null | undefined) => (src ? SHARE.get(src) ?? 0 : 0);
