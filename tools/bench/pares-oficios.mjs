// node tools/bench/pares-oficios.mjs resultado.json dist-base dist-novo [repetições]
import { chromium } from 'playwright';
import { preview } from 'vite';
import { writeFileSync } from 'node:fs';
import { freemem } from 'node:os';

const [arquivo, antes, depois, rodadas = '3'] = process.argv.slice(2);
if (!arquivo || !antes || !depois || antes === depois) throw Error('Indique o resultado e dois builds distintos.');
const perfis = ['minimo', 'baixo', 'medio', 'alto', 'auto'];
const amostras = [];
const servidores = [];
let browser;
try {
  for (const outDir of [antes, depois]) {
    servidores.push(await preview({ build: { outDir }, preview: { port: 4282 + servidores.length, host: '127.0.0.1', open: false, strictPort: true } }));
  }
  for (let n = 0; n < Number(rodadas); n++) {
    for (const [i, qualidade] of perfis.entries()) {
      for (const cena of ['padrao', 'carga']) {
        const ordem = (i + n + Number(cena === 'carga')) % 2 ? [1, 0] : [0, 1];
        if (process.argv.includes("--efeitos")) ordem.splice((n+i)%3,0,2);
        for (const pos of ordem) {
          const url = servidores[pos === 2 ? 1 : pos].resolvedUrls.local[0];
          const livreMB = Math.round(freemem() / 1048576);
          if (!browser?.isConnected()) browser = await chromium.launch({
            ...(process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }),
            args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
          });
          let page;
          try {
            page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
            page.on('pageerror', e => console.error(e.message));
            await page.goto(url + '?bench=' + cena + '&segundos=10&qualidade=' + qualidade + (pos === 2 ? '&forja=1' : ''), { waitUntil: 'domcontentloaded', timeout: 180000 });
            const r = JSON.parse(await page.locator('#resultado-bench').textContent({ timeout: 180000 }));
            if (r.cena !== cena || r.qualidade !== qualidade || !r.quadros) throw Error(JSON.stringify(r));
            if (pos === 2 && !r.efeitosDeForja) throw Error('A cena não emitiu poderes.');
            const versao = pos === 2 ? 'efeitos' : pos ? 'depois' : 'antes';
            amostras.push({ ...r, versao, livreMB, rodada: n + 1 });
            console.log(n + 1, versao, qualidade, cena, r.fps, r.p95Ms, livreMB);
            writeFileSync(arquivo, JSON.stringify(amostras, null, 2));
          } catch (erro) {
            console.error('Falhou', n + 1, pos, qualidade, cena, erro.message);
            process.exitCode = 1;
          } finally {
            await page?.close().catch(() => undefined);
          }
        }
      }
    }
  }
} finally {
  await browser?.close();
  for (const s of servidores) await s.close();
}
