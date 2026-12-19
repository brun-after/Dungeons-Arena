// node tools/bench/primeiro-efeito.mjs [ref] — tempos de CPU, sem esperar a GPU.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  ...(existsSync(chrome) && { executablePath: chrome }),
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const ref = process.argv[2];
  const pacotes = [];
  for (const versao of ref ? [ref, 'local'] : ['local']) {
    const anterior = versao !== 'local';
    const pacote = await build({
      bundle: true, write: false, format: 'iife', minify: true,
      plugins: anterior ? [{
        name: 'referencia',
        setup(b) {
          b.onLoad({ filter: /[\\/]render[\\/].*\.ts$/ }, args => {
            const arquivo = relative(process.cwd(), args.path).split(sep).join('/');
            if (!/^src\/render\/(particulas|vfx\/(pincel|diretor|marcas)|movimento\/(rastros-movimento|nuvem-nevoa))\.ts$/.test(arquivo)) return;
            return { loader: 'ts', contents: execFileSync('git', ['show', versao + ':' + arquivo], { encoding: 'utf8' }) };
          });
        },
      }] : [],
      stdin: { resolveDir: process.cwd(), contents: `
        import { Application, Container, Sprite, Texture } from 'pixi.js';
        import { SistemaParticulas } from './src/render/particulas';
        import { criarProjecao } from './src/render/projecao';
        import { DiretorVfx } from './src/render/vfx/diretor';
        import { ControladorImpacto } from './src/render/impacto';
        import { bolaDeFogo, relampago, circuloNoChao } from './src/render/vfx/blocos';
        import { gestoDoSolve } from './src/render/vfx/gestos-movimento-alquimista';
        import { RastrosDeMovimento } from './src/render/movimento/rastros-movimento';
        import { CorpoEmMovimento } from './src/render/movimento/corpo-movimento';
        ${anterior ? '' : "import { prepararEfeitos } from './src/render/vfx/preparar';"}
        window.medir = async () => {
          const app = new Application();
          await app.init({ width: 640, height: 360, preference: 'webgl', autoStart: false, backgroundAlpha: 0 });
          const chao = app.stage.addChild(new Container());
          const efeitos = app.stage.addChild(new Container());
          const proj = criarProjecao('cima', 12, 8);
          const p = new SistemaParticulas(efeitos, app.renderer, () => proj);
          p.limite = 600;
          const impacto = new ControladorImpacto(() => true);
          const d = new DiretorVfx({ chao, efeitos, particulas: p, impacto, reduzido: () => false });
          const r = new RastrosDeMovimento(chao, efeitos, new CorpoEmMovimento({}), {});
          const inicio = performance.now();
          ${anterior ? 'p.preparar(app.renderer)' : 'prepararEfeitos(app, p, d, r)'};
          const loading = performance.now() - inicio;
          if (d.animacoes || p.quantidade || impacto.ativosAgora) throw Error('Amostra ainda ativa');
          // Antes do primeiro combate o palco já apresentou sprites comuns.
          app.stage.addChild(new Sprite(Texture.WHITE));
          app.render();
          await new Promise(requestAnimationFrame);
          const de = { x: 3, y: 2 }, alvo = { x: 7, y: 3 };
          const quadros = [], vivas = [];
          for (let i = 0; i < 3; i++) {
            const t = performance.now();
            if (!i) {
              const c = d.cena();
              bolaDeFogo(c, alvo);
              relampago(c, () => de, () => alvo, 0xaabbff);
              circuloNoChao(c, () => alvo, 'circulo_runico', 0xffffff);
              gestoDoSolve(c, de, alvo, 350);
              for (let k = 0; k < 8; k++) p.emitir('explosao', 7, 3, 0xff8844);
            }
            d.quadro(16 * (i + 1));
            p.atualizar(16);
            app.render();
            quadros.push(performance.now() - t);
            vivas.push(p.quantidade);
            await new Promise(requestAnimationFrame);
          }
          d.destruir();
          r.destruir();
          p.destruir();
          app.destroy(true, { children: true });
          return { loading, quadros, vivas };
        };
      ` },
    });
    pacotes.push({ versao, content: pacote.outputFiles[0].text });
  }
  const resultados = [];
  for (let i = 0; i < 5; i++) {
    for (const { versao, content } of pacotes) {
      const page = await browser.newPage();
      await page.addScriptTag({ content });
      const dados = await page.evaluate('window.medir()');
      resultados.push({ versao, ...dados });
      await page.close();
    }
    pacotes.reverse();
  }
  for (const { versao } of pacotes) {
    const amostras = resultados.filter(r => r.versao === versao);
    const mediana = fn => amostras.map(fn).sort((a, b) => a - b)[2].toFixed(2);
    console.log(versao, { loadingMs: mediana(r => r.loading), primeiroMs: mediana(r => r.quadros[0]),
      picoMs: mediana(r => Math.max(...r.quadros)), vivas: amostras[0].vivas });
  }
} finally {
  await browser.close();
}
