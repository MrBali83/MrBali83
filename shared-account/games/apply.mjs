// Puts the account into a copy of a game's source:   node apply.mjs driverland /path/to/source
// It copies the shared files and the game's cloud.js, and makes the edits of <game>/edits.mjs. Every edit names the text it replaces, and that text must stand there exactly once; if it does not, nothing is written at all.
// Edits that are in already are left alone, also when the lines around them have changed since (a fourth entry says how to recognise one that a game has written differently), so the same command also brings the newest shared files into a source that has the account.
import fs from 'node:fs'; import path from 'node:path';
const [game, dir] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname), { edits } = await import(`./${game}/edits.mjs`), files = {}, first = {}, bad = [], times = (t, x) => t.split(x).length - 1; let had = 0;
const added = ([, was, now]) => { let i = 0, j = 0; while (i < was.length && was[i] === now[i]) i++; while (j < was.length - i && was.at(-1 - j) === now.at(-1 - j)) j++; return now.slice(i, now.length - j).trim(); }; // only what an edit puts in
const inside = (t, e) => { const x = added(e); return x.length > 12 && times(t, x) >= edits.filter(q => q[0] === e[0] && added(q) === x).length; };
for (const e of edits) { const [file, was, now, sign] = e, f = path.join(dir, file), t = files[f] ?? (first[f] = fs.readFileSync(f, 'utf8')), n = times(t, was); if (t.includes(now) || sign && sign.test(t) || inside(first[f], e)) { had++; continue; } if (n !== 1) bad.push(`${file}: found ${n} times: ${was.slice(0, 140)}`); else files[f] = t.replace(was, () => now); }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
for (const f in files) fs.writeFileSync(f, files[f]); for (const [a, b] of [['../sdk/account.js', 'account.js'], ['../sdk/sheet.js', 'sheet.js'], [`${game}/cloud.js`, 'cloud.js']]) fs.copyFileSync(path.join(here, a), path.join(dir, 'src', b));
console.log(`${edits.length - had} edits made in ${Object.keys(files).length} files, ${had} were in already. account.js, sheet.js and cloud.js are the newest`);
