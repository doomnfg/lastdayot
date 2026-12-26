import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { item } from '../shared/items.ts';

/** 遊戲貨幣在 0.96.1 改名為「金幣」；舊版本說明保留原文，節慶與活動用的另有所指 */
test('一般貨幣一律稱為金幣', () => {
  expect(item('token').name).toBe('金幣'); const bad: string[] = [];
  for (const dir of ['shared', 'client/src', 'server', 'cloud']) for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts') || f.endsWith('changelog.ts')) continue;
    readFileSync(`${dir}/${f}`, 'utf8').split('\n').forEach((l, i) => { if (/(?<!節慶|活動)代幣/.test(l)) bad.push(`${dir}/${f}:${i + 1}`); });
  }
  expect(bad).toEqual([]);
});
