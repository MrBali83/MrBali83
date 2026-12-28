// Our 'van' is DriverLand's Sprinter, the same model with the same figures. It keeps its old name here, because saves, the account and the phones of friends know it by that.
import { CARS, BUILD, STOCK, TIPS, SNORK } from 'driverbro/cars.js';
import { SETUP, ENG, HORN, CRUISE, DIESEL } from 'driverbro/setup.js';
import { CUT, SILL } from 'driverbro/body.js';
import { TANK } from 'driverbro/fuel.js';
import { INNER } from 'driverbro/inside.js';
import { LOOKS } from 'driverbro/dash.js';
import { sameWheel } from 'driverbro/wheels.js';
const THERE = 'sprinter', HERE = 'van';
export const real = id => id === HERE ? THERE : id, ours = id => id === THERE ? HERE : id; // what a car is called in DriverLand, and here
for (const t of [BUILD, STOCK, TIPS, SNORK, SETUP, ENG, HORN, CUT, SILL, TANK, INNER, LOOKS]) if (THERE in t) t[HERE] = t[THERE];
for (const l of [CRUISE, DIESEL]) l.push(HERE);
sameWheel(HERE, THERE); // without the badge. Where the wheel is seen from close by, real() gives the one with it
CARS.push({ ...CARS.find(c => c.id === THERE), id: HERE });
