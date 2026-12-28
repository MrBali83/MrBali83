import { build } from 'esbuild'; import fs from 'fs'; import { createHash } from 'crypto';
// node build.mjs         the game, dist/index.html
// node build.mjs sample  the small example of a new game on the same engine, dist/sample.html (never part of the app)
if (process.argv[2] === 'sample') {
  const r = await build({ entryPoints: ['sample/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome80', write: false, legalComments: 'none', loader: { '.ogg': 'binary', '.webp': 'dataurl' } });
  const h = fs.readFileSync('sample/index.html', 'utf8').replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')); fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/sample.html', h); console.log('dist/sample.html', (h.length / 1024).toFixed(0) + ' KB'); process.exit(0);
}
const mf = fs.readFileSync('android/AndroidManifest.xml', 'utf8'), get = k => mf.match(new RegExp(`android:${k}="([^"]+)"`))[1];
const NAME = get('label'); // the name of the game stands only here, in the manifest: change it there and every screen follows
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome80', write: false, define: { __GAME__: JSON.stringify(NAME), __VERSION__: JSON.stringify(get('versionName')), __BUILD__: JSON.stringify(get('versionCode')), __BID__: '"{BUILDID}"' }, legalComments: 'none', loader: { '.ogg': 'binary', '.webp': 'dataurl' } });
const f = w => `@font-face{font-family:"Saira Condensed";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
let h = fs.readFileSync('src/index.html', 'utf8').replaceAll('{GAME}', NAME).replace('{GAME:LOGO}', NAME.replace(/ ?[A-Z][a-z]*$/, w => (w[0] === ' ' ? ' ' : '') + '<span>' + w.trim() + '</span>')).replace('/*FONTS*/', () => f(600) + f(700)).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
const id = `DL-${get('versionCode')}-${createHash('sha256').update(h).digest('hex').slice(0, 12)}`; h = h.replaceAll('{BUILDID}', id); // the same source always gives the same build number (docs/OWNERSHIP.md)
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', h); console.log(id, 'dist/index.html', (h.length / 1024).toFixed(0) + ' KB');
