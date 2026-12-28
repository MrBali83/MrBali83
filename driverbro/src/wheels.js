// A steering wheel for every car, drawn after photos of the real ones: shapes only, traced by eye. Each is described once, in a square of 200 with its centre at 100, 100,
// and used twice: as a picture for the two-hand controls and as a solid one for the view from inside.
import * as THREE from 'three';
const C = 100, P = (a, r) => { const t = a * Math.PI / 180; return [+(C + Math.cos(t) * r).toFixed(1), +(C + Math.sin(t) * r).toFixed(1)]; }; // 0 = right, 90 = down
const arc = (r, a, b) => { const [x, y] = P(a, r), [u, v] = P(b, r); return `M${x} ${y}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${u} ${v}`; };
const ring = (r, w, c, x = '') => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`;
const line = (d, w, c, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`, fill = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
const spoke = (a, r0, r1, w0, w1, c, x = '') => { const t = a * Math.PI / 180, n = [-Math.sin(t), Math.cos(t)], q = (r, w) => [C + Math.cos(t) * r + n[0] * w, C + Math.sin(t) * r + n[1] * w].map(v => v.toFixed(1)).join(' '); return fill(`M${q(r0, w0)}L${q(r1, w1)}L${q(r1, -w1)}L${q(r0, -w0)}Z`, c, x); };
const dots = (l, r, c, x = '') => l.map(([a, d]) => { const [u, v] = P(a, d); return `<circle cx="${u}" cy="${v}" r="${r}" fill="${c}" ${x}/>`; }).join('');
const keys = l => `<g fill="#26221f" stroke="#77706a">${l.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5"/>`).join('')}</g>`;
const shine = (r = 85, o = .2) => line(arc(r, 220, 320), 3, '#fff', `opacity="${o}" stroke-linecap="round"`), grips = c => line(arc(85, 158, 202) + arc(85, -22, 22), 22, c, 'stroke-linecap="round"');
const EDGE = 'stroke="#55504a" stroke-width="1"', LEA = 'url(#lea)', ALU = 'url(#alu)', HUB = 'url(#hub)';
// rounded rectangle and circle as paths of M, L, C and Q, the only commands outline() knows
const rr = (x, y, w, h, r = 2) => `M${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}L${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const disc = (x, y, r) => { const k = r * .5523; return `M${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}Z`; };
const star = (x, y, r) => 'M' + [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 - 90) * Math.PI / 180, q = i % 2 ? r * .16 : r; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L') + 'Z';
const flip = d => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => `${+(200 - x).toFixed(1)} ${y}`), both = (d, o) => [{ d, ...o }, { d: flip(d), ...o }]; // the right half of what the left half shows
// parts, from back to front: d outline, c colour, z height of its face above the rim's middle, h thickness (both in the same units), soft: leather or plastic with rounded edges,
// metal: shiny, logo: the maker's badge, which a car that only borrows the wheel does not get, flat: only in the picture
const OPEL = (carbon) => ({ r: 84.5, w: 16, c: '#1d1e20', grip: [[152, 208, 3], [-28, 28, 3]], seg: carbon ? [[202, 338, '#34373b', 'carbon'], [66, 114, '#34373b', 'carbon']] : [], parts: [
  ...both('M20 92L44 88L48 112L34 114Q26 113 21 108Z', { arm: 1, c: '#232427', z: 2, h: 7, soft: 1 }), ...both('M52 134L68 152Q60 162 60 180L36 160Q51 150 52 134Z', { arm: 1, c: '#232427', z: 2, h: 7, soft: 1 }),
  { d: 'M100 70Q136 71 156 85Q172 92 173 99Q173 106 160 110Q148 114 147 127Q148 146 137 153Q132 155 100 155Q68 155 63 153Q52 146 53 127Q52 114 40 110Q27 106 27 99Q28 92 44 85Q64 71 100 70Z', c: '#2b2c2f', z: 9, h: 9, soft: 1 },
  { d: 'M68 122L132 122L132 126L68 126Z', c: '#1b1c1e', flat: 1 },
  { d: disc(100, 99, 10.5), c: '#101113', z: 10, h: 2, logo: 1 }, { d: disc(100, 99, 9.6), hole: disc(100, 99, 7.4), c: '#d9dce0', z: 11, h: 2, metal: 1, logo: 1 }, { d: 'M87 97.6L104 97.6L102 99.4L113 99.4L113 101L96 101L98 99.2L87 99.2Z', c: '#d9dce0', z: 11.4, h: 2, metal: 1, logo: 1 }] });
const TRUCK = badge => ({ r: 87, w: 16, c: '#1d1e1f', seg: [], parts: [
  ...both('M15 86Q34 86 62 80L66 114Q44 111 17 116Z', { arm: 1, c: '#242526', z: 3, h: 9, soft: 1 }), ...both('M66 118L86 148Q70 152 62 172L40 158Q58 146 66 118Z', { arm: 1, c: '#242526', z: 3, h: 9, soft: 1 }),
  { d: 'M100 71Q124 72 139 79Q143 81 143 88L132 128Q128 142 120 146Q112 148 100 148Q88 148 80 146Q72 142 68 128L57 88Q57 81 61 79Q76 72 100 71Z', c: '#111213', z: 8, h: 9, soft: 1 },
  { d: 'M100 74Q122 75 136 81Q140 83 139 89L128 126Q124 139 117 142Q110 144 100 144Q90 144 83 142Q76 139 72 126L61 89Q60 83 64 81Q78 75 100 74Z', c: '#2b2c2e', z: 11, h: 5, soft: 1 },
  ...both(rr(24, 91, 26, 19, 4), { c: '#0c0d0e', z: 6, h: 3 }), ...both(rr(31, 96, 12, 7, 1), { c: '#9fb4bd', z: 7, h: 3, metal: 1 }), ...both(rr(26, 93, 4, 4, 1), { c: '#33363a', z: 7, h: 3, btn: 1 }), ...both(rr(26, 104, 4, 4, 1), { c: '#33363a', z: 7, h: 3, btn: 1 }), ...both(rr(44.5, 93, 4, 4, 1), { c: '#33363a', z: 7, h: 3, btn: 1 }), ...both(rr(44.5, 104, 4, 4, 1), { c: '#33363a', z: 7, h: 3, btn: 1 }),
  ...(badge ? [{ d: disc(100, 107, 12.5), hole: disc(100, 107, 11), c: '#d5d8dc', z: 13, h: 2, metal: 1, logo: 1 }, { d: star(100, 107, 11.4), c: '#d5d8dc', z: 13, h: 2, metal: 1, logo: 1 }] : [])] });
const HOOK = [[0, .42], [0, .90], [.10, 1], [1, 1], [1, .79], [.27, .79], [.27, .61], [.64, .61], [.42, .42]], letterS = (x, y, w, h) => [HOOK, HOOK.map(([a, b]) => [1 - a, 1 - b])].map(l => 'M' + l.map(([a, b]) => `${(x + (a - .5) * w).toFixed(2)} ${(y - (b - .5) * h).toFixed(2)}`).join('L') + 'Z'); // the S of SEAT in two hooks
const W = {
  // Leon Cupra: flat at the bottom, black leather with red stitches, a tapered pad, two blocks of keys, a silver arch below
  leon: { r: 86, w: 16.5, c: '#1c1d1f', stitch: '#c4222c', flat: 77, grip: [[188, 222, 3.5], [-42, -8, 3.5]], seg: [], parts: [
    ...both('M17 88Q34 86 60 80L64 122Q42 114 19 116Z', { arm: 1, c: '#222326', z: 3, h: 8, soft: 1 }),
    { arm: 1, d: 'M74 126L126 126L121 160Q119 172 110 178L90 178Q81 172 79 160Z', hole: 'M88 146L112 146L109 163L91 163Z', c: '#c6cace', z: 3, h: 7, metal: 1 },
    { d: 'M100 67Q126 68 143 76Q148 79 147 86L139 121Q135 136 122 142Q112 145 100 145Q88 145 78 142Q65 136 61 121L53 86Q52 79 57 76Q74 68 100 67Z', c: '#0e0f10', z: 8, h: 8, soft: 1 },
    { d: 'M100 70Q124 71 140 78Q144 80 143 86L135 119Q132 132 120 138Q111 141 100 141Q89 141 80 138Q68 132 65 119L57 86Q56 80 60 78Q76 71 100 70Z', c: '#2a2b2e', z: 11, h: 6, soft: 1 },
    ...both(rr(28, 90, 25, 21, 4), { c: '#0c0d0e', z: 6, h: 3 }), ...[92.5, 98.5, 104.5].flatMap(y => both(rr(30.5, y, 8.5, 4.5, 1), { c: '#34373b', z: 7.5, h: 2, btn: 1 }).concat(both(rr(42, y, 8.5, 4.5, 1), { c: '#34373b', z: 7.5, h: 2, btn: 1 }))),
    ...letterS(100, 101, 17, 18).map(d => ({ d, c: '#dfe3e6', z: 12.4, h: 2, metal: 1, logo: 1 })), { d: rr(91, 167.500, 18, 4.500, 1), c: '#15161a', z: 4.4, h: 2, logo: 1 }, { d: rr(93, 169, 14, 1.500, .4), c: '#c4222c', z: 5, h: 2, logo: 1 }] },
  // one light brown moulding: two broad arms that droop to the rim, a six-sided horn plate with the silver Y
  nomad: { r: 88.5, w: 13, c: '#a06f52', seg: [], parts: [
    { arm: 1, d: 'M100 74Q112 74 121 83L176 131L152 176Q147 164 136 153L112 131Q100 122 88 131L64 153Q53 164 48 176L24 131L79 83Q88 74 100 74Z', c: '#a57557', z: 4, h: 8, soft: 1 },
    { d: 'M88 80L112 80Q116 80 119 84L135 103Q137 106 135 110L129 121Q127 124 123 125L103 128Q100 128 97 128L77 125Q73 124 71 121L65 110Q63 106 65 103L81 84Q84 80 88 80Z', c: '#4a2f22', z: 5, h: 5 },
    { d: 'M89 82L111 82Q115 82 117 85L133 104Q134 106 133 109L127 119Q126 122 122 123L103 126Q100 126 97 126L78 123Q74 122 73 119L67 109Q66 106 67 104L83 85Q85 82 89 82Z', c: '#99684c', z: 8, h: 6, soft: 1 },
    { d: 'M97 86L103 86L100 89Z', c: '#5b3a2a', flat: 1 }, { d: 'M85 94L92 94L99 103L99 118L94 118L94 106Z', c: '#dfe2e4', z: 9, h: 2, metal: 1, logo: 1 }, { d: 'M115 94L108 94L101 103L101 118L106 118L106 106Z', c: '#dfe2e4', z: 9, h: 2, metal: 1, logo: 1 }] },
  // Opel: black leather with woven carbon at the top and the bottom, a wide oval airbag, two short lower arms
  astra: OPEL(true),
  zafira: { ...OPEL(false), bar: 1 },
  // BMW with the M badge: thick rim with thumb rests, round airbag with a seam, a flared lower arm
  bmw: { r: 86.5, w: 17, c: '#1c1c1d', stitch: '#3a3a3c', grip: [[196, 226, 4], [-46, -16, 4], [150, 170, 1.5], [10, 30, 1.5]], seg: [], parts: [
    ...both('M14 82Q36 82 62 72L52 116Q38 112 18 118Z', { arm: 1, c: '#202123', z: 3, h: 8, soft: 1 }), { arm: 1, d: 'M78 146L122 146Q126 164 143 172L132 184L68 184L57 172Q74 164 78 146Z', c: '#202123', z: 3, h: 8, soft: 1 },
    { d: 'M100 61Q124 62 143 74Q146 76 147 82L152 108Q153 114 148 121Q138 138 126 149Q116 156 100 156Q84 156 74 149Q62 138 52 121Q47 114 48 108L53 82Q54 76 57 74Q76 62 100 61Z', c: '#0e0e0f', z: 8, h: 9, soft: 1 },
    { d: 'M100 63Q123 64 141 76Q144 78 145 83L150 108Q151 113 146 120Q136 136 125 147Q115 154 100 154Q85 154 75 147Q64 136 54 120Q49 113 50 108L55 83Q56 78 59 76Q77 64 100 63Z', c: '#29292b', z: 11, h: 5, soft: 1 },
    ...both('M52 93.6L84 94.8L84 96L52 95Z', { c: '#0f0f10', flat: 1 }), { d: disc(100, 91, 16), c: '#1f1f21', z: 11.6, h: 2 },
    { d: disc(100, 91, 11.8), c: '#d7dadd', z: 12.6, h: 2, metal: 1, logo: 1 }, { d: disc(100, 91, 11), c: '#15161a', z: 13, h: 2, logo: 1 }, { d: disc(100, 91, 7), c: '#f1f3f5', z: 13.4, h: 2, logo: 1 }, { d: 'M100 91L100 84Q93 84.500 93 91Z', c: '#2f7fd0', z: 13.8, h: 1.500, logo: 1 }, { d: 'M100 91L100 98Q107 97.500 107 91Z', c: '#2f7fd0', z: 13.8, h: 1.500, logo: 1 },
    ...[[32.5, 90], [41.5, 85], [34.5, 99.5], [41.5, 95.5], [40, 105.5]].flatMap(([x, y]) => both(disc(x + 2.2, y + 2.2, 3.1), { c: '#323336', z: 6, h: 3, btn: 1 })),
    { d: rr(94, 164, 13, 6.4, 1), c: '#0b0b0c', z: 4.6, h: 2, logo: 1 }, { d: 'M96 169L97.600 165.500L99.200 165.500L97.600 169Z', c: '#4aa3e0', z: 5.4, h: 2, logo: 1 }, { d: 'M97.800 169L99.400 165.500L101 165.500L99.400 169Z', c: '#27408f', z: 5.4, h: 2, logo: 1 }, { d: 'M99.600 169L101.200 165.500L105.800 165.500L105.800 169Z', c: '#d5d8dc', z: 5.4, h: 2, metal: 1, logo: 1 }] },
  // Mazda 626 of the eighties: brown, a silver bow with two arms round a tapered brown pad
  mazda: { r: 88.5, w: 14, c: '#46362f', grip: [[-36, -24, 3], [204, 216, 3]], seg: [], parts: [
    ...both('M13 114L34 124L46 149L33 156Z', { arm: 1, c: '#46362f', z: 3, h: 8, soft: 1 }),
    { d: 'M79 75L121 75Q127 75 129 81L135 104Q137 108 142 110L168 124L156 148L140 138Q138 137 132 137L68 137Q62 137 60 138L44 148L32 124L58 110Q63 108 65 104L71 81Q73 75 79 75Z', c: '#c3c7ca', z: 5, h: 5, metal: 1 },
    { d: 'M81 78L119 78Q124 78 126 83L134 125Q135 134 127 134L73 134Q65 134 66 125L74 83Q76 78 81 78Z', c: '#54443d', z: 11, h: 7, soft: 1 },
    { d: rr(92, 109, 15, 15, 1.5), c: '#2c221e', z: 11.6, h: 2, logo: 1 }, { d: rr(93.2, 110.2, 12.6, 9.4, .8), c: '#e3e6e8', z: 12.4, h: 2, metal: 1, logo: 1 }], text: ['mazda', 99.5, 123.2, 3.9, '#dfe2e4'] },
  // ML 550: burr walnut above and below, grey leather at the sides, a wide grey pad with four keys a side, two silver lower arms
  atlas: { r: 86, w: 17, c: '#626866', stitch: '#8d9391', grip: [[150, 192, 2.5], [-12, 30, 2.5]], seg: [[197, 343, '#a8481a', 'wood'], [64, 116, '#a8481a', 'wood']], parts: [
    ...both('M63 131L78 141L52 181L36 169Z', { arm: 1, c: '#c9ccce', z: 3, h: 6, metal: 1 }), ...both('M66 138L72 142L50 175L44 171Z', { arm: 1, c: '#5d6163', z: 4, h: 6 }),
    ...both('M14 92Q22 90 31 88L29 111Q22 112 15 113Z', { arm: 1, c: '#626866', z: 3, h: 7, soft: 1 }),
    { d: 'M100 71Q126 72 142 79Q156 86 171 88Q176 98 174 110Q160 112 147 119Q136 126 130 137Q124 148 116 151Q110 153 100 153Q90 153 84 151Q76 148 70 137Q64 126 53 119Q40 112 26 110Q24 98 29 88Q44 86 58 79Q74 72 100 71Z', c: '#9a9b9d', z: 9, h: 8, soft: 1 },
    ...both('M57 80L58.200 80L56.400 120L55 119Z', { c: '#66686b', flat: 1 }),
    ...both(rr(32.5, 93, 9, 6, 2.5), { c: '#b4b5b7', z: 10, h: 3, btn: 1 }), ...both(rr(44.5, 92, 9, 6, 2.5), { c: '#b4b5b7', z: 10, h: 3, btn: 1 }), ...both(rr(31.5, 102.5, 9, 6, 2.5), { c: '#b4b5b7', z: 10, h: 3, btn: 1 }), ...both(rr(43.5, 104, 9, 6, 2.5), { c: '#b4b5b7', z: 10, h: 3, btn: 1 }),
    { d: disc(100, 108, 15.5), c: '#8a8b8d', z: 9.8, h: 2 }, { d: disc(100, 108, 13.4), hole: disc(100, 108, 11.4), c: '#dfe2e5', z: 11.4, h: 2, metal: 1, logo: 1 }, { d: star(100, 108, 12), c: '#dfe2e5', z: 11.4, h: 2, metal: 1, logo: 1 }] },
  // the big Mercedes truck: black, a shield-shaped airbag, key blocks with a small screen, two broad lower arms
  hauler: TRUCK(true), hxcrane: TRUCK(false), hxcargo: TRUCK(false),
};
const DEFS = '<defs><linearGradient id="whT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".45" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient><linearGradient id="whM" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#000" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient></defs>';
const tint = (c, k) => { const n = parseInt(c.slice(1), 16); return '#' + [16, 8, 0].map(s => { const v = n >> s & 255; return Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k)))).toString(16).padStart(2, '0'); }).join(''); };
// how much thicker the rim is at an angle: thumb rests swell and fade softly
const deg = a => ((a % 360) + 360) % 360, inside = (a, f, t) => deg(a - f) <= t - f, swell = (o, a) => (o.grip || []).reduce((m, [f, t, w]) => inside(a, f, t) ? Math.max(m, w * Math.sin(Math.PI * deg(a - f) / (t - f)) ** .7) : m, 0);
// a round tube seen from the front: dark at its edges, light along its crown. a to b in degrees
// how far the rim is pushed in at the bottom of a wheel that is flat there
const flatAt = (o, a) => { const s = Math.sin(a * Math.PI / 180); return o.flat && s > 0 ? Math.max(0, o.r - o.flat / s) : 0; };
const band = (o, a, b, k, up = 0) => { const q = []; for (let t = a; t < b; t += 3) q.push(t); q.push(b); const at = (t, r) => P(t, r - flatAt(o, t)).join(' '), out = q.map(t => at(t, o.r + up + o.w * k / 2)), inn = q.map(t => at(t, o.r + up - (o.w / 2 + swell(o, t)) * k)); return b - a >= 360 ? `M${out.join('L')}ZM${inn.join('L')}Z` : `M${out.join('L')}L${inn.reverse().join('L')}Z`; };
const tube = (o, a, b, c) => { const f = (k, q, up = 0) => fill(band(o, a, b, k, up), q, 'fill-rule="evenodd"'); return f(1, tint(c, -.62)) + f(.87, tint(c, -.2)) + f(.6, c, .4) + f(.24, tint(c, .13), 1.6); };
const piece = q => { const d = q.hole ? q.d + q.hole : q.d, x = q.hole ? 'fill-rule="evenodd"' : ''; let s = fill(d, q.c, `${x} ${q.flat ? '' : `stroke="${tint(q.c, -.6)}" stroke-width="${q.btn || q.logo ? .5 : 1}"`}`); if (!q.flat && (q.soft || q.metal || q.btn)) s += fill(d, q.metal ? 'url(#whM)' : 'url(#whT)', x); return s; };
function art(o) {
  let s = DEFS + o.parts.filter(q => q.arm).map(piece).join('') + tube(o, 0, 360, o.c); // the arms run in under the rim
  if (o.stitch) s += line('M' + Array.from({ length: 121 }, (_, i) => P(i * 3, o.r - o.w / 2 + 1.6 - flatAt(o, i * 3)).join(' ')).join('L'), .9, o.stitch, 'stroke-dasharray="2 1.800"');
  for (const [a, b, c, k] of o.seg) { s += tube(o, a, b, c); if (k === 'wood') for (const [r, q, d] of [[-5, .5, '9 5 17 3'], [-2.5, .35, '21 7 6 4'], [1, .4, '13 4 25 6'], [4.5, .5, '7 3 19 5']]) s += line(arc(o.r + r, a + 1, b - 1), 1.1, '#4d1c08', `opacity="${q}" stroke-dasharray="${d}"`); else for (const r of [-6, -3, 0, 3, 6]) s += line(arc(o.r + r, a + 1, b - 1), 1.5, '#6a6f76', `opacity=".55" stroke-dasharray="1.500 1.500" stroke-dashoffset="${r / 3 & 1 ? 1.5 : 0}"`);
    s += line(arc(o.r + 3.4, a + 4, b - 4), 2.4, '#fff', `opacity="${k === 'wood' ? .55 : .3}" stroke-linecap="round"`) + [a, b].map(q => spoke(q, o.r - o.w / 2, o.r + o.w / 2, .7, .7, '#0c0b0a')).join(''); }
  s += line(arc(o.r + 2, 225, 315), 2, '#fff', 'opacity=".16" stroke-linecap="round"');
  s += o.parts.filter(q => !q.arm).map(piece).join('');
  if (o.text) s += `<text x="${o.text[1]}" y="${o.text[2]}" font-size="${o.text[3]}" font-weight="700" text-anchor="middle" font-family="sans-serif" fill="${o.text[4]}">${o.text[0]}</text>`; return s;
}
const SCORPION = () => { const d = 'M42 152A78 78 0 1 1 158 152Z'; return spoke(-8, 18, 74, 11, 13, '#2a2b2f', EDGE) + spoke(188, 18, 74, 11, 13, '#2a2b2f', EDGE) + fill('M90 118H110L118 150H82Z', '#2a2b2f', EDGE) + line(d, 21, '#5b2a10', 'stroke-linejoin="round"') + line(d, 17, '#d5701f', 'stroke-linejoin="round"') + line(d, 13, '#eb8a35', 'stroke-linejoin="round" stroke-dasharray="1.4 2.4" opacity=".6"') + line('M94 12V32M106 12V32', 3, '#fff', 'opacity=".85"') + `<circle cx="100" cy="98" r="26" fill="#3a3c42" stroke="#111" stroke-width="2"/>` + dots([0, 60, 120, 180, 240, 300].map(a => [a, 19]), 3, '#c9ccd0', 'stroke="#333"') + `<circle cx="100" cy="98" r="9" fill="#d9432b" stroke="#111" stroke-width="1.5"/>` + dots([[-7, 48], [187, 48]], 6, '#f2c230', 'stroke="#111" stroke-width="1.5"') + dots([[-7, 62], [187, 62]], 4.4, '#58b35a', 'stroke="#111" stroke-width="1.5"') + line(arc(78, 225, 315), 2.6, '#fff', 'opacity=".25" stroke-linecap="round"'); };
export const WHEELS = [...Object.keys(W), 'scorpion'];
export const wheelArt = id => `<g data-car="${id}">${W[id] ? art(W[id]) : SCORPION()}</g>`;
W.sprinter = { ...W.atlas, r: 90, w: 15, c: '#26282c', stitch: '#4a4d52', seg: [], parts: W.atlas.parts.map(q => ({ ...q, c: { '#626866': '#26282c', '#9a9b9d': '#2f3136', '#5d6163': '#3a3c41', '#66686b': '#1b1c1f', '#8a8b8d': '#1b1c1f' }[q.c] || q.c })) }; // the ML's wheel in black, without the wood
export const sameWheel = (id, of) => { if (W[of]) W[id] = { ...W[of], text: null, parts: W[of].parts.filter(q => !q.logo) }; else { delete W[id]; SOLID[id] = SOLID[of]; } }; // an imported car borrows one, without the badge

const SOLID = {
  scorpion: { rim: '#d5701f', sp: [[-8, .042], [188, .042], [90, .036]], sc: '#2a2b2f', hub: '#3a3c42', round: .048, mark: '#d9432b', t: .019, r: .86, flat: .66 },
};
const paint = (g, col) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(), p = g.attributes.position; for (let i = 0; i < n; i++) k.set(typeof col === 'function' ? col(Math.atan2(p.getY(i), p.getX(i))) : col).toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
function outline(d, k, S = THREE.Shape) { const s = new S(), X = v => (v - C) * k, Y = v => (C - v) * k; for (const [, c, a] of d.matchAll(/([MLCQ])([^MLCQZ]*)/g)) { const n = a.trim().split(/[\s,]+/).map(Number), p = n.map((v, i) => i % 2 ? Y(v) : X(v)); if (c === 'M') s.moveTo(...p); else if (c === 'L') s.lineTo(...p); else if (c === 'Q') s.quadraticCurveTo(...p); else s.bezierCurveTo(...p); } return s; }
// the solid wheel out of the same shapes, facing z, for a rim of about R metres
function solid(o, R) {
  const k = R / 86, r = o.r * k, rim = new THREE.TorusGeometry(r, o.w * k / 2, 10, 56), p = rim.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(-y, x) * 180 / Math.PI, g = swell(o, a), fl = flatAt(o, a) * k; if (!g && !fl) continue; const q = Math.hypot(x, y), e = 1 + g / o.w * 1.4, n = r + (q - r) * (q < r ? e : 1) - fl; p.setXYZ(i, x / q * n, y / q * n, p.getZ(i) * (1 + g / o.w * .5)); } rim.computeVertexNormals();
  const l = [paint(rim, a => { const q = -a * 180 / Math.PI, s = o.seg.find(([f, t]) => inside(q, f, t)); return s ? s[2] : o.c; })];
  for (const q of o.parts) { if (q.flat) continue; const s = outline(q.d, k), h = q.h * k, b = q.soft ? 2.2 * k : q.logo ? 0 : .5 * k; if (q.hole) s.holes.push(outline(q.hole, k, THREE.Path)); const g = new THREE.ExtrudeGeometry(s, { depth: h, curveSegments: q.logo || q.btn ? 4 : 7, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: q.soft ? 3 : 1 }); l.push(paint(g.translate(0, 0, q.z * k - h - b), q.c)); }
  return l;
}
export function wheelParts(id, R) {
  if (W[id]) return solid(W[id], R);
  const s = SOLID[id], r = R * s.r, rim = new THREE.TorusGeometry(r, s.t, 8, 40); if (s.flat) { const p = rim.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(p.getY(i), -r * s.flat + (p.getY(i) + r * s.flat) * .12)); rim.computeVertexNormals(); }
  const l = [paint(rim, s.two ? a => s.on(a) ? s.two : s.rim : s.rim)];
  for (const [a, w] of s.sp) { const t = -a * Math.PI / 180, len = s.flat && a === 90 ? r * s.flat : r; l.push(paint(new THREE.BoxGeometry(len, w, .012).translate(len / 2, 0, -.004).rotateZ(t), s.sc)); }
  l.push(paint(s.round ? new THREE.CylinderGeometry(s.round, s.round * 1.05, .034, 18).rotateX(Math.PI / 2) : new THREE.BoxGeometry(s.pad[0], s.pad[1], .034), s.hub), paint(new THREE.CylinderGeometry(.017, .017, .008, 14).rotateX(Math.PI / 2).translate(0, 0, .020), s.mark)); return l;
}
