import { expect, it } from 'vitest';
import { CHANGELOG } from '../client/src/changelog.ts';
import pkg from '../package.json';

it('最新版本說明與 package.json 一致，且由新到舊排列', () => {
  expect(CHANGELOG[0].version).toBe(pkg.version);
  const n = CHANGELOG.map((r) => r.version.split('.').reduce((a, x) => a * 1000 + Number(x), 0));
  expect(n).toEqual([...new Set(n)].sort((a, b) => b - a));
  for (const r of CHANGELOG) expect(r.items.length).toBeGreaterThan(0);
});
