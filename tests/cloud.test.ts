import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Db, Env, Stmt } from '../cloud/http.ts';
import { handle, HITS } from '../cloud/api.ts';
import { newSave } from '../shared/save.ts';
import { weekOf } from '../shared/weekly.ts';

/** 以 node:sqlite 模擬 D1：batch 為一個交易 */
function fakeD1(): Db {
  const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); for (const f of readdirSync('cloud/migrations').sort()) db.exec(readFileSync(`cloud/migrations/${f}`, 'utf8'));
  const prepare = (sql: string): Stmt => {
    let a: never[] = []; const st = db.prepare(sql);
    const self: Stmt = { bind: (...v) => { a = v as never[]; return self; }, first: async <T>() => (st.get(...a) as T) ?? null, all: async <T>() => ({ results: st.all(...a) as T[] }), run: async () => ({ meta: { changes: Number(st.run(...a).changes) } }) };
    return self;
  };
  return { prepare, async batch(list) { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const SITE = 'https://lastdawn.example.workers.dev', A = 'writer-aaaa', B = 'writer-bbbb';
let env: Env, now = 0;
beforeEach(() => { now = Date.UTC(2026, 11, 23); env = { DB: fakeD1(), GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'secret' }; });
const req = async (method: string, path: string, sid = '', data?: unknown, origin = SITE, net?: typeof fetch) => {
  const r = await handle(new Request(SITE + path, { method, headers: { origin, ...(sid ? { cookie: sid } : {}) }, body: data === undefined ? undefined : JSON.stringify(data) }), env, now, net);
  const t = await r.text(); return { code: r.status, head: r.headers, body: t && r.headers.get('content-type')?.includes('json') ? JSON.parse(t) : null };
};
const idToken = (over: object) => `x.${Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'cid', exp: now / 1000 + 600, sub: 'g1', ...over })).toString('base64url')}.y`;
/** 走完登入流程，回傳登入 cookie */
async function signIn(sub = 'g1', over: object = {}, tamper = false) {
  const a = await req('GET', '/api/auth/google'), to = new URL(a.head.get('location')!), flow = a.head.getSetCookie()[0].split(';')[0];
  expect(to.origin).toBe('https://accounts.google.com'); expect(to.searchParams.get('scope')).toBe('openid'); expect(to.searchParams.get('redirect_uri')).toBe(`${SITE}/api/auth/callback`);
  const net = (async (_u: string, i: RequestInit) => { expect(String(i.body)).toContain('code_verifier='); return Response.json({ id_token: idToken({ sub, ...over }) }); }) as unknown as typeof fetch;
  const r = await req('GET', `/api/auth/callback?code=c&state=${tamper ? 'other' : to.searchParams.get('state')}`, flow, undefined, SITE, net);
  const c = r.head.getSetCookie().find((x) => x.startsWith('__Host-sid=')) ?? '';
  return { to: r.head.get('location'), raw: c, sid: c.split(';')[0] };
}
const player = async (sub = 'g1', name = '小明') => { const { sid } = await signIn(sub), id = (await req('POST', '/api/me', sid, { name })).body.id as number; return { sid, id, url: `/api/players/${id}/saves/1` }; };
const at = (level: number) => { const s = newSave(); s.player.level = level; return s; };

describe('Google 登入', () => {
  it('同一帳號得到同一玩家；cookie 有安全設定，登出後失效', async () => {
    const a = await signIn(), b = await signIn(); for (const f of ['HttpOnly', 'Secure', 'SameSite=Lax']) expect(a.raw).toContain(f);
    const me = (await req('GET', '/api/me', a.sid)).body; expect(me).toEqual({ mode: 'google', me: { id: 1, name: null, admin: 0 } }); expect((await req('GET', '/api/me', b.sid)).body).toEqual(me);
    expect((await req('POST', '/api/logout', a.sid)).code).toBe(204); expect((await req('GET', '/api/me', a.sid)).body.me).toBeNull(); expect((await req('GET', '/api/me', b.sid)).body.me).not.toBeNull();
    now += 31 * 864e5; expect((await req('GET', '/api/me', b.sid)).body.me).toBeNull();
  });
  it('拒絕偽造的 state、錯誤的對象、過期的憑證與額滿', async () => {
    expect(await signIn('g1', {}, true)).toMatchObject({ to: '/?login=failed', sid: '' });
    for (const over of [{ aud: 'other' }, { iss: 'https://evil.test' }, { exp: 1 }, { sub: '' }]) expect((await signIn('g1', over)).to).toBe('/?login=failed');
    env.MAX_PLAYERS = '1'; await signIn('g1'); expect((await signIn('g2')).to).toBe('/?login=full'); expect((await signIn('g1')).to).toBe('/');
    env.GOOGLE_CLIENT_SECRET = ''; expect((await req('GET', '/api/auth/google')).code).toBe(503);
  });
  it('暱稱不可重複、可更改', async () => {
    const a = await player(), b = await signIn('g2'); expect((await req('POST', '/api/me', b.sid, { name: '小明' })).code).toBe(409);
    for (const name of ['', 'x'.repeat(17), 'a\nb', 5]) expect((await req('POST', '/api/me', a.sid, { name })).code).toBe(400);
    expect((await req('POST', '/api/me', a.sid, { name: ' 小華 ' })).body.name).toBe('小華');
  });
});
describe('正式站存檔', () => {
  it('未登入、別人的帳號與其他網站發出的請求都被擋下', async () => {
    const a = await player(), b = await player('g2', '小華'); await req('POST', a.url, a.sid, { writer: A, data: at(7) });
    for (const m of ['GET', 'PUT', 'POST', 'DELETE']) { const d = m === 'GET' || m === 'DELETE' ? undefined : { rev: 1, writer: B, data: at(1) }; expect((await req(m, a.url, '', d)).code, m).toBe(401); expect((await req(m, a.url, b.sid, d)).code, m).toBe(403); }
    for (const p of ['/saves', '/saves/1/backups', '/weekly']) expect((await req('GET', `/api/players/${a.id}${p}`, b.sid)).code).toBe(403);
    expect((await req('DELETE', a.url, a.sid, undefined, 'https://evil.test')).code).toBe(403); expect((await req('GET', a.url, a.sid)).body.data.player.level).toBe(7);
  });
  it('建立、讀回、摘要、版本衝突與壞資料', async () => {
    const { sid, url, id } = await player(); expect((await req('POST', url, sid, { writer: A, data: newSave() })).code).toBe(201); expect((await req('POST', url, sid, { writer: B, data: newSave() })).code).toBe(409);
    expect((await req('GET', url, sid)).body).toMatchObject({ slot: 1, rev: 1, writer: A, data: newSave() }); expect((await req('GET', `/api/players/${id}/saves`, sid)).body).toEqual([{ slot: 1, rev: 1, updatedAt: now, level: 1, time: newSave().time, zone: 'home', kills: 0 }]);
    expect((await req('PUT', url, sid, { rev: 1, writer: B, data: at(5) })).body.rev).toBe(2); expect((await req('PUT', url, sid, { rev: 1, writer: A, data: at(2) })).code).toBe(409); expect((await req('PUT', url, sid, { rev: 1, writer: B, data: at(6) })).body.rev).toBe(3);
    const bad = newSave(); bad.inv[0] = { id: 'nuke', n: 1 }; for (const data of [bad, {}, null]) expect((await req('PUT', url, sid, { rev: 3, writer: B, data })).code).toBe(400);
    expect((await req('PUT', url, sid, { rev: 3, writer: B, data: 'x'.repeat(600_000) })).code).toBe(413); expect((await req('GET', url.replace(/1$/, '4'), sid)).code).toBe(400);
  });
  it('備份最多 5 份；還原最舊的一份也正確；刪除後連同備份消失', async () => {
    const { sid, url } = await player(); await req('POST', url, sid, { writer: A, data: at(1) });
    for (let i = 1; i < 10; i++) { now += 6 * 60_000; await req('PUT', url, sid, { rev: i, writer: A, data: at(i + 1) }); }
    await req('PUT', url, sid, { rev: 10, writer: A, data: at(11) }); const l = (await req('GET', `${url}/backups`, sid)).body; expect(l.map((b: { level: number }) => b.level)).toEqual([9, 8, 7, 6, 5]);
    expect((await req('POST', `${url}/restore`, sid, { backup: l[4].id, writer: B })).body.rev).toBe(12); expect((await req('GET', url, sid)).body.data.player.level).toBe(5); expect((await req('GET', `${url}/backups`, sid)).body[0].level).toBe(11);
    const o = await player('g2', '小華'); await req('POST', o.url, o.sid, { writer: A, data: at(1) }); expect((await req('POST', `${o.url}/restore`, o.sid, { backup: l[0].id, writer: B })).code).toBe(404);
    expect((await req('DELETE', url, sid)).code).toBe(204); expect((await req('GET', url, sid)).code).toBe(404); expect((await req('GET', `${url}/backups`, sid)).body).toEqual([]);
  });
  it('存檔過於頻繁會被限流，過一段時間恢復', async () => {
    const { sid, url } = await player(); await req('POST', url, sid, { writer: A, data: at(1) });
    for (let i = 1; i <= HITS; i++) expect((await req('PUT', url, sid, { rev: i, writer: A, data: at(1) })).code).toBe(200);
    expect((await req('PUT', url, sid, { rev: HITS + 1, writer: A, data: at(1) })).code).toBe(429); now += 10 * 60_000; expect((await req('PUT', url, sid, { rev: HITS + 1, writer: A, data: at(1) })).code).toBe(200);
  });
  it('每週挑戰只留最佳；刪除帳號清掉所有資料', async () => {
    const a = await player(), b = await player('g2', '小華'), w = weekOf(now), go = (p: typeof a, depth: number, seconds: number) => req('POST', `/api/players/${p.id}/weekly`, p.sid, { week: w, depth, seconds });
    await go(a, 5, 300); await go(b, 6, 900); expect((await go(a, 3, 10)).body).toMatchObject({ rows: [{ name: '小華', depth: 6 }, { name: '小明', depth: 5 }], me: { rank: 2, depth: 5 } }); expect((await req('POST', `/api/players/${a.id}/weekly`, a.sid, { week: w - 2, depth: 5, seconds: 1 })).code).toBe(400);
    for (const p of [a, b]) await req('POST', `/api/players/${p.id}/raid`, p.sid, { week: w, dmg: 5, run: 'a'.repeat(24) });
    await req('POST', b.url, b.sid, { writer: A, data: at(1) }); expect((await req('DELETE', '/api/me', b.sid)).code).toBe(204); expect((await req('GET', '/api/me', b.sid)).body.me).toBeNull(); expect((await req('GET', `/api/players/${a.id}/weekly`, a.sid)).body.rows).toHaveLength(1);
    for (const t of ['players', 'saves', 'sessions', 'weekly', 'raid']) expect((await env.DB.prepare(`SELECT count(*) n FROM ${t}`).first<{ n: number }>())!.n, t).toBe(t === 'saves' ? 0 : 1);
  });
});
describe('正式站排行榜', () => {
  it('未登入可讀取且不洩漏帳號識別碼；存檔後更新，刪除帳號後消失', async () => {
    const a = await player(); await req('POST', a.url, a.sid, { writer: A, data: at(7) }); const get = async () => { now += 31_000; const r = await req('GET', '/api/ranks'); expect(r.code).toBe(200); expect(JSON.stringify(r.body)).not.toContain('g1'); return r.body.boards.level.map((x: { name: string; v: number }) => [x.name, x.v]); };
    expect(await get()).toEqual([['小明', 7]]); expect((await req('PUT', a.url, a.sid, { rev: 1, writer: A, data: at(9) })).code).toBe(200); expect(await get()).toEqual([['小明', 9]]);
    const id = (await req('GET', `${a.url}/backups`, a.sid)).body[0].id; expect((await req('POST', `${a.url}/restore`, a.sid, { backup: id, writer: A })).code).toBe(200); expect(await get()).toEqual([['小明', 7]]);
    expect((await req('DELETE', '/api/me', a.sid)).code).toBe(204); expect(await get()).toEqual([]);
  });
});
describe('正式站世界首領與密語管理', () => {
  it('傷害累加、同一場不重複、每天三場、不能替別人送出', async () => {
    const a = await player(), b = await player('g2', '小華'), w = weekOf(now), go = (p: typeof a, dmg: number, run: string, sid = p.sid) => req('POST', `/api/players/${p.id}/raid`, sid, { week: w, dmg, run: run.repeat(24) });
    expect((await go(a, 100, 'a')).body).toMatchObject({ total: 100, me: { dmg: 100, rank: 1, left: 2 } }); expect((await go(a, 100, 'a')).body).toMatchObject({ total: 100, me: { left: 2 } });
    expect((await go(b, 300, 'b')).body).toMatchObject({ total: 400, rows: [{ name: '小華', dmg: 300 }, { name: '小明', dmg: 100 }] });
    await go(a, 1, 'c'); await go(a, 1, 'd'); expect((await go(a, 1, 'e')).code).toBe(409); expect((await go(a, 1, 'd')).code).toBe(200);
    now += 864e5; expect((await go(a, 8, 'e')).body.me).toMatchObject({ dmg: 110, left: 2 });
    expect((await go(b, 1, 'f', a.sid)).code).toBe(403); expect((await go(a, -1, 'f')).code).toBe(400); expect((await go(a, 1, 'z')).code).toBe(400); now += 31_000; expect((await req('GET', '/api/ranks')).body.raid.total).toBe(410);
  });
  it('只有管理者能管理密語；過期與刪除後不能兌換', async () => {
    const a = await player(), b = await player('g2', '小華'), c = { text: '週年 快樂', name: '週年禮物', items: [['token', 50]], expires: now + 1000 }, find = (text: string) => req('POST', `/api/players/${b.id}/code`, b.sid, { text });
    for (const [m, p] of [['GET', ''], ['POST', ''], ['DELETE', '/1']]) { expect((await req(m, `/api/admin/codes${p}`, a.sid, m === 'POST' ? c : undefined)).code).toBe(403); expect((await req(m, `/api/admin/codes${p}`, '', m === 'POST' ? c : undefined)).code).toBe(401); }
    await env.DB.prepare('UPDATE players SET admin = 1 WHERE id = ?').bind(a.id).run(); expect((await req('GET', '/api/me', a.sid)).body.me.admin).toBe(1);
    expect((await req('POST', '/api/admin/codes', a.sid, c)).code).toBe(201); expect((await req('POST', '/api/admin/codes', a.sid, c)).code).toBe(409); expect((await find('週年快樂！')).body).toEqual({ name: '週年禮物', items: [['token', 50]] }); expect((await find('別的')).code).toBe(404);
    now += 2000; expect((await find('週年快樂')).code).toBe(404); const l = (await req('GET', '/api/admin/codes', a.sid)).body; expect(l).toHaveLength(1); expect((await req('DELETE', `/api/admin/codes/${l[0].key}`, a.sid)).body).toEqual([]);
  });
});
describe('正式站玩家市集', () => {
  it('掛單、購買、收款都能重送而不重複；不能買自己的，也不能重複賣出', async () => {
    const a = await player(), b = await player('g2', '小華'), deal = (p: typeof a, d: object) => req('POST', `/api/players/${p.id}/market`, p.sid, d), read = (p: typeof a) => req('GET', `/api/players/${p.id}/market`, p.sid);
    const run = (c: string) => c.repeat(24), post = { op: 'post', run: run('a'), item: 'iron_bar', n: 20, price: 20 };
    for (let i = 0; i < 2; i++) expect((await deal(a, post)).code).toBe(200);
    expect((await deal(a, { ...post, run: run('b'), price: 9999 })).code).toBe(400); expect((await deal(a, { ...post, run: run('b'), item: 'token' })).code).toBe(400);
    const lot = (await read(b)).body.lots; expect(lot).toMatchObject([{ item: 'iron_bar', n: 20, price: 20, own: false }]); expect(lot[0]).not.toHaveProperty('seller'); expect((await read(a)).body).toMatchObject({ posts: 7, mine: [{ state: 'open' }] });
    const buy = { op: 'buy', run: run('c'), id: lot[0].id, item: 'iron_bar', n: 20, price: 20 };
    expect((await deal(a, buy)).code).toBe(409); expect((await deal(b, { ...buy, price: 19 })).code).toBe(409);
    for (let i = 0; i < 2; i++) expect((await deal(b, buy)).code).toBe(200);
    expect((await deal(b, { ...buy, run: run('d') })).code).toBe(409); expect((await read(b)).body).toMatchObject({ lots: [], buys: 19 }); expect((await read(a)).body.mine[0].state).toBe('sold');
    const take = { op: 'take', run: run('e'), id: lot[0].id };
    expect((await deal(b, take)).code).toBe(409); for (let i = 0; i < 2; i++) expect((await deal(a, take)).body).toEqual({ gain: ['token', 19] }); expect((await deal(a, { ...take, run: run('f') })).code).toBe(409);
  });
  it('架上最多 8 筆、每天最多掛 10 筆；到期後買不到但能收回', async () => {
    const a = await player(), b = await player('g2', '小華'), deal = (p: typeof a, d: object) => req('POST', `/api/players/${p.id}/market`, p.sid, d), read = (p: typeof a) => req('GET', `/api/players/${p.id}/market`, p.sid);
    const post = (i: number) => deal(a, { op: 'post', run: `${i}`.padStart(24, '0'), item: 'wood', n: 50, price: 5 });
    for (let i = 0; i < 8; i++) expect((await post(i)).code).toBe(200);
    expect((await post(8)).code).toBe(409);
    const mine = (await read(a)).body.mine; for (let i = 0; i < 3; i++) expect((await deal(a, { op: 'take', run: `f${i}`.padStart(24, 'f'), id: mine[i].id })).body).toEqual({ gain: ['wood', 50] });
    expect((await post(8)).code).toBe(200); expect((await post(9)).code).toBe(200); expect((await post(10)).code).toBe(409);
    now += 4 * 864e5; const late = (await read(a)).body; expect(late.lots).toEqual([]); expect(late.mine[0].state).toBe('late');
    expect((await deal(b, { op: 'buy', run: 'c'.repeat(24), id: late.mine[0].id, item: 'wood', n: 50, price: 5 })).code).toBe(409); expect((await deal(a, { op: 'take', run: 'd'.repeat(24), id: late.mine[0].id })).body).toEqual({ gain: ['wood', 50] });
  });
  it('參觀避難所：清單、按讚、送禮與領取；刪除帳號後一併移除', async () => {
    const a = await player(), b = await player('g2', '小華'), url = (p: { id: number }) => `/api/players/${p.id}/homes`, run = (c: string) => c.repeat(24), s = newSave();
    s.builds.push({ id: 901, t: 'pen', x: 2, z: 0, dir: 0, tier: 0, hp: 180, box: Array(8).fill(null), herd: [{ k: 'goat', age: 60, prog: 1 }] }); s.nextId = 950;
    await req('POST', a.url, a.sid, { writer: A, data: s });
    expect((await req('GET', url(b), b.sid)).body.homes).toMatchObject([{ id: a.id, name: '小明' }]); expect((await req('GET', url(a), b.sid)).code).toBe(403);
    expect((await req('GET', `${url(b)}?host=${a.id}`, b.sid)).body.herd[0][1]).toEqual(['goat']); expect((await req('GET', `${url(b)}?host=${a.id}`, b.sid)).body.hero).toMatchObject({ level: 1, hand: null }); expect((await req('GET', `${url(b)}?host=999`, b.sid)).code).toBe(404); expect((await req('GET', `${url(b)}?host=x`, b.sid)).code).toBe(400);
    for (let i = 0; i < 2; i++) expect((await req('POST', url(b), b.sid, { op: 'like', host: a.id })).body).toEqual({ likes: 1 });
    const gift = { op: 'gift', run: run('a'), host: a.id, item: 'wood', n: 5, note: 0 }; for (let i = 0; i < 2; i++) expect((await req('POST', url(b), b.sid, gift)).code).toBe(200);
    expect((await req('POST', url(b), b.sid, { ...gift, run: run('b') })).code).toBe(409);
    const box = (await req('GET', url(a), a.sid)).body.box; for (let i = 0; i < 2; i++) expect((await req('POST', url(a), a.sid, { op: 'take', run: run('c'), id: box[0].id })).body).toEqual({ gain: ['wood', 5] });
    expect((await req('DELETE', '/api/me', b.sid)).code).toBe(204);
    for (const t of ['likes', 'gifts']) expect((await env.DB.prepare(`SELECT count(*) n FROM ${t}`).first<{ n: number }>())!.n, t).toBe(0);
  });
  it('刪除帳號會一併移除掛單與連戰紀錄', async () => {
    const a = await player(); await req('POST', `/api/players/${a.id}/market`, a.sid, { op: 'post', run: 'a'.repeat(24), item: 'wood', n: 50, price: 5 }); expect((await req('POST', `/api/players/${a.id}/rush`, a.sid, { week: weekOf(now), depth: 3, seconds: 60 })).code).toBe(200);
    expect((await req('DELETE', '/api/me', a.sid)).code).toBe(204);
    for (const t of ['market', 'rush']) expect((await env.DB.prepare(`SELECT count(*) n FROM ${t}`).first<{ n: number }>())!.n, t).toBe(0);
  });
});
describe('幽靈競速', () => {
  it('只留最佳紀錄、可讀別人的走法；不能替別人送出，壞資料與過期週次擋下，刪帳號一併清除', async () => {
    const a = await player(), b = await player('g2', '小華'), week = weekOf(now), data = { f: [0], p: [[1, 2, 3, 4]] }, url = `/api/players/${a.id}/ghosts`;
    expect((await req('POST', url, a.sid, { week, depth: 5, seconds: 100, data })).code).toBe(200); await req('POST', url, a.sid, { week, depth: 2, seconds: 5, data }); await req('POST', `/api/players/${b.id}/ghosts`, b.sid, { week, depth: 7, seconds: 9, data });
    expect((await req('GET', url, a.sid)).body.map((r: { id: number; depth: number }) => [r.id, r.depth])).toEqual([[b.id, 7], [a.id, 5]]);
    expect((await req('GET', `${url}?id=${b.id}`, a.sid)).body.data).toEqual(data); expect((await req('GET', `${url}?id=99`, a.sid)).code).toBe(404); expect((await req('GET', `${url}?id=x`, a.sid)).code).toBe(400);
    expect((await req('POST', url, b.sid, { week, depth: 9, seconds: 1, data })).code).toBe(403); expect((await req('GET', url)).code).toBe(401);
    expect((await req('POST', url, a.sid, { week, depth: 9, seconds: 1, data: { f: [], p: [] } })).code).toBe(400); expect((await req('POST', url, a.sid, { week: week - 2, depth: 9, seconds: 1, data })).code).toBe(400);
    await req('DELETE', '/api/me', a.sid); expect((await env.DB.prepare('SELECT count(*) n FROM ghosts').first<{ n: number }>())!.n).toBe(1);
  });
  it('首領戰紀錄：只能送自己的，只有管理者能讀取，刪除帳號時一併清除', async () => {
    const a = await player(), b = await player('g2', '小華'), url = `/api/players/${a.id}/bosslog`;
    const run = { run: '0123456789abcdef', v: '0.69.0', at: 1, t: 'boss', win: true, mode: 'world', sub: '普通', diff: '普通', lv: 12, loop: 0, hp: 150, guard: 30, job: '', wp: 'spear', up: 0, atk: 40, dps: 50, aid: 0, bhp: 2000, bdmg: 34, from: 100, sec: 40, taken: 90, left: 60, rest: 0 };
    expect((await req('POST', url, a.sid, { list: [run] })).code).toBe(200); expect((await req('POST', url, a.sid, { list: [run] })).code).toBe(200); expect((await req('POST', url, b.sid, { list: [run] })).code).toBe(403);
    expect((await req('POST', url, a.sid, { list: [{ ...run, t: 'walker' }] })).code).toBe(400); expect((await req('GET', url, a.sid)).code).toBe(405); expect((await req('GET', '/api/admin/bosslog', a.sid)).code).toBe(403); expect((await req('GET', '/api/admin/bosslog')).code).toBe(401);
    await env.DB.prepare('UPDATE players SET admin = 1 WHERE id = ?').bind(b.id).run(); expect((await req('GET', '/api/admin/bosslog', b.sid)).body).toEqual([{ ...run, p: a.id }]);
    await req('DELETE', '/api/me', a.sid); expect((await req('GET', '/api/admin/bosslog', b.sid)).body).toEqual([]);
  });
});
describe('正式站公會', () => {
  it('創立、共用倉庫與任務和本機版相同；不能冒用別人，刪帳號後倉庫保留', async () => {
    const a = await player(), b = await player('g2', '小華'), run = (c: string) => c.repeat(24), url = (p: typeof a) => `/api/players/${p.id}/guild`, act = (p: typeof a, d: object) => req('POST', url(p), p.sid, d), read = async (p: typeof a) => (await req('GET', url(p), p.sid)).body;
    for (let i = 0; i < 2; i++) expect((await act(a, { op: 'create', run: run('a'), name: '晨星' })).code).toBe(200);
    expect((await act(b, { op: 'join', id: (await read(b)).list[0].id })).code).toBe(200);
    for (let i = 0; i < 2; i++) expect((await act(a, { op: 'put', run: run('b'), item: 'parts', n: 9 })).code).toBe(200);
    for (let i = 0; i < 2; i++) expect((await act(b, { op: 'take', run: run('c'), item: 'parts', n: 4 })).body).toEqual({ gain: [['parts', 4]] });
    expect((await act(b, { op: 'take', run: run('d'), item: 'parts', n: 6 })).code).toBe(409); expect((await act(b, { op: 'take', run: 'x', item: 'parts', n: 1 })).code).toBe(400);
    expect((await req('POST', url(a), b.sid, { op: 'leave' })).code).toBe(403); expect((await req('GET', url(a))).code).toBe(401);
    expect((await req('DELETE', '/api/me', a.sid)).code).toBe(204); expect((await read(b)).mine).toMatchObject({ lead: true, items: [['parts', 5]], members: [{ name: '小華' }] });
    expect((await env.DB.prepare('SELECT count(*) n FROM guild_log WHERE player_id = ?').bind(a.id).first<{ n: number }>())!.n).toBe(0);
  });
});

describe('問題回報與留言板', () => {
  it('回報每天限量，只有管理者能看與標示', async () => {
    const a = await player(), run = (n: number) => String(n).padStart(16, 'a'), send = (n: number, text: unknown = '怪物卡在牆裡') => req('POST', `/api/players/${a.id}/report`, a.sid, { run: run(n), text, info: 'v1' });
    expect((await send(0, '  ')).code).toBe(400); expect((await send(0, '字'.repeat(501))).code).toBe(400);
    for (let i = 1; i <= 5; i++) expect((await send(i)).code).toBe(200);
    expect((await send(5)).code).toBe(200); expect((await send(6)).code).toBe(409); expect((await req('GET', '/api/admin/reports', a.sid)).code).toBe(403); expect((await req('GET', '/api/admin/reports')).code).toBe(401);
    await env.DB.prepare('UPDATE players SET admin = 1 WHERE id = ?').bind(a.id).run(); const l = (await req('GET', '/api/admin/reports', a.sid)).body; expect(l).toHaveLength(5); expect(l[0]).toMatchObject({ name: '小明', text: '怪物卡在牆裡', done: 0 });
    expect((await req('POST', '/api/admin/reports', a.sid, { id: l[0].id, done: 1 })).body.at(-1)).toMatchObject({ id: l[0].id, done: 1 });
  });
  it('留言：只能留在開放的避難所，主人與作者能刪除，刪帳號一併清掉', async () => {
    const a = await player('g1', '小明'), b = await player('g2', '小華'), c = await player('g3', '小美'), run = (n: number) => String(n).padStart(16, 'b');
    const add = (p: typeof a, host: number, n: number, text = '蓋得真好') => req('POST', `/api/players/${p.id}/notes`, p.sid, { op: 'add', host, run: run(n), text });
    expect((await add(b, a.id, 1)).code).toBe(404); await req('POST', a.url, a.sid, { writer: A, data: at(3) });
    expect((await add(b, a.id, 1)).body).toMatchObject([{ name: '小華', text: '蓋得真好', mine: 1 }]); expect((await add(b, a.id, 1)).body).toHaveLength(1); expect((await add(b, a.id, 2, '<b>x</b>')).code).toBe(200); expect((await add(b, a.id, 3)).code).toBe(409); expect((await add(a, a.id, 4)).code).toBe(403); expect((await add(c, a.id, 5)).code).toBe(200);
    const list = (await req('GET', `/api/players/${a.id}/notes?host=${a.id}`, a.sid)).body; expect(list).toHaveLength(3); const byB = list.find((n: { name: string }) => n.name === '小華').id, del = (p: typeof a, id: number) => req('POST', `/api/players/${p.id}/notes`, p.sid, { op: 'del', host: a.id, id });
    expect((await del(c, byB)).body).toHaveLength(3); expect((await del(a, byB)).body).toHaveLength(2); expect((await req('GET', `/api/players/${b.id}/notes?host=${a.id}`, a.sid)).code).toBe(403);
    await req('DELETE', '/api/me', c.sid); expect((await req('GET', `/api/players/${a.id}/notes?host=${a.id}`, a.sid)).body).toHaveLength(1);
  });
});
