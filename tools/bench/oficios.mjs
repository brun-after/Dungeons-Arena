// Depois do build, node tools/bench/oficios.mjs <destino.json> [repetições].
// Um contexto novo por amostra para o modo automático nunca herdar a qualidade anterior.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { writeFileSync } from 'node:fs';

const [arquivo, repeticoes = '5'] = process.argv.slice(2);
if (!arquivo) throw new Error('Indique o arquivo JSON de saída');
const servidor = await preview({ build: { outDir: process.argv[4] ?? 'dist' }, preview: { host: '127.0.0.1', port: 4261, open: false } });
const url = servidor.resolvedUrls.local[0];
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }),
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
const resultados = [];
try {
  for (let n = 0; n < Number(repeticoes); n++) {
    const niveis = ['minimo', 'baixo', 'medio', 'alto', 'auto'];
    for (const qualidade of n % 2 ? niveis.reverse() : niveis) {
      for (const cena of ['padrao', 'carga']) {
        const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
        page.on('pageerror', e => console.error(e.message));
        await page.goto(url + '?bench=' + cena + '&segundos=10&qualidade=' + qualidade, { waitUntil: 'domcontentloaded', timeout: 150000 });
        const r = JSON.parse(await page.locator('#resultado-bench').textContent({ timeout: 150000 }));
        if (r.qualidade !== qualidade || r.cena !== cena || !r.quadros) throw Error(JSON.stringify(r));
        const gpu = await page.evaluate(() => {
          const gl = globalThis.document.createElement('canvas').getContext('webgl2');
          const ext = gl?.getExtension('WEBGL_debug_renderer_info');
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'indisponível';
        });
        resultados.push({ ...r, gpu, rodada: n + 1 });
        console.log(n + 1, qualidade, cena, r.fps, r.quadros, r.p95Ms);
        writeFileSync(arquivo, JSON.stringify(resultados, null, 2));
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
  await servidor.close();
}
