# Zombie Survivor Drive

A driving game on DriverBro's engine: keep moving, save people, never let a zombie into the car.

`npm install`, then `node build.mjs` writes `dist/index.html` (one file, works offline).

The engine and the cars are imported from DriverBro at build time, never copied, so each build gets their latest version. Set `ENGINE` to DriverBro's `src/engine` folder if it is somewhere else (it must be 4.1.0 or later).

- `src/main.js` rules, numbers to tune at the top
- `src/seats.js` where zombies hold on to a car and where people sit, read off each car
- `src/town.js`, `src/land.js`, `src/ways.js` the town and how the crowd finds its way
- `src/arms.js` prices, rules and numbers of armour and weapons; `src/gear.js` how they look, cut from each car's own skin
- `src/pull.js` pull a panel down to close it
- `src/people.js` zombies, crew, weapons
- `test/waves.cjs` plays whole runs: `STYLE=still|save|roam CAR=bmw RUNS=2 node test/waves.cjs`

- `test/arms.cjs` workshop, armour, weapons and panels; `test/controls.cjs` controls, settings and the DriverBro garage

Next: maybe a big city map.
