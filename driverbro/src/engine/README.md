# The engine
Everything here is free of DriverBro. A new game imports from `engine/index.js` and brings its own land, cars, rules and screens.
`sample/main.js` is a complete small game built this way (`node build.mjs sample` makes `dist/sample.html`).

| Part | What it gives |
|---|---|
| `ground.js` | endless ground with sea, waves, foam, wet sand, puddles, snow, long shadows. The game describes its land with a `shape` |
| `vehicle.js` | rigid-body car on 4 or 6 wheels: tyres, suspension, gears, brakes, damage effects. `pilot` drives to a finger, `manual` takes pedals and a wheel |
| `weather.js`, `sky.js` | rain, snow, fog, storm, sandstorm, live weather, sky dome |
| `surface.js` | `weathered(material)`: grain, stains, blown sand, dirt at the foot, rock layers, for any plain coloured material |
| `post.js` | glow, contact shadows, reflections, heat haze, motion blur, depth of field |
| `particles.js` | dust, smoke, fire, spray, tyre tracks, oil, loose panels, glass, wood |
| `sound.js`, `motor.js` | engine sound from cylinders and revs, tyres, crashes, weather. No recordings |
| `touch.js`, `pads.js` | one-finger steering, taps, spin and zoom, two fingers to turn the view; two-hand pedals and wheel |
| `haptics.js` | short vibrations for gears, bumps, landings and sliding tyres |
| `save.js`, `governor.js` | progress that survives a killed app; automatic quality for a steady picture |
| `net.js` | a private room for a few players: join by code, phone-to-phone data with a server fallback, smooth motion of the others. Needs a Supabase project; give each game its own `prefix` |
| `geo.js` | small modelling kit for low-poly shapes with colours |

A new game in five steps: copy `sample/`, change `SHAPE` and the matching `height`, describe a car (`phys`, `MOTOR`, `GEO`), add your rules in `step`, call `post.render`.
Rules: metres, seconds, tonnes. `height()` in JavaScript and `heightL()` in GLSL must give the same land. Nothing in this folder may import from outside it (`test/3.js` checks that).
