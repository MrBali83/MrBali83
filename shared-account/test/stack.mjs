// A copy of the live server on this computer, for tests and for trying things out: PostgreSQL, PostgREST and Deno, wired up the way Supabase does it.
//   node stack.mjs            starts it and stays (the address is printed). ScrapLand is open here, so its developers can try everything
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createServer, request } from 'node:http';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');

export async function start({ scrapland = true, port = 0, quiet = true, tools = process.env.STACK || join(HERE, '.tools') } = {}) {
  const pg = join(tools, 'node_modules/@embedded-postgres/linux-x64/native'), rest = join(tools, 'postgrest'), deno = join(tools, 'node_modules/.bin/deno');
  for (const f of [pg, rest, deno]) if (!existsSync(f)) throw new Error(`${f} is missing. Run test/tools.sh first`);
  const dir = mkdtempSync(join(tmpdir(), 'games-')), kids = [], base = 20000 + Math.floor(Math.random() * 20000), P = { pg: base, rest: base + 1, fn: base + 2 }, root = process.getuid && process.getuid() === 0, as = root ? { uid: +execFileSync('id', ['-u', 'postgres']), gid: +execFileSync('id', ['-g', 'postgres']) } : {};
  if (root) execFileSync('chown', ['-R', 'postgres', dir]); chmodSync(dir, 0o755);
  const env = { ...process.env, LD_LIBRARY_PATH: join(pg, 'lib') }, r = spawnSync(join(pg, 'bin/initdb'), ['-D', join(dir, 'db'), '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8', '--no-sync'], { env, ...as, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr || String(r.error));
  const run = (cmd, args, o = {}) => { const c = spawn(cmd, args, { stdio: quiet ? 'ignore' : 'inherit', ...o }); kids.push(c); return c; };
  run(join(pg, 'bin/postgres'), ['-D', join(dir, 'db'), '-p', P.pg, '-k', dir, '-c', 'listen_addresses=127.0.0.1', '-c', 'fsync=off', '-c', 'log_min_messages=fatal'], { env, ...as });
  const url = `postgres://postgres@127.0.0.1:${P.pg}/postgres`;
  const sql = (text, { file } = {}) => { const q = spawnSync('psql', [url, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', ...file ? ['-f', file] : ['-c', text]], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (q.status) throw new Error(q.stderr); return q.stdout.trim(); };
  for (let i = 0; ; i++) { try { sql('select 1'); break; } catch (e) { if (i > 80) throw e; await wait(100); } }
  // the roles and the open doors Supabase gives every project, so that a missing "revoke" is noticed here
  sql(`create schema extensions; create extension pgcrypto schema extensions; create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator; grant usage on schema public, extensions to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  sql('', { file: join(ROOT, 'server/schema.sql') }); sql('', { file: join(ROOT, 'server/catalogue.sql') }); if (scrapland) sql(`update games.games set status = 'live' where key = 'scrapland'`);
  const secret = randomBytes(32).toString('hex'), jwt = role => { const t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role, exp: 4102444800 })}`; return `${t}.${createHmac('sha256', secret).update(t).digest('base64url')}`; }, KEYS = { sb_publishable_test: jwt('anon'), sb_secret_test: jwt('service_role') };
  writeFileSync(join(dir, 'rest.conf'), `db-uri = "postgres://authenticator@127.0.0.1:${P.pg}/postgres"\ndb-schemas = "public"\ndb-anon-role = "anon"\ndb-pool = 20\njwt-secret = "${secret}"\nserver-host = "127.0.0.1"\nserver-port = ${P.rest}\nlog-level = "crit"\n`); chmodSync(join(dir, 'rest.conf'), 0o644);
  run(rest, [join(dir, 'rest.conf')]);
  const gate = createServer((q, s) => { // Supabase's front door: a key on the apikey header becomes a role
    const fn = q.url.startsWith('/functions/v1/'), db = q.url.startsWith('/rest/v1/'); if (!fn && !db) { s.writeHead(404).end(); return; } const h = { ...q.headers }; if (db) { const t = KEYS[h.apikey]; if (!t) { s.writeHead(401).end('{"message":"no key"}'); return; } h.authorization = 'Bearer ' + t; } else h['x-forwarded-for'] = h['x-test-ip'] || '203.0.113.5';
    const o = request({ host: '127.0.0.1', port: fn ? P.fn : P.rest, path: fn ? q.url.replace('/functions/v1', '') : q.url.replace('/rest/v1', ''), method: q.method, headers: h }, a => { s.writeHead(a.statusCode, a.headers); a.pipe(s); }); o.on('error', () => { if (!s.headersSent) s.writeHead(503); s.end(); }); q.pipe(o); });
  await new Promise(r => gate.listen(port, '127.0.0.1', r)); const at = `http://127.0.0.1:${gate.address().port}`;
  run(deno, ['run', '--allow-net', '--allow-env', '--no-prompt', join(ROOT, 'server/functions/games/index.ts')], { env: { ...process.env, DENO_NO_UPDATE_CHECK: '1', GAMES_PORT: String(P.fn), SUPABASE_URL: at, SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}' }, stdio: quiet ? ['ignore', 'ignore', 'inherit'] : 'inherit' });
  const api = at + '/functions/v1/games/v1'; for (let i = 0; ; i++) { try { const r = await fetch(api + '/health'); if (r.ok) break; if (i > 100) throw new Error(await r.text()); } catch (e) { if (i > 100) throw e; } await wait(100); }
  return { at, api, sql, url, key: 'sb_publishable_test', stop() { gate.close(); gate.closeAllConnections(); for (const k of kids) k.kill('SIGKILL'); rmSync(dir, { recursive: true, force: true }); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await start({ port: +process.env.PORT || 8787 }); console.log(`The test server is up: ${s.api}\nDatabase: ${s.url}\nStop it with Ctrl+C.`); for (const n of ['SIGINT', 'SIGTERM']) process.on(n, () => { s.stop(); process.exit(0); }); }
