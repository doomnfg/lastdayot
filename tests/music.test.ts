import { expect, test, vi } from 'vitest';
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('document', { addEventListener: () => {} });
const { ambienceOf, moodOf, SCORES } = await import('../client/src/music.ts');
const base = { zone: 'home', dark: false, night: false, horde: false, boss: false, rain: false, snow: false };
test('依場景選擇配樂，危險優先', () => {
  expect(moodOf(base)).toBe('home'); expect(moodOf({ ...base, zone: 'village' })).toBe('village'); expect(moodOf({ ...base, zone: 'gas' })).toBe('ruin');
  expect(moodOf({ ...base, night: true })).toBe('night'); expect(moodOf({ ...base, night: true, dark: true })).toBe('deep');
  expect(moodOf({ ...base, night: true, horde: true })).toBe('danger'); expect(moodOf({ ...base, horde: true, boss: true })).toBe('boss');
});
test('雨聲只在室外，蟲鳴只在晴朗的夜晚', () => {
  expect(ambienceOf({ ...base, rain: true }).rain).toBeGreaterThan(0); expect(ambienceOf({ ...base, rain: true, dark: true }).rain).toBe(0);
  expect(ambienceOf({ ...base, night: true }).cricket).toBe(true); expect(ambienceOf({ ...base, night: true, rain: true }).cricket).toBe(false);
  for (const s of Object.values(SCORES)) expect(s.chords.every((c) => c.length === 3)).toBe(true);
});
