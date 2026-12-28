# What was tested, and what is still open

As of 28 December 2026. Everything here ran on a copy of the server on one computer (PostgreSQL 17, PostgREST, the real Edge Function in Deno), with the real source of both games in a browser. **The live server is not running yet, and nothing was tried on a real phone.**

## Results

| Test | Result | |
|---|---|---|
| `test/server.test.mjs` | 30 of 30 | the server alone: accounts, limits, duplicates, cheating, hostile requests |
| `test/sdk.test.mjs` | 22 of 22 | `account.js` with small model games: two devices, lost answers, no internet, old and damaged copies of a save, and 200 random events over a terrible connection |
| `test/sheet.test.mjs` | 5 of 5 | the account's screen on a phone-sized page |
| `test/guide.test.mjs` | 3 of 3 | the example of the guide for ScrapLand, word for word, and the API description against the server |
| `test/driverland.test.mjs` | 13 of 13 | the real DriverLand 5.26.0 on two pretend phones |
| `test/zombieland.test.mjs` | 17 of 17 | the real ZombieLand 0.56.0 on two pretend phones, also with its workshop crane. The flags and door logos of the coming 0.57 are only imitated so far |
| `test/both.test.mjs` | 9 of 9 | both games on one phone, and a second phone |
| `test/live.mjs` | 14 of 14 steps | the check for the live server, so far against the test server |

ZombieLand's own tests on the version with the account: on 0.56.0 hoist, garage, moves and unlocks, before that on 0.55.0 also keep, over, nitro, arms, perks, vehicles, waves, sync, bullets, start, friends, friendboss and coop, no failure. DriverLand's own tests on the version with the account are still to be run by its thread, with the release that has it.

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

1. **The live server** waits for the owner's decision where it runs. Then: permissions, the real internet address behind the limits, and speed are checked there first.
2. **DriverLand has no weapons and no armour.** ZombieLand's can be used there once DriverLand supports them. The system needs one line per thing for that.
3. **ScrapLand does not exist.** The guide, the test server and its place in the catalogue are ready.
4. **A new password works by recovery code, not by email.** An email needs a mail service.
5. **No copy of the database outside of it**, because the free plan makes none.

## Known and accepted

- At the very first sign-in the better device counts, not the sum of two, because one save may be a copy of the other.
- If two devices play the same game without internet at the same time, scrap, kilometres and kills add up. The driver licence, the airport transfers and the highest level come from the better device.
- Starting over while signed in keeps scrap, kilometres, kills and equipment, because they belong to the account.
- Ten wrong passwords close a name for about a minute each time, also for its owner. Devices that are signed in notice nothing.
- A new reward or price in a game has to be in the catalogue before the game's release. Until then such rewards pay little, and a changed price is refused and paid back.
