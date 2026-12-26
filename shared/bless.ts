import type { SaveData } from './save.ts';
import { closeTo } from './bond.ts';
import { townTier } from './growth.ts';

/** 神殿祝福：每 24 小時選一種，持續 24 小時（遊戲時間） */
export const BLESS: { name: string; icon: string; stat: string; v: number; text: string }[] = [
  { name: '守護', icon: '🛡️', stat: 'guard', v: 0.08, text: '受到的傷害 −8%' },
  { name: '啟迪', icon: '📖', stat: 'xp', v: 0.12, text: '獲得的經驗 +12%' },
  { name: '豐饒', icon: '🌾', stat: 'harvest', v: 0.12, text: '採集時多 12% 機率獲得雙倍資源' },
];
export const BLESS_MIN = 1440;
/** 祭司三顆心：多 6 小時 */
export const blessMin = (s: SaveData) => BLESS_MIN + (closeTo(s, 'priest') ? 360 : 0);
export const blessNow = (s: SaveData) => { const b = s.village.bless; return b && s.time < b.until && BLESS[b.k] ? { ...BLESS[b.k], ...b } : null; };
export const blessBonus = (s: SaveData, stat: string) => { const b = blessNow(s); return b?.stat === stat ? b.v : 0; };
export function bless(s: SaveData, k: number): string | null {
  if (townTier(s) < 2) return '還沒開張'; if (!BLESS[k]) return '沒有這種祝福'; if (blessNow(s)) return '身上的祝福還沒結束';
  s.village.bless = { k, until: Math.round(s.time) + blessMin(s) }; return null;
}
