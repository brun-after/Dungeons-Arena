// Na raiz do repositório: node tools/relatorios/capturar-defesas.mjs
// CHROME_BIN seleciona o executável do Chromium. Sem ele é usado o Chrome instalado.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { globSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capturarFormaEspectral } from './capturar-forma-espectral.mjs';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const espectral = process.argv.includes('--forma-espectral');
const referencia = process.argv.find(arg => arg.startsWith('--referencia='))?.slice('--referencia='.length);
const raizReferencia = espectral && referencia ? resolve(referencia) : null;
const publico = resolve(raiz, 'public');
const assets = resolve(raiz, 'src/assets');
const urlAsset = arquivo => '/arte/' + relative(raizReferencia && arquivo.startsWith(raizReferencia + sep) ? resolve(raizReferencia, 'src/assets') : assets, arquivo).split(sep).join('/');
const atlas = await build({ absWorkingDir: raiz, entryPoints: ['src/render/modelos/atlas.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { moduloDoAtlas } = await import('data:text/javascript;base64,' + Buffer.from(atlas.outputFiles[0].contents).toString('base64'));
// O cliente usa import.meta.glob do Vite para localizar a arte. Aqui as URLs apontam para os mesmos arquivos no disco.
const arte = { name: 'arte-local', setup(plugin) {
  plugin.onResolve({ filter: /^virtual:atlas-criaturas$/ }, () => ({ path: 'criaturas', namespace: 'atlas' }));
  plugin.onLoad({ filter: /.*/, namespace: 'atlas' }, () => ({ contents: moduloDoAtlas() }));
  plugin.onResolve({ filter: /\?url$/ }, arg => ({ path: resolve(arg.resolveDir, arg.path.slice(0, -4)), namespace: 'url-arte' }));
  plugin.onLoad({ filter: /.*/, namespace: 'url-arte' }, arg => ({ contents: 'export default ' + JSON.stringify(urlAsset(arg.path)) }));
  plugin.onLoad({ filter: /\.ts$/ }, async arg => {
    const original = await readFile(arg.path, 'utf8');
    if (!original.includes('import.meta.glob')) return;
    const contents = original.replace(/import\.meta\.glob(?:<string>)?\('([^']+)',\s*\{([^}]*)\}\)/g, (_, padrao, opcoes) => {
      const pasta = dirname(arg.path);
      return '{' + globSync(resolve(pasta, padrao).split(sep).join('/')).map(arquivo => {
        const chave = relative(pasta, arquivo).split(sep).join('/');
        const url = JSON.stringify(urlAsset(arquivo));
        return JSON.stringify(chave) + ':' + (opcoes.includes('eager: true') ? url : '()=>Promise.resolve(' + url + ')');
      }).join(',') + '}';
    });
    return { contents, loader: 'ts' };
  });
} };
const opcoes = { absWorkingDir: raiz, bundle: true, format: 'iife', globalName: 'Prova', write: false, minify: true, plugins: [arte], define: { 'import.meta.env': '{}' } };
const entradaEspectral = 'tools/relatorios/cena-forma-espectral.ts';
const codigo = await build({ ...opcoes, entryPoints: [espectral ? entradaEspectral : 'tools/relatorios/cena-defesas.ts'] });
const codigoReferencia = raizReferencia ? await build({ ...opcoes, stdin: {
  contents: await readFile(resolve(raiz, entradaEspectral), 'utf8'), resolveDir: resolve(raizReferencia, 'tools/relatorios'), loader: 'ts',
} }) : null;
const roteiro = codigo.outputFiles[0].text;
const browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader'] });
async function capturar() {
  const contexto = await browser.newContext({ viewport: espectral ? { width: 720, height: 440 } : { width: 650, height: 360 }, deviceScaleFactor: espectral ? 2 : 1, reducedMotion: 'no-preference' });
  const css = await readFile(resolve(raiz, 'src/estilos.css'), 'utf8');
  const pagina = '<meta charset=utf-8><main id="app"></main><script src="/cena.js"></script>';
  await contexto.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.host !== 'prova.local') return route.abort();
    const caminho = decodeURIComponent(url.pathname);
    if (caminho === '/') return route.fulfill({ contentType: 'text/html', body: url.searchParams.has('referencia') ? pagina.replace('/cena.js', '/referencia.js') : pagina });
    if (caminho === '/referencia.js' && codigoReferencia) return route.fulfill({ contentType: 'text/javascript', body: codigoReferencia.outputFiles[0].text });
    if (caminho === '/cena.js') return route.fulfill({ contentType: 'text/javascript', body: roteiro });
    const base = caminho.startsWith('/arte/') ? assets : publico;
    const arq = resolve(base, '.' + (base === assets ? caminho.slice(5) : caminho));
    if (!arq.startsWith(base + sep)) return route.abort();
    try { await route.fulfill({ path: arq }); } catch { await route.fulfill({ status: 404, body: '' }); }
  });
  if (espectral) {
    await capturarFormaEspectral({ contexto, browser, css, raiz, comparar: !!codigoReferencia });
    return;
  }
  const provas = [];
  for (const tipo of process.argv.includes('--somente-camuflagem') ? [] : ['santuario', 'barreira']) {
    console.log('Abrindo cena de ' + tipo);
    const aba = await contexto.newPage();
    aba.on('pageerror', erro => console.error(erro));
    await aba.goto('http://prova.local/');
    await aba.addStyleTag({ content: css + '\n.camada-ui{display:none}' });
    await aba.evaluate(async tipo => { globalThis.prova = await globalThis.Prova.preparar(tipo, false); }, tipo);
    await aba.evaluate(() => globalThis.prova.quadro());
    const antes = await aba.evaluate(() => globalThis.prova.dados());
    const primeiro = await aba.locator('.palco canvas').screenshot();
    await aba.evaluate(async () => {
      globalThis.prova.usar();
      await new Promise(resolve => {
        const inicio = performance.now();
        function passo() { globalThis.prova.quadro(); if (performance.now() - inicio < 160) globalThis.requestAnimationFrame(passo); else resolve(); }
        globalThis.requestAnimationFrame(passo);
      });
    });
    const depois = await aba.evaluate(() => globalThis.prova.dados());
    const segundo = await aba.locator('.palco canvas').screenshot();
    if (depois.aliado <= antes.aliado || (tipo === 'santuario' ? !depois.enraizado || depois.centroPreso || depois.centro !== antes.centro
      : depois.paredes.length !== 3 || depois.cura !== 1)) throw Error('Demonstração divergente: ' + JSON.stringify(depois));
    provas.push({ tipo, antes, depois, primeiro: primeiro.toString('base64'), segundo: segundo.toString('base64') });
    await aba.close();
  }
  const folha = await browser.newPage({ viewport: { width: 1360, height: 1110 }, deviceScaleFactor: 1 });
  const cartao = (prova, momento) => {
    const d = prova[momento];
    const foto = prova[momento === 'antes' ? 'primeiro' : 'segundo'];
    const estado = prova.tipo === 'santuario'
      ? 'Hostil na borda · ' + d.inimigo + ' PV · ' + (d.enraizado ? 'enraizado' : 'livre') + ' | Hostil no interior · ' + d.centro + ' PV · ' + (d.centroPreso ? 'enraizado' : 'livre')
      : d.paredes.length + ' segmentos sólidos | ' + (d.cura ? 'Campo de cura · raio ' + d.cura : 'Sem campo');
    return '<article><img src="data:image/png;base64,' + foto + '"><div><b>' + (momento === 'antes' ? 'Antes' : 'Após a chegada e o primeiro pulso') +
      '</b> · Aliado ' + d.aliado + ' PV<br>' + estado + '</div></article>';
  };
  await folha.setContent('<meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;padding:20px 24px;background:#171923;color:#f0eee3;font:16px system-ui}h1{font-size:29px;margin:0 0 5px}p{color:#c5c2ba;margin:0 0 12px}h2{font-size:20px;margin:12px 0 7px}section{display:grid;grid-template-columns:1fr 1fr;gap:12px}article{background:#252a36}img{display:block;width:100%}article div{padding:8px 10px;line-height:1.5}b{color:#a9e3be}</style><h1>Santuário e Barreira de luz</h1><p>Cena isométrica do jogo · Sala aberta · Semente 9 · Vida e estados lidos da simulação</p>' +
    provas.map(p => '<h2>' + (p.tipo === 'santuario' ? 'Santuário' : 'Barreira de luz') + '</h2><section>' + cartao(p, 'antes') + cartao(p, 'depois') + '</section>').join(''));
  await folha.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
  const pasta = resolve(raiz, 'docs/imagens');
  await mkdir(pasta, { recursive: true });
  if (provas.length) await folha.locator('body').screenshot({ path: resolve(pasta, 'aceite-santuario-barreira.png') });
  console.log(provas.map(({ tipo, antes, depois }) => ({ tipo, antes, depois })));
  const filas = [];
  for (const lado of ['dono', 'hostil']) {
    const aba = await contexto.newPage();
    await aba.goto('http://prova.local/');
    await aba.addStyleTag({ content: css + '\n.camada-ui{display:none}' });
    await aba.evaluate(async lado => { globalThis.prova = await globalThis.Prova.prepararCamuflagem(lado); }, lado);
    await aba.evaluate(async () => {
      const inicio = performance.now();
      do { await new Promise(globalThis.requestAnimationFrame); globalThis.prova.quadro(); } while (performance.now() - inicio < 750);
    });
    const celulas = [];
    for (const etapa of ['antes', 'durante', 'revelado']) {
      if (etapa === 'durante') await aba.evaluate(() => globalThis.prova.andar());
      if (etapa === 'revelado') await aba.evaluate(() => globalThis.prova.revelar());
      const dados = await aba.evaluate(() => globalThis.prova.dados());
      if (dados.oculto !== (lado === 'hostil' && etapa === 'durante') || (etapa === 'durante' && (dados.alfa !== 0.5 || dados.y === 6)) ||
        (etapa === 'revelado' && dados.alfa !== 1)) throw Error('Camuflagem divergente: ' + JSON.stringify({ lado, etapa, dados }));
      const foto = await aba.locator('.palco canvas').screenshot();
      const legenda = etapa === 'antes' ? 'Antes de camuflar' : etapa === 'durante' ? 'Durante a rota' : 'Revelação pelo ataque';
      const corpo = dados.oculto ? 'oculto' : dados.alfa < 1 ? 'translúcido' : 'visível';
      celulas.push('<article><img src="data:image/png;base64,' + foto.toString('base64') + '"><div><b>' + legenda + '</b><br>Arqueiro ' + corpo + '</div></article>');
    }
    filas.push('<h2>' + (lado === 'dono' ? 'Visão de quem lançou' : 'Visão do oponente') + '</h2><section>' + celulas.join('') + '</section>');
    await aba.close();
  }
  await folha.setContent('<meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;padding:20px 24px;background:#171923;color:#f0eee3;font:16px system-ui}h1{font-size:29px;margin:0 0 5px}p{color:#c5c2ba;margin:0 0 12px}h2{font-size:20px;margin:12px 0 7px}section{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}article{background:#252a36}img{display:block;width:100%}article div{padding:8px 10px;line-height:1.5}b{color:#a9e3be}</style><h1>Camuflagem do Arqueiro em PvP</h1><p>Modo Livre · Duas perspectivas da mesma rota · Simulação local, cena isométrica</p>' + filas.join(''));
  await folha.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
  const altura = await folha.locator('section').last().evaluate(el => Math.ceil(el.getBoundingClientRect().bottom + 20));
  await folha.screenshot({ path: resolve(pasta, 'aceite-camuflagem-pvp.png'), clip: { x: 0, y: 0, width: 1360, height: altura } });
}
try { await capturar(); } finally { await browser.close(); }
