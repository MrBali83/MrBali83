# The engine
Everything here is free of DriverBro. A new game imports from `engine/index.js` and brings its own land, cars, rules and screens.
`sample/main.js` is a complete small game built this way (`node build.mjs sample` makes `dist/sample.html`).

| Part | What it gives |
|---|---|
| `ground.js` | endless ground with sea, waves, foam, wet sand, puddles, snow, long shadows. The game describes its land with a `shape`; its optional `mirror` tells `post.js` where wet asphalt reflects |
| `vehicle.js` | rigid-body car on 4 or 6 wheels: tyres, suspension, gears, brakes, damage effects. `pilot` drives to a finger, `manual` takes pedals and a wheel |
| `weather.js`, `sky.js` | rain, snow, fog, storm, sandstorm, live weather, sky dome with clouds, stars and, if wanted, far mountains (`uHills`) |
| `surface.js` | `weathered(material)`: grain, stains, blown sand, dirt at the foot, rock layers, for any plain coloured material |
| `post.js` | glow, contact shadows, reflections, heat haze, motion blur, depth of field. `render(..., { fog })` adds fog with depth and sun rays |
| `sky.js`, `post.js` extras | `U.uRich` = 1: cinematic sky. `post.render(…, { edge, film, dt, ao })`: smoother edges, adapting brightness with a film look, `ao: false` leaves out the contact shadows. `post.size(…, fine)`: four samples per edge |
| `detail.js` | `U.uFine` = 1 switches on fine surface detail in ground, walls, rocks and car bodies; `grained(material)` adds it to leather, plastic and tyres. `U.uBnc`: colour of the light that comes back up from the ground, black = none |
| `mirror.js` | `Mirror`: a true reflection for the sea or wet ground. Call `update` before the picture is drawn; the ground shader does the rest. `U.uCaus` = 1 switches on caustics and finer waves |
| `light.js` | `softShadows(sun, on)`: shadows that soften with distance (call it again whenever the shadow camera changes size); `thin(material)`: leaves and cloth glow when lit from behind; `cloth(material)`: flags that wave |
| `damage.js` | what a crash does: dents, cracked glass, parts and wheels that come off, mechanical faults, doors that swing |
| `dents.js` | `sheet`, `panel`, `wreckable`: turns coloured panels into a car that bends, scratches and can be repaired |
| `steps.js`, `timer.js` | physics in equal steps at any frame rate; time spent per picture |
| `particles.js` | dust, smoke, fire, spray, tyre tracks, oil, loose panels, glass, wood |
| `sound.js`, `motor.js` | engine sound from cylinders and revs, tyres, crashes, weather. No recordings |
| `touch.js`, `pads.js` | one-finger steering, taps, spin and zoom, two fingers to turn the view; two-hand pedals and wheel |
| `haptics.js` | short vibrations for gears, bumps, landings and sliding tyres |
| `save.js`, `governor.js` | progress that survives a killed app; automatic quality for a steady picture |
| `net.js` | a private room for a few players: join by code, phone-to-phone data with a server fallback, smooth motion of the others. Needs a Supabase project; give each game its own `prefix` |
| `lobby.js` | the list of open rooms: whoever looks asks, one phone of each open room answers, nothing is stored. Give each game its own `topic` |
| `drivein.js` | driving into a building as one shot: where the car, the doors and the camera are at each moment, with its sounds. The building is yours. Give `start()` a `way` (`run`, `at(x)`, `floor(x, z)`) and the car comes from where it stands in your world, without a cut |
| `geo.js` | small modelling kit for low-poly shapes with colours |

A new game in five steps: copy `sample/`, change `SHAPE` and the matching `height`, describe a car (`phys`, `MOTOR`, `GEO`), add your rules in `step`, call `post.render`.
Rules: metres, seconds, tonnes. `height()` in JavaScript and `heightL()` in GLSL must give the same land. Nothing in this folder may import from outside it (`test/3.js` checks that).

What a game must bring itself: its land (`SHAPE` + `height`), its car models, rules, menus and texts.
The engine is complete for driving games when this list holds, and the tests check it: drive, crash and repair (`test/3.js`), sound of every engine type (`test/28.js`), same physics at every frame rate, play with friends, saves that survive an update.
Not part of the engine yet: walking people as players, weapons, missions. They belong to the game that needs them.
