# How the shared account works

Three games, three apps, one account behind them. No game needs another one, none needs an account, and none needs the internet to be played.

## The parts

```mermaid
flowchart TB
  subgraph phone[Phone or tablet]
    DL["DriverLand (own app, own save)"] --- C1[account.js + sheet.js + cloud.js]
    ZL["ZombieLand (own app, own save)"] --- C2[account.js + sheet.js + cloud.js]
    SL["ScrapLand (own app, own save)"] --- C3[account.js + sheet.js + cloud.js]
    C1 <-. "one tap to sign in, only between our own apps" .-> C2
    C1 -. "the same" .-> C3
  end
  C1 & C2 & C3 -- "HTTPS, own token" --> F
  subgraph supabase[Supabase, free plan]
    F["Edge Function games: addresses, sizes, tokens, error messages"] -- "secret key, never in an app" --> A["games_api(): the only way in"]
    A --> M1[accounts and sessions]
    A --> M2[scrap and history]
    A --> M3[things]
    A --> M4[kilometres, statistics, achievements]
    A --> M5[each game's progress]
    CAT[catalogue: games, prices, limits] --> A
  end
```

| Folder | |
|---|---|
| `server/schema.sql` | the database and all rules |
| `server/catalogue.sql` | what games sell and pay. Only data, can be run again after every change |
| `server/functions/games/` | the door: REST addresses, sizes, error messages |
| `sdk/account.js`, `sdk/sheet.js` | the same in every game: exchange, offline, conflicts, and the account's screen |
| `games/<game>/` | what differs: `cloud.js` knows the game's save, `edits.mjs` puts it into the game's source |
| `test/` | all tests, and a complete copy of the server for this computer |
| `docs/` | [the API](API.md), [how to connect a game](INTEGRATION.md), [tests and open points](TESTS.md) |

## Four ideas that hold it together

1. **A game reports what happened, the server decides what it pays.** "14 zombies", never "give me 14 scrap".
2. **Reports are running totals.** Every installed game has a book that only grows. Sent twice, lost on the way, or copied by somebody: the difference to what is settled is zero, so nothing is paid twice. Purchases carry a UUID made at the moment of buying.
3. **One lock per player.** Whoever changes an account locks its row first. Two devices that spend the same scrap at the same moment come one after the other, and the second is told that it is gone.
4. **The history is only written to.** The purse always equals the sum of its history. `games.audit()` lists every account where it does not.

## The database

Everything is in the schema `games`, which the public API does not show.

```mermaid
erDiagram
  players ||--o{ sessions : "signed in on"
  players ||--o{ books : "one per installed game"
  books ||--o{ counts : "settled totals"
  players ||--o{ ledger : "every change of scrap"
  players ||--o{ things : owns
  players ||--o{ km : "by game and car"
  players ||--o{ stats : "by game"
  players ||--o{ reached : achievements
  players ||--o{ saves : "progress by game"
  players ||--o{ snapshots : "one a day"
  players ||--o| journeys : "one at a time"
  players ||--o{ imports : "what old saves brought"
  items ||--o{ things : is
  items ||--o{ item_games : "works in"
  games ||--o{ item_games : supports
  games ||--o{ rules : "may report"
```

| Table | Holds |
|---|---|
| `games`, `rules`, `items`, `item_games`, `goals` | the catalogue: games, what a report pays and how much is possible, things with their prices, where each thing works, achievements |
| `players` | player ID (`MB-XXXX-XXXX`), name, picture, bcrypt of the password, SHA-256 of the recovery code, scrap, version |
| `sessions`, `tickets` | SHA-256 of each token, device, last use. One-time tickets for the other game on the same phone |
| `journeys` | the car that is on its way to another game: SHA-256 of the ticket, from where, to where, which car, until when. One for a player |
| `books`, `counts`, `budgets` | running totals that are settled, and how much more is believed right now |
| `imports` | the most that old saves have brought so far, so that a second one adds nothing |
| `km`, `stats`, `reached` | metres by game and car, statistics by game, achievements |
| `things` | one row is one thing in exactly one place: a car, the store, or the whole account |
| `ledger` | every change of scrap: when, which game, why, how much, the balance after it. Changing or deleting is refused |
| `saves` | each game's own progress: the last three, and the last of each day for a week. Only that game reads it. From DriverLand's the cars go to every game |
| `snapshots` | the account before the first change of a day, two weeks back |
| `incidents`, `gates` | what looked wrong, for 90 days, and how often something may be tried |

## What is shared, and what stays with the game

Shared: scrap, kilometres, statistics, achievements and things. Weapons, armour and equipment keep their level and stay on the car they are on. A game sees only things that have a line in `item_games`. Today **nitro** works in all three games; DriverLand has no weapons and no armour, so ZombieLand's stay in ZombieLand until DriverLand supports them. One line per thing switches them on.

Not shared: levels, runs, records, colours, garages, settings. Every game keeps its own save. A copy of it goes along in small pieces with the time each piece last changed, so a new paint on the phone and a new level on the tablet both survive.

## By ship from game to game

DriverLand's harbour gets a ship to each of the other games. When it leaves, the game asks the server for a ticket and puts it into its own save. The other game opens, finds the ticket there, and asks the server with its own sign-in who came and with which car. Android only lets our own apps read each other's save, and a ticket is worth nothing without a sign-in to the same account.

A car never leaves its garage in DriverLand, so it can neither be doubled nor get lost. The server knows three things apart: which cars stand in the garage DriverLand saved last, which of them the other game has room for (`cars` in the table `games`), and what they are called there. DriverLand's Sprinter is ZombieLand's van, open cars stay at home, and an imported car goes by its shape. A car that only ZombieLand has opened does not become one of DriverLand's on the way back.

Paint and rims travel in the ticket, equipment and kilometres are in the account anyway. Without internet the ship leaves too, only without a car.

DriverLand's installed app cannot read ScrapLand's save. When it comes to the front it asks the server without a ticket, and the server names only a ship of the same player that left on this same device.

## Without internet

Everything goes on as always and is written down on the phone first. Later it is sent, and sent again until an answer comes. The number on the screen is always the server's scrap, plus what was earned since, minus what was spent since. If two devices spent the same scrap without internet, the later purchase is taken back with a message, and never in the middle of a run. The account's screen says when it was last in step and how much waits.

## Security

| Danger | What stands against it |
|---|---|
| Invented scrap | Fixed prices per event, a limit per minute and per long absence for every kind, and one for everything a game pays together: 1,000 a minute and 200,000 a day in DriverLand, 150 and 60,000 in ZombieLand. What is too much waits, and is noted |
| The same reward twice | Running totals and UUIDs. Unique keys in the history |
| A changed save | The number on the phone is never sent as a balance, only shown |
| Invented kilometres | At most what a car can drive in the time that passed |
| Doubled things | One row, one place. Moving needs the thing to be there |
| Requests recorded and sent again | They settle to zero |
| Two devices at the same moment | One lock per player |
| A car taken along that is not one's own, or a ticket used twice | The server looks into the garage, at the start and on arrival. A ticket is good for one player, one game, one device and 30 minutes, and writes nothing into any garage |
| Guessing passwords | bcrypt, ten tries for a name, then one a minute. 30 sign-ins for an internet address, then 3 a minute |
| Stolen token | Kept apart from the save and out of every backup file. Ends after 180 days without use, or at once from another device |
| Reading other accounts | Every call finds the player by the token alone. No call takes a player ID |
| Keys in the app | There are none. Not even the public one is needed |
| Straight into the database | The schema is hidden, all rights are taken away, row security is on without any rule. Only the Edge Function may call the one function |

What this cannot do: tell a very patient cheat, who stays below every limit, from a very good player. It cannot check either what happened before an account existed. An old save therefore counts once, within limits that come from its own numbers, and is written down as imported.

Stored about a person: the name they choose, a picture number, the name of the device model, and what they did in the games. No email, no address, no advertising ID. Internet addresses are only kept as an unreadable value for the limits, for about two days. Deleting the account removes everything but nameless rows of the history.

## Old players

Nothing happens to a save until its owner signs in. Then:

1. The whole save as it was before is kept on the phone, apart from the new one. Signing out brings exactly that one back, signing in again continues with the account's.
2. The save is linked once. Scrap, kilometres, statistics and things count up to the limits; everything else moves along untouched, also things the server does not know.
3. With a second device the better one counts, for scrap, for every car, for every statistic. The numbers of two old saves are not added up, because one may be a copy of the other.
4. The server raises kilometres and counters on a phone and never lowers them. Scrap goes down only when another device has spent it, or when a purchase was refused and the thing goes back with it.

Backup files from any version still open. One that belongs to an account brings back progress, but not scrap that was spent since then.

## Running it

**Put live**: run `server/schema.sql`, then `server/catalogue.sql`, then publish the function `games` with "verify JWT" off, because players have our own tokens. All in one transaction, next to other tables, touching none of them. Done on 28 December 2026, with a comparison of the live database and the tested one.

**Check the live server** after a change: `node test/live.mjs`, and `node test/live-games.mjs` with both built games. Each makes one account and deletes it again.

**A function that changes**: `create or replace function …`, and after it `alter function … set search_path = ''`, because replacing drops that setting. Tried first on the test server, then compared with the live one.

**A new thing, price or reward in a game**: one line in `server/catalogue.sql`, run it again, before the game's release. What players bought before the line existed is given to them then.

**Look after it**, in the SQL editor:

| | |
|---|---|
| `select games.report();` | players, scrap, size, what looked wrong today, accounts that do not add up |
| `select * from games.audit();` | empty when everything adds up |
| `select * from games.incidents order by id desc limit 50;` | what looked wrong |
| `select games.admin_new_code('MB-…');` | for somebody who lost password and code |
| `select games.admin_adjust('MB-…', 500, 'why');` | gives or takes scrap, with a line in the history |
| `select games.admin_restore('MB-…', '2026-12-28');` | the account as it was before that day's first change |

**Backups**: the history, a snapshot of every changed account for each of the last 14 days, and the last saves of every game are in the same database. Supabase's free plan makes no backups of its own. If the database were lost, every phone still has its complete save, and a new account takes it over. A copy outside of it does not exist yet; `supabase db dump --data-only --schema games` would make one, which has not been tried.

**Limits of the free plan**: 500 MB of database, 5 GB of traffic a month, 500,000 calls of the function a month. By its own clock a game makes about 30 calls in an hour of play (worked out, not measured), so that is room for some 500 people who play an hour every day. A project nobody uses for a week is paused and has to be woken by hand; the games go on without it.
