import { handle } from './api.ts';
import type { Env } from './http.ts';

/** Workers 進入點；執行環境規定這裡只能匯出處理函式 */
export default { fetch: (req: Request, env: Env) => handle(req, env) };
