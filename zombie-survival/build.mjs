import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
// node build.mjs   makes dist/index.html, the whole game in one file.
// The engine, the cars and the people are DriverBro's own and are never copied: every build takes the newest ones, so what gets better there gets better here.
const here = path.dirname(fileURLToPath(import.meta.url));
const engine = [process.env.ENGINE, '/mnt/project-files/driverbro/source/src/engine', '../../driverbro/source/src/engine', '../driverbro/src/engine'].filter(Boolean).map(p => path.resolve(here, p, 'index.js')).find(p => fs.existsSync(p) && fs.existsSync(path.join(path.dirname(p), 'damage.js')));
if (!engine) throw Error('DriverBro 4.1 or newer not found, set ENGINE to its src/engine folder');
const at = f => path.join(here, f), { version } = JSON.parse(fs.readFileSync(at('package.json'), 'utf8'));
const code = (f, k) => (fs.existsSync(f) && fs.readFileSync(f, 'utf8').match(new RegExp(`version${k}="([^"]+)"`)) || [])[1] || '?';
const r = await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'iife', target: 'chrome80', write: false, legalComments: 'none', alias: { engine, driverbro: path.resolve(path.dirname(engine), '..') }, nodePaths: [at('node_modules')], inject: [at('src/hypot.js')], define: { 'Math.hypot': 'hypot', __VERSION__: JSON.stringify(version), __BUILD__: JSON.stringify(code(at('android/AndroidManifest.xml'), 'Code')), __ENGINE__: JSON.stringify(code(path.resolve(path.dirname(engine), '../../android/AndroidManifest.xml'), 'Name')) }, loader: { '.ogg': 'binary', '.webp': 'dataurl' } });
const face = (name, w, f) => `@font-face{font-family:"${name}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(at(`node_modules/@fontsource/${f}-normal.woff2`)).toString('base64')}) format("woff2")}`;
const fonts = face('Saira Condensed', 600, 'saira-condensed/files/saira-condensed-latin-600') + face('Saira Condensed', 700, 'saira-condensed/files/saira-condensed-latin-700') + face('Saira Stencil One', 400, 'saira-stencil-one/files/saira-stencil-one-latin-400') + face('Jersey 10', 400, 'jersey-10/files/jersey-10-latin-400'); // the last one: pixel letters for the messages (OFL, free to embed)
// the pedals, the wheel and the buttons beside it are DriverBro's own too
const db = fs.readFileSync(path.resolve(path.dirname(engine), '../index.html'), 'utf8').split('\n'), one = t => { const l = db.filter(q => q.startsWith(t)); if (l.length !== 1) throw Error(`DriverBro's index.html changed: ${l.length} lines start with ${t}`); return l[0]; };
const css = db.slice(db.indexOf(one('#ped,#whl{')), db.indexOf(one('@media (orientation:landscape){#ped,#whl{')) + 1).join('\n').replace(/#hud[^{}]*\{[^{}]*\}/g, ''), pads = one('<div id="keys"') + one('<div id="ped"').split('<div id="goal">')[0];
// and where they stand: the ignition deep in the corner, the wheel right beside it. Without the progress bar and the cruise button, which have their own places here
const at0 = db.findIndex(q => q.startsWith('/* the ignition sits deep')); if (at0 < 0) throw Error("DriverBro's places for wheel and ignition were not found");
let at1 = at0 + 1; while (/^(#hud|\[data-|@media)/.test(db[at1]) && !/^#grips/.test(db[at1])) at1++;
const pos = db.slice(at0 + 1, at1).join('\n').replace(/[^{};]*(#goal|#kCru|#unlock)[^{}]*\{[^{}]*\}/g, '');
const gg = /<div class="gg">.*?<\/div><\/div>/.exec(one('<div id="hud"')); if (!gg) throw Error("DriverBro's gauges were not found"); // fuel and temperature
if (!/id="whlA"/.test(pads) || !/#whl\.honk/.test(css)) throw Error("DriverBro's pedals or wheel were not found");
const html = fs.readFileSync(at('src/index.html'), 'utf8').replace('/*PADSCSS*/', () => css).replace('/*PADPOS*/', () => pos).replace('<!--PADS-->', () => pads).replace('<!--GAUGES-->', () => gg[0]).replace('/*MAPS*/', `data:image/webp;base64,${fs.readFileSync(at('src/maps.webp')).toString('base64')}`).replace('/*VER*/', version).replace('/*FONTS*/', () => fonts).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync(at('dist'), { recursive: true }); fs.writeFileSync(at('dist/index.html'), html); console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB, engine from', path.relative(here, engine));
