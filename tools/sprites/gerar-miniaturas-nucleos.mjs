// node tools/sprites/gerar-miniaturas-nucleos.mjs
// Marco 63 (23/12/2026, D-236): grava as miniaturas dos Núcleos do Artífice em src/assets/inventario/.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const destino = new URL('../../src/assets/inventario/', import.meta.url);
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await page.route('**/miniaturas', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await page.goto(server.resolvedUrls.local[0] + 'miniaturas');
  const { NOMES, FORMAS, ESTILOS } = await page.evaluate(async () => {
    const m = await import('/tools/sprites/miniaturas-nucleos.ts');
    globalThis.fotografar = m.fotografoDeNucleos();
    return { NOMES: m.NOMES, FORMAS: m.FORMAS, ESTILOS: m.ESTILOS };
  });
  const gravar = async (arquivo, ...pedido) => {
    const url = await page.evaluate((p) => globalThis.fotografar(...p), pedido);
    await writeFile(new URL(arquivo + '.webp', destino), Buffer.from(url.split(',')[1], 'base64'));
  };
  for (const nome of NOMES) {
    await gravar(`arma-${nome}`, nome, 'comum', 'medieval');
    for (const forma of FORMAS) for (const estilo of ESTILOS) await gravar(`formas/arma-${nome}~${forma}~${estilo}`, nome, forma, estilo);
    console.log(nome);
  }
} finally {
  await browser?.close();
  await server.close();
}
