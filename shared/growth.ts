import type { SaveData } from './save.ts';
import type { Tier } from './townmap.ts';

/** 繁榮度達到門檻後，河谷村會升格成鎮、再升格成城。只依存檔計算，不引用其他模組，避免循環引用 */
export const TIERS: { name: string; head: string; need: number; perk: string }[] = [
  { name: '河谷村', head: '村長', need: 0, perk: '木牆與泥土路' },
  { name: '河谷鎮', head: '鎮長', need: 100, perk: '石牆與石板路、烘焙坊與書院開張、攤位多 1 格、防衛戰多 1 名弓手' },
  { name: '河谷城', head: '城主', need: 300, perk: '城牆與塔樓、銀行、神殿與友克鑫拍賣會開張、攤位再多 1 格、防衛戰再多 1 名弓手' },
];
/** 店鋪投資一次 +10，第二次 +20，萬寶閣再 +30；每份建設基金 +10 */
export const wealth = (s: SaveData) => Object.values(s.village.lv ?? {}).reduce((a, n) => a + (n > 2 ? 60 : n > 1 ? 30 : n ? 10 : 0), 0) + (s.village.fund ?? 0) * 10;
export const townTier = (s: SaveData): Tier => TIERS.findLastIndex((t) => wealth(s) >= t.need) as Tier;
export const townName = (s: SaveData) => TIERS[townTier(s)].name;
