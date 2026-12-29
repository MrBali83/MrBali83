# Connecting a game to the account

This guide says what the developers of a game do so that it shares the account, the scrap, the kilometres and the equipment with our other games. It was written for ScrapLand before that game existed, and ScrapLand was then connected with it. All three games are connected in exactly this way; `games/scrapland/cloud.js` is the shortest living example. The code below uses ScrapLand's name, because the test server knows it, but what it pays, counts and sells is made up.

It takes three things: a few lines in the server's catalogue, two shared files in the game, and one small file that knows the game.

## 1. Try it on a test server first

```sh
sh test/tools.sh        # once: fetches PostgreSQL, PostgREST and Deno into test/.tools, all free
node test/stack.mjs     # a complete copy of the server on this computer, http://127.0.0.1:8787/functions/v1/games/v1
```

Everything can be tried there, nothing of it is live, and it is gone when it stops. A game without a line in the catalogue, or with the status `planned`, gets the answer `game_not_open` (step 5).

## 2. Tell the server about the game

In `server/catalogue.sql`. Without a line there a thing still works, but it stays inside the game and pays little. The names in this example are placeholders.

```sql
-- what the game may report: a fixed price for one of it, how many are believed at once, more per minute, at most after a long time offline
insert into games.rules (game, kind, how, stat, each, most, start, rate, burst, note) values
  ('scrapland', 'km', 'sum', null, 0, 0, 500000, 50000, 30000000, 'metres, by car: km:leon'),
  ('scrapland', 'play', 'sum', 'play', 0, 0, 600, 62, 260000, 'seconds played'),
  ('scrapland', 'example', 'sum', 'examples', 5, 0, 200, 20, 2000, 'something that pays 5 scrap'),
  ('scrapland', 'record', 'max', null, null, 100, 0, 0, 0, 'a record that cannot be above 100')
on conflict do nothing;
-- what it sells: the accepted prices for every level
insert into games.items (key, game, title, kind, per, prices, moves) values ('sample', 'scrapland', 'Example part', 'equipment', 'car', '[[100],[250]]', true) on conflict do nothing;
-- where a thing really works. One line for every thing of the other games that ScrapLand supports, and none before it does
insert into games.item_games (item, game) values ('sample', 'scrapland'), ('nitro', 'scrapland') on conflict do nothing;
```

## 3. Take the shared files into the game

Copy `sdk/account.js` and `sdk/sheet.js` unchanged. They need no other library. Then write the one file that knows the game. This one is complete:

```js
import { Account } from './account.js';

// save: the game's own progress. It needs the fields scrap: 0, acct: null and was: null
export function connect(save, game, options) { // options: only for tests, { home: 'http://127.0.0.1:8787/functions/v1/games/v1' }
  const host = {
    game: 'scrapland', save,
    persist: game.persist,                 // writes the save to the disk, at once
    busy: game.busy,                       // true during a match: then only the scrap changes
    playing: game.playing,                 // true while time counts
    other: game.other,                     // the save of another of our games on this phone, or null: for signing in with one tap
    say: game.say,                         // a short message to the player
    changed: game.changed,                 // something to show has changed
    km: () => save.metres,                 // { leon: 120500 }, driven in this game on this device. Only grows
    top: () => ({ record: save.record }),  // records
    claim: s => ({ scrap: s.scrap || 0, stats: { examples: s.examples || 0 }, km: s.metres || {}, things: {} }), // what a save from before the account brings along
    totals({ km, own, stats }) { save.total = km; save.examples = Math.max(save.examples, stats.examples || 0); }, // the sums of all devices: raise, never lower
    apply(things, known) { save.fitted = things; }, // { leon: { sample: 1 }, '*': {}, store: [] }: what the account owns and what works in this game
    pack: () => ({ stage: save.stage, ...Object.fromEntries(Object.entries(save.paint).map(([car, c]) => ['paint:' + car, c])) }), // the rest of the progress, in pieces
    best: { stage: Math.max },             // where the better one counts and not the newer one. A function of your own gives undefined when neither is better: then the newer one counts
    unpack(p) { for (const k in p) { const [what, car] = k.split(':'); if (what === 'stage') save.stage = p[k] || 1; else if (p[k]) save.paint[car] = p[k]; else delete save.paint[car]; } }, // null: it is gone
    swap(s) { Object.assign(save, game.fresh(), s || {}); }, // another whole save, or a fresh start
  };
  return new Account(host, options);
}
```

In the game:

```js
const account = connect(save, game);
account.earn('example', 5);                                       // instead of save.scrap += 5
if (!account.buy('sample', { lv: 1, at: 'leon', price: 100 })) return; // instead of save.scrap -= 100. false: not enough scrap
account.spend('fuel', 7);                                         // something that is used up at once
account.move('sample', { lv: 1, from: 'leon', at: 'store' });     // taken off. Also between cars
account.replace(() => load(backup), backup);                      // the player opens a backup
account.replace(() => startOver());                               // the player starts from the beginning
backupFile = JSON.stringify(account.bare());                      // the save for a backup, without the account in it
account.start();                                                  // once, when the game is up
```

`save.scrap` stays the number the game shows. It is right with and without an account, with and without internet.

The account's screen: `const sheet = new Sheet(account, { theme: { bg: '#101418', hot: '#e0b020' }, cars: id => nameOf(id) })`, then `sheet.open()` from the game's own button, the player closes it with its cross or by pulling it down, `sheet.label()` for the words on it, `sheet.back()` for the phone's back button and `sheet.refresh()` from `changed`.

Which cars the player owns, how they look, and the imported ones: they all stand in DriverLand.

```js
account.garage; // { 'gar:leon': [time, 1], 'order:bmw': [time, { from, to }], 'look:leon': [time, { ... }], own1: [time, { ... }] }, null for what is gone. null as a whole: a guest, or a player without DriverLand
```

It comes by itself with the next sync after a change and stays for the time without internet. When DriverLand is on the same device its own save can be newer: `garage()` in `games/zombieland/cloud.js` shows how to put both together. Without DriverLand on the device it also puts in the kilometres of the player's other devices, because they open the cars in its showroom. So a list of cars says the same everywhere.

When a ship from DriverLand brings somebody, and when they go home:

```js
const l = await account.landing(); // when the game can take a car in, for example on its first page. null, or once { from: 'driverland', car: 'leon', load: { look: {...} }, why: '' }. car is null when none came along
await account.sail('driverland', 'leon'); // just before DriverLand is opened. { ok, car, why }, within six seconds and without an error in any case. Open DriverLand whatever it says
```

ScrapLand's own cars need no line anywhere. For cars that come by ship, `cars` in its line in `server/catalogue.sql` says which ones it has room for and what they are called there: `'{"leon": "leon", "sprinter": "van", "own": ["estate", "suv"]}'`. Until then the answer is `no_place`, and the player arrives without a car.

## 4. Without these two files

For a game made with another tool the API is enough. These rules keep it safe; `account.js` does the same.

1. Keep in the save: the player ID, a `book` (UUID), for every kind of event the running total `[how many, scrap]`, what of it the server has settled, the list of purchases that are not booked yet, the last `v` and `scrap` of the server.
2. The scrap shown is always the server's scrap, plus what was earned since then, minus what was spent since then.
3. Write to the disk first, then send. A purchase gets its UUID when it is made, never when it is sent.
4. Send totals, not rewards. Whatever happens, send the same again until an answer comes.
5. Take an answer only if its `v` is not older than the last one.
6. When the server knows more of a book than the save does, the save is an old copy: `POST /link` with a new book and go on from there.
7. The token is kept apart from the save, so that no backup holds it. On `signed_out` nothing is deleted.
8. Never change things in the middle of a match. Never send more often than once in five seconds.

## 5. Before it goes live

1. Give the game its line with the status `live` and its Android package at the top of `server/catalogue.sql`, and run that file on the live database. It can be run again at any time.
2. Run all tests: `node --test test/`. Add one like `test/zombieland.test.mjs` for the real game.
3. Check by hand: a guest without internet, one tap after signing in to another game, two devices, a purchase on both without internet, a backup, starting over, signing out.
4. In the same line, `purse_start` and `purse_per` say how much scrap a guest may bring along at the first sign-in: a fixed amount, and so much for each thing the game has counted. With nothing there a guest loses what was earned before the account. `pay` says how much the game can pay in a minute and in a day.
5. A fill-up is known to the server already: `account.spend('fuel', 7)`, up to 35 scrap.
6. When the app can read the saves of several of our games, give all of them with `others()` instead of `other()`: one tap signs in with any of them, and what they earned without internet counts at once. When there is a game whose save the app cannot read, set `blind: true`: then the server is asked who comes by ship. DriverLand does that for ScrapLand.

## What ScrapLand does with it

Same account, same scrap, own app (`eu.mrbali83.scrapland`), own progress. It pays 5 scrap for a car without a make, 20 for a rival, 40 for a flag brought home and 100 for a battle won, and counts all of them. A guest may bring along 500 scrap and what those counters explain. Nothing is sold there. All cars come out of DriverLand's garage, nitro works when DriverLand's workshop has fitted it, and the chosen flag follows the player. Its lines in `server/catalogue.sql` are the example to copy.
