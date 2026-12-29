// Who comes by ship from DriverLand: what the card says. The picture and the card itself are ZombieLand's (ship.js there), the ticket is the account's (cloud.landing).
export const greeting = (l, car) => { // l: from cloud.landing(); car: { name, here } of the car that came
  const from = { driverland: 'DriverLand', zombieland: 'ZombieLand' }[l.from] || 'the other game', title = 'Welcome to ScrapLand';
  if (l.why === 'guest') return [title, `You came from ${from}, but you are not signed in here yet. Sign in with the same account and your car comes along.`, 'Sign in'];
  if (l.why === 'other_player') return [title, `${from} and ScrapLand use two different accounts on this phone, so your car stayed at home.`, 'OK'];
  if (l.why === 'not_yours') return [title, `That car is no longer in your garage in ${from}.`, 'OK'];
  if (!l.car) return [title, l.why ? `Your car stayed in ${from}: there is no place for it here.` : 'Take one of your cars and fight.', 'OK'];
  if (!car || !car.here) return [title, `Your car stayed in ${from} this time.`, 'OK'];
  return [title, `Your ${car.name} is off the ship. The guns are being fitted.`, 'Let\'s go'];
};
