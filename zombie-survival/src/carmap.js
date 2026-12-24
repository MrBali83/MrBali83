// The little car at the top of the screen, seen from above: what is damaged and which seats are taken, in one picture. Drawn from the car's own measures, so a truck is a bigger picture than a Yugo.
import { seatOf } from './benches.js';
const PX = 15.5, LIMIT = { bumperF: .46, bumperR: .46, hood: .74, boot: .74, doorL: .8, doorR: .8, doorBL: .8, doorBR: .8 }; // pixels for a metre; damage at which DriverBro's parts come off
const ramp = v => { const s = [[143, 176, 74], [255, 192, 74], [240, 106, 50], [214, 48, 28]], q = Math.min(2.999, Math.max(0, v) * 3), i = q | 0, k = q - i; return `rgb(${s[i].map((c, n) => Math.round(c + (s[i + 1][n] - c) * k)).join()})`; };
const r = v => v.toFixed(1), rect = (x0, z0, x1, z1, fill, o = '') => `<rect x="${r(x0 * PX)}" y="${r(z0 * PX)}" width="${r((x1 - x0) * PX)}" height="${r((z1 - z0) * PX)}" fill="${fill}" ${o}/>`;
// where people sit, in metres: the driver first, then the seats in the order they fill up
export function places(m, seats) {
  const g = m.geo, W = g.hw, L = g.x1 - g.x0, front = m.slots.find(s => s.name === 'frontR') || m.slots[0], l = [], pair = W * .44;
  if (L > 7.5) { // a cab, and a box or a bus behind it
    if (m.bench || m.crew) { const x0 = Math.min(g.x1 - .75, front.wx + .1); l.push([x0, -pair]); for (let i = 0; i < seats; i++) { const q = seatOf(m, i); if (!q) break; l.push(i || m.bench && !m.crew ? [q.x, m.crew && !q.bench && q.z ? Math.sign(q.z) * pair : q.z] : [x0, pair]); } if (!m.tarp) return l; }
    const bus = m.tall === 'bus', x = Math.min(g.x1 - .75, bus ? g.x1 - .8 : front.wx + .1), cab = bus ? 0 : Math.min(seats, m.inCab ?? seats); if (!m.crew) l.push([x, -pair]); const a = bus ? x - 1.1 : m.crew ? .9 : x - 1.75, b = g.x0 + .75;
    if (!m.crew) for (let i = 0; i < cab; i++) l.push(i ? [x - .95 * Math.ceil(i / 3), [pair, 0, -pair][(i - 1) % 3 === 0 ? 2 : (i - 1) % 3 === 1 ? 1 : 0]] : [x, pair]);
    const n = seats - cab, rows = Math.ceil(n / (bus ? 4 : 2)); for (let i = 0; i < n; i++) { const k = bus ? i / 4 | 0 : i / 2 | 0, z = bus ? [-.72, -.27, .27, .72][i % 4] * W : (i % 2 ? 1 : -1) * W * .5; l.push([rows > 1 ? a + (b - a) * k / (rows - 1) : (a + b) / 2, z]); }
    return l;
  }
  const x = front.wx - .05, rows = Math.ceil((seats - 1) / 3), end = g.x0 + (m.tall ? .6 : 1.0), step = Math.min(.95, rows ? (x - end) / rows : 1); l.push([x, -pair], [x, pair]);
  for (let i = 0; i < seats - 1; i++) { const n = Math.min(3, seats - 1 - (i / 3 | 0) * 3), q = i % 3; l.push([x - step * (1 + (i / 3 | 0)), n === 3 ? (q - 1) * W * .56 : n === 2 ? (q ? 1 : -1) * W * .40 : 0]); }
  return l.slice(0, seats + 1);
}
export function carMap(host) {
  let key = '';
  return (m, D, pane, life, taken, seats) => {
    const base = Math.min(1, Math.max(0, 1 - life / 100)), hurt = n => D.off.includes(n) ? 1 : (D.z[n] || 0) / (LIMIT[n] || .9), part = n => Math.round(Math.max(base * .95, Math.min(1, hurt(n))) * 10) / 10;
    const names = ['bumperF', 'bumperR', 'hood', 'boot', 'fendFL', 'fendFR', 'doorL', 'doorR', 'doorBL', 'doorBR', 'fendRL', 'fendRR', 'roof'], v = Object.fromEntries(names.map(n => [n, part(n)])), glass = m.slots.map(s => Math.round((pane[s.name] ?? 100) / 20)), wheels = m.geo.wheels.flatMap((w, i) => [0, 1].map(j => { const k = i * 2 + j; return D.mech.gone && D.mech.gone[k] ? 2 : D.mech.susp[k] > .6 || D.mech.tyre[k] > .5 ? 1 : 0; }));
    const now = [m.geo.x0, m.geo.x1, seats, taken, ...names.map(n => v[n]), ...names.map(n => +D.off.includes(n)), glass, wheels, Math.round(life / 5)].join(); if (now === key) return; key = now;
    const g = m.geo, W = g.hw, a = g.x0, b = g.x1, L = b - a, big = L > 7.5, box = m.tall || big, T = .30, fx = box ? b - .9 : g.wheels[0][0] - .42, rx = box ? a + .9 : g.wheels[g.wheels.length - 1][0] + .25, mid = (fx + rx) / 2, out = [], C = n => ramp(v[n]), P = (n, x0, z0, x1, z1, o) => out.push(rect(x0, z0, x1, z1, D.off.includes(n) ? '#0008' : C(n), `${o || ''} ${D.off.includes(n) ? 'stroke="#ff4a3a" stroke-dasharray="2 2"' : ''}`));
    g.wheels.forEach((w, i) => [-1, 1].forEach((s, j) => { const k = wheels[i * 2 + j]; if (k < 2) out.push(rect(w[0] - w[1], s * (W + .10) - .13, w[0] + w[1], s * (W + .10) + .13, k ? '#ff4a3a' : '#14181b', 'rx="1.5" stroke="#0009" stroke-width=".6"')); }));
    out.push(`<rect x="${r(a * PX - 1)}" y="${r(-W * PX - 1)}" width="${r(L * PX + 2)}" height="${r(W * 2 * PX + 2)}" rx="6" fill="#0b0f12" opacity=".78"/>`);
    P('bumperF', b - .28, -W * .92, b, W * .92, 'rx="3"'); P('bumperR', a, -W * .92, a + .28, W * .92, 'rx="3"');
    for (const [s, q] of [[-1, 'L'], [1, 'R']]) { const z0 = s < 0 ? -W : W - T, z1 = z0 + T; P('fendF' + q, fx + .05, z0, b - .33, z1, 'rx="1.5"'); P('door' + q, big ? fx - .9 : mid + .03, z0, fx, z1); P('doorB' + q, rx, z0, big ? fx - .95 : mid - .03, z1); P('fendR' + q, a + .33, z0, rx - .05, z1, 'rx="1.5"'); }
    if (!box) { P('hood', fx + .25, -W + T + .05, b - .33, W - T - .05, 'rx="2"'); P('boot', a + .33, -W + T + .05, Math.max(a + .62, Math.min(rx - .35, a + .8)), W - T - .05, 'rx="2"'); } else if (big) P('roof', fx - 1.02, -W + T + .05, fx - .92, W - T - .05); // the wall behind the cab
    m.slots.forEach((s, i) => { const k = glass[i], c = k > 3 ? '#9fd0d8' : k > 0 ? '#ffb43a' : '#ff4a3a'; out.push(s.side ? rect(s.wx - .36, s.side * (W - .11) - .07, s.wx + .36, s.side * (W - .11) + .07, c) : s.end > 0 ? rect((box ? b - .52 : fx + .06), -W * .62, (box ? b - .40 : fx + .19), W * .62, c) : rect(box ? a + .36 : a + .85, -W * .55, box ? a + .47 : a + .96, W * .55, c)); });
    places(m, seats).forEach(([x, z], i) => { const on = i && i <= taken; out.push(`<circle cx="${r(x * PX)}" cy="${r(z * PX)}" r="${on || !i ? 3.9 : 3.3}" fill="${i ? on ? '#ff9a2e' : '#2a3238' : '#f4f1e6'}" stroke="${on || !i ? '#0b0f12' : '#8b979d'}" stroke-width="${on || !i ? .8 : 1}"/>`); });
    const w = L * PX + 4, h = (W * 2 + .5) * PX + 2; host.innerHTML = `<svg width="${r(w)}" height="${r(h)}" viewBox="${r(a * PX - 2)} ${r(-h / 2)} ${r(w)} ${r(h)}" aria-hidden="true">${out.join('')}</svg>${life < 50 ? `<b>${Math.max(0, Math.ceil(life))}%</b>` : ''}`; host.setAttribute('aria-label', `Condition ${Math.round(life)}%, ${taken} of ${seats} seats taken`);
  };
}
