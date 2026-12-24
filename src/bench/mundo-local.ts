// A vista local do Mundo (marco 43, 15/11/2026, D-177): `?bench=mundo&regiao=<id>[&x=..&y=..][&segundos=..][&hora=..]`
// e, desde o D-202 (22/11/2026), `&troca=<id>` para medir a troca de região. Marco 56 (27/11/2026, D-209):
// `&lugar=masmorra:<id>[:<andar>]` (ou `covil:<id>`) abre um interior, para ver as escadas e o andar.
// Monta a região do Mundo na própria página, sem servidor (a mesma geração e a mesma cena do jogo), com o jogador
// local controlável no ponto pedido (ou na chegada). Serve para ver o relevo, os objetos e a luz de cada região e
// para medir os quadros no exterior (a medida sai no painel depois de `segundos`, como os outros benchmarks).
// 09/12/2026 (D-220): a montagem foi para bench/mundo-base.ts (a cena 3D do protótipo usa a mesma); `&passeio=1`,
// `&zoom=`, `&finish=1` e a medida da cena (bench/medida-quadro.ts) comparam as duas cenas.

import { conteudoOficial } from '../core/conteudo';
import { modoPorId } from '../core/conteudo';
import { criarJogador } from '../entities/fabrica';
import { montarLugar } from '../mundo/lugares';
import { reinoDoConteudo } from '../mundo/reino';
import { iniciarLaco } from '../plataforma/laco-navegador';
import { Interpolador } from '../render/interpolacao';
import { montarCena, type Cena } from '../ui/cena';
import { lerPreferencias } from '../plataforma/preferencias';
import { MedidorDaCena, nomeDaGpu, type MedidaDaCena } from './medida-quadro';
import { prepararMundoLocal } from './mundo-base';

export interface MedidaMundo {
  regiao: string;
  quadros: number;
  fps: number;
  p95Ms: number;
  /** 09/12/2026 (D-220): a medida da cena, a mesma régua da cena 3D (bench/medida-quadro.ts). */
  cena: MedidaDaCena | null;
}

type Contexto = WebGL2RenderingContext | WebGLRenderingContext;

/**
 * Os contextos WebGL dos canvas da cena (o do Pixi e, com o mundo em 3D, o do three embaixo dele; D-221), para o
 * `finish` da medida. O primeiro é o do mundo (o 3D, quando há).
 */
function contextosDoPalco(raiz: HTMLElement): Contexto[] {
  return [...raiz.querySelectorAll<HTMLCanvasElement>('.palco canvas')].map((c) => c.getContext('webgl2') ?? c.getContext('webgl')).filter((g): g is Contexto => g !== null);
}

export async function iniciarMundoLocal(raiz: HTMLElement, params: URLSearchParams, aoMedir: (m: MedidaMundo) => void): Promise<void> {
  const local = prepararMundoLocal(params);
  if (!local) return;
  const { ctx, estado, jogador, fila } = local;
  const zoom = Number(params.get('zoom') ?? 0) || undefined;
  const cena = await montarCena({ raiz, ctx, idLocal: jogador.id, estado: () => estado, emitir: (cmd) => { fila.push(cmd); }, pausaOJogo: false, ...(zoom && { zoomInicial: zoom }) });
  if (!cena) return;
  const interp = new Interpolador();
  const segundos = Number(params.get('segundos') ?? 0);
  // `&aquecer=` (s) começa a medir mais tarde: a chegada das regiões ainda pesa nos primeiros segundos.
  const medidor = new MedidorDaCena(Number(params.get('aquecer') ?? 2) * 1000, segundos);
  const finish = params.get('finish') === '1';
  const gls = contextosDoPalco(raiz);
  const gl = gls[0] ?? null;
  const tres = raiz.querySelector('.palco-3d-jogo') !== null;
  // D-220: a cena 2D na mesma régua da 3D: só o cenário e o envio à GPU (as fases do medidor do D-219, com `?perf=1`);
  // sem o medidor, o quadro inteiro da cena.
  let faseDoQuadro = 0;
  const m = cena.desempenho?.medidor;
  (globalThis as { medidorDoBench?: typeof m }).medidorDoBench = m; // Marco 63: as fases e as travadas, para a ferramenta
  if (m) {
    const fase = m.fase.bind(m);
    m.fase = (f, ms) => {
      if (f === 'cenario' || f === 'gpu') faseDoQuadro += ms;
      fase(f, ms);
    };
  }
  // 23/12/2026 (D-239): o nome se lê uma vez só. Perguntar à placa a cada quadro esperava por ela, e a medida cobrava isso.
  const gpu = nomeDaGpu(gl);
  iniciarLaco({
    medidor: m, // D-219: `?perf=1` também nos benchmarks
    simular: (dtMs) => {
      interp.registrarAntesDoTick(estado);
      local.passo(dtMs, (ev) => { cena.bus.emitir(ev.t, ev); });
    },
    renderizar: (alpha) => {
      const agora = performance.now();
      faseDoQuadro = 0;
      cena.quadro({ alpha, agoraMs: agora, posicao: (e) => interp.posicao(e, alpha), aoRemover: (i) => { interp.esquecer(i); } });
      const depois = performance.now();
      const cenaMs = m ? faseDoQuadro : depois - agora;
      let comGpu: number | null = null;
      if (finish && gl) {
        for (const g of gls) g.finish();
        comGpu = cenaMs + (performance.now() - depois);
      }
      medidor.quadro(cenaMs, comGpu);
      const r = medidor.terminar({
        modo: tres ? '3d' : '2d', regiao: local.regiao, zoom: zoom ?? 1, sombra: tres && params.get('sombra') !== '0', passeio: params.get('passeio') === '1', tocha: params.get('tocha') === '1',
        hora: Number(params.get('hora') ?? 0), largura: innerWidth, altura: innerHeight, dpr: devicePixelRatio, gpu,
        contagens: { ...(tres && (globalThis as { cena3dJogo?: { contagem: () => Record<string, number> } }).cena3dJogo?.contagem()), entidades: estado.entidades.length, comFase: m ? 1 : 0, qualidade: ['minimo', 'baixo', 'medio', 'alto'].indexOf(lerPreferencias().qualidade) },
      });
      if (r) aoMedir({ regiao: r.regiao, quadros: r.quadros, fps: r.fps, p95Ms: r.intervaloMs.p95, cena: r });
    },
  });
  // 22/11/2026 (D-202): `&troca=<id>[,<id>...]` mede as trocas de região, uma depois da outra (a cena de lá montada
  // por cima e a de antes tirada, como no Mundo). As medidas ficam em `window.__trocas` quando todas terminam.
  const trocas = (params.get('troca') ?? '').split(',').filter(Boolean);
  if (trocas.length > 0) setTimeout(() => { void medirTrocas(raiz, trocas, local.classeId); }, 3000);
}

async function medirTrocas(raiz: HTMLElement, ids: readonly string[], classeId: string): Promise<void> {
  const medidas: MedidaDaTroca[] = [];
  let anterior: Cena | null = null;
  for (const id of ids) {
    const r = await medirTroca(raiz, id, classeId);
    if (!r) break;
    anterior?.desmontar();
    anterior = r.cena;
    medidas.push(r.medida);
  }
  (globalThis as { __trocas?: MedidaDaTroca[] }).__trocas = medidas;
}

/** O que a medida da troca anota (em `window.__troca` e no console). */
export interface MedidaDaTroca {
  /** Gerar o mapa de lá, montar a cena e esperar o chão à vista (ms). */
  lugarMs: number;
  cenaMs: number;
  chaoMs: number;
  totalMs: number;
  /** O tempo de JavaScript de cada quadro da cena nova até o chão ficar pronto. */
  quadrosMs: number[];
  /** O maior intervalo entre dois quadros da página, da montagem até 1,5 s depois do chão pronto. */
  maiorQuadroMs: number;
  regiao: string;
}

/**
 * 22/11/2026 (D-202): monta a região `id` por cima da de agora, escondida até o chão à vista ficar pronto, como a
 * troca de sala do Mundo (mundo-tela.ts), e mede cada etapa. Sem servidor: a conexão fica de fora.
 */
async function medirTroca(raiz: HTMLElement, id: string, classeId: string): Promise<{ cena: Cena; medida: MedidaDaTroca } | null> {
  const conteudo = conteudoOficial();
  const reino = reinoDoConteudo(conteudo);
  const regiao = reino.regioes.find((r) => r.id === id);
  const classe = conteudo.classes.get(classeId);
  if (!regiao || !classe) return null;
  const t0 = performance.now();
  let maior = 0;
  let ultimo = t0;
  let vigiando = true;
  const vigiar = () => {
    const agora = performance.now();
    maior = Math.max(maior, agora - ultimo);
    ultimo = agora;
    if (vigiando) requestAnimationFrame(vigiar);
  };
  requestAnimationFrame(vigiar);
  const { ctx, estado } = montarLugar(conteudo, reino, { tipo: 'regiao', regiao }, modoPorId(conteudo, 'mundo'));
  const lugarMs = performance.now() - t0;
  const chegada = ctx.fase.spawns[0] ?? { x: 2, y: 2 };
  estado.entidades.push(criarJogador(classe, 'local', chegada.x, chegada.y, ctx.balance));
  const camada = document.createElement('div');
  camada.className = 'camada-mundo';
  camada.style.visibility = 'hidden';
  raiz.append(camada);
  const t1 = performance.now();
  const cena = await montarCena({ raiz: camada, ctx, idLocal: 'local', estado: () => estado, emitir: () => {}, pausaOJogo: false });
  const cenaMs = performance.now() - t1;
  if (!cena) return null;
  const t2 = performance.now();
  const quadrosMs: number[] = [];
  const interp = new Interpolador();
  await new Promise<void>((pronto) => {
    const passo = () => {
      const q0 = performance.now();
      cena.quadro({ alpha: 1, agoraMs: q0, posicao: (e) => interp.posicao(e, 1) });
      quadrosMs.push(Math.round(performance.now() - q0));
      if (cena.mundo.chaoPronto() || performance.now() - t2 > 8000) pronto();
      else requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
  const chaoMs = performance.now() - t2;
  camada.style.visibility = '';
  const totalMs = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 1500));
  vigiando = false;
  const medida: MedidaDaTroca = { regiao: id, lugarMs: Math.round(lugarMs), cenaMs: Math.round(cenaMs), chaoMs: Math.round(chaoMs), totalMs: Math.round(totalMs), quadrosMs, maiorQuadroMs: Math.round(maior) };
  console.info('troca de região', JSON.stringify(medida));
  return { cena, medida };
}
