-- One account, one purse, kilometres, statistics and things for DriverLand, ZombieLand and ScrapLand.
--
-- Everything lives in the schema "games", which the public API does not show. The only way in is games_api() at the end of this
-- file, and only the Edge Function "games" may call it. The games themselves never talk to the database.
--
-- Three rules hold everything together:
--   1. A game reports what happened (12 zombies, 3 km). What that pays is decided here.
--   2. A game reports running totals that only grow. Sending the same report twice therefore changes nothing.
--   3. Whoever changes a player's account first locks the player's row, so two devices can never spend the same scrap.

create schema if not exists games;
revoke all on schema games from public, anon, authenticated, service_role;

/* ================= what the system knows about the games ================= */
create table games.meta (k text primary key, v text not null);
insert into games.meta values ('layout', '1'), ('pepper', encode(extensions.gen_random_bytes(32), 'hex')); -- the pepper never leaves the database: it makes stored internet addresses unreadable

create table games.games (
  key text primary key check (key ~ '^[a-z]{3,20}$'),
  title text not null,
  package text,                                                   -- the Android package
  status text not null check (status in ('live', 'planned')),     -- nobody can sign in from a planned game
  purse_start int not null default 0, purse_per jsonb not null default '{}', -- how much scrap an old save may bring along: a start, and so much per kill, per rescue and so on
  pay jsonb not null default '{"start": 2000, "rate": 150, "burst": 60000, "day": 60000}', -- how much scrap a very good player can earn here: at once, more per minute, after a long time offline, and in a day
  sort int not null default 0,
  cars jsonb                                                      -- which cars may come here by ship, by their name in the account, and what they are called here: {"leon": "leon", "sprinter": "van"}. own: the shapes of imported cars that have a place here, or true for all
);

create table games.rules (                                        -- what a game may report, and what it pays
  game text not null references games.games, kind text not null check (kind ~ '^[a-z][a-z0-9]{0,19}$'),
  how text not null default 'sum' check (how in ('sum', 'max', 'min')), -- a running total, a record to beat upwards, or downwards
  stat text,                                                      -- the statistic it counts for
  each int,                                                       -- scrap for one. Null: the game says how much, up to "most"
  most bigint not null default 0,                                 -- the most that one can pay; for records the limit of what is possible
  once jsonb,                                                     -- instead of "each", when the first one pays more than the ones after it: {"leon": [350, 35]}
  start real not null default 0, rate real not null default 0, burst real not null default 0, -- how many are believed: at once, more per minute, and after a long time offline
  note text, primary key (game, kind)
);

create table games.items (                                        -- everything scrap can buy
  key text primary key check (key ~ '^[a-z][a-z0-9]{1,19}$'),
  game text not null references games.games,                      -- the game that sells it
  title text not null, kind text not null check (kind in ('weapon', 'armour', 'equipment', 'upgrade', 'ammunition', 'service', 'special')),
  per text not null check (per in ('car', 'account', 'once')),    -- mounted on one car, owned by the whole account, or used up at once
  prices jsonb not null,                                          -- for every level the prices that are accepted, the current one first: [[200],[600],[1600]]
  moves boolean not null default false                            -- can be taken off one car and put on another
);
create table games.item_games (item text not null references games.items, game text not null references games.games, primary key (item, game)); -- where a thing really works

create table games.goals (                                        -- achievements, all worked out here from checked numbers
  key text primary key, game text references games.games,         -- null: for all games together
  title text not null, stat text not null, least bigint not null, sort int not null default 0
);

/* ================= the players ================= */
create table games.players (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^MB-[0-9A-Z]{4}-[0-9A-Z]{4}$'), -- the player ID everybody may see
  name text, name_key text unique,                                -- empty after the account was deleted
  avatar smallint not null default 0 check (avatar between 0 and 99),
  pass text, recovery bytea,                                      -- bcrypt, and SHA-256 of a long random code. Neither the password nor the code is stored
  scrap bigint not null default 0 check (scrap >= 0),
  version bigint not null default 1,                              -- one more with every change, so that a game can tell old answers from new ones
  layout smallint not null default 1,                             -- how the account's data is laid out, for later migrations
  created_at timestamptz not null default now(), seen_at timestamptz not null default now(), deleted_at timestamptz
);

create table games.sessions (                                     -- one signed-in game on one device
  id uuid primary key default gen_random_uuid(), player uuid not null references games.players on delete cascade, game text not null references games.games,
  device text not null default '', token bytea not null unique,   -- SHA-256 of the token
  created_at timestamptz not null default now(), seen_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '180 days', ended_at timestamptz
);
create index on games.sessions (player) where ended_at is null;

create table games.tickets (                                      -- lets each of the other games on the same phone sign in once without the password
  token bytea primary key, player uuid not null references games.players on delete cascade, session uuid not null references games.sessions on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days', used_at timestamptz, used text[] not null default '{}' -- when it was used last, and which games came in with it
);
create index on games.tickets (session);

create table games.journeys (                                     -- a car on its way from one game to another. One for a player: a new one takes the place of the old one, so no car is on two ships
  player uuid primary key references games.players on delete cascade, session uuid not null references games.sessions on delete cascade, token bytea not null unique, -- who sent it, and SHA-256 of the ticket
  origin text not null references games.games, goal text not null references games.games, car text, load jsonb not null default '{}', -- the car by its name in the account, and what the game says about it: paint, rims
  at timestamptz not null default now(), until timestamptz not null default now() + interval '30 minutes', landed uuid -- the session that has opened it
);
create index on games.journeys (session);

/* ================= what they did ================= */
create table games.books (                                        -- one book of running totals per installed game
  id uuid primary key, player uuid not null references games.players on delete cascade, game text not null references games.games,
  device text not null default '', claim jsonb,                   -- what the save from before the account said
  created_at timestamptz not null default now(), seen_at timestamptz not null default now()
);
create index on games.books (player, game);
create table games.counts (book uuid not null references games.books on delete cascade, kind text not null, n bigint not null, paid bigint not null default 0, primary key (book, kind)); -- how much of each total is settled, in the game's own numbers
create table games.budgets (player uuid not null references games.players on delete cascade, key text not null, room double precision not null, at timestamptz not null, primary key (player, key)); -- how much more is believed right now
create table games.imports (player uuid not null references games.players on delete cascade, game text not null references games.games, scrap bigint not null default 0, worth bigint not null default 0, stats jsonb not null default '{}', km jsonb not null default '{}', at timestamptz not null default now(), primary key (player, game)); -- the most that old saves have brought along so far. worth: scrap and the price of the things together, in the richest of them

create table games.km (player uuid not null references games.players on delete cascade, game text not null references games.games, car text not null, m bigint not null default 0, primary key (player, game, car)); -- metres
create table games.stats (player uuid not null references games.players on delete cascade, game text not null references games.games, key text not null, v bigint not null default 0, primary key (player, game, key));
create table games.reached (player uuid not null references games.players on delete cascade, goal text not null references games.goals, at timestamptz not null default now(), primary key (player, goal));

create table games.things (                                       -- one row is one thing. It is in exactly one place, so it cannot be there twice
  id uuid primary key default gen_random_uuid(), player uuid not null references games.players on delete cascade, item text not null references games.items,
  lv smallint not null check (lv between 1 and 9), place text not null, -- the car it is on, "store", or "*" for the whole account
  paid int not null default 0 check (paid >= 0), via text not null check (via in ('buy', 'import', 'adjust')), game text not null references games.games,
  created_at timestamptz not null default now(), changed_at timestamptz not null default now()
);
create unique index on games.things (player, item, place) where place <> 'store';
create index on games.things (player);

create table games.ledger (                                       -- every change of every purse, for good
  id bigint generated always as identity primary key, player uuid not null references games.players, at timestamptz not null default now(),
  game text references games.games, kind text not null check (kind in ('earn', 'buy', 'spend', 'move', 'sell', 'import', 'adjust')),
  ref text not null,                                              -- the operation's own key: the same one never counts twice
  what text, amount bigint not null, balance bigint not null check (balance >= 0), detail jsonb, unique (player, ref)
);
create index on games.ledger (player, id desc);
create function games.keep() returns trigger language plpgsql as $$ begin raise exception 'the ledger is only written to, never changed'; end $$;
create trigger keep before update or delete on games.ledger for each row execute function games.keep();
create trigger keep_all before truncate on games.ledger for each statement execute function games.keep();

create table games.saves (                                        -- each game's own progress, a copy in the cloud. Only that game reads it, and of DriverLand's the cars go to every game
  player uuid not null references games.players on delete cascade, game text not null references games.games, rev int not null, data jsonb not null, note jsonb,
  device text not null default '', at timestamptz not null default now(), primary key (player, game, rev)
);
create table games.snapshots (player uuid not null references games.players on delete cascade, day date not null, data jsonb not null, primary key (player, day)); -- the account as it was before the first change of a day
create table games.incidents (id bigint generated always as identity primary key, at timestamptz not null default now(), player uuid references games.players on delete set null, game text, what text not null, detail jsonb);
create index on games.incidents (at);
create unlogged table games.gates (key text primary key, room double precision not null, at timestamptz not null); -- how often something may be tried

do $$ declare t text; begin for t in select tablename from pg_tables where schemaname = 'games' loop execute format('alter table games.%I enable row level security', t); execute format('revoke all on games.%I from public, anon, authenticated, service_role', t); end loop; end $$; -- no rule lets anybody in: a second lock behind the first

/* ================= small helpers ================= */
create function games.no(status int, error text, more jsonb default '{}') returns jsonb language sql immutable as $$ select jsonb_build_object('status', status, 'error', error) || more $$;
create function games.int(x jsonb, hi numeric default 1e15) returns bigint language sql immutable as $$ select case when jsonb_typeof(x) = 'number' then least(greatest(floor(x::text::numeric), 0), hi)::bigint else 0 end $$;
create function games.obj(x jsonb) returns jsonb language sql immutable as $$ select case when jsonb_typeof(x) = 'object' then x else '{}'::jsonb end $$;
create function games.arr(x jsonb) returns jsonb language sql immutable as $$ select case when jsonb_typeof(x) = 'array' then x else '[]'::jsonb end $$;
create function games.good_place(x text) returns boolean language sql immutable as $$ select x is not null and (x in ('*', 'store') or x ~ '^[a-z0-9]{2,20}(:[a-z0-9]{4,12})?$') $$;

create function games.pass(k text, burst real, rate real) returns boolean language plpgsql as $$ -- a gate: so many at once, then so many per minute
declare v double precision;
begin
  insert into games.gates as g (key, room, at) values (k, burst - 1, clock_timestamp())
    on conflict (key) do update set room = least(burst, g.room + greatest(0, extract(epoch from clock_timestamp() - g.at)) / 60 * rate) - 1, at = clock_timestamp() returning room into v;
  if v < 0 then update games.gates set room = room + 1 where key = k; return false; end if;
  return true;
end $$;
create function games.shut(k text) returns boolean language sql stable as $$ select exists (select 1 from games.gates where key = k and room + extract(epoch from clock_timestamp() - at) / 60 < 1) $$; -- used up, without counting this look

create function games.room(p uuid, k text, since timestamptz, start real, burst real, rate real) returns double precision language plpgsql as $$ -- how much a player's budget holds now. It has been filling since the game was linked
declare v double precision;
begin
  insert into games.budgets as b (player, key, room, at) values (p, k, least(burst, start + greatest(0, extract(epoch from clock_timestamp() - since)) / 60 * rate), clock_timestamp())
    on conflict (player, key) do update set room = least(burst, b.room + greatest(0, extract(epoch from clock_timestamp() - b.at)) / 60 * rate), at = clock_timestamp() returning room into v;
  return v;
end $$;

create function games.incident(p uuid, g text, w text, d jsonb default null) returns void language plpgsql as $$ -- for whoever looks after the system; at most 60 at once and then 3 an hour for each player
begin if games.pass('incident:' || coalesce(p::text, '-'), 60, .05) then insert into games.incidents (player, game, what, detail) values (p, g, w, d); end if; end $$;

create function games.price(i games.items, lv int) returns int language sql immutable as $$ select (i.prices -> (lv - 1) ->> 0)::int $$;
create function games.worth(i games.items, lv int) returns int language sql immutable as $$ select coalesce(sum((i.prices -> n ->> 0)::int), 0)::int from generate_series(0, lv - 1) n $$; -- what all levels up to this one cost

/* ================= what a player has ================= */
create function games.things_of(p uuid, g text default null) returns jsonb language sql stable as $$ -- {"atlas": {"gatling": 2}, "*": {"diamond": 1}, "store": [["guns", 1]]}; with a game: only what works there
  with t as (select x.* from games.things x where x.player = p and (g is null or exists (select 1 from games.item_games c where c.item = x.item and c.game = g)))
  select coalesce((select jsonb_object_agg(place, l) from (select place, jsonb_object_agg(item, lv) l from t where place <> 'store' group by place) q), '{}')
    || jsonb_build_object('store', coalesce((select jsonb_agg(jsonb_build_array(item, lv) order by item, lv) from t where place = 'store'), '[]')) $$;
create function games.km_of(p uuid) returns jsonb language sql stable as $$ -- metres: all together and per game
  select jsonb_build_object('all', coalesce(sum(m), 0)) || coalesce(jsonb_object_agg(game, m), '{}') from (select game, sum(m) m from games.km where player = p group by game) q $$;
create function games.state(p uuid, g text) returns jsonb language sql stable as $$ -- what a game needs after every exchange
  select jsonb_build_object('id', code, 'name', name, 'avatar', avatar, 'v', version, 'scrap', scrap, 'things', games.things_of(p, g), 'known', (select coalesce(jsonb_agg(c.item order by c.item), '[]') from games.item_games c join games.items i on i.key = c.item where c.game = g and i.per <> 'once'), 'since', created_at, 'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'km', games.km_of(p), 'cars', (select coalesce(jsonb_object_agg(car, m), '{}') from (select car, sum(m) m from games.km where player = p group by car) q), 'own', (select coalesce(jsonb_object_agg(car, m), '{}') from games.km where player = p and game = g), 'stats', (select coalesce(jsonb_object_agg(key, v), '{}') from games.stats where player = p and game = g), 'goals', (select count(*) from games.reached where player = p),
    'save', (select jsonb_build_object('rev', rev, 'at', at, 'device', device, 'note', note) from games.saves where player = p and game = g order by rev desc limit 1),
    'garage', case when g <> 'driverland' then (select max(rev) from games.saves where player = p and game = 'driverland') end) from games.players where id = p $$; -- garage: there is news from it when this number is higher than before

create function games.total(p uuid, g text, s text) returns bigint language sql stable as $$ -- one number of a player, for the achievements
  select case when s = 'km' then (select coalesce(sum(m), 0) / 1000 from games.km where player = p and (g is null or game = g))
    when s = 'earned' then (select coalesce(sum(amount), 0) from games.ledger where player = p and kind = 'earn' and (g is null or game = g))
    when s = 'games' then (select count(distinct game) from games.books where player = p)
    when s like '%:' then (select coalesce(max(v), 0) from games.stats where player = p and starts_with(key, s) and (g is null or game = g)) -- the best of all cars
    else (select coalesce(sum(v), 0) from games.stats where player = p and key = s and (g is null or game = g)) end::bigint $$;
create function games.award(p uuid) returns jsonb language sql as $$ -- the achievements that are new
  with l as (insert into games.reached (player, goal) select p, o.key from games.goals o where not exists (select 1 from games.reached r where r.player = p and r.goal = o.key) and games.total(p, o.game, o.stat) >= o.least on conflict do nothing returning goal)
  select coalesce(jsonb_agg(jsonb_build_object('key', o.key, 'title', o.title, 'game', o.game) order by o.sort), '[]') from l join games.goals o on o.key = l.goal $$;

create function games.snapshot(p uuid) returns void language plpgsql as $$ -- once a day, before anything changes. Two weeks are kept
begin
  if exists (select 1 from games.snapshots where player = p and day = current_date) then return; end if;
  insert into games.snapshots (player, day, data) select p, current_date, jsonb_build_object('scrap', x.scrap, 'version', x.version, 'things', (select coalesce(jsonb_agg(to_jsonb(t) - 'player'), '[]') from games.things t where t.player = p),
    'km', (select coalesce(jsonb_agg(to_jsonb(k) - 'player'), '[]') from games.km k where k.player = p), 'stats', (select coalesce(jsonb_agg(to_jsonb(s) - 'player'), '[]') from games.stats s where s.player = p)) from games.players x where x.id = p on conflict do nothing;
  delete from games.snapshots where player = p and day < current_date - 14;
end $$;

create function games.book(p uuid, g text, k text, r text, w text, n bigint, d jsonb default null) returns bigint language plpgsql as $$ -- the only place that changes a purse
declare b bigint;
begin
  update games.players set scrap = scrap + n where id = p returning scrap into b;
  insert into games.ledger (player, game, kind, ref, what, amount, balance, detail) values (p, g, k, r, w, n, b, d); return b;
end $$;

/* ================= signing in ================= */
create function games.new_code() returns text language plpgsql as $$ -- without I, L, O, U: nobody can misread it
declare a text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; b bytea := extensions.gen_random_bytes(8); c text := '';
begin for i in 0..7 loop c := c || substr(a, get_byte(b, i) % 32 + 1, 1); end loop; return 'MB-' || left(c, 4) || '-' || right(c, 4); end $$;

create function games.open(p uuid, g text, t text, d text) returns uuid language plpgsql as $$ -- a new session. More than 20 on one account: the one unused for longest ends
declare i uuid;
begin
  insert into games.sessions (player, game, token, device) values (p, g, decode(t, 'hex'), left(coalesce(d, ''), 40)) returning id into i;
  update games.sessions set ended_at = now() where id in (select id from games.sessions where player = p and ended_at is null order by seen_at desc, created_at desc offset 20);
  update games.players set seen_at = now() where id = p; return i;
end $$;
create function games.live(g text) returns boolean language sql stable as $$ select exists (select 1 from games.games where key = g and status = 'live') $$;
create function games.ip(a jsonb) returns text language sql stable as $$ select left(encode(extensions.hmac(coalesce(a ->> 'ip', '-'), (select v from games.meta where k = 'pepper'), 'sha256'), 'hex'), 20) $$;

create function games.api_register(a jsonb) returns jsonb language plpgsql as $$
declare p games.players; c text;
begin
  if not games.live(a ->> 'game') then return games.no(403, 'game_not_open'); end if;
  if exists (select 1 from games.players where name_key = a ->> 'name_key') then return games.no(409, 'name_taken'); end if;
  if not games.pass('new:' || games.ip(a), 6, .1) or not games.pass('new', 500, 1) then return games.no(429, 'too_many', '{"wait": 600}'); end if;
  loop
    c := games.new_code();
    begin
      insert into games.players (code, name, name_key, avatar, pass, recovery) values (c, a ->> 'name', a ->> 'name_key', games.int(a -> 'avatar', 99), extensions.crypt(a ->> 'pass', extensions.gen_salt('bf', 10)), decode(a ->> 'recovery', 'hex')) returning * into p; exit;
    exception when unique_violation then if exists (select 1 from games.players where name_key = a ->> 'name_key') then return games.no(409, 'name_taken'); end if; -- otherwise the code was taken: another one
    end;
  end loop;
  perform games.open(p.id, a ->> 'game', a ->> 'token', a ->> 'device');
  return games.state(p.id, a ->> 'game');
end $$;

create function games.api_login(a jsonb) returns jsonb language plpgsql as $$
declare p games.players; f text := 'fail:' || coalesce(a ->> 'name_key', '-');
begin
  if not games.live(a ->> 'game') then return games.no(403, 'game_not_open'); end if;
  if not games.pass('in:' || games.ip(a), 30, 3) or games.shut(f) then return games.no(429, 'too_many', '{"wait": 60}'); end if;
  select * into p from games.players where name_key = a ->> 'name_key';
  if extensions.crypt(a ->> 'pass', coalesce(p.pass, '$2a$10$abcdefghijklmnopqrstuuNzJTPYm8yxkpgEJYt4xRMVVkf0AAbvK')) is distinct from p.pass then -- a name nobody has takes just as long
    perform games.pass(f, 10, 1); perform games.incident(p.id, a ->> 'game', 'wrong_password'); return games.no(401, 'wrong_login'); end if;
  delete from games.gates where key = f; perform games.open(p.id, a ->> 'game', a ->> 'token', a ->> 'device'); return games.state(p.id, a ->> 'game');
end $$;

create function games.api_recover(a jsonb) returns jsonb language plpgsql as $$ -- the long code from the day the account was made. It works once: there is a new one afterwards
declare p games.players; f text := 'fail:' || coalesce(a ->> 'name_key', '-');
begin
  if not games.live(a ->> 'game') then return games.no(403, 'game_not_open'); end if;
  if not games.pass('in:' || games.ip(a), 30, 3) or games.shut(f) then return games.no(429, 'too_many', '{"wait": 60}'); end if;
  select * into p from games.players where name_key = a ->> 'name_key' and recovery = decode(a ->> 'code', 'hex') for update;
  if not found then perform games.pass(f, 10, 1); return games.no(401, 'wrong_code'); end if;
  update games.players set pass = extensions.crypt(a ->> 'pass', extensions.gen_salt('bf', 10)), recovery = decode(a ->> 'recovery', 'hex') where id = p.id;
  update games.sessions set ended_at = now() where player = p.id and ended_at is null; delete from games.tickets where player = p.id; delete from games.gates where key = f;
  perform games.incident(p.id, a ->> 'game', 'recovered'); perform games.open(p.id, a ->> 'game', a ->> 'token', a ->> 'device'); return games.state(p.id, a ->> 'game');
end $$;

create function games.api_redeem(a jsonb) returns jsonb language plpgsql as $$
declare t games.tickets;
begin
  if not games.live(a ->> 'game') then return games.no(403, 'game_not_open'); end if;
  if not games.pass('in:' || games.ip(a), 30, 3) then return games.no(429, 'too_many', '{"wait": 60}'); end if;
  update games.tickets k set used_at = now(), used = used || (a ->> 'game') where token = decode(a ->> 'ticket', 'hex') and not (a ->> 'game') = any (used) and expires_at > now() and exists (select 1 from games.sessions s where s.id = k.session and s.ended_at is null and s.expires_at > now()) returning * into t;
  if not found then return games.no(401, 'ticket_used'); end if;
  perform games.open(t.player, a ->> 'game', a ->> 'token', a ->> 'device'); return games.state(t.player, a ->> 'game');
end $$;

/* everything below knows who is asking: s is the session */
create function games.api_ticket(s games.sessions, a jsonb) returns jsonb language plpgsql as $$
begin
  delete from games.tickets where session = s.id or expires_at < now(); insert into games.tickets (token, player, session) values (decode(a ->> 'ticket', 'hex'), s.player, s.id);
  return jsonb_build_object('expires', now() + interval '7 days');
end $$;
create function games.api_logout(s games.sessions, a jsonb) returns jsonb language plpgsql as $$ -- this game, one other device, or all of them
declare n int;
begin
  update games.sessions set ended_at = now() where player = s.player and ended_at is null and case a ->> 'which' when 'all' then true when 'this' then id = s.id else id::text = a ->> 'which' end; get diagnostics n = row_count;
  delete from games.tickets where session in (select id from games.sessions where player = s.player and ended_at is not null);
  return case when n = 0 then games.no(404, 'no_such_session') else jsonb_build_object('ended', n) end;
end $$;
create function games.api_sessions(s games.sessions, a jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object('sessions', coalesce(jsonb_agg(jsonb_build_object('id', id, 'game', game, 'device', device, 'since', created_at, 'seen', seen_at, 'this', id = s.id) order by seen_at desc), '[]')) from games.sessions where player = s.player and ended_at is null and expires_at > now() $$;

create function games.right_pass(p uuid, w text) returns boolean language plpgsql as $$ -- asked again before anything that could lock the owner out
declare h text; f text := 'fail:' || p;
begin
  if games.shut(f) then return null; end if; select pass into h from games.players where id = p;
  if extensions.crypt(w, h) is distinct from h then perform games.pass(f, 10, 1); return false; end if; return true;
end $$;
create function games.api_password(s games.sessions, a jsonb) returns jsonb language plpgsql as $$ -- every other device has to sign in again
declare ok boolean := games.right_pass(s.player, a ->> 'pass');
begin
  if ok is null then return games.no(429, 'too_many', '{"wait": 60}'); elsif not ok then return games.no(401, 'wrong_password'); end if;
  update games.players set pass = extensions.crypt(a ->> 'next', extensions.gen_salt('bf', 10)) where id = s.player;
  update games.sessions set ended_at = now() where player = s.player and ended_at is null and id <> s.id; delete from games.tickets where player = s.player; return '{"changed": true}';
end $$;
create function games.api_recovery(s games.sessions, a jsonb) returns jsonb language plpgsql as $$
declare ok boolean := games.right_pass(s.player, a ->> 'pass');
begin
  if ok is null then return games.no(429, 'too_many', '{"wait": 60}'); elsif not ok then return games.no(401, 'wrong_password'); end if;
  update games.players set recovery = decode(a ->> 'recovery', 'hex') where id = s.player; return '{"changed": true}';
end $$;
create function games.api_profile(s games.sessions, a jsonb) returns jsonb language plpgsql as $$
begin
  if a ? 'name' and not games.pass('name:' || s.player, 5, .01) then return games.no(429, 'too_many', '{"wait": 3600}'); end if;
  update games.players set name = coalesce(a ->> 'name', name), name_key = coalesce(a ->> 'name_key', name_key), avatar = case when a ? 'avatar' then games.int(a -> 'avatar', 99) else avatar end, version = version + 1 where id = s.player;
  return games.state(s.player, s.game);
exception when unique_violation then return games.no(409, 'name_taken');
end $$;
create function games.api_delete(s games.sessions, a jsonb) returns jsonb language plpgsql as $$ -- everything about the person goes. The bare numbers of the ledger stay, without a name
declare ok boolean := games.right_pass(s.player, a ->> 'pass'); t text;
begin
  if ok is null then return games.no(429, 'too_many', '{"wait": 60}'); elsif not ok then return games.no(401, 'wrong_password'); end if;
  foreach t in array array['sessions', 'books', 'saves', 'snapshots', 'things', 'km', 'stats', 'reached', 'budgets', 'imports'] loop execute format('delete from games.%I where player = $1', t) using s.player; end loop;
  update games.players set name = null, name_key = null, pass = null, recovery = null, avatar = 0, deleted_at = now(), version = version + 1 where id = s.player; return '{"deleted": true}';
end $$;

/* ================= the first time: what an old save brings along ================= */
-- Nobody can check what happened before there was an account. So an old save counts once, within limits, and is written down as what it is.
-- Per game the best device counts, not the sum: a save copied to five phones is still one save. For things each car keeps the better of both.
create function games.api_link(s games.sessions, a jsonb) returns jsonb language plpgsql as $$
declare p games.players; i games.imports; c jsonb := games.obj(a -> 'claim'); g games.games; it games.items; t games.things; k text; x jsonb; y jsonb; n bigint; had bigint; cap bigint; worth bigint := 0; whole bigint := 0; got bigint := 0; more bigint; plus jsonb := '{}'; one uuid; b uuid := (a ->> 'book')::uuid; l int; pl text;
begin
  select * into p from games.players where id = s.player for update; select * into g from games.games where key = s.game;
  if exists (select 1 from games.books where id = b) then return case when exists (select 1 from games.books where id = b and player = s.player and game = s.game) then games.state(s.player, s.game) else games.no(409, 'book_taken') end; end if; -- asked twice: the answer got lost
  if not games.pass('link:' || s.player, 12, .02) then return games.no(429, 'too_many', '{"wait": 3600}'); end if; perform games.snapshot(p.id);
  insert into games.books (id, player, game, device, claim) values (b, p.id, s.game, s.device, case when pg_column_size(c) < 60000 then c else '{"too": "big"}' end);
  insert into games.imports (player, game) values (p.id, s.game) on conflict do nothing; select * into i from games.imports where player = p.id and game = s.game;
  /* statistics and records */
  for k, x in select key, value from jsonb_each(games.obj(c -> 'stats')) limit 200 loop
    declare r games.rules; begin
      select * into r from games.rules where game = s.game and (stat = k or once is not null and stat = split_part(k, ':', 1) or kind = split_part(k, ':', 1)) order by (kind = split_part(k, ':', 1)) desc limit 1; if not found or k !~ '^[a-z0-9:]{1,40}$' then continue; end if;
      n := games.int(x, 1e12); if r.how = 'sum' then had := games.int(i.stats -> k); if n > had then i.stats := i.stats || jsonb_build_object(k, n); insert into games.stats as z (player, game, key, v) values (p.id, s.game, k, n - had) on conflict (player, game, key) do update set v = z.v + excluded.v; end if;
      else perform games.record(p.id, s.game, r, k, n); end if;
    end;
  end loop;
  /* kilometres */
  for k, x in select key, value from jsonb_each(games.obj(c -> 'km')) limit 200 loop
    if not games.good_place(k) or k in ('*', 'store') then continue; end if; n := games.int(x, 1e10); had := games.int(i.km -> k);
    if n > had then i.km := i.km || jsonb_build_object(k, n); insert into games.km as z (player, game, car, m) values (p.id, s.game, k, n - had) on conflict (player, game, car) do update set m = z.m + excluded.m; end if;
  end loop;
  /* things: each place keeps the better of both */
  for pl, x in select key, value from jsonb_each(games.obj(c -> 'things')) limit 100 loop
    if not games.good_place(pl) then continue; end if;
    if pl = 'store' then -- [["guns", 1], ...]: as many of each as the fuller store has
      for k, l, n in select e ->> 0, greatest(1, games.int(e -> 1, 9))::int, count(*) from (select e from jsonb_array_elements(games.arr(x)) e where jsonb_typeof(e) = 'array' limit 80) q group by 1, 2 loop
        select * into it from games.items where key = k and per = 'car' and moves; if not found or l > jsonb_array_length(it.prices) then continue; end if; whole := whole + games.worth(it, l) * n;
        select n - count(*) into n from games.things where player = p.id and item = k and place = 'store' and lv = l; worth := worth + games.worth(it, l) * greatest(0, n);
        for z in 1..n loop insert into games.things (player, item, lv, place, via, game) values (p.id, k, l, 'store', 'import', s.game) returning id into one; plus := plus || jsonb_build_object(one, games.worth(it, l)); end loop;
      end loop;
    else for k, y in select key, value from jsonb_each(games.obj(x)) limit 60 loop
        select * into it from games.items where key = k and per = case when pl = '*' then 'account' else 'car' end; l := least(games.int(y, 9), jsonb_array_length(it.prices)); if not found or l < 1 then continue; end if; whole := whole + games.worth(it, l);
        select * into t from games.things where player = p.id and item = k and place = pl; one := t.id; had := games.worth(it, l) - case when t.id is null then 0 else games.worth(it, least(l, t.lv)) end; worth := worth + had;
        if t.id is null then insert into games.things (player, item, lv, place, via, game) values (p.id, k, l, pl, 'import', s.game) returning id into one; elsif t.lv < l then update games.things set lv = l, via = 'import', changed_at = now() where id = t.id; end if; if had > 0 then plus := plus || jsonb_build_object(one, had); end if;
      end loop; end if;
  end loop;
  /* scrap, as much as the save's own numbers make possible */
  cap := g.purse_start; for k, x in select key, value from jsonb_each(g.purse_per) loop cap := cap + games.int(x) * games.int(i.stats -> k); end loop;
  n := games.int(c -> 'scrap', 1e6); had := n; n := least(n, greatest(0, cap - worth));
  if n < had then perform games.incident(p.id, s.game, 'import_high', jsonb_build_object('claimed', had, 'taken', n, 'things', worth, 'possible', cap)); end if;
  got := greatest(0, n - i.scrap); if a -> 'backup' = 'true' then got := greatest(0, least(got, n + whole - i.worth - worth)); end if; -- opened while signed in: mostly an older save of this same progress. What was spent since then does not come back
  more := n + whole - i.worth; i.scrap := i.scrap + got; i.worth := greatest(i.worth, n + whole); update games.imports set scrap = i.scrap, worth = i.worth, stats = i.stats, km = i.km, at = now() where player = p.id and game = s.game;
  if worth <= cap and worth + got <= more then update games.things x set paid = x.paid + games.int(plus -> x.id::text) where x.player = p.id and plus ? x.id::text; end if; -- worth something when it is sold: only what a real save could have paid for, and all saves together never bring more than the best one is worth
  if got > 0 then perform games.book(p.id, s.game, 'import', 'import:' || b, 'progress from before the account', got, jsonb_build_object('claimed', had)); end if;
  update games.players set version = version + 1, seen_at = now() where id = p.id;
  return games.state(p.id, s.game) || jsonb_build_object('new', games.award(p.id), 'brought', jsonb_build_object('scrap', got, 'claimed', had, 'kept', i.scrap));
end $$;

create function games.record(p uuid, g text, r games.rules, k text, n bigint) returns boolean language plpgsql as $$ -- a record: only better ones count, and only possible ones
begin
  if n < 1 or r.how = 'max' and n > r.most or r.how = 'min' and n < r.most then return false; end if;
  insert into games.stats as z (player, game, key, v) values (p, g, k, n) on conflict (player, game, key) do update set v = excluded.v where case r.how when 'max' then excluded.v > z.v else excluded.v < z.v end; return found;
end $$;

/* ================= the exchange ================= */
-- 1. The running totals. Each is [how many, how much scrap]. What is new since the last time is believed as far as it is possible,
--    paid by the rules, and noted as settled. The rest is not lost: it waits in the game and is believed later, as time goes by.
create function games.settle(s games.sessions, book uuid, version bigint, totals jsonb) returns jsonb language plpgsql as $$
declare
  me uuid := s.player; total text; said jsonb; rule games.rules; old games.counts; settled jsonb := '{}'; earned jsonb := '{}'; held bigint := 0; paid_all bigint := 0; changed boolean := false;
  now_n bigint; now_paid bigint; fresh bigint; fresh_paid bigint; take bigint; take_paid bigint; pay bigint; budget text; subject text; first int; purse double precision; since timestamptz := (select min(b.created_at) from games.books b where b.player = s.player and b.game = s.game); can jsonb := (select g.pay from games.games g where g.key = s.game); day real := (can ->> 'day')::real;
begin
  purse := least(games.room(me, 'pay:' || s.game, since, (can ->> 'start')::real, (can ->> 'burst')::real, (can ->> 'rate')::real), games.room(me, 'day:' || s.game, since, day, day, (day / 1440)::real)); -- scrap: no more than this game makes possible
  for total, said in select key, value from jsonb_each(games.obj(totals)) limit 300 loop
    if total !~ '^[a-z][a-z0-9]{0,19}(:[a-z0-9]{1,20}(:[a-z0-9]{1,12})?)?$' then continue; end if;
    now_n := games.int(said -> 0); now_paid := games.int(said -> 1, 1e12);
    select * into old from games.counts c where c.book = settle.book and c.kind = total; old.n := coalesce(old.n, 0); old.paid := coalesce(old.paid, 0);
    fresh := now_n - old.n; fresh_paid := greatest(0, now_paid - old.paid);
    if fresh > 0 then
      select * into rule from games.rules r where r.game = s.game and r.how = 'sum' and r.kind in (split_part(total, ':', 1), 'other') order by r.kind = 'other' limit 1;
      if rule.kind is null then continue; end if; if rule.kind = 'other' then perform games.incident(me, s.game, 'unknown_kind', jsonb_build_object('kind', total)); end if;
      subject := split_part(total, ':', 2); first := case when rule.once is null or exists (select 1 from games.stats z where z.player = me and z.game = s.game and z.key = rule.stat || ':' || subject and z.v > 0) then 0 else 1 end; -- 1: this car was never scrapped before, on no device
      budget := s.game || ':' || rule.kind; take := least(fresh, floor(games.room(me, budget, since, rule.start, rule.burst, rule.rate)))::bigint;
      for round in 1..2 loop -- the second time only if the purse cannot take that much
        take_paid := floor(fresh_paid::numeric * take / fresh); pay := case when rule.each is not null then take * rule.each when rule.once is not null then games.int(rule.once -> subject -> 0) * least(first, take) + games.int(rule.once -> subject -> 1) * (take - least(first, take)) else least(take_paid, take * rule.most) end; exit when pay <= purse or round = 2;
        take := floor(take::numeric * floor(greatest(0, purse))::numeric / pay);
      end loop;
      if take > 0 then
        update games.budgets b set room = b.room - take where b.player = me and b.key = budget; purse := purse - pay; paid_all := paid_all + pay; if pay > 0 then earned := earned || jsonb_build_object(total, jsonb_build_array(take, pay)); end if;
        old.n := old.n + take; old.paid := old.paid + take_paid; changed := true;
        insert into games.counts (book, kind, n, paid) values (settle.book, total, old.n, old.paid) on conflict on constraint counts_pkey do update set n = excluded.n, paid = excluded.paid;
        if total like 'km:%' then insert into games.km as z (player, game, car, m) values (me, s.game, substr(total, 4), take) on conflict (player, game, car) do update set m = z.m + excluded.m;
        elsif rule.stat is not null then insert into games.stats as z (player, game, key, v) values (me, s.game, rule.stat || case when rule.once is null then '' else ':' || subject end, take) on conflict (player, game, key) do update set v = z.v + excluded.v; end if;
      end if;
      if take < fresh then
        held := held + case when rule.each is not null then (fresh - take) * rule.each when rule.once is not null then games.int(rule.once -> subject -> 0) * least(first, fresh) + games.int(rule.once -> subject -> 1) * (fresh - least(first, fresh)) - pay else least(fresh_paid - take_paid, (fresh - take) * rule.most) end;
        if fresh > rule.burst then perform games.incident(me, s.game, 'too_much', jsonb_build_object('kind', total, 'said', fresh, 'taken', take)); end if;
      end if;
    end if;
    settled := settled || jsonb_build_object(total, jsonb_build_array(old.n, old.paid)); -- more than the game itself knows: its save is an old copy, and it starts a new book
  end loop;
  if paid_all > 0 then update games.budgets b set room = b.room - paid_all where b.player = me and b.key in ('pay:' || s.game, 'day:' || s.game); perform games.book(me, s.game, 'earn', 'earn:' || settle.book || ':' || version, null, paid_all, earned); end if;
  return jsonb_build_object('n', settled, 'held', held, 'changed', changed);
end $$;

-- 2. One purchase, expense, move or sale. Returns {} when it is done, {"why": …} when it is refused, {"wait": true} when it is paid with scrap that is still held.
create function games.trade(s games.sessions, op jsonb, held bigint) returns jsonb language plpgsql as $$
declare
  me uuid := s.player; what text := op ->> 'do'; op_key text := (op ->> 'id')::uuid::text; name text := left(coalesce(op ->> 'item', ''), 20); level int := greatest(1, games.int(op -> 'lv', 9)); at text := op ->> 'at'; origin text := op ->> 'from'; cost bigint := games.int(op -> 'price', 1e9);
  item games.items; thing games.things; purse bigint;
begin
  if exists (select 1 from games.ledger l where l.player = me and l.ref = op_key) then return '{}'; end if; -- booked already, only the answer got lost
  select * into item from games.items i where i.key = name; if what = 'buy' and (item.key is null or item.per = 'once') or what = 'move' and item.key is null then what := 'spend'; end if;
  if what = 'buy' then
    if item.per = 'account' then at := '*'; end if; select * into thing from games.things t where t.player = me and t.item = name and t.place = at;
    if not games.good_place(at) or at = 'store' or item.per = 'car' and at = '*' or level > jsonb_array_length(item.prices) then return '{"why": "bad"}'; end if;
    if not exists (select 1 from games.item_games g where g.item = name and g.game = s.game) then return '{"why": "not_here"}'; end if;
    if coalesce(thing.lv, 0) >= level then return '{"why": "owned"}'; elsif coalesce(thing.lv, 0) < level - 1 then return '{"why": "order"}'; end if;
    if not (item.prices -> (level - 1)) @> to_jsonb(cost) then return jsonb_build_object('why', 'price', 'price', games.price(item, level)); end if;
  elsif what = 'spend' then -- used up at once, or something this list does not know yet: it only costs, so nobody can gain by it
    if item.key is null then perform games.incident(me, s.game, 'unknown_item', jsonb_build_object('item', name, 'price', cost)); elsif item.per <> 'once' or cost > games.price(item, 1) then return jsonb_build_object('why', 'price', 'price', games.price(item, 1)); end if;
  elsif what in ('move', 'sell') then
    if what = 'sell' then origin := at; end if;
    select * into thing from games.things t where t.player = me and t.item = name and t.place = origin and (origin <> 'store' or t.lv = level) order by t.created_at limit 1; if thing.id is null then return '{"why": "not_there"}'; end if;
    if what = 'sell' then cost := -least(cost, thing.paid); -- never for more than was paid
    elsif not item.moves or not games.good_place(at) or at in ('*', origin) then return '{"why": "bad"}'; elsif at = 'store' then cost := 0;
    elsif not exists (select 1 from games.items i where i.key = 'move' and (i.prices -> 0) @> to_jsonb(cost)) then return '{"why": "price"}'; end if;
  else return '{"why": "bad"}'; end if;
  select p.scrap into purse from games.players p where p.id = me;
  if cost > purse then return case when cost <= purse + held then '{"wait": true}'::jsonb else '{"why": "short"}'::jsonb end; end if;
  perform games.book(me, s.game, what, op_key, nullif(name, ''), -cost, jsonb_strip_nulls(jsonb_build_object('lv', case what when 'buy' then level when 'spend' then case when at is not null then level end else thing.lv end, 'from', left(origin, 40), 'at', left(at, 40))));
  if what = 'buy' and thing.id is null then insert into games.things (player, item, lv, place, paid, via, game) values (me, name, level, at, cost, 'buy', s.game);
  elsif what = 'buy' then update games.things t set lv = level, paid = t.paid + cost, changed_at = now() where t.id = thing.id;
  elsif what = 'sell' then delete from games.things t where t.id = thing.id;
  elsif what = 'move' then
    if at <> 'store' then update games.things t set place = 'store', changed_at = now() where t.player = me and t.item = name and t.place = at; end if; -- what was mounted there goes into the store
    update games.things t set place = at, changed_at = now() where t.id = thing.id; end if;
  return '{}';
end $$;

create function games.api_sync(s games.sessions, a jsonb) returns jsonb language plpgsql as $$
declare p games.players; b uuid := (a ->> 'book')::uuid; r games.rules; sums jsonb; op jsonb; res jsonb; done jsonb := '[]'; refused jsonb := '[]'; changed boolean; k text; x jsonb;
begin
  select * into p from games.players where id = s.player for update; -- from here on nobody else changes this player until we are done
  if not exists (select 1 from games.books where id = b and player = p.id and game = s.game) then return games.no(409, 'unknown_book'); end if;
  if not games.pass('sync:' || p.id, 40, 12) then return games.no(429, 'too_many', '{"wait": 30}'); end if;
  if games.obj(a -> 'n') <> '{}' or games.arr(a -> 'ops') <> '[]' then perform games.snapshot(p.id); end if;
  sums := games.settle(s, b, p.version, a -> 'n'); changed := (sums ->> 'changed')::boolean;
  if a -> 'all' = 'true' then sums := jsonb_set(sums, '{n}', (select coalesce(jsonb_object_agg(kind, jsonb_build_array(n, paid)), '{}') from games.counts where book = b)); end if; -- after a start the game asks for everything, to see whether its save is an old copy
  for k, x in select key, value from jsonb_each(games.obj(a -> 'top')) limit 100 loop
    select * into r from games.rules where game = s.game and kind = split_part(k, ':', 1) and how <> 'sum'; if found and k ~ '^[a-z0-9:]{1,40}$' and games.record(p.id, s.game, r, k, games.int(x)) then changed := true; end if;
  end loop;
  for op in select e from jsonb_array_elements(games.arr(a -> 'ops')) e limit 100 loop -- in the order they were made
    res := games.trade(s, op, (sums ->> 'held')::bigint); exit when res ? 'wait';
    if res ? 'why' then refused := refused || (jsonb_build_object('id', op ->> 'id') || res); if res ->> 'why' in ('price', 'short', 'bad') then perform games.incident(p.id, s.game, 'refused', jsonb_build_object('op', op, 'why', res ->> 'why')); end if;
    else done := done || jsonb_build_array(op ->> 'id'); changed := true; end if;
  end loop;
  if changed then update games.players set version = version + 1, seen_at = now() where id = p.id; update games.books set seen_at = now() where id = b; end if;
  res := case when changed then games.award(p.id) else '[]' end;
  return games.state(p.id, s.game) || jsonb_build_object('n', sums -> 'n', 'held', sums -> 'held', 'done', done, 'no', refused, 'new', res);
end $$;

/* ================= each game's own progress, in the cloud ================= */
create function games.api_save_put(s games.sessions, a jsonb) returns jsonb language plpgsql as $$ -- only on top of the one it was made from. A newer one is never overwritten
declare c games.saves; d jsonb := a -> 'data';
begin
  perform 1 from games.players where id = s.player for update; select * into c from games.saves where player = s.player and game = s.game order by rev desc limit 1;
  if jsonb_typeof(d) is distinct from 'object' or length(d::text) > 400000 then return games.no(400, 'bad_save'); end if;
  if coalesce(c.rev, 0) <> games.int(a -> 'base', 1e9) then return games.no(409, 'newer_save', jsonb_build_object('save', jsonb_build_object('rev', c.rev, 'at', c.at, 'device', c.device, 'note', c.note))); end if;
  if c.data = d then return jsonb_build_object('rev', c.rev, 'at', c.at); end if;
  if not games.pass('save:' || s.player, 20, 1) then return games.no(429, 'too_many', '{"wait": 60}'); end if;
  insert into games.saves (player, game, rev, data, note, device) values (s.player, s.game, coalesce(c.rev, 0) + 1, d, a -> 'note', s.device) returning * into c;
  delete from games.saves x where x.player = s.player and x.game = s.game and x.rev < c.rev - 2 and (x.at < now() - interval '8 days' or exists (select 1 from games.saves y where y.player = x.player and y.game = x.game and y.rev > x.rev and y.at::date = x.at::date)); -- the last three, and the last one of each day for a week
  return jsonb_build_object('rev', c.rev, 'at', c.at);
end $$;
create function games.api_save_get(s games.sessions, a jsonb) returns jsonb language plpgsql stable as $$
declare c games.saves;
begin
  select * into c from games.saves where player = s.player and game = s.game and (not a ? 'rev' or rev = games.int(a -> 'rev', 1e9)) order by rev desc limit 1; if not found then return games.no(404, 'no_save'); end if;
  return jsonb_build_object('rev', c.rev, 'at', c.at, 'device', c.device, 'note', c.note, 'data', c.data, 'older', (select coalesce(jsonb_agg(jsonb_build_object('rev', rev, 'at', at, 'device', device, 'note', note) order by rev desc), '[]') from games.saves where player = s.player and game = s.game and rev < c.rev));
end $$;

create function games.api_garage(s games.sessions, a jsonb) returns jsonb language sql stable as $$ -- the player's cars as DriverLand last saved them, for all other games: which ones, what is ordered, how they look, and the imported ones whole. Each with the time it last changed
  select coalesce((select jsonb_build_object('rev', c.rev, 'at', c.at, 'd', (select coalesce(jsonb_object_agg(e.key, e.value), '{}') from jsonb_each(case when jsonb_typeof(c.data -> 'd') = 'object' then c.data -> 'd' else '{}' end) e where e.key ~ '^((gar|order|look):|own[0-9]$)')) from games.saves c where c.player = s.player and c.game = 'driverland' order by c.rev desc limit 1), '{"rev": 0, "d": {}}') $$;

/* ================= from game to game by ship ================= */
-- A car never leaves its garage in DriverLand, and nothing is written into the other game. The ticket only says which of the player's cars comes along: so there is nothing to double, and nothing is lost when the other game does not open.
create function games.berth(p uuid, car text, goal text) returns jsonb language plpgsql stable as $$ -- may this car go there? {"car": its name over there} or {"why": ...}
declare id text := split_part(car, ':', 1); mine jsonb; there jsonb;
begin
  select data -> 'd' into mine from games.saves where player = p and game = 'driverland' order by rev desc limit 1; -- the garage as DriverLand last saved it
  if id <> 'nomad' and (mine #>> array['gar:' || id, '1'] is distinct from '1' or car like '%:%' and mine #>> array[id, '1', 'key'] is distinct from split_part(car, ':', 2)) then return '{"why": "not_yours"}'; end if; -- the first car is lent to everybody
  select case when car like '%:%' then cars -> 'own' else cars -> id end into there from games.games where key = goal; -- an imported car goes by its shape
  if there is null or jsonb_typeof(there) = 'array' and not coalesce(there ? (mine #>> array[id, '1', 'b']), false) then return '{"why": "no_place"}'; end if;
  return jsonb_build_object('car', case jsonb_typeof(there) when 'string' then there #>> '{}' else car end);
end $$;
create function games.api_sail(s games.sessions, a jsonb) returns jsonb language plpgsql as $$ -- the ship casts off
declare g games.games; pl text := a ->> 'car'; l jsonb := games.obj(a -> 'load'); b jsonb := '{}'; j games.journeys;
begin
  select * into g from games.games where key = a ->> 'to' and key <> s.game; if not found then return games.no(404, 'no_such_game'); elsif g.status <> 'live' then return games.no(403, 'game_not_open'); end if;
  if pl is not null and (not games.good_place(pl) or pl in ('*', 'store')) or length(l::text) > 4000 then return games.no(400, 'bad_request'); end if;
  if not games.pass('sail:' || s.player, 10, 2) then return games.no(429, 'too_many', '{"wait": 30}'); end if;
  if pl is not null then b := games.berth(s.player, pl, g.key); end if;
  insert into games.journeys (player, session, token, origin, goal, car, load) values (s.player, s.id, decode(a ->> 'ticket', 'hex'), s.game, g.key, case when b ? 'car' then pl end, l)
    on conflict (player) do update set session = excluded.session, token = excluded.token, origin = excluded.origin, goal = excluded.goal, car = excluded.car, load = excluded.load, at = excluded.at, until = excluded.until, landed = null returning * into j;
  return b || jsonb_build_object('until', j.until);
end $$;
create function games.api_land(s games.sessions, a jsonb) returns jsonb language plpgsql as $$ -- and arrives. A ticket is good for one device, which may ask again: an answer can get lost
declare j games.journeys; b jsonb := '{}'; t bytea := decode(a ->> 'ticket', 'hex');
begin
  select * into j from games.journeys y where y.token = t or t = sha256('') and y.player = s.player and y.goal = s.game and y.landed is null and y.until > now() and exists (select 1 from games.sessions o where o.id = y.session and o.device = s.device and o.device <> '') for update; -- an empty ticket: a game that cannot read the other one's save asks if somebody is on the way, on this same phone
  if not found or not exists (select 1 from games.sessions where id = j.session and ended_at is null and expires_at > now()) then return games.no(404, 'no_journey'); -- there never was one, a newer one took its place, or its player has signed out over there
  elsif j.player <> s.player then return games.no(403, 'other_player'); elsif j.goal <> s.game then return games.no(409, 'other_game'); elsif j.landed <> s.id then return games.no(410, 'landed'); elsif j.landed is null and j.until < now() then return games.no(410, 'too_late'); end if;
  update games.journeys set landed = s.id where player = j.player; if j.car is not null then b := games.berth(j.player, j.car, j.goal); end if; -- it may have been scrapped since
  return b || jsonb_build_object('from', j.origin, 'load', j.load);
end $$;

/* ================= looking things up ================= */
create function games.api_me(s games.sessions, a jsonb) returns jsonb language sql stable as $$
  select games.state(p.id, null) - 'save' - 'known' || jsonb_build_object('since', p.created_at,
    'cars', (select coalesce(jsonb_object_agg(car, l), '{}') from (select car, jsonb_object_agg(game, m) l from games.km where player = p.id group by car) q),
    'stats', (select coalesce(jsonb_object_agg(game, l), '{}') from (select game, jsonb_object_agg(key, v) l from games.stats where player = p.id group by game) q),
    'goals', (select coalesce(jsonb_agg(jsonb_build_object('key', o.key, 'title', o.title, 'game', o.game, 'at', r.at) order by o.sort), '[]') from games.goals o left join games.reached r on r.goal = o.key and r.player = p.id),
    'items', (select coalesce(jsonb_object_agg(i.key, jsonb_build_object('title', i.title, 'kind', i.kind, 'levels', jsonb_array_length(i.prices), 'games', (select jsonb_agg(c.game order by c.game) from games.item_games c where c.item = i.key))), '{}') from games.items i where exists (select 1 from games.things t where t.player = p.id and t.item = i.key)),
    'games', (select jsonb_agg(jsonb_build_object('key', g.key, 'title', g.title, 'status', g.status, 'first', (select min(created_at) from games.books b where b.player = p.id and b.game = g.key), 'last', (select max(seen_at) from games.books b where b.player = p.id and b.game = g.key)) order by g.sort) from games.games g))
  from games.players p where p.id = s.player $$;
create function games.api_history(s games.sessions, a jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object('history', coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'game', game, 'kind', kind, 'what', what, 'title', (select i.title from games.items i where i.key = what), 'amount', amount, 'balance', balance, 'detail', detail) order by id desc), '[]'))
  from (select * from games.ledger where player = s.player and (games.int(a -> 'before') = 0 or id < games.int(a -> 'before')) order by id desc limit least(100, greatest(1, coalesce(nullif(games.int(a -> 'limit'), 0), 50)))) q $$;
create function games.api_catalog(a jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object('game', g.key, 'title', g.title, 'status', g.status,
    'items', (select coalesce(jsonb_object_agg(i.key, jsonb_build_object('title', i.title, 'kind', i.kind, 'per', i.per, 'moves', i.moves, 'from', i.game, 'prices', (select jsonb_agg(l -> 0) from jsonb_array_elements(i.prices) l), 'games', (select jsonb_agg(c.game order by c.game) from games.item_games c where c.item = i.key))), '{}') from games.items i where i.game = g.key or exists (select 1 from games.item_games c where c.item = i.key and c.game = g.key)),
    'rules', (select coalesce(jsonb_object_agg(r.kind, jsonb_strip_nulls(jsonb_build_object('how', r.how, 'stat', r.stat, 'each', r.each, 'most', r.most, 'once', r.once, 'note', r.note))), '{}') from games.rules r where r.game = g.key),
    'goals', (select coalesce(jsonb_agg(jsonb_build_object('key', o.key, 'title', o.title, 'game', o.game, 'stat', o.stat, 'least', o.least) order by o.sort), '[]') from games.goals o where o.game is null or o.game = g.key))
  from games.games g where g.key = a ->> 'game' $$;
create function games.api_health() returns jsonb language sql stable as $$
  select jsonb_build_object('ok', true, 'time', now(), 'layout', (select v::int from games.meta where k = 'layout'), 'games', (select jsonb_agg(jsonb_build_object('key', key, 'title', title, 'status', status) order by sort) from games.games)) $$;
create function games.sweep() returns void language sql as $$ -- what nobody needs any more
  delete from games.gates where at < now() - interval '2 days'; delete from games.tickets where expires_at < now(); delete from games.sessions where coalesce(ended_at, expires_at) < now() - interval '30 days'; delete from games.incidents where at < now() - interval '90 days' $$;

/* ================= for whoever looks after it, in the SQL editor only ================= */
create function games.adopt(new_item text) returns int language plpgsql as $$ -- a thing that was sold before the catalogue knew it: whoever paid for it gets it now. catalogue.sql calls this for everything new
declare i games.items; r record; q record; n int := 0; pl text;
begin
  select * into strict i from games.items where key = new_item; if i.per = 'once' then return 0; end if;
  for q in select b.player, c.key pl, max(least(games.int(c.value -> new_item, 9), jsonb_array_length(i.prices))) lv from games.books b, jsonb_each(games.obj(b.claim -> 'things')) c where b.game = i.game and c.key <> 'store' and games.good_place(c.key) and jsonb_typeof(c.value) = 'object' and (c.key = '*') = (i.per = 'account') and games.int(c.value -> new_item, 9) > 0 group by 1, 2 loop -- from old saves
    insert into games.things (player, item, lv, place, via, game) values (q.player, new_item, q.lv, q.pl, 'import', i.game) on conflict do nothing; n := n + 1; end loop;
  for r in select * from games.ledger l where l.what = new_item and l.kind = 'spend' and l.detail ? 'at' order by l.id loop -- bought since then, in order
    pl := case when i.per = 'account' then '*' else r.detail ->> 'at' end; if not games.good_place(pl) then continue; end if;
    if r.detail ? 'from' then update games.things set place = pl, changed_at = now() where player = r.player and item = new_item and place = r.detail ->> 'from' and not exists (select 1 from games.things x where x.player = r.player and x.item = new_item and x.place = pl and pl <> 'store');
    else insert into games.things as t (player, item, lv, place, paid, via, game) values (r.player, new_item, least(greatest(1, games.int(r.detail -> 'lv', 9)), jsonb_array_length(i.prices)), pl, -r.amount, 'buy', i.game) on conflict (player, item, place) where place <> 'store' do update set lv = greatest(t.lv, excluded.lv), paid = t.paid + excluded.paid; end if; n := n + 1;
  end loop; if n > 0 then update games.players set version = version + 1 where id in (select player from games.things where item = new_item); end if; return n;
end $$;
create function games.audit() returns table (code text, problem text) language sql stable as $$ -- empty when everything adds up
  select p.code, 'purse ' || p.scrap || ', ledger ' || coalesce(l.n, 0) from games.players p left join lateral (select sum(amount) n from games.ledger where player = p.id) l on true where p.scrap <> coalesce(l.n, 0)
  union all select p.code, t.item || ' level ' || t.lv || ' does not exist' from games.things t join games.players p on p.id = t.player join games.items i on i.key = t.item where t.lv > jsonb_array_length(i.prices) $$;
create function games.report() returns jsonb language sql stable as $$
  select jsonb_build_object('players', (select count(*) from games.players where deleted_at is null), 'played_today', (select count(*) from games.players where seen_at > now() - interval '1 day'), 'scrap', (select sum(scrap) from games.players where deleted_at is null), 'size', pg_size_pretty(pg_database_size(current_database())),
    'incidents_today', (select coalesce(jsonb_object_agg(what, n), '{}') from (select what, count(*) n from games.incidents where at > now() - interval '1 day' group by what) q), 'does_not_add_up', (select count(*) from games.audit())) $$;
create function games.admin_adjust(player_id text, amount bigint, why text) returns bigint language plpgsql as $$
declare p games.players; begin select * into strict p from games.players where code = player_id for update; amount := greatest(amount, -p.scrap); update games.players set version = version + 1 where id = p.id; return games.book(p.id, null, 'adjust', 'adjust:' || gen_random_uuid(), why, amount); end $$;
create function games.admin_new_code(player_id text) returns text language plpgsql as $$ -- for somebody who lost both the password and the code: hand them this one
declare c text := ''; a text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; b bytea := extensions.gen_random_bytes(20); p uuid;
begin for i in 0..19 loop c := c || substr(a, get_byte(b, i) % 32 + 1, 1); end loop; update games.players set recovery = extensions.digest(c, 'sha256') where code = player_id returning id into strict p; perform games.incident(p, null, 'new_code_by_admin'); return regexp_replace(c, '(.{4})(?=.)', '\1-', 'g'); end $$;
create function games.admin_restore(player_id text, of_day date) returns jsonb language plpgsql as $$ -- the account as it was before the first change of that day
declare p games.players; d jsonb;
begin
  select * into strict p from games.players where code = player_id for update; select data into strict d from games.snapshots where player = p.id and day = of_day;
  delete from games.things where player = p.id; insert into games.things select (jsonb_populate_record(null::games.things, e || jsonb_build_object('player', p.id))).* from jsonb_array_elements(d -> 'things') e;
  delete from games.km where player = p.id; insert into games.km select (jsonb_populate_record(null::games.km, e || jsonb_build_object('player', p.id))).* from jsonb_array_elements(d -> 'km') e;
  delete from games.stats where player = p.id; insert into games.stats select (jsonb_populate_record(null::games.stats, e || jsonb_build_object('player', p.id))).* from jsonb_array_elements(d -> 'stats') e;
  update games.players set version = version + 1 where id = p.id; perform games.book(p.id, null, 'adjust', 'restore:' || of_day || ':' || p.version, 'back to ' || of_day, (d ->> 'scrap')::bigint - p.scrap); return games.state(p.id, null);
end $$;

/* ================= the only door ================= */
create function public.games_api(action text, args jsonb) returns jsonb language plpgsql security definer as $$
declare s games.sessions;
begin
  case action when 'health' then return games.api_health(); when 'catalog' then return coalesce(games.api_catalog(args), games.no(404, 'no_such_game')); when 'register' then return games.api_register(args); when 'login' then return games.api_login(args); when 'recover' then return games.api_recover(args); when 'redeem' then return games.api_redeem(args); else null; end case;
  select * into s from games.sessions where token = decode(args ->> 'token', 'hex') and ended_at is null and expires_at > now(); if not found then return games.no(401, 'signed_out'); end if;
  if not games.pass('all:' || s.player, 150, 60) then return games.no(429, 'too_many', '{"wait": 30}'); end if;
  if s.seen_at < now() - interval '10 minutes' then update games.sessions set seen_at = now(), expires_at = now() + interval '180 days' where id = s.id; if random() < .02 then perform games.sweep(); end if; end if;
  return case action when 'sync' then games.api_sync(s, args) when 'link' then games.api_link(s, args) when 'me' then games.api_me(s, args) when 'history' then games.api_history(s, args) when 'save_put' then games.api_save_put(s, args) when 'save_get' then games.api_save_get(s, args) when 'garage' then games.api_garage(s, args)
    when 'ticket' then games.api_ticket(s, args) when 'sail' then games.api_sail(s, args) when 'land' then games.api_land(s, args) when 'logout' then games.api_logout(s, args) when 'sessions' then games.api_sessions(s, args) when 'password' then games.api_password(s, args) when 'recovery' then games.api_recovery(s, args) when 'profile' then games.api_profile(s, args) when 'delete' then games.api_delete(s, args) else games.no(404, 'no_such_action') end;
end $$;

do $$ declare f record; begin -- no function trusts names it was not told in full, and nobody but the Edge Function gets in
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'games'::regnamespace loop execute format('alter function %s set search_path = %L', f.sig, ''); execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig); end loop;
end $$;
alter function public.games_api(text, jsonb) set search_path = '';
revoke all on function public.games_api(text, jsonb) from public, anon, authenticated;
grant execute on function public.games_api(text, jsonb) to service_role;
