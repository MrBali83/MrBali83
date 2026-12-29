// The door between the games and the shared system. It checks what comes in, turns secrets into hashes and hands everything
// else to one function in the database (games_api in schema.sql), which decides. The secret key stays here, no game ever sees it.
// What each address does is written in docs/API.md.
const HOME = Deno.env.get('SUPABASE_URL')!, KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default as string; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'Access-Control-Max-Age': '86400' }; // the games are pages inside an app: they have no address of their own
const MOST = 600_000; // characters in one request

type Any = Record<string, any>;
class No extends Error { constructor(public status: number, public code: string, public more: Any = {}) { super(code); } }
const SAY: Record<string, string> = {
  bad_request: 'Something in this request is not right.', bad_name: 'A name has 3 to 16 letters or numbers.', weak_password: 'The password needs at least 8 characters and must not be easy to guess.', name_taken: 'Somebody already has this name.',
  wrong_login: 'The name or the password is not right.', wrong_password: 'The password is not right.', wrong_code: 'The name or the recovery code is not right.', ticket_used: 'This can only be used once. Sign in with your password.', signed_out: 'Please sign in again.', too_many: 'Too many tries. Wait a little.',
  game_not_open: 'This game is not connected yet.', unknown_book: 'This game has to be linked first.', newer_save: 'There is newer progress in the cloud.', no_save: 'Nothing is saved in the cloud yet.', bad_save: 'This save cannot be stored.', no_such_game: 'There is no such game.', no_journey: 'There is no such journey.', other_player: 'Another player is signed in over there.', other_game: 'This ship goes to another game.', landed: 'This ship has arrived already.', too_late: 'This ship left too long ago.', not_found: 'There is nothing at this address.', server: 'The server has a problem. Nothing is lost, try again later.',
};
const reply = (status: number, body: unknown, more: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...more } });

/* ---------- secrets ---------- */
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('');
const sha = async (t: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const secret = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => ABC[b % 32]).join(''), shown = (c: string) => c.match(/.{4}/g)!.join('-');
const cleanCode = (t: unknown) => String(t ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0'); // however somebody writes it down

/* ---------- what people type ---------- */
const nameOf = (x: unknown) => { const n = typeof x === 'string' ? x.normalize('NFKC').trim().replace(/ +/g, ' ') : ''; if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,14}[\p{L}\p{N}]$/u.test(n) || keyOf(n).length < 3) throw new No(400, 'bad_name'); return n; };
const keyOf = (n: unknown) => String(n ?? '').normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '').slice(0, 40); // "Mr Bali" and "mr.bali" are the same person
const EASY = /^(.)\1*$|^(password|passwort|lozinka|qwert[yz]\w*|1234567\d*|87654321|iloveyou|driverland|zombieland|scrapland|mrbali83)\d*$/i;
const passOf = async (x: unknown, name = '') => { if (typeof x !== 'string' || x.length < 8 || x.length > 200 || EASY.test(x) || name && keyOf(x) === keyOf(name)) throw new No(400, 'weak_password'); return await hashOf(x); };
const hashOf = (x: unknown) => sha('mrbali83 games|' + String(x ?? '').slice(0, 200).normalize('NFKC')); // the database puts bcrypt on top of it and never sees the password
const deviceOf = (x: unknown) => String(x ?? '').replace(/[^\p{L}\p{N} ._()+-]/gu, '').trim().slice(0, 40);

/* ---------- the database ---------- */
async function db(action: string, args: Any): Promise<Any> {
  const r = await fetch(`${HOME}/rest/v1/rpc/games_api`, { method: 'POST', headers: { apikey: KEY, ...KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, args }) });
  const a = await r.json().catch(() => null);
  if (!r.ok) { const c = String(a?.code ?? ''); if (/^2[23]/.test(c)) throw new No(400, 'bad_request'); console.error('database', action, r.status, c, String(a?.message ?? '').slice(0, 200)); throw new No(503, 'server', { wait: 30 }); }
  if (a && a.error) { const { status, error, ...more } = a; throw new No(status, error, more); }
  return a;
}

/* ---------- the addresses ---------- */
type Call = { body: Any; q: URLSearchParams; id: string; who: () => Promise<{ token: string }>; ip: string };
const fresh = async (c: Call) => { const token = secret(); return { token, set: { token: await sha(token), game: String(c.body.game ?? ''), device: deviceOf(c.body.device), ip: c.ip } }; };
const mine = (action: string, pick: (c: Call) => Any | Promise<Any> = c => c.body) => async (c: Call) => { const who = await c.who(); return db(action, { ...await pick(c), ...who }); };
const only = (b: Any, ...keys: string[]) => Object.fromEntries(keys.filter(k => b[k] !== undefined).map(k => [k, b[k]]));
const WAYS: Record<string, (c: Call) => Promise<unknown>> = {
  'GET health': () => db('health', {}),
  'GET catalog/*': c => db('catalog', { game: c.id }),
  'POST accounts': async c => { const name = nameOf(c.body.name), pass = await passOf(c.body.password, name), code = newCode(), f = await fresh(c); const a = await db('register', { ...f.set, name, name_key: keyOf(name), pass, recovery: await sha(code), avatar: c.body.avatar ?? 0 }); return { ...a, token: f.token, recovery: shown(code) }; },
  'POST sessions': async c => { const f = await fresh(c), a = await db('login', { ...f.set, name_key: keyOf(c.body.name), pass: await hashOf(c.body.password) }); return { ...a, token: f.token }; },
  'POST sessions/recover': async c => { const pass = await passOf(c.body.password, String(c.body.name ?? '')), code = newCode(), f = await fresh(c), a = await db('recover', { ...f.set, name_key: keyOf(c.body.name), code: await sha(cleanCode(c.body.code)), pass, recovery: await sha(code) }); return { ...a, token: f.token, recovery: shown(code) }; },
  'POST sessions/redeem': async c => { const f = await fresh(c), a = await db('redeem', { ...f.set, ticket: await sha(String(c.body.ticket ?? '')) }); return { ...a, token: f.token }; },
  'POST sessions/ticket': async c => { const who = await c.who(), t = secret(), a = await db('ticket', { ...who, ticket: await sha(t) }); return { ...a, ticket: t }; },
  'POST journeys': async c => { const who = await c.who(), t = secret(), a = await db('sail', { ...only(c.body, 'to', 'car', 'load'), ...who, ticket: await sha(t) }); return { ...a, ticket: t }; }, // a car goes to another of our games by ship
  'POST journeys/land': mine('land', async c => ({ ticket: await sha(String(c.body.ticket ?? '')) })),
  'GET sessions': mine('sessions'),
  'DELETE sessions/*': mine('logout', c => ({ which: c.id })), // this, all, or the id of one
  'GET me': mine('me'),
  'PATCH me': mine('profile', c => ({ ...only(c.body, 'avatar'), ...c.body.name === undefined ? {} : { name: nameOf(c.body.name), name_key: keyOf(nameOf(c.body.name)) } })),
  'PUT me/password': mine('password', async c => ({ pass: await hashOf(c.body.password), next: await passOf(c.body.next) })),
  'POST me/recovery': async c => { const who = await c.who(), code = newCode(); await db('recovery', { ...who, pass: await hashOf(c.body.password), recovery: await sha(code) }); return { recovery: shown(code) }; },
  'POST me/delete': mine('delete', async c => ({ pass: await hashOf(c.body.password) })),
  'GET me/history': mine('history', c => ({ before: Number(c.q.get('before')) || 0, limit: Number(c.q.get('limit')) || 50 })),
  'POST link': mine('link', c => only(c.body, 'book', 'claim', 'backup')),
  'POST sync': mine('sync', c => only(c.body, 'book', 'n', 'all', 'top', 'ops')),
  'GET save': mine('save_get', c => c.q.has('rev') ? { rev: Number(c.q.get('rev')) || 0 } : {}),
  'PUT save': mine('save_put', c => only(c.body, 'base', 'data', 'note')),
  'GET garage': mine('garage'), // which cars the player has in DriverLand and how they look, for the other games
};

async function door(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    const url = new URL(req.url), path = url.pathname.replace(/^.*?\/games\/v1\/?/, '').replace(/\/$/, ''), last = path.split('/'); let go = WAYS[`${req.method} ${path}`], id = '';
    if (!go && last.length > 1) { id = last.pop()!.slice(0, 60); go = WAYS[`${req.method} ${last.join('/')}/*`]; } if (!go || !url.pathname.includes('/games/v1')) throw new No(404, 'not_found');
    let body: Any = {}; if (req.method !== 'GET' && req.method !== 'DELETE') { if (Number(req.headers.get('content-length')) > MOST) throw new No(413, 'bad_request'); const t = await req.text(); if (t.length > MOST) throw new No(413, 'bad_request'); try { body = JSON.parse(t || '{}'); } catch { throw new No(400, 'bad_request'); } if (!body || typeof body !== 'object' || Array.isArray(body)) throw new No(400, 'bad_request'); }
    const who = async () => { const t = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''); if (!/^[\w-]{43}$/.test(t)) throw new No(401, 'signed_out'); return { token: await sha(t) }; };
    return reply(req.method === 'POST' && path === 'accounts' ? 201 : 200, await go({ body, q: url.searchParams, id, who, ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() }));
  } catch (e) {
    if (e instanceof No) return reply(e.status, { error: e.code, message: SAY[e.code] ?? SAY.bad_request, ...e.more }, e.more.wait ? { 'Retry-After': String(e.more.wait) } : {});
    console.error('door', (e as Error)?.message); return reply(500, { error: 'server', message: SAY.server });
  }
}
const port = Number(Deno.env.get('GAMES_PORT')); // only the test server sets it
if (port) Deno.serve({ port, hostname: '127.0.0.1', onListen() {} }, door); else Deno.serve(door);
