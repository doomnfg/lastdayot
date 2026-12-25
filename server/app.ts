import { guildDo, guildPage, parseGuild } from '../shared/guild.ts';
import { existsSync } from 'node:fs';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { SAVE_SLOTS, validateSave } from '../shared/save.ts';
import { cleanName } from '../shared/name.ts';
import type { SaveData } from '../shared/save.ts';
import { weekOf } from '../shared/weekly.ts';
import { validTrace } from '../shared/ghost.ts';
import type { Trace } from '../shared/ghost.ts';
import { isBatch } from '../shared/bosslog.ts';
import { noteDo, noteList, reportAdd, reportList, reportMark } from '../shared/social.ts';
import type { Out } from '../shared/social.ts';
import { codeKey, parseCode, WRONG } from '../shared/code.ts';
import { M_WHY, parseDeal } from '../shared/market.ts';
import { parsePost, POST_WHY } from '../shared/homes.ts';
import { RAID_MAX, raidDay } from '../shared/raid.ts';
import type { Store } from './db.ts';

const params = {
  type: 'object', required: ['id'],
  properties: { id: { type: 'integer', minimum: 1 }, slot: { type: 'integer', minimum: 1, maximum: SAVE_SLOTS } },
};
const writer = { type: 'string', minLength: 8, maxLength: 64 };
interface P { id: number; slot: number }
const reply = <T>(rep: { code(n: number): { send(x: unknown): unknown } }, o: Out<T>) => (o.ok ? o.data : rep.code(o.code).send({ error: o.why }));
const LOCAL = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

export function buildApp(store: Store, distDir?: string, now: () => number = Date.now) {
  const app = Fastify({ bodyLimit: 2 * 1024 * 1024 });

  app.get('/api/health', () => ({ ok: true }));
  // 本機版只用暱稱；正式站（cloud/api.ts）會回傳 google
  app.get('/api/me', () => ({ mode: 'name', me: null }));
  // 本機版只有從這台電腦開啟的人能管理密語
  app.register(async (r) => {
    r.addHook('preHandler', async (req, rep) => { if (!LOCAL.includes(req.ip)) return rep.code(403).send({ error: '沒有管理權限' }); });
    r.get('/', () => store.codes());
    r.post<{ Body: Record<string, unknown> }>('/', { schema: { body: { type: 'object' } } }, (req, rep) => {
      const c = parseCode(req.body, now());
      if (typeof c === 'string') return rep.code(400).send({ error: c });
      return store.addCode(c) ? rep.code(201).send(store.codes()) : rep.code(409).send({ error: '這組密語已經存在，或數量已滿' });
    });
    r.delete<{ Params: { key: number } }>('/:key', { schema: { params: { type: 'object', properties: { key: { type: 'integer' } } } } }, (req, rep) => (store.removeCode(req.params.key) ? rep.send(store.codes()) : rep.code(404).send({ error: '沒有這組密語' })));
  }, { prefix: '/api/admin/codes' });
  app.get('/api/admin/bosslog', { preHandler: async (req, rep) => { if (!LOCAL.includes(req.ip)) return rep.code(403).send({ error: '沒有管理權限' }); } }, () => store.bossLog());
  app.register(async (r) => {
    r.addHook('preHandler', async (req, rep) => { if (!LOCAL.includes(req.ip)) return rep.code(403).send({ error: '沒有管理權限' }); });
    r.get('/', () => reportList(store.query));
    r.post<{ Body: Record<string, unknown> }>('/', { schema: { body: { type: 'object' } } }, async (req, rep) => reply(rep, await reportMark(store.query, req.body)));
  }, { prefix: '/api/admin/reports' });

  app.get('/api/ranks', () => store.ranks(weekOf(now())));

  app.post<{ Body: { name: string } }>('/api/login', {
    schema: { body: { type: 'object', required: ['name'], properties: { name: { type: 'string', maxLength: 60 } } } },
  }, (req, rep) => {
    const name = cleanName(req.body.name);
    if (!name) return rep.code(400).send({ error: '暱稱需為 1 到 16 個字' });
    return rep.send(store.login(name));
  });

  app.register(async (r) => {
    r.addHook('preHandler', async (req, rep) => {
      if (!store.hasPlayer((req.params as P).id)) return rep.code(404).send({ error: '找不到玩家' });
    });
    r.get<{ Params: P }>('/', { schema: { params } }, (req) => store.list(req.params.id));
    r.get<{ Params: P }>('/:slot', { schema: { params } }, (req, rep) => {
      const s = store.get(req.params.id, req.params.slot);
      return s ? rep.send(s) : rep.code(404).send({ error: '沒有這個存檔' });
    });
    r.post<{ Params: P; Body: { writer: string; data: SaveData } }>('/:slot', {
      schema: { params, body: { type: 'object', required: ['writer', 'data'], properties: { writer } } },
    }, (req, rep) => {
      const err = validateSave(req.body.data);
      if (err) return rep.code(400).send({ error: err });
      return store.create(req.params.id, req.params.slot, req.body.writer, req.body.data)
        ? rep.code(201).send({ rev: 1 }) : rep.code(409).send({ error: '此欄位已有存檔' });
    });
    r.put<{ Params: P; Body: { rev: number; writer: string; data: SaveData; backup?: boolean } }>('/:slot', {
      schema: { params, body: { type: 'object', required: ['rev', 'writer', 'data'], properties: { rev: { type: 'integer' }, writer, backup: { type: 'boolean' } } } },
    }, (req, rep) => {
      const { rev, writer: w, data } = req.body;
      const err = validateSave(data);
      if (err) return rep.code(400).send({ error: err });
      const out = store.put(req.params.id, req.params.slot, rev, w, data, req.body.backup);
      if (!out) return rep.code(404).send({ error: '存檔已被刪除' });
      return out.ok ? rep.send({ rev: out.rev }) : rep.code(409).send({ error: '存檔已在其他地方更新', rev: out.rev });
    });
    r.delete<{ Params: P }>('/:slot', { schema: { params } }, (req, rep) =>
      store.remove(req.params.id, req.params.slot) ? rep.code(204).send() : rep.code(404).send({ error: '沒有這個存檔' }));
    r.get<{ Params: P }>('/:slot/backups', { schema: { params } }, (req) => store.backups(req.params.id, req.params.slot));
    r.post<{ Params: P; Body: { backup: number; writer: string } }>('/:slot/restore', {
      schema: { params, body: { type: 'object', required: ['backup', 'writer'], properties: { backup: { type: 'integer' }, writer } } },
    }, (req, rep) => {
      const rev = store.restore(req.params.id, req.params.slot, req.body.backup, req.body.writer);
      return rev ? rep.send({ rev }) : rep.code(404).send({ error: '找不到備份' });
    });
  }, { prefix: '/api/players/:id/saves' });

  for (const kind of ['weekly', 'rush'] as const) app.register(async (r) => {
    r.addHook('preHandler', async (req, rep) => { if (!store.hasPlayer((req.params as P).id)) return rep.code(404).send({ error: '找不到玩家' }); });
    r.get<{ Params: P }>('/', { schema: { params } }, (req) => store.board(req.params.id, weekOf(now()), kind));
    r.post<{ Params: P; Body: { week: number; depth: number; seconds: number } }>('/', {
      schema: { params, body: { type: 'object', required: ['week', 'depth', 'seconds'], properties: { week: { type: 'integer' }, depth: { type: 'integer', minimum: 1, maximum: 999 }, seconds: { type: 'integer', minimum: 0, maximum: 604800 } } } },
    }, (req, rep) => {
      const { week, depth, seconds } = req.body, cur = weekOf(now());
      // 跨週時打完的那一場仍算在開始的那一週
      if (week !== cur && week !== cur - 1) return rep.code(400).send({ error: '這一週的挑戰已經結束' });
      store.score(req.params.id, week, depth, seconds, kind);
      return store.board(req.params.id, week, kind);
    });
  }, { prefix: `/api/players/:id/${kind}` });

  app.register(async (r) => {
    r.addHook('preHandler', async (req, rep) => { if (!store.hasPlayer((req.params as P).id)) return rep.code(404).send({ error: '找不到玩家' }); });
    r.get<{ Params: P; Querystring: { id?: number } }>('/ghosts', { schema: { params, querystring: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } } } } }, (req, rep) => {
      const week = weekOf(now());
      if (req.query.id === undefined) return store.ghosts(week);
      return store.ghost(week, req.query.id) ?? rep.code(404).send({ error: '這位玩家本週沒有紀錄' });
    });
    r.post<{ Params: P; Body: { week: number; depth: number; seconds: number; data: Trace } }>('/ghosts', {
      schema: { params, body: { type: 'object', required: ['week', 'depth', 'seconds', 'data'], properties: { week: { type: 'integer' }, depth: { type: 'integer', minimum: 1, maximum: 999 }, seconds: { type: 'integer', minimum: 0, maximum: 864000 }, data: { type: 'object' } } } },
    }, (req, rep) => {
      const { week, depth, seconds, data } = req.body, cur = weekOf(now());
      if (week !== cur && week !== cur - 1) return rep.code(400).send({ error: '這一週的挑戰已經結束' });
      if (!validTrace(data)) return rep.code(400).send({ error: '走法紀錄格式錯誤' });
      store.haunt(req.params.id, week, depth, seconds, data);
      return { ok: true };
    });
    r.post<{ Params: P; Body: { list: unknown } }>('/bosslog', { schema: { params, body: { type: 'object', required: ['list'] } } }, (req, rep) => {
      if (!isBatch(req.body.list)) return rep.code(400).send({ error: '紀錄格式錯誤' });
      store.bossAdd(req.params.id, req.body.list);
      return { ok: true };
    });
    r.get<{ Params: P }>('/raid', { schema: { params } }, (req) => store.raid(req.params.id, weekOf(now()), raidDay(now())));
    r.post<{ Params: P; Body: { week: number; dmg: number; run: string } }>('/raid', {
      schema: { params, body: { type: 'object', required: ['week', 'dmg', 'run'], properties: { week: { type: 'integer' }, dmg: { type: 'integer', minimum: 0, maximum: RAID_MAX }, run: { type: 'string', pattern: '^[0-9a-f]{16,40}$' } } } },
    }, (req, rep) => {
      const { week, dmg, run } = req.body, cur = weekOf(now()), day = raidDay(now());
      if (week !== cur && week !== cur - 1) return rep.code(400).send({ error: '這一週的首領已經離開' });
      return store.hit(req.params.id, week, dmg, day, run) ? store.raid(req.params.id, cur, day) : rep.code(409).send({ error: '今天的挑戰次數已用完' });
    });
    r.post<{ Params: P; Body: Record<string, unknown> }>('/report', { schema: { params, body: { type: 'object' } } }, async (req, rep) => reply(rep, await reportAdd(store.query, req.params.id, req.body, now(), raidDay(now()))));
    r.get<{ Params: P; Querystring: { host: number } }>('/notes', { schema: { params, querystring: { type: 'object', required: ['host'], properties: { host: { type: 'integer', minimum: 1 } } } } }, async (req, rep) => reply(rep, await noteList(store.query, req.params.id, req.query.host)));
    r.post<{ Params: P; Body: Record<string, unknown> }>('/notes', { schema: { params, body: { type: 'object' } } }, async (req, rep) => reply(rep, await noteDo(store.query, req.params.id, req.body, now(), raidDay(now()))));
    const guildNow = () => ({ at: now(), week: weekOf(now()), day: raidDay(now()) });
    r.get<{ Params: P }>('/guild', { schema: { params } }, (req) => guildPage(store.query, req.params.id, guildNow()));
    r.post<{ Params: P; Body: Record<string, unknown> }>('/guild', { schema: { params, body: { type: 'object' } } }, async (req, rep) => {
      const d = parseGuild(req.body);
      if (typeof d === 'string') return rep.code(400).send({ error: d });
      const out = await guildDo(store.query, req.params.id, d, guildNow());
      return out.ok ? { gain: out.gain } : rep.code(409).send({ error: out.why });
    });
    r.get<{ Params: P }>('/market', { schema: { params } }, (req) => store.market(req.params.id, raidDay(now())));
    r.post<{ Params: P; Body: Record<string, unknown> }>('/market', { schema: { params, body: { type: 'object' } } }, (req, rep) => {
      const d = parseDeal(req.body);
      if (typeof d === 'string') return rep.code(400).send({ error: d });
      const out = store.deal(req.params.id, raidDay(now()), d);
      return out.ok ? { gain: out.gain ?? null } : rep.code(409).send({ error: M_WHY[d.op] });
    });
    r.get<{ Params: P; Querystring: { host?: number } }>('/homes', { schema: { params, querystring: { type: 'object', properties: { host: { type: 'integer', minimum: 1 } } } } }, (req, rep) => {
      const day = raidDay(now()), h = req.query.host;
      if (h === undefined) return store.homes(req.params.id, day);
      return store.home(req.params.id, h, day) ?? rep.code(404).send({ error: '這位玩家沒有開放參觀' });
    });
    r.post<{ Params: P; Body: Record<string, unknown> }>('/homes', { schema: { params, body: { type: 'object' } } }, (req, rep) => {
      const day = raidDay(now()), b = req.body;
      if (b.op === 'like') {
        if (!Number.isInteger(b.host) || b.host === req.params.id || !store.hasPlayer(b.host as number)) return rep.code(400).send({ error: '不能對這位玩家按讚' });
        return { likes: store.like(req.params.id, b.host as number, day) };
      }
      const d = parsePost(b);
      if (typeof d === 'string') return rep.code(400).send({ error: d });
      const out = store.post(req.params.id, day, d);
      return out.ok ? { gain: out.gain ?? null } : rep.code(409).send({ error: POST_WHY[d.op] });
    });
    r.post<{ Params: P; Body: { text: string } }>('/code', { schema: { params, body: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 80 } } } } }, (req, rep) => {
      const c = store.code(codeKey(req.body.text));
      return c ? { name: c.name, items: c.items } : rep.code(404).send({ error: WRONG });
    });
  }, { prefix: '/api/players/:id' });

  if (distDir && existsSync(distDir)) app.register(fastifyStatic, { root: distDir });
  return app;
}
