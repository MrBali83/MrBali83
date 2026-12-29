-- What the games sell, what they pay and what is worth an achievement. Only data: this file can be run again after every change.
-- A new thing in a game needs a line here. Without it the game still works, but the thing stays in that game and pays little.

-- purse_start, purse_per: what an old save may bring along. pay: how much scrap can be earned at once, more per minute, after a long time offline, and in a day. What is above that waits.
-- cars: which cars may come here by ship, by their name in the account, and what they are called here. own: the shapes of imported cars that have a place. ZombieLand has no open cars, and its van is DriverLand's Sprinter.
insert into games.games (key, title, package, status, purse_start, purse_per, pay, sort, cars) values
  ('driverland', 'DriverLand', 'eu.mrbali83.driverbro', 'live', 10000, '{"trips": 5000}', '{"start": 10000, "rate": 1000, "burst": 200000, "day": 200000}', 1,
    '{"nomad": "nomad", "astra": "astra", "zafira": "zafira", "leon": "leon", "mazda": "mazda", "bmw": "bmw", "scorpion": "scorpion", "sprinter": "sprinter", "atlas": "atlas", "hauler": "hauler", "hxcrane": "hxcrane", "hxcargo": "hxcargo", "own": true}'),
  ('zombieland', 'ZombieLand', 'eu.mrbali83.zombiedrive', 'live', 5000, '{"kills": 15, "saved": 40, "runs": 400, "won": 1000, "best": 500}', '{"start": 2000, "rate": 150, "burst": 60000, "day": 60000}', 2,
    '{"nomad": "nomad", "astra": "astra", "zafira": "zafira", "leon": "leon", "mazda": "mazda", "bmw": "bmw", "sprinter": "van", "atlas": "atlas", "hauler": "hauler", "hxcrane": "hxcrane", "hxcargo": "hxcargo", "own": ["hatch", "saloon", "estate", "coupe", "super", "suv", "mpv", "pickup", "van", "bus"]}'),
  -- it has the account from its first version on. What somebody played there without one comes along as far as their own counters explain it
  ('scrapland', 'ScrapLand', 'eu.mrbali83.scrapland', 'live', 500, '{"smashed": 5, "rivals": 20, "flags": 40, "won": 100}', '{"start": 1500, "rate": 200, "burst": 40000, "day": 60000}', 3,
    '{"nomad": "nomad", "astra": "astra", "zafira": "zafira", "leon": "leon", "mazda": "mazda", "bmw": "bmw", "scorpion": "scorpion", "sprinter": "sprinter", "atlas": "atlas", "hauler": "hauler", "hxcrane": "hxcrane", "hxcargo": "hxcargo", "own": true}')
on conflict (key) do update set title = excluded.title, package = excluded.package, status = excluded.status, purse_start = excluded.purse_start, purse_per = excluded.purse_per, pay = excluded.pay, sort = excluded.sort, cars = excluded.cars;

-- how: sum = a running total, max or min = a record. each: scrap for one, null = the game says how much, up to most. once: for things that pay more the first time, by car.
-- start, rate, burst: how many are believed at once, more for every minute, and at most after a long time offline.
insert into games.rules (game, kind, how, stat, each, most, start, rate, burst, note) values
  ('driverland', 'km', 'sum', null, 0, 0, 500000, 50000, 30000000, 'metres on the odometer, by car: km:leon. It runs 8 times as fast as the road'),
  ('driverland', 'play', 'sum', 'play', 0, 0, 600, 62, 260000, 'seconds played'),
  ('driverland', 'top', 'max', null, null, 400, 0, 0, 0, 'top speed in km/h, by car: top:leon'),
  ('driverland', 'sprint', 'min', null, null, 50, 0, 0, 0, 'best time from 0 to 100 km/h in hundredths of a second, by car: sprint:leon'),
  ('driverland', 'trip', 'sum', 'trips', null, 5000, 10, 1, 300, 'a ride for somebody, by kind: trip:air. It pays by the way and the stars'),
  ('driverland', 'other', 'sum', null, null, 50, 20, 1, 200, 'anything this list does not know yet'),
  ('zombieland', 'km', 'sum', null, 0, 0, 500000, 50000, 30000000, 'metres on the odometer, by car: km:atlas'),
  ('zombieland', 'play', 'sum', 'play', 0, 0, 600, 62, 260000, 'seconds played'),
  ('zombieland', 'walker', 'sum', 'kills', 1, 0, 2000, 200, 20000, 'a zombie'),
  ('zombieland', 'runner', 'sum', 'kills', 2, 0, 1000, 100, 10000, 'a fast zombie'),
  ('zombieland', 'brute', 'sum', 'kills', 8, 0, 300, 30, 3000, 'a big zombie'),
  ('zombieland', 'giant', 'sum', 'kills', 60, 0, 30, 3, 200, 'a giant'),
  ('zombieland', 'xxl', 'sum', 'kills', null, 700, 3, 0.2, 30, 'the XXL giant at the end of level 20, 30 or 44: 300, 450 or 700'),
  ('zombieland', 'eater', 'sum', 'kills', null, 200, 10, 1, 100, 'the giant that grows by eating: 90 to 200'),
  ('zombieland', 'xxltoo', 'sum', null, null, 700, 3, 0.2, 30, 'the same, when a friend had the last shot'),
  ('zombieland', 'eatertoo', 'sum', null, null, 200, 10, 1, 100, 'the same, when a friend had the last shot'),
  ('zombieland', 'saved', 'sum', 'saved', 20, 0, 100, 10, 1000, 'somebody brought home'),
  ('zombieland', 'helped', 'sum', null, 20, 0, 300, 30, 3000, 'somebody brought home by a friend in the same game'),
  ('zombieland', 'level', 'sum', 'levels', null, 120, 30, 3, 300, 'the next level: 20, every fifth one 120, less if survivors were shot'),
  ('zombieland', 'spare', 'sum', null, 100, 0, 30, 3, 300, 'an upgrade when there is none left to choose'),
  ('zombieland', 'wave', 'sum', 'waves', 10, 0, 50, 5, 500, 'the next wave of the time attack'),
  ('zombieland', 'won', 'sum', 'won', 500, 0, 2, 0.1, 10, 'the last level is done'),
  ('zombieland', 'break', 'sum', null, null, 30, 1000, 100, 10000, 'something driven to pieces'),
  ('zombieland', 'runs', 'sum', 'runs', 0, 0, 100, 5, 1000, 'runs started'),
  ('zombieland', 'best', 'max', null, null, 60, 0, 0, 0, 'highest level'),
  ('zombieland', 'other', 'sum', null, null, 50, 20, 1, 200, 'anything this list does not know yet'),
  ('scrapland', 'km', 'sum', null, 0, 0, 500000, 50000, 30000000, 'metres on the odometer, by car: km:leon'),
  ('scrapland', 'play', 'sum', 'play', 0, 0, 600, 62, 260000, 'seconds played'),
  ('scrapland', 'car', 'sum', 'smashed', 5, 0, 60, 12, 5000, 'a car without a make destroyed'),
  ('scrapland', 'rival', 'sum', 'rivals', 20, 0, 20, 5, 2000, 'a rival destroyed, the computer or a friend'),
  ('scrapland', 'flag', 'sum', 'flags', 40, 0, 9, 2.5, 900, 'a stolen flag brought home'),
  ('scrapland', 'won', 'sum', 'won', 100, 0, 4, 0.8, 300, 'a battle won'),
  ('scrapland', 'runs', 'sum', 'runs', 0, 0, 100, 5, 1000, 'battles started'),
  ('scrapland', 'best', 'max', null, null, 200, 0, 0, 0, 'most points in one battle'),
  ('scrapland', 'other', 'sum', null, null, 50, 20, 1, 200, 'anything this list does not know yet')
on conflict (game, kind) do update set how = excluded.how, stat = excluded.stat, each = excluded.each, most = excluded.most, start = excluded.start, rate = excluded.rate, burst = excluded.burst, note = excluded.note;
insert into games.rules (game, kind, how, stat, once, start, rate, burst, note) values
  ('driverland', 'scrapcar', 'sum', 'scrapped', '{"nomad": [100, 10], "astra": [150, 15], "zafira": [200, 20], "leon": [350, 35], "mazda": [250, 25], "bmw": [250, 25], "scorpion": [300, 30], "atlas": [500, 50], "hauler": [800, 80], "hxcrane": [1000, 100], "hxcargo": [900, 90], "sprinter": [1000, 100], "own1": [200, 20], "own2": [300, 30]}', 15, 0.2, 60, 'a car scrapped, by car: scrapcar:leon. The first time pays in full, then a tenth. A new one takes at least 5 minutes to arrive')
on conflict (game, kind) do update set how = excluded.how, stat = excluded.stat, once = excluded.once, start = excluded.start, rate = excluded.rate, burst = excluded.burst, note = excluded.note;

-- prices: for every level the accepted ones, the current one first. For what is used up at once: the most it may cost
insert into games.items (key, game, title, kind, per, prices, moves) values
  ('armour', 'zombieland', 'Armour', 'armour', 'car', '[[40],[120],[240]]', false),
  ('hull', 'zombieland', 'Outer armour', 'armour', 'car', '[[300],[900],[2000]]', false),
  ('ram', 'zombieland', 'Front metal plates', 'armour', 'car', '[[500]]', false),
  ('tank', 'zombieland', 'Extra fuel tank', 'equipment', 'car', '[[500]]', true),
  ('shock', 'zombieland', 'Anhilator', 'weapon', 'car', '[[200],[600],[1600]]', true),
  ('guns', 'zombieland', 'Machine guns', 'weapon', 'car', '[[180],[540],[1440]]', true),
  ('gatling', 'zombieland', 'Gatling gun', 'weapon', 'car', '[[300],[900],[2400]]', true),
  ('turrets', 'zombieland', 'Four roof guns', 'weapon', 'car', '[[300],[900],[2400]]', true),
  ('front', 'zombieland', 'Front gatling', 'weapon', 'car', '[[300],[900],[2400]]', true),
  ('diamond', 'zombieland', 'Diamond tip bullets', 'upgrade', 'account', '[[2500]]', false),
  ('rap', 'zombieland', 'Armor-piercing rounds', 'upgrade', 'account', '[[2000]]', false),
  ('rhe', 'zombieland', 'Explosive rounds', 'upgrade', 'account', '[[10000]]', false),
  ('rfire', 'zombieland', 'Incendiary rounds', 'upgrade', 'account', '[[2500]]', false),
  ('smg', 'zombieland', 'Gas station machine guns', 'equipment', 'account', '[[150],[250],[400],[600]]', false),
  ('sgat', 'zombieland', 'Gas station gatlings', 'equipment', 'account', '[[500],[900],[1400],[2000]]', false),
  ('blamp', 'zombieland', 'Station search lights', 'equipment', 'account', '[[600]]', false),
  ('bbags', 'zombieland', 'Station sandbags', 'equipment', 'account', '[[400]]', false),
  ('magnet', 'zombieland', 'Logo on the doors', 'special', 'account', '[[300],[500]]', false),
  ('ak', 'zombieland', 'AK-47 with bullets', 'ammunition', 'once', '[[250]]', false),
  ('belt', 'zombieland', 'Standard ammunition', 'ammunition', 'once', '[[100]]', false),
  ('rbig', 'zombieland', 'High-capacity pack', 'ammunition', 'once', '[[150]]', false),
  ('pumps', 'zombieland', 'New pumps, doors and wall', 'service', 'once', '[[300]]', false),
  ('move', 'zombieland', 'Mounting on another car', 'service', 'once', '[[50]]', false),
  ('rpg', 'zombieland', 'Rocket launcher', 'weapon', 'account', '[[500, 0]]', false), -- 0: found in a red crate
  ('rockets', 'zombieland', 'Three rockets', 'ammunition', 'once', '[[150]]', false),
  ('nitro', 'driverland', 'Nitro', 'upgrade', 'car', '[[0]]', false),
  ('carorder', 'driverland', 'Bought in the showroom', 'special', 'car', '[[3000]]', false), -- the Sprinter. The account keeps it as long as the car is there, so an order that is taken back is paid back once
  -- a used car from there, one thing for each, so that every car has its own price: twice what it is worth as scrap, so buying and scrapping never pays
  ('usedastra', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[300]]', false), ('usedzafira', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[400]]', false), ('usedleon', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[700]]', false), ('usedmazda', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[500]]', false),
  ('usedbmw', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[500]]', false), ('usedatlas', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[1000]]', false), ('usedhauler', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[1600]]', false), ('usedhxcrane', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[2000]]', false), ('usedhxcargo', 'driverland', 'Bought used in the showroom', 'special', 'car', '[[1800]]', false),
  ('garageslot', 'driverland', 'One more place in the garage', 'upgrade', 'account', '[[10000], [10000], [10000], [10000], [10000]]', false), -- from 5 to 10
  ('fuel', 'driverland', 'Filling up', 'service', 'once', '[[35]]', false), -- 7 for a car, 14 for an SUV, 35 for a truck, in every game. Who has less pays what is there
  ('tow', 'driverland', 'Tow truck', 'service', 'once', '[[100]]', false)
on conflict (key) do update set game = excluded.game, title = excluded.title, kind = excluded.kind, per = excluded.per, prices = excluded.prices, moves = excluded.moves;

-- where each thing works. The other two games get a line here once they can really use a thing, not before.
-- What is new here may have been sold already, by a game that was faster than this list: whoever paid for it gets it now
select games.adopt(key) from games.items i where not exists (select 1 from games.item_games g where g.item = i.key);
insert into games.item_games (item, game) select key, game from games.items on conflict do nothing;
insert into games.item_games (item, game) values ('nitro', 'zombieland'), ('nitro', 'scrapland'), ('fuel', 'zombieland'), ('fuel', 'scrapland'), ('tow', 'zombieland') on conflict do nothing; -- nitro is fitted in DriverLand's workshop and works in all three

insert into games.goals (key, game, title, stat, least, sort) values
  ('km100', null, 'First 100 km', 'km', 100, 10), ('km1000', null, '1,000 km', 'km', 1000, 11), ('km10000', null, '10,000 km', 'km', 10000, 12),
  ('two', null, 'At home in two games', 'games', 2, 13), ('three', null, 'At home in all three games', 'games', 3, 16), ('scrap10k', null, '10,000 scrap earned', 'earned', 10000, 14), ('scrap100k', null, '100,000 scrap earned', 'earned', 100000, 15),
  ('dkm500', 'driverland', '500 km in DriverLand', 'km', 500, 20), ('dtop200', 'driverland', 'Faster than 200 km/h', 'top:', 200, 21), ('dtop300', 'driverland', 'Faster than 300 km/h', 'top:', 300, 22),
  ('z100', 'zombieland', '100 zombies', 'kills', 100, 30), ('z1000', 'zombieland', '1,000 zombies', 'kills', 1000, 31), ('z10000', 'zombieland', '10,000 zombies', 'kills', 10000, 32),
  ('zsave50', 'zombieland', '50 survivors brought home', 'saved', 50, 33), ('zsave500', 'zombieland', '500 survivors brought home', 'saved', 500, 34),
  ('zlevel10', 'zombieland', 'Level 10', 'best', 10, 35), ('zlevel30', 'zombieland', 'Level 30', 'best', 30, 36), ('zwon', 'zombieland', 'The sun is up', 'won', 1, 37),
  ('swon1', 'scrapland', 'First battle won', 'won', 1, 40), ('swon25', 'scrapland', '25 battles won', 'won', 25, 41), ('scar100', 'scrapland', '100 cars destroyed', 'smashed', 100, 42), ('srival50', 'scrapland', '50 rivals destroyed', 'rivals', 50, 43), ('sflag10', 'scrapland', '10 flags brought home', 'flags', 10, 44)
on conflict (key) do update set game = excluded.game, title = excluded.title, stat = excluded.stat, least = excluded.least, sort = excluded.sort;
