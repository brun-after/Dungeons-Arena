import { build } from 'esbuild';
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const S = import.meta.dirname, R = path.resolve(S, '../..');
await build({ entryPoints: [path.join(S, 'src/runas-tecnomagia.ts')], bundle: true, format: 'esm', platform: 'node', outfile: path.join(S, 'tmp/runas.mjs'), alias: { '@render': path.join(R, 'src/render') }, tsconfigRaw: '{}' });
const { PECAS, PORCA, lados, caminho } = await import(pathToFileURL(path.join(S, 'tmp/runas.mjs')).href + '?' + Date.now());
const tudo = (v) => Object.fromEntries(PECAS.map((p) => [p, v]));
const runa = (e, d, v, x, y, t) => { const l = lados(e, d, v); const c = e === d ? ['#e07adf', '#e07adf'] : ['#ff9a5c', '#7cc4ff']; return `<g transform="translate(${x} ${y}) scale(${t / 100})"><path d="${caminho(l.esq)}" fill="${c[0]}"/><path d="${caminho(l.dir)}" fill="${c[1]}"/><path d="${caminho(PORCA)}" fill="#fff"/></g>`; };
let s = '';
['a', 'b'].forEach((v, j) => PECAS.forEach((p, i) => { s += runa(p, p, tudo(v), 20 + i * 180, 20 + j * 190, 150); s += runa(p, p, tudo(v), 20 + i * 90 , 1220 + j * 40, 26); }));
['a', 'b'].forEach((v, j) => { let n = 0; PECAS.forEach((p, i) => PECAS.slice(i + 1).forEach((q) => { s += runa(p, q, tudo(v), 20 + (n % 11) * 114, 420 + j * 260 + Math.floor(n / 11) * 120, 98); n++; })); });
{ let n = 0; const mix = Object.fromEntries(PECAS.map((p, i) => [p, i % 2 ? 'b' : 'a'])); PECAS.forEach((p, i) => PECAS.slice(i + 1).forEach((q) => { s += runa(p, q, mix, 20 + (n % 11) * 114, 950 + Math.floor(n / 11) * 120, 98); n++; })); }
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1290" height="1300"><rect width="1290" height="1300" fill="#14262a"/>${s}</svg>`;
fs.writeFileSync(path.join(S, 'tmp/folha.svg'), svg);
const req = createRequire(R + '/package.json'); const { chromium } = req('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1290, height: 1300 } }); await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: path.join(S, 'tmp/folha.png') }); await b.close();
