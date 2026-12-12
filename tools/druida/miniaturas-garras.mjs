// Marco 61 (12/12/2026, D-223): grava as miniaturas das garras (node tools/druida/miniaturas-garras.mjs).
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import armas from '../../src/data/armas.json' with { type: 'json' };

const pasta = new URL('../../src/assets/inventario/', import.meta.url);
await mkdir(new URL('formas/', pasta), { recursive: true });
const garras = Object.entries(armas.armas).filter(([, a]) => a.familia === 'garras').map(([id]) => id);
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
let browser;
const gravar = (nome, webp) => writeFile(new URL(nome + '.webp', pasta), Buffer.from(webp.split(',')[1], 'base64'));
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await page.route('**/miniaturas', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await page.goto(server.resolvedUrls.local[0] + 'miniaturas');
  await page.evaluate(async () => { const { fotografoDeGarras } = await import('/tools/sprites/miniaturas-garras.ts'); globalThis.fotografar = fotografoDeGarras(); });
  const foto = (nome, forma, estilo) => page.evaluate(([n, f, e]) => globalThis.fotografar(n, f, e), [nome, forma, estilo]);
  // O item fixo das garras de ferro (o da partida) e a base de cada garra.
  await gravar('fixo-garras_de_ferro', await foto('garras', 'comum', 'medieval'));
  for (const nome of garras) {
    await gravar('arma-' + nome, await foto(nome, 'comum', 'medieval'));
    for (const forma of ['comum', 'epica', 'lendaria', 'ultima']) for (const estilo of ['colorida', 'medieval', 'arcana']) {
      await gravar('formas/arma-' + nome + '~' + forma + '~' + estilo, await foto(nome, forma, estilo));
    }
    console.log(nome);
  }
} finally {
  await browser?.close();
  await server.close();
}
