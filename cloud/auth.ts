import { Fail } from './http.ts';
import type { Ctx } from './http.ts';

/** Google 登入（授權碼流程 + PKCE）；只要求 openid，不取得 email 與姓名 */
const DAY = 864e5, KEEP = 30 * DAY;
const SID = '__Host-sid', FLOW = '__Host-flow';
export interface Me { id: number; name: string | null; /** 1 代表可以管理密語；只能由站方直接在資料庫設定 */ admin: number }

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (s: string) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
const cookie = (name: string, v: string, sec: number) => `${name}=${v}; Path=/; Max-Age=${sec}; HttpOnly; Secure; SameSite=Lax`;
const read = (req: Request, name: string) => (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
const back = (c: Ctx) => `${c.url.origin}/api/auth/callback`;
const go = (to: string, cookies: string[]) => {
  const h = new Headers({ location: to, 'cache-control': 'no-store' });
  for (const v of cookies) h.append('set-cookie', v);
  return new Response(null, { status: 302, headers: h });
};

export async function whoami(c: Ctx): Promise<Me | null> {
  const sid = read(c.req, SID);
  if (!sid) return null;
  return c.env.DB.prepare('SELECT p.id, p.name, p.admin FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.hash = ? AND s.expires > ?').bind(await sha(sid), c.now).first<Me>();
}

export async function begin(c: Ctx): Promise<Response> {
  if (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) throw new Fail(503, '站方尚未設定 Google 登入');
  const state = token(), verifier = token();
  const q = new URLSearchParams({ client_id: c.env.GOOGLE_CLIENT_ID, redirect_uri: back(c), response_type: 'code', scope: 'openid', state, code_challenge: await sha(verifier), code_challenge_method: 'S256', prompt: 'select_account' });
  return go(`https://accounts.google.com/o/oauth2/v2/auth?${q}`, [cookie(FLOW, `${state}.${verifier}`, 600)]);
}

export async function finish(c: Ctx): Promise<Response> {
  const clear = cookie(FLOW, '', 0), bad = (why: string) => go(`/?login=${why}`, [clear]);
  const [state, verifier] = (read(c.req, FLOW) ?? '').split('.'), code = c.url.searchParams.get('code');
  if (!code || !state || !verifier || c.url.searchParams.get('state') !== state) return bad('failed');
  const sub = await exchange(c, code, verifier);
  if (!sub) return bad('failed');
  const db = c.env.DB, find = () => db.prepare('SELECT id FROM players WHERE sub = ?').bind(sub).first<{ id: number }>();
  let p = await find();
  if (!p) {
    const n = await db.prepare('SELECT count(*) AS n FROM players').first<{ n: number }>();
    if (n!.n >= Number(c.env.MAX_PLAYERS ?? 500)) return bad('full');
    await db.prepare('INSERT INTO players (sub, created_at) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(sub, c.now).run();
    p = await find();
  }
  const sid = token();
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE player_id = ? AND expires <= ?').bind(p!.id, c.now),
    db.prepare('INSERT INTO sessions (hash, player_id, expires) VALUES (?, ?, ?)').bind(await sha(sid), p!.id, c.now + KEEP),
  ]);
  return go('/', [clear, cookie(SID, sid, KEEP / 1000)]);
}

/** 用授權碼換取 Google 帳號識別碼。ID token 由 Google 經 HTTPS 直接回傳，依官方說明可不另驗簽章，仍檢查對象與期限 */
async function exchange(c: Ctx, code: string, verifier: string): Promise<string | null> {
  const r = await c.fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: c.env.GOOGLE_CLIENT_ID ?? '', client_secret: c.env.GOOGLE_CLIENT_SECRET ?? '', redirect_uri: back(c), grant_type: 'authorization_code', code_verifier: verifier }).toString(),
  });
  if (!r.ok) return null;
  try {
    const part = ((await r.json()) as { id_token: string }).id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const t = JSON.parse(atob(part)) as { iss?: string; aud?: string; exp?: number; sub?: string };
    const ok = (t.iss === 'https://accounts.google.com' || t.iss === 'accounts.google.com') && t.aud === c.env.GOOGLE_CLIENT_ID && (t.exp ?? 0) * 1000 > c.now;
    return ok && typeof t.sub === 'string' && t.sub ? t.sub : null;
  } catch { return null; }
}

export async function logout(c: Ctx): Promise<Record<string, string>> {
  const sid = read(c.req, SID);
  if (sid) await c.env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(await sha(sid)).run();
  return { 'set-cookie': cookie(SID, '', 0) };
}
