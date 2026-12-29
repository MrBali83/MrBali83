# DriverLand: ownership and origin

| | |
|---|---|
| Project | DriverLand (called DriverBro until 28 December 2026) |
| Made for and published by | MrBali83, https://www.mrbali83.eu |
| App package | eu.mrbali83.driverbro |
| Rights | © 2026 mrbali83.eu. All rights reserved, except the parts of others listed below |
| Signing certificate, SHA-256 | 10d3b37777d12006ef380b8c8bc36fc3d19be7032edf9a29ca84a1b6816f4bd2 |

This file and the release list are technical evidence of how the game was made. They support a claim, but they are not a legal decision about who owns it. For that, ask a lawyer.

## How the game was made
MrBali83 gave the idea, the rules, the notes, the car choice, the feedback and the decisions. The code and the 3D models were written with Claude, an AI by Anthropic, on those instructions. The commits in git say so. How far copyright covers work made with AI differs from country to country.

## What can be checked
- **Releases:** `docs/RELEASES.md` and `docs/releases.json` list every signed release with its date, commit and SHA-256. `node tools/releases.mjs <folder with the APKs>` writes them again and stops if an APK differs from what was written down before.
- **Build number:** since 5.24 each build has one, such as DL-80-..., made from the content of the game page. The same source and tools give the same number. It stands in Settings, in the page and in the app's metadata, together with the author.
- **Signature:** all releases are signed with one private key. Only its holder can publish an update that phones accept. The key is not in this repository. Keep a copy of it in a safe place.
- **History:** git holds every step since 22 December 2026. What changed for players is in `src/changes.js`.

## Made for this game
- Engine (`src/engine`): vehicle physics, ground and sea, weather and sky, sound synthesis, damage, lights, crane, air brakes, nitro, rooms for friends
- Cars, trucks, interiors, towns, airport, animals and people: built in code (`src/`)
- Rules, garage, workshop, licence card, screens and texts
- Tests (`test/`)
- The MrBali83 logo (`src/art/mrbali83.webp`), supplied by MrBali83

## Parts of others
| Part | From | Terms |
|---|---|---|
| three.js | three.js authors | MIT |
| Saira Condensed font | Saira project authors | SIL Open Font Licence |
| Rain recording | ezwa, pdsounds.org, through Wikimedia Commons | public domain |
| Engine start recording | stephan, pdsounds.org, through Wikimedia Commons | public domain |
| Car measurements for imports | Transport Canada | Open Government Licence, Canada |
| Live weather | Open-Meteo.com | CC BY 4.0 |

Car names and brands belong to their makers. The cars are drawn after real ones, with no permission or endorsement from the makers. Recordings and photos sent as references were only measured or looked at. They are not in the game.

## Milestones
| Version | Step |
|---|---|
| 1.0 | first playable game, one finger |
| 1.4 | damage and repairs |
| 2.0 | driving with friends |
| 3.0 | own engine folder, gas stations |
| 4.7 | workshop |
| 5.0 | 8x8 trucks, air brakes, mobile home |
| 5.14 to 5.18 | graphics upgrade |
| 5.22 | nitro, name DriverLand (5.22.1) |
| 5.23 | garage of five, showroom, scrapping |
| 5.24 | driver licence, build numbers, this file |
| 5.25 | airport transfers |
| 5.26 | traffic lights |
| 5.27 | passengers in the car, hotel transfers, shared rides |
| 5.28 | car deliveries with the crane truck, view distance |
| 5.29 | a new quarter with hotel, car dealer, clinic, offices, flats and park in every town |
| 5.30 | MrBali83 logo on the doors, computed crash sounds |
| 5.31 | a small workshop crane that brings the parts and fits them |
| 5.32 | emergency trips to the clinic |
| 5.33 | common lobby for the three games, own photo on the driver licence |
| 5.34 | trips pay Scrap Metal, fuel prices, limp mode, paid tow truck |
| 5.35 | Trips come on a small flip phone on the right side |
| 5.36 | Mercedes Sprinter in the showroom, one account for the games, smaller phone |
| 5.37 | Garage with 5 to 10 places, exchange of cars, showroom and garage apart |
| 5.38 | The garage as an aircraft hangar at the airport with all own cars in it |
| 5.39 | 228 logos and country flags for the doors, with a search |
| 5.40 | Garage and workshop at the airport to drive into, with own cars inside and a road to both |
| 5.41 | Low and high beam, emergency vehicles, smoother crashes |
| 5.42 | Way to any place, train station, business and rental trips, difficulty |
| 5.43 | Used cars with a price, car showroom in every town, parking places that stay |
| 5.44 | International harbour with two car ferries: drive on board and sail to ZombieLand |
| 5.45 | The car travels along on the ship and comes back, right colours in the halls at night |
| 5.47 | Traffic with real wheels, springs, junctions and different drivers, people who cross and react, navigation button |
| 5.48 | Showroom as an exhibition hall in the style of the garage, ordering in the hall |
| 5.49 | Tidy settings in groups, parked cars, industrial area, extras rest sooner |
| 5.50 | Mountain with a winding road, viewpoints and a wide view over the towns and the harbour |
| 5.51 | The second ship opens ScrapLand, a link that opens the showroom at one car |
| 5.52 | Ten more rims, rim colours, three kinds of tyres with their own grip |
