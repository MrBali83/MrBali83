import { box, rod } from './geo.js';
// Ignition locks and their keys, one look per style: art is the button on the screen, solid the lock on the dashboard.
// In both the lock stands still and the key turns (in the art everything inside class k, around 30 30).
const grad = (id, a, b, c, flat) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="${flat ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const DEFS = '<defs>' + grad('igR', '#f4f1ea', '#77746e', '#cfcbc3') + grad('igK', '#4c4843', '#26221f', '#0f0d0c', 1) + grad('igS', '#ffffff', '#b9bcc0', '#7d8086', 1) + '<pattern id="igP" width="3" height="2" patternUnits="userSpaceOnUse"><path fill="#c9ccd0" d="M0 0h3v2H0z"/><path fill="#8f9296" d="M0 0h3v.7H0z"/></pattern></defs>';
const marks = r => `<g class="m">${[0, 45, 80].map((a, i) => `<path class="m${i}" transform="rotate(${a} 30 30)" d="M30 ${r}v5"/>`).join('')}</g>`;
const disc = (r, f, x = 30, y = 30) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const svg = s => `<svg viewBox="0 0 60 60" aria-hidden="true">${DEFS}${s}</svg><em></em>`;
const round = disc(29, 'url(#igR)') + disc(26, '#1b1816') + marks(5.5) + disc(16, 'url(#igR)') + disc(13.5, '#5d5a55'); // a modern lock in a black surround
const k = s => `<g class="k">${s}</g>`;
export const LOCKS = {
  // a plain black key head
  plain: { art: svg(round + k('<rect x="23" y="11" width="14" height="38" rx="6.500" fill="url(#igK)" stroke="#8d8a84" stroke-width="1.200"/><rect x="28.200" y="15" width="3.600" height="9" rx="1.800" fill="#0b0a09" stroke="#8d8a84" stroke-width=".8"/><path d="M26.500 29v14M30 29v14M33.500 29v14" stroke="#6b6762" stroke-width="1.300" stroke-linecap="round"/>')) },
  // a ribbed metal plate with two black knobs, a chrome lock, and a silver key with its ring and tags
  plate: { art: svg('<rect x="1" y="9" width="58" height="34" rx="3" fill="url(#igR)"/><rect x="2.500" y="10.500" width="55" height="31" rx="2" fill="url(#igP)"/>' + marks(12).replace(/5"/g, '4"') + disc(7, '#0e0f12', 10, 26) + disc(7, '#0e0f12', 50, 26) + disc(2, '#5b6068', 8, 23.5) + disc(2, '#5b6068', 48, 23.5) + disc(13, 'url(#igR)') + disc(10, '#a9acb1') + disc(8, 'url(#igR)') + '<path d="M28 44l-2 14h3l1-14z" fill="#8d9095"/><path d="M31 44l1 15.500h3.600L34 44z" fill="#d9dd3e"/><circle cx="30" cy="39" r="7" fill="none" stroke="#e8eaee" stroke-width="1.400"/>' + k('<rect x="26.500" y="17" width="7" height="25" rx="3" fill="url(#igS)" stroke="#5c5f64" stroke-width=".9"/><path d="M30 20v12" stroke="#8b8e93" stroke-width="1.200" stroke-linecap="round"/><circle cx="30" cy="37.500" r="1.500" fill="#33353a"/>')) },
  // a thick black rubber collar around a chrome ring, a narrow black key head, and a small red button beside it
  collar: { art: svg(disc(29, '#0b0b0d') + '<circle cx="30" cy="30" r="26.500" fill="none" stroke="#34363b" stroke-width="1.500"/>' + disc(21, 'url(#igR)') + disc(18, '#55585d') + marks(12.5) + disc(13, 'url(#igR)') + disc(7, '#c9ccd2') + '<path d="M31 41c2 6 7 8 12 6" fill="none" stroke="#b08a5a" stroke-width="1.200"/>' + k('<rect x="25.500" y="13" width="9" height="33" rx="3" fill="url(#igK)" stroke="#4b4e54" stroke-width="1"/><path d="M28 18v22" stroke="#5d6066" stroke-width="1"/>') + disc(6, '#0b0b0d', 53, 50) + disc(3.4, '#e23a2a', 53, 50)) },
  // a wide diamond shaped head with a blue and white badge and three buttons
  diamond: { art: svg(round + k('<path d="M30 8c6 0 12 5 12 11l-5 25c-1 5-13 5-14 0l-5-25c0-6 6-11 12-11z" fill="url(#igK)" stroke="#8d8a84" stroke-width="1.100"/>' + disc(5, '#e9ebee', 30, 17) + disc(4, '#ffffff', 30, 17) + '<path d="M30 17v-4a4 4 0 0 1 4 4zM30 17v4a4 4 0 0 1-4-4z" fill="#2f7fd0"/><path d="M26.500 28h7M27 34h6M27.500 40h5" stroke="#8b867f" stroke-width="2.600" stroke-linecap="round"/>')) },
  // a square black head with two round buttons and a silver ring
  twin: { art: svg(round + k('<rect x="19.500" y="10" width="21" height="33" rx="5" fill="url(#igK)" stroke="#8d8a84" stroke-width="1.100"/><path d="M27 43h6v6h-6z" fill="url(#igS)"/><circle cx="30" cy="35.500" r="4" fill="none" stroke="#d4d7dc" stroke-width="1.500"/>' + disc(4.2, '#5d5a55', 30, 17) + disc(4.2, '#5d5a55', 30, 27))) },
  // a slim grey head with one oval button
  slim: { art: svg(round + k('<path d="M22 14c0-6 16-6 16 0l-2 24c0 4-12 4-12 0z" fill="#6d7178" stroke="#c4c7cc" stroke-width="1.100"/><path d="M27.500 40h5v8h-5z" fill="url(#igS)"/><ellipse cx="30" cy="19" rx="4.500" ry="5" fill="#23262b"/><circle cx="30" cy="32" r="3" fill="none" stroke="#e4e6ea" stroke-width="1.300"/>')) },
  // a bare steel key with a red rubber grip in an open steel panel
  bare: { art: svg(disc(29, '#8f9398') + disc(27, '#3a3d42') + marks(4.5) + [[-19, -19], [19, -19], [-19, 19], [19, 19]].map(p => disc(1.8, '#c9ccd0', 30 + p[0], 30 + p[1])).join('') + disc(14, 'url(#igR)') + disc(11, '#6b6f75') + k('<path d="M26.500 26h7v20l-3.500 4-3.500-4z" fill="url(#igS)"/><circle cx="30" cy="21" r="10" fill="#c8321f" stroke="#7b1a10" stroke-width="1.200"/>' + disc(3.6, '#26282c', 30, 18.5))) },
  // a big square truck key with a silver bar
  truck: { art: svg(round + k('<rect x="19" y="9" width="22" height="30" rx="4" fill="url(#igK)" stroke="#a5a29b" stroke-width="1.300"/><rect x="21.500" y="13" width="17" height="4" rx="1.500" fill="url(#igS)"/><path d="M24 23h12M24 28h12M24 33h12" stroke="#6b6762" stroke-width="1.800" stroke-linecap="round"/><path d="M26 39h8v11h-8z" fill="url(#igS)"/>')) },
  // an army switch: a steel lever instead of a key, nothing to lose
  lever: { art: svg(disc(29, '#4a5138') + disc(26.5, '#2b3022') + marks(5) + disc(15, '#14160f') + k('<path d="M25 34l1.500-23c.4-4 6.600-4 7 0L35 34z" fill="url(#igS)" stroke="#5c5f64" stroke-width=".9"/>' + disc(7.5, 'url(#igR)') + disc(3, '#5d5a55'))) },
};
export const lockArt = style => (LOCKS[style] || LOCKS.plain).art;
// The same lock as solid parts, centred on the lock: -x looks at the driver, y is up, z to the right. Returns { lock, key }, lists for merge()
export function lockParts(style) {
  const C = '#1b1c20', S = '#c4c8cf', B = '#101114', d = (r, x0, x1, c, y = 0, z = 0, n = 16) => rod([x0, y, z], [x1, y, z], r, c, n), blade = d(.007, 0, -.030, S, 0, 0, 8);
  const std = [box(.07, .062, .062, C, .022, 0, 0), d(.022, -.010, -.018, S)];
  switch (style) {
    case 'plate': return { lock: [box(.055, .066, .150, C, .022, 0, 0), box(.004, .060, .144, '#b4b7bc', -.008, 0, 0), ...[-2, -1, 0, 1, 2].map(i => box(.005, .0015, .142, '#85888d', -.0085, i * .011, 0)), d(.015, -.008, -.026, B, 0, -.050), d(.015, -.008, -.026, B, 0, .050), d(.022, -.009, -.016, S), d(.014, -.016, -.020, '#8d9096')], key: [blade, box(.010, .044, .008, '#dfe1e5', -.040, 0, 0), box(.004, .032, .009, '#d9dd3e', -.042, -.052, .004), box(.004, .028, .006, '#9a9da3', -.038, -.050, -.006)] };
    case 'collar': return { lock: [box(.04, .05, .05, C, .030, 0, 0), d(.040, .012, -.012, B, 0, 0, 20), d(.029, -.012, -.017, S, 0, 0, 20), d(.021, -.017, -.019, '#6b6e73', 0, 0, 20), d(.012, .012, -.012, B, -.018, .056), d(.007, -.012, -.016, '#e23a2a', -.018, .056, 10)], key: [blade, box(.012, .050, .011, B, -.043, 0, 0)] };
    case 'diamond': return { lock: std, key: [blade, box(.012, .030, .034, B, -.045, .012, 0), box(.012, .028, .022, B, -.045, -.014, 0), d(.008, -.051, -.053, '#f2f4f7', .014), d(.004, -.053, -.054, '#2f7fd0', .014)] };
    case 'twin': return { lock: std, key: [blade, box(.012, .046, .030, B, -.044, 0, 0), d(.006, -.050, -.052, '#5d5f64', .013, 0, 10), d(.006, -.050, -.052, '#5d5f64', -.002, 0, 10), d(.005, -.050, -.0515, S, -.015, 0, 10)] };
    case 'slim': return { lock: std, key: [blade, box(.010, .050, .022, '#6d7178', -.043, 0, 0), d(.007, -.048, -.050, B, .013, 0, 10), d(.005, -.048, -.0495, S, -.010, 0, 10)] };
    case 'bare': return { lock: [box(.03, .074, .074, '#3a3d42', .010, 0, 0), d(.022, -.005, -.014, S)], key: [blade, box(.006, .030, .010, S, -.036, -.014, 0), d(.018, -.034, -.044, '#c8321f', .012)] };
    case 'truck': return { lock: std, key: [blade, box(.014, .048, .034, B, -.046, .004, 0), box(.004, .007, .028, S, -.054, .018, 0), box(.008, .012, .012, '#9a9da3', -.044, -.026, 0)] };
    case 'lever': return { lock: [box(.05, .072, .072, '#3d4430', .018, 0, 0), d(.024, -.007, -.014, B)], key: [d(.012, -.012, -.026, S), box(.010, .040, .012, '#b4b7bc', -.026, .018, 0)] };
  }
  return { lock: std, key: [blade, box(.012, .046, .026, B, -.043, 0, 0), box(.014, .010, .014, '#e8b23c', -.044, .012, 0)] };
}
