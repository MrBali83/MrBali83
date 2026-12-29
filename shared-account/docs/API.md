# The API of the shared account

One address for all games: `https://<project>.supabase.co/functions/v1/games/v1`. Everything is JSON. A game never talks to the database, and no app holds a secret key.

**Signing in** gives a token of 43 characters. Send it with every call as `Authorization: Bearer <token>`. It holds for 180 days after its last use, belongs to one game on one device, and can be ended from any other device. Calls marked "open" need no token.

**Errors** always look like this. `message` can be shown to the player, `error` is for the game:

```json
{ "error": "name_taken", "message": "Somebody already has this name." }
```

| Status | `error` | What the game does |
|---|---|---|
| 400 | `bad_request`, `bad_name`, `weak_password`, `bad_save` | show the message, do not repeat |
| 401 | `signed_out` | keep everything, ask the player to sign in again |
| 401 | `wrong_login`, `wrong_password`, `wrong_code`, `ticket_used` | show the message |
| 403 | `game_not_open` | the game's status is still `planned` in the catalogue |
| 403, 409, 410 | `other_player`, `other_game`, `landed`, `too_late` | this ticket is no good here, forget it |
| 404 | `not_found`, `no_save`, `no_such_game`, `no_such_session`, `no_journey` | nothing there |
| 409 | `name_taken` | another name |
| 409 | `unknown_book`, `book_taken` | link with a new book |
| 409 | `newer_save` | fetch the newer save, merge, send again with its `rev` |
| 429 | `too_many` | wait `wait` seconds (also in the `Retry-After` header) |
| 500, 503 | `server` | keep everything and try later |

## Accounts and sessions

| Call | Body | Answer |
|---|---|---|
| `POST /accounts` open | `name`, `password`, `avatar` 0 to 99, `game`, `device` | 201, a state with `token` and `recovery` |
| `POST /sessions` open | `name`, `password`, `game`, `device` | a state with `token` |
| `POST /sessions/recover` open | `name`, `code`, `password` (the new one), `game`, `device` | a state with `token` and a new `recovery`. Every other device is signed out |
| `POST /sessions/ticket` | `{}` | `ticket`, `expires`: lets each of our other games on the same phone sign in once, for 7 days |
| `POST /sessions/redeem` open | `ticket`, `game`, `device` | a state with `token` |
| `GET /sessions` | | `sessions`: `id`, `game`, `device`, `since`, `seen`, `this` |
| `DELETE /sessions/this`, `/all`, `/<id>` | | signs out this game, everything, or one device |
| `GET /me` | | the whole overview, see below |
| `PATCH /me` | `name`, `avatar` | a state |
| `PUT /me/password` | `password`, `next` | every other device is signed out |
| `POST /me/recovery` | `password` | `recovery`: a new code, the old one stops working |
| `POST /me/delete` | `password` | the account is gone |
| `GET /me/history?limit=30&before=<id>` | | `history`: every change of the scrap, the newest first |

Names have 3 to 16 letters or numbers; capitals, spaces and dots make no difference when somebody signs in. There is no email behind an account: the recovery code is the only way back after a lost password, and it is shown once.

## The cars

| Call | Body | Answer |
|---|---|---|
| `GET /garage` | | `rev`, `at` and `d`: the cars that DriverLand saved last, for every other game |

All cars of a player stand in DriverLand's garage. `d` has them in pieces, each as `[when it last changed, what it is now]`, with `null` for what is gone: `"gar:leon": [1798432363135, 1]` stands in the garage, `"order:bmw"` is ordered (`from`, `to`), `"look:leon"` is its paint, wheels and tuning, and `"own1"` an imported car with everything about it. The state below says with `garage` which `rev` is the newest, so a game asks only when that number has grown. Without a garage the answer is `{ "rev": 0, "d": {} }`.

## By ship to another game

| Call | Body | Answer |
|---|---|---|
| `POST /journeys` | `to` (the other game), `car` (its name in the account, or none), `load` (what the other game may want to know about it, at most 4,000 characters) | `ticket`, `until`, and `car`: what it is called over there, or `why` it stays at home: `not_yours`, `no_place`. The server looks into the newest save, so a car that came a moment ago needs `PUT /save` first |
| `POST /journeys/land` | `ticket`, or nothing: is somebody on the way to this game, from another one on this same device? | `from`, `load`, and `car` or `why` |

The car stays in its garage in DriverLand and nothing is written into the other game: a journey only says which of the player's cars comes along. `not_yours` means that it does not stand in the garage DriverLand saved last, `no_place` that the other game has nothing like it. Both are looked at again on arrival.

A ticket holds for 30 minutes and is worth nothing without a sign-in to the same account in the game it was made for. One device can open it. That device may ask again and gets the same answer, because an answer can get lost. A player has one journey at a time: a new one ends the one before.

## The state

Register, sign in, link and sync all answer with the same state:

```json
{ "id": "MB-5XYX-0V99", "name": "Bali", "avatar": 3, "since": "2026-12-28T04:32:43Z", "now": 1798432363135, "v": 3,
  "scrap": 560,
  "km": { "all": 56200, "zombieland": 56200 },
  "cars": { "atlas": 56200 }, "own": { "atlas": 56200 },
  "stats": { "best": 10, "play": 310, "kills": 828, "saved": 43 },
  "things": { "atlas": { "guns": 1, "armour": 2 }, "*": { "diamond": 1 }, "store": [["shock", 1]] },
  "known": ["armour", "guns", "nitro", "..."],
  "goals": 2, "garage": 12,
  "save": { "rev": 4, "at": "2026-12-28T04:30:00Z", "device": "Galaxy S24+" } }
```

`v` grows with every change: an answer with a smaller `v` is an old one. Kilometres are metres: `cars` in all games, `own` in this one. `things` only holds what works in the game that asks, by car, with `*` for the whole account and `store` for what is taken off. `known` lists the things the server looks after; everything else is the game's own business. `goals` is how many achievements are reached, `garage` the number of DriverLand's newest save (see "The cars"; DriverLand itself gets `null`), `now` the server's clock.

## Link: once for every installed game

```http
POST /link
{ "book": "6f9619ff-8b86-4d01-b42d-00cf4fc964ff",
  "claim": { "scrap": 640, "stats": { "kills": 812, "saved": 40, "best": 9 }, "km": { "atlas": 52000 },
             "things": { "atlas": { "armour": 1 }, "store": [["guns", 1]] } } }
```

`book` is a UUID the game makes up. It names the list of running totals that starts here. `claim` is what an old save has from before the account, or `null`. The answer is a state with `brought: { scrap, claimed, kept }`.

A claim never adds up with an earlier one from the same game. For scrap, every car's kilometres, every statistic and every thing the better of both counts, so the same backup on five phones brings nothing five times. Scrap is limited to what the save's own numbers make possible. With `"backup": true` (a save opened while signed in) what was spent since that save does not come back either. The same `book` asked twice gives the same answer.

## Sync: everything that happens in the game

```http
POST /sync
{ "book": "6f9619ff-8b86-4d01-b42d-00cf4fc964ff",
  "n": { "walker": [14, 14], "brute": [2, 16], "saved": [3, 60], "km:atlas": [4200, 0], "play": [310, 0] },
  "top": { "best": 10 },
  "ops": [ { "id": "0a1b2c3d-0000-4000-8000-000000000001", "do": "buy", "item": "armour", "at": "atlas", "lv": 2, "price": 120 },
           { "id": "0a1b2c3d-0000-4000-8000-000000000002", "do": "move", "item": "guns", "lv": 1, "from": "store", "at": "atlas", "price": 50 } ] }
```

The answer is a state, and with it:

```json
{ "n": { "walker": [14, 14], "brute": [2, 16], "saved": [3, 60], "km:atlas": [4200, 0], "play": [310, 0] }, "held": 0,
  "done": ["0a1b2c3d-0000-4000-8000-000000000001", "0a1b2c3d-0000-4000-8000-000000000002"], "no": [],
  "new": [{ "key": "zlevel10", "game": "zombieland", "title": "Level 10" }] }
```

**`n`: running totals, never single rewards.** `[how many, how much scrap]` since the book began. The server compares with what it settled last and pays the difference by its own list. A lost answer, a second try or a copied request therefore pays nothing twice. The scrap in the message only counts for kinds without a fixed price, and there only up to the limit. The answer's `n` says what is settled. If it is less than what was sent, the rest was more than anybody can earn in that time: it stays in the game, `held` says how much scrap it is, and it is believed later. If it is more than the game itself knows, the game runs on an old copy of its save and must link a new book.

**`ops`: purchases, in the order they were made**, each with its own UUID. `buy` (for good, `at` a car; things of the account need no `at`), `spend` (used up at once), `move` (`from` and `at`: a car or `store`), `sell`. The same `id` twice is booked once. What is refused comes back in `no` with a reason:

| `why` | |
|---|---|
| `short` | not enough scrap, usually because another device was faster |
| `owned` | another device has bought it already |
| `price` | the price is not on the list; `price` says the right one |
| `order` | level 3 before level 2 |
| `not_there` | the thing to move or sell is not at that place |
| `not_here` | this thing does not work in this game |
| `bad` | the request itself makes no sense |

An operation in neither list has to wait until the held scrap is believed: send it again later.

**`top`**: records, only better ones count. **`"all": true`**: also answers with every settled total of the book, for the first call after a start.

## The game's own progress

`PUT /save { "base": 3, "data": { ... } }` stores up to 400,000 characters that only this game reads. `base` is the `rev` it was made from; a newer one on the server answers `409 newer_save` and nothing is overwritten. `GET /save` gives `data`, `rev`, `at`, `device` and the list `older`; `GET /save?rev=2` an older one. The last three are kept, and the last of each day for a week.

## Open to everybody

`GET /health` says whether everything runs. `GET /catalog/<game>` lists what a game may report and what it pays (`rules`), what it can sell or use (`items`, with the price of every level and the games where each works) and its achievements (`goals`).

## Limits

For one account 150 calls at once and then 60 a minute, of those 40 exchanges and then 12 a minute, 20 saves and then one a minute, 12 links. For one internet address 30 sign-ins and then 3 a minute, 6 new accounts and then one every 10 minutes. Ten wrong passwords close a name for a minute at a time. One request holds at most 600,000 characters.
