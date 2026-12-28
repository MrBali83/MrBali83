# What was tested, and what is still open

As of 28 December 2026. **The server is live since that day.** The tests below ran on a copy of it on one computer (PostgreSQL 17, PostgREST, the real Edge Function in Deno), with the real source of both games in a browser, and the last two again on the live server. **Nothing was tried on a real phone yet**: the games get the account with their next releases.

## Results

| Test | Result | |
|---|---|---|
| `test/server.test.mjs` | 33 of 33 | the server alone: accounts, limits, prices, duplicates, cheating, hostile requests |
| `test/sdk.test.mjs` | 23 of 23 | `account.js` with small model games: two devices, lost answers, no internet, a server that is closed, old and damaged copies of a save, and 200 random events over a terrible connection |
| `test/sheet.test.mjs` | 5 of 5 | the account's screen on a phone-sized page |
| `test/guide.test.mjs` | 3 of 3 | the example of the guide for ScrapLand, word for word, and the API description against the server |
| `test/driverland.test.mjs` | 13 of 13 | the real DriverLand 5.35.0 on two pretend phones |
| `test/zombieland.test.mjs` | 19 of 19 | the real ZombieLand 0.61.0 on two pretend phones, also with its workshop crane, flags, door logos, fuel for scrap, and the rocket launcher that is still to come |
| `test/showroom.test.mjs` | 6 of 6 | the same DriverLand with a car in the showroom that costs 3,000, as it comes in 5.36: ordered, taken back, delivered and scrapped on two phones |
| `test/both.test.mjs` | 9 of 9 | both games on one phone, and a second phone |
| `test/live.mjs` | 14 of 14 steps **on the live server** | accounts, old saves, duplicates, two devices, limits, what is closed to strangers. Half of the calls took under 0.25 s, the slowest 0.56 s, and right after a pause about twice as long |
| `test/live-games.mjs` | 8 of 8 steps **on the live server** | both real games on one phone and ZombieLand on a tablet with one test account, which is deleted again |

ZombieLand's own tests on the version with the account: on 0.57.0 flags, hoist, keep, garage and moves, before that on 0.55.0 also unlocks, over, nitro, arms, perks, vehicles, waves, sync, bullets, start, friends, friendboss and coop, no failure. DriverLand's own tests on the version with the account are still to be run by its thread, with the release that has it.

Both apps were packed separately from these versions, each with its own package name (`eu.mrbali83.driverbro`, `eu.mrbali83.zombiedrive`), signed with a throwaway key and checked. The page inside is the tested one, and there is no secret key in either.

## What the brief asked to verify

| | |
|---|---|
| Same account in both games | yes, also with one tap from one to the other |
| Scrap is in step | yes, at once on the same phone, otherwise with the next exchange |
| No transaction twice | yes: the same request twice, a lost answer, an old copy of the save, two devices at the same moment |
| Kilometres are in step | yes, none counts twice, also where both games already shared them on the phone |
| Things move correctly | yes for nitro, the only thing both games support. Weapons and armour follow the account on every device with ZombieLand |
| Each game's progress is its own | yes |
| Play without internet harms nothing | yes |
| Old saves survive | yes, with saves from before the account |
| Each app builds by itself | yes. Not run on a real device |

## Open

1. **A real phone.** The account was tried in a browser that pretends to be one. The first release of each game with it shows the rest.
2. **DriverLand has no weapons and no armour.** ZombieLand's can be used there once DriverLand supports them. The system needs one line per thing for that.
3. **ScrapLand does not exist.** The guide, the test server and its place in the catalogue are ready.
4. **A new password works by recovery code, not by email.** An email needs a mail service.
5. **No copy of the database outside of it**, because the free plan makes none. Every account keeps its own state of the last two weeks inside.
6. **The free plan's limits**: 500,000 calls and 2 million messages for playing with friends a month, and a pause after a week in which nobody plays. If it is ever closed, the games go on and send everything later.

## Known and accepted

- At the very first sign-in the better device counts, not the sum of two, because one save may be a copy of the other.
- If two devices play the same game without internet at the same time, scrap, kilometres and kills add up. The driver licence, the airport transfers and the highest level come from the better device.
- Starting over while signed in keeps scrap, kilometres, kills and equipment, because they belong to the account.
- Ten wrong passwords close a name for about a minute each time, also for its owner. Devices that are signed in notice nothing.
- A new reward or price in a game has to be in the catalogue before the game's release. Until then such rewards pay little, and a changed price is refused and paid back.
