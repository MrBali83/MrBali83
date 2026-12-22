import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome80', write: false, legalComments: 'none' });
const f = w => `@font-face{font-family:"Saira Condensed";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
let h = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => f(600) + f(700)).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', h); console.log('dist/index.html', (h.length / 1024).toFixed(0) + ' KB');
