/** 3D 畫面解析度：以畫面短邊的像素數表示，auto 依畫質等級決定 */
export type Resolution = 'auto' | 540 | 720 | 900 | 1080 | 1440 | 2160;
export const RESOLUTIONS: Resolution[] = ['auto', 540, 720, 900, 1080, 1440, 2160];
export const RES_NAME: Record<string, string> = { auto: '自動', 540: '540p', 720: '720p', 900: '900p', 1080: '1080p', 1440: '2K', 2160: '4K' };
/** 任何設定都不超過的像素數，避免超寬螢幕選 4K 時用盡顯示卡記憶體 */
export const MAX_PIXELS = 12e6;
export const parseRes = (x: string | null): Resolution => RESOLUTIONS.find((r) => String(r) === x) ?? 'auto';
/** 視窗每個 CSS 像素要畫幾個像素 */
export function pixelRatio(res: Resolution, w: number, h: number, dpr: number, level: { ratio: number; pixels: number }): number {
  const area = Math.max(1, w * h);
  return res === 'auto' ? Math.min(dpr, level.ratio, Math.sqrt(level.pixels / area)) : Math.min(res / Math.max(1, Math.min(w, h)), Math.sqrt(MAX_PIXELS / area));
}
/** 平均每幀毫秒數高到這個程度就降低畫質：第一級約 36 FPS，之後約 25 FPS */
export const tooSlow = (avg: number, level: number) => avg >= (level === 0 ? 28 : 40);
