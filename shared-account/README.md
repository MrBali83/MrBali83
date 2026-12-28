# Shared account

One account, one purse of scrap, shared kilometres and things that move along, for three separate Android games: DriverLand, ZombieLand and, later, ScrapLand.

- [How it works](docs/SYSTEM.md): drawing, database, security, old players, running it
- [The API](docs/API.md)
- [Connecting a game, written for ScrapLand](docs/INTEGRATION.md)
- [What was tested, and what is open](docs/TESTS.md)

```sh
sh test/tools.sh                                   # once: what the test server needs, all free
node --test test/server.test.mjs test/sdk.test.mjs test/guide.test.mjs
node games/apply.mjs driverland <source folder>    # puts the account into a game's source
```

The tests with the real games need Playwright and a built source folder with the account in it: `GAME=<folder> node --test test/driverland.test.mjs`, the same for `zombieland`, and `DRIVER=<folder> ZOMBIE=<folder>` for `both`. `SHOTS=<folder>` also takes pictures.
