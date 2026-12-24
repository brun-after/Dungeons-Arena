// As viradas de luz do Mundo (24/12/2026, D-242): o dia vira noite e a noite vira dia na mesma cena, com o relógio
// acelerado, na GPU do aparelho. Anota o maior quadro de cada trecho e em que ponto da noite ele caiu: uma virada que
// recompila os programas de vídeo aparece aqui como um quadro de segundos. `programas` conta os que foram ligados no
// trecho: na virada tem de ser zero, e é o número que não depende de quanto a máquina está ocupada.
//   npm run build && node tools/bench/viradas-de-luz.mjs [--dist dist] [--rotulo agora] [--params "&monstros=20"] [--aquecer 12]
//   `--de noite` entra no jogo de noite (a primeira virada é o amanhecer).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';
import BALANCE from '../../src/data/balance.json' with { type: 'json' };

const args = process.argv.slice(2);
const valor = (nome, padrao) => { const i = args.indexOf(`--${nome}`); return i >= 0 ? (args[i + 1] ?? padrao) : padrao; };
const DIST = valor('dist', 'dist');
const DE_NOITE = valor('de', 'dia') === 'noite';
const EXTRA = valor('params', '&monstros=20');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm' };

const servidor = createServer((req, res) => {
  const caminho = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
  readFile(join(DIST, caminho)).then((dados) => {
    res.writeHead(200, { 'content-type': TIPOS[extname(caminho)] ?? 'application/octet-stream' });
    res.end(dados);
  }, () => { res.writeHead(404); res.end(); });
});
await new Promise((r) => { servidor.listen(0, '127.0.0.1', r); });
const base = `http://127.0.0.1:${servidor.address().port}/`;

const MIN = 60_000;
const m = BALANCE.mundo.ciclo.minutos;
const ciclo = (m.amanhecer + m.dia + m.entardecer + m.noite) * MIN;
// O relógio da página começa no meio do dia; `__hora(ms)` salta para um ponto do ciclo e `__vezes` acelera.
const inicioDoCiclo = Math.floor(Date.now() / ciclo) * ciclo;
const meioDoDia = (m.amanhecer + m.dia / 2) * MIN;
const entardecer = (m.amanhecer + m.dia) * MIN;
const noite = entardecer + m.entardecer * MIN;

const navegador = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 } });
  pagina.on('pageerror', (e) => { console.error('erro na página:', e.message); });
  await pagina.addInitScript(([zero, meio]) => {
    const real = Date.now.bind(Date);
    let base = zero + meio, desde = real(), vezes = 1;
    Date.now = () => Math.round(base + (real() - desde) * vezes);
    globalThis.__relogio = (ms, v) => { base = zero + ms; desde = real(); vezes = v; };
    globalThis.__quadros = [];
    globalThis.__programas = 0;
    for (const G of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) {
      const ligar = G.prototype.linkProgram;
      G.prototype.linkProgram = function (p) { globalThis.__programas++; ligar.call(this, p); };
    }
    let ultimo = performance.now();
    const vigiar = () => {
      const agora = performance.now();
      globalThis.__quadros.push([agora - ultimo, Date.now() - zero]);
      ultimo = agora;
      globalThis.requestAnimationFrame(vigiar);
    };
    globalThis.requestAnimationFrame(vigiar);
  }, [inicioDoCiclo, DE_NOITE ? noite + 5000 : meioDoDia]);
  await pagina.goto(`${base}?bench=mundo&regiao=vila_do_centro&cena=3d&qualidade=alto&perf=1${EXTRA}`);
  await pagina.waitForFunction(() => globalThis.cena3dJogo !== undefined, null, { timeout: 90_000 });
  await pagina.waitForTimeout(Number(valor('aquecer', '12')) * 1000);
  const trecho = async (nome, de, ate, segundos) => {
    await pagina.evaluate(([x, v]) => { globalThis.__relogio(x, v); globalThis.__quadros.length = 0; globalThis.__programas = 0; }, [de, (ate - de) / (segundos * 1000)]);
    await pagina.waitForTimeout(segundos * 1000);
    const [q, programas] = await pagina.evaluate(() => [globalThis.__quadros, globalThis.__programas]);
    const ordem = q.map(([ms]) => ms).sort((a, b) => a - b);
    const longos = q.filter(([ms]) => ms > 100).map(([ms, em]) => `${Math.round(ms)} ms aos ${Math.round(((em - de) / (ate - de)) * 100)}%`);
    console.log(`${valor('rotulo', 'agora')} | ${nome.padEnd(11)} | ${q.length} quadros | mediana ${ordem[ordem.length >> 1]?.toFixed(1)} | p95 ${ordem[Math.floor(ordem.length * 0.95)]?.toFixed(1)} | pior ${Math.round(ordem.at(-1) ?? 0)} ms | programas ${programas} | acima de 100: ${longos.join(', ') || 'nenhum'}`);
  };
  if (DE_NOITE) {
    await trecho('noite', noite + 5000, noite + 9000, 4);
    await trecho('amanhecer', ciclo, ciclo + m.amanhecer * MIN, 9);
    await trecho('dia', ciclo + meioDoDia, ciclo + meioDoDia + 4000, 4);
    await trecho('entardecer', ciclo + entardecer, ciclo + noite, 7);
  } else {
    await trecho('dia', meioDoDia, meioDoDia + 4000, 4);
    await trecho('entardecer', entardecer, noite, 9);
    await trecho('noite', noite, noite + 4000, 4);
    await trecho('amanhecer', ciclo, ciclo + m.amanhecer * MIN, 7);
    await trecho('entardecer 2', ciclo + entardecer, ciclo + noite, 5);
  }
  console.log('gpu', await pagina.evaluate(() => { const g = globalThis.document.querySelector('.palco-3d-jogo')?.getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; }));
} finally {
  await navegador.close();
  servidor.close();
}
