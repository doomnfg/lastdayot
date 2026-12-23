import { existsSync } from 'node:fs';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { SAVE_SLOTS, validateSave } from '../shared/save.ts';
import { cleanName } from '../shared/name.ts';
import type { SaveData } from '../shared/save.ts';
import { weekOf } from '../shared/weekly.ts';
import type { Store } from './db.ts';

const params = {
  type: 'object', required: ['id'],
  properties: { id: { type: 'integer', minimum: 1 }, slot: { type: 'integer', minimum: 1, maximum: SAVE_SLOTS } },
};
const writer = { type: 'string', minLength: 8, maxLength: 64 };
interface P { id: number; slot: number }

export function buildApp(store: Store, distDir?: string, now: () => number = Date.now) {
  const app = Fastify({ bodyLimit: 2 * 1024 * 1024 });

  app.get('/api/health', () => ({ ok: true }));
  // 本機版只用暱稱；正式站（cloud/api.ts）會回傳 google
  app.get('/api/me', () => ({ mode: 'name', me: null }));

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

  app.register(async (r) => {
    r.addHook('preHandler', async (req, rep) => { if (!store.hasPlayer((req.params as P).id)) return rep.code(404).send({ error: '找不到玩家' }); });
    r.get<{ Params: P }>('/', { schema: { params } }, (req) => store.board(req.params.id, weekOf(now())));
    r.post<{ Params: P; Body: { week: number; depth: number; seconds: number } }>('/', {
      schema: { params, body: { type: 'object', required: ['week', 'depth', 'seconds'], properties: { week: { type: 'integer' }, depth: { type: 'integer', minimum: 1, maximum: 999 }, seconds: { type: 'integer', minimum: 0, maximum: 604800 } } } },
    }, (req, rep) => {
      const { week, depth, seconds } = req.body, cur = weekOf(now());
      // 跨週時打完的那一場仍算在開始的那一週
      if (week !== cur && week !== cur - 1) return rep.code(400).send({ error: '這一週的挑戰已經結束' });
      store.score(req.params.id, week, depth, seconds);
      return store.board(req.params.id, week);
    });
  }, { prefix: '/api/players/:id/weekly' });

  if (distDir && existsSync(distDir)) app.register(fastifyStatic, { root: distDir });
  return app;
}
