# What was tested, and what is still open

As of 29 December 2026. **The server is live since 28 December.** The tests below ran on a copy of it on one computer (PostgreSQL 17, PostgREST, the real Edge Function in Deno), with the real source of all three games in a browser, and the last two again on the live server. DriverLand and ZombieLand have the account since the first day, DriverLand from 5.36.0 and ZombieLand from 0.62.1, and on the same day a real phone and a real tablet signed in with both. The scrap of the two games was added up, the better of the two ZombieLand saves counted, all equipment came along and nothing was refused.

## Results

| Test | Result | |
|---|---|---|
| `test/server.test.mjs` | 41 of 41 | the server alone: accounts, limits, prices, duplicates, cheating, hostile requests, cars that travel by ship, which cars the other games may see, and what ScrapLand pays |
| `test/sdk.test.mjs` | 33 of 33 | `account.js` with small model games: two devices, lost answers, no internet, a server that is closed, old and damaged copies of a save, a device with an older version of a game, two devices that come to rest, a third game on the same phone, a ship with a lost answer, a dead line, a guest, another player or a car that came a moment ago, the cars of DriverLand on a device without it, and 200 random events over a terrible connection |
| `test/sheet.test.mjs` | 7 of 7 | the account's screen on a phone-sized page, also scrolled and pulled down with a finger, and in ScrapLand |
| `test/guide.test.mjs` | 3 of 3 | the example of the guide for ScrapLand, word for word, and the API description against the server |
| `test/driverland.test.mjs` | 14 of 14 | the real DriverLand 5.51.0 on two pretend phones |
| `test/zombieland.test.mjs` | 19 of 19 | the real ZombieLand 0.68.0 on two pretend phones, also with its workshop crane, flags, door logos, fuel for scrap and the rocket launcher |
| `test/showroom.test.mjs` | 6 of 6 | the same DriverLand and its Sprinter for 3,000 scrap: ordered, taken back, delivered and scrapped on two phones |
| `test/garage.test.mjs` | 8 of 8 | its garage places for 10,000 scrap each and one car exchanged for another, with two phones, also without internet; the open hangar follows the other phone; the look of a car comes along whole, also fields this version does not know |
| `test/used.test.mjs` | 7 of 7 | used cars of the showroom on two phones: ordered, cancelled, scrapped, bought again, also without internet, with an older version and as a guest. First run with DriverLand 5.43.0, the first that sells them |
| `test/ship.test.mjs` | 10 of 10 | DriverLand and ZombieLand on one phone, with the buttons a player taps: a car goes to ZombieLand by ship and home again, in the middle of a run, without internet, with 4.5 and 9 seconds for every answer, as a guest, with an imported car, with one that has no place there and with one that is scrapped on the way |
| `test/cars.test.mjs` | 7 of 7 | DriverLand and ZombieLand on a phone and ZombieLand alone on a tablet: ordered, delivered, painted and scrapped cars are known there, the list of cars says the same on both, also after a restart without internet, with another player in DriverLand and with half a save |
| `test/both.test.mjs` | 9 of 9 | DriverLand and ZombieLand on one phone, and a second phone |
| `test/scrapland.test.mjs` | 12 of 12 | the real ScrapLand 0.2.0 next to both other games on one phone, and alone on a tablet, and the same with the three pages out of the released apps: old scrap of a guest, one tap to sign in, a battle that pays into all three games, no internet, kilometres, garage, nitro and flag on the tablet, the ship there and home with the buttons a player taps, signing out |
| `test/friends.test.mjs` | 6 of 6 | two players with an account and a guest in one battle of ScrapLand 0.2.0, without a direct link between the phones: everybody is paid once for what he did himself, also while another phone keeps the points |
| ScrapLand's own `test/account.mjs` | 8 of 8 | ScrapLand alone: a guest, a new account, a whole battle, two phones, a restart without internet, a backup, starting over |
| `test/rich.test.mjs` | 3 of 3 | two full saves from before the account come together: the scrap of both games is added up and every part is kept, whichever game signs in first |
| `test/live.mjs` | 17 of 17 steps **on the live server** | accounts, old saves, duplicates, two devices, limits, the ship, the cars, ScrapLand, what is closed to strangers. Half of the calls took under 0.21 s, the slowest 0.66 s, and right after a pause about twice as long |
| `test/live-games.mjs` | 14 of 14 steps **on the live server** | all three real games on one phone and ZombieLand on a tablet, with a used car, a battle and both journeys by ship as a player makes them, with one test account, which is deleted again |

ZombieLand's own tests on the version with the account: on 0.57.0 flags, hoist, keep, garage and moves, before that on 0.55.0 also unlocks, over, nitro, arms, perks, vehicles, waves, sync, bullets, start, friends, friendboss and coop, no failure. ZombieLand's own full test run was made again on the released 0.62.1. DriverLand's own tests belong to its releases and were not repeated here.

Both apps were packed separately from these versions, each with its own package name (`eu.mrbali83.driverbro`, `eu.mrbali83.zombiedrive`), signed with a throwaway key and checked. The page inside is the tested one, and there is no secret key in either.

## What the brief asked to verify

| | |
|---|---|
| Same account in all games | yes, also with one tap from one to the other |
| Scrap is in step | yes, at once on the same phone, otherwise with the next exchange |
| No transaction twice | yes: the same request twice, a lost answer, an old copy of the save, two devices at the same moment |
| Kilometres are in step | yes, none counts twice, also where both games already shared them on the phone |
| Things move correctly | yes for nitro, the only thing all of them support. Weapons and armour follow the account on every device with ZombieLand |
| Each game's progress is its own | yes |
| Play without internet harms nothing | yes |
| Old saves survive | yes, with saves from before the account |
| Each app builds by itself | yes, and both are released |

## Open

1. **More real devices.** The tests use a browser that pretends to be a phone. So far two real players use it on four devices, and all of their first 18 journeys by ship arrived.
2. **DriverLand has no weapons and no armour.** ZombieLand's can be used there once DriverLand supports them. The system needs one line per thing for that.
3. **ScrapLand on a real phone.** It is in the store since 29 December 2026. Version 0.2.0, the first with battles between friends, was tested exactly as released, next to DriverLand 5.51.0, which opened the ship to it, and ZombieLand 0.68.0.
4. **A new password works by recovery code, not by email.** An email needs a mail service.
5. **No copy of the database outside of it**, because the free plan makes none. Every account keeps its own state of the last two weeks inside.
6. **The free plan's limits**: 500,000 calls and 2 million messages for playing with friends a month, and a pause after a week in which nobody plays. If it is ever closed, the games go on and send everything later.

## Known and accepted

- At the very first sign-in the better device counts, not the sum of two, because one save may be a copy of the other.
- If two devices play the same game without internet at the same time, scrap, kilometres and kills add up. The driver licence, the airport transfers and the highest level come from the better device.
- Starting over while signed in keeps scrap, kilometres, kills and equipment, because they belong to the account.
- Ten wrong passwords close a name for about a minute each time, also for its owner. Devices that are signed in notice nothing.
- A new reward or price in a game has to be in the catalogue before the game's release. Until then such rewards pay little, and a changed price is refused and paid back.
