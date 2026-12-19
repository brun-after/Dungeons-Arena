// Uso na raiz: node tools/bench/destrocos.mjs [ref-sem-destrocos] [ref-sem-cache]
// Mede a preparação dos quadros em CPU, separada do custo de apresentar o quadro na GPU.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const [antes, semCache] = process.argv.slice(2);
const versoes = [antes, semCache, 'local'].filter(Boolean);
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  ...(existsSync(chrome) && { executablePath: chrome }),
  args: ['--enable-unsafe-swiftshader'],
});

try {
  for (const ref of versoes) {
    // Só os renderizadores variam. Mesmo Pixi, atlas, câmera e entradas.
    const antigo = ref !== 'local' && ref === antes;
    const arquivos = ['objetos', 'combos-taticos', 'fragmentos-do-cenario', 'telecinese'];
    const pacote = await build({
      bundle: true, write: false, format: 'iife', minify: true,
      plugins: ref === 'local' ? [] : [{
        name: 'renderizador-anterior',
        setup(b) {
          b.onLoad({ filter: /[\\/]render[\\/][^\\/]+\.ts$/ }, args => {
            const arq = relative(process.cwd(), args.path).split(sep).join('/');
            if (!arquivos.some(nome => arq === 'src/render/' + nome + '.ts')) return;
            return { loader: 'ts', contents: execFileSync('git', ['show', ref + ':' + arq], { encoding: 'utf8' }) };
          });
        },
      }],
      stdin: { resolveDir: process.cwd(), contents: `
        import { Application, Container, Graphics } from 'pixi.js';
        import { CamadaObjetos } from './src/render/objetos';
        import { CamadaCombosTaticos } from './src/render/combos-taticos';
        import { SistemaParticulas } from './src/render/particulas';
        import { criarProjecao } from './src/render/projecao';
        import { criarEstado } from './src/core/estado';
        import { novoObjeto } from './src/world/objeto-novo';
        globalThis.medir = async (antigo) => {
          const app = new Application();
          await app.init({ width: 800, height: 520, preference: 'webgl', autoStart: false });
          const proj = criarProjecao('cima', 80, 60);
          const particulas = new SistemaParticulas(app.stage, app.renderer, () => proj);
          const resultados = [];
          const visivel = (x,y) => x < 16 && y < 10;
          const vista = [0,0,768,480];
          for (const [caso,n] of [['sem quebra',0],['fora da tela',180],['pilhas',12],['pilhas',60],
            ['quebra',12],['reconstrucao',12],['telecinese',5]]) {
            if (antigo && caso === 'telecinese') continue;
            const grupo = app.stage.addChild(new Container());
            const altos = grupo.addChild(new Container());
            const camada = new CamadaObjetos(grupo, undefined, 1, { camada: altos, projecao: () => proj, emCamera: visivel, particulas });
            const combos = new CamadaCombosTaticos(grupo, () => proj, () => false, () => false, 24, particulas, grupo, () => false, visivel);
            const e = criarEstado({ semente: 1, faseId: 'bench' });
            // A versão original removia os objetos destruídos. Todas as versões mantêm os demais.
            for (let i = 0; i < 40; i++) e.objetos.push(novoObjeto('b'+i, 'quebravel', i%10, 25+(i/10|0), {ref:'barril'}));
            if (!antigo && caso !== 'telecinese') for (let i=0;i<n;i++) {
              const o = novoObjeto('q'+i,'quebravel', i%12 + (caso==='fora da tela'?30:1), 1+(i/12|0), {ref:'barril',abertoTick:10});
              o.destrocos = 5;
              o.reacao = ['terra','gelo','raio','fogo',undefined][i%5];
              e.objetos.push(o);
              if(caso==='quebra') camada.fragmentos.testemunhar(o.objetoId,10,true);
            }
            if(caso==='telecinese') e.telecineses = Array.from({length:n},(_,i)=>({
              id:'telecinese_redemoinho', inicio:0, x:3+i*2, y:5, quantidade:10, mira:{x:8,y:5}, origens:[],
            }));
            const quadro = i => {
              e.tick = (caso==='reconstrucao'?3610:caso==='quebra'?10:caso==='telecinese'?35:300) + i%72;
              camada.desenhar(e,i*16,false,vista);
              combos.desenhar(e,i*16);
            };
            for(let i=0;i<90;i++) quadro(i);
            app.render();
            // Confere o reaproveitamento após aquecer, sem instrumentar o trecho cronometrado.
            const poly = Graphics.prototype.poly;
            let poligonos = 0;
            Graphics.prototype.poly = function(...a) { poligonos++; return poly.apply(this,a); };
            quadro(50);
            Graphics.prototype.poly = poly;
            const tempos = [];
            for (let k=0;k<21;k++) {
              const inicio = performance.now();
              for (let i=0;i<48;i++) quadro(k*48+i);
              tempos.push((performance.now()-inicio)/48);
            }
            tempos.sort((a,b)=>a-b);
            // Também prepara e submete quadros ao WebGL, sem bloquear a GPU com readPixels.
            const envios = [];
            for (let k=0;k<11;k++) {
              const inicio = performance.now();
              for (let i=0;i<6;i++) {
                quadro(k*6+i);
                app.render();
              }
              envios.push((performance.now()-inicio)/6);
            }
            envios.sort((a,b)=>a-b);
            resultados.push({caso,n,poligonos,medianaMs:+tempos[10].toFixed(4),p95Ms:+tempos[19].toFixed(4),
              comEnvioMs:+envios[5].toFixed(4)});
            combos.destruir();
            camada.destruir();
            grupo.destroy({children:true});
          }
          particulas.destruir();
          app.destroy();
          return resultados;
        };
      ` },
    });
    const pagina = await browser.newPage();
    await pagina.addScriptTag({ content: pacote.outputFiles[0].text });
    const quadros = await pagina.evaluate(a => globalThis.medir(a), antigo);
    console.log(JSON.stringify({ ref, quadros }));
    await pagina.close();
  }
} finally {
  await browser.close();
}
