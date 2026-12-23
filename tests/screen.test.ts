import { expect, test } from 'vitest';
import { MAX_PIXELS, parseRes, pixelRatio, RES_NAME, RESOLUTIONS, tooSlow } from '../shared/screen.ts';

const L = { ratio: 2, pixels: 9e6 };
test('選定解析度時短邊就是該像素數，自動時依畫質等級', () => {
  expect(Math.round(1080 * pixelRatio(720, 1920, 1080, 1, L))).toBe(720); expect(Math.round(1080 * pixelRatio(1440, 1920, 1080, 1, L))).toBe(1440); expect(Math.round(400 * pixelRatio(720, 400, 800, 3, L))).toBe(720);
  expect(pixelRatio('auto', 1920, 1080, 1, L)).toBe(1); expect(pixelRatio('auto', 1920, 1080, 1, { ratio: 1, pixels: 9e5 })).toBeCloseTo(0.659, 2);
  expect(5120 * 1440 * pixelRatio(2160, 5120, 1440, 1, L) ** 2).toBeLessThanOrEqual(MAX_PIXELS * 1.001);
});
test('讀取設定；不認得的值視為自動', () => {
  for (const r of RESOLUTIONS) { expect(parseRes(String(r))).toBe(r); expect(RES_NAME[r]).toBeTruthy(); }
  expect(parseRes(null)).toBe('auto'); expect(parseRes('99')).toBe('auto'); expect(tooSlow(30, 0)).toBe(true); expect(tooSlow(30, 1)).toBe(false);
});
