import { assinaturasDaForja } from './render/efeitos-oficios';
// Benchmarks do cliente no navegador (marco 16, 15/10/2026, D-062, §5.6):
//   ?bench=carga|padrao[&segundos=60][&qualidade=minimo|baixo|medio|alto]
//     a cena roda com simulação local e bots (sem rede) e mede os quadros depois de 2 s de aquecimento: fps, p50,
//     p95, p99, pausas acima de 100 ms, memória (quando o navegador expõe) e o pico de cada contagem da cena.
//   ?bench=mundo&regiao=<id>[&x=..&y=..][&segundos=..]   a região do Mundo sem servidor (marco 43)
//   ?bench=mundo&regiao=<id>[&monstros=N]   a cena do jogo no aparelho
//   ?bench=druida[&corpo=<animal>][&estado=..]   as formas e as quimeras do Druida (marco 61)
//   ?bench=artifice[&so=pecas|vestidas|maquinas|<id>][&k=..][&golpe=..]   a tecnomagia do Artífice (marco 63)
//   ?bench=chefes[&so=<preset>,..][&poses=golpe:0.5][&giros=..]   os chefes em tempo real (D-243)
//   ?bench=trocas
//     monta e desmonta a cena padrão a cada clique em "Próxima fase" (como a troca de fase do cooperativo), para a
//     ferramenta medir o heap depois de cada uma (tools/bench).
// O resultado fica na página (painel e JSON em #resultado-bench) — no celular, basta abrir o endereço e ler.

import { completarProjeteis, contagens, montarCenaBench, PROJETEIS_BENCH, type TipoBench } from './bench/cena-bench';
import { conteudoOficial } from './core/conteudo';
import type { ComandoDoTick } from './core/comandos';
import { criarRng } from './core/rng';
import { simular, type EventoSimulacao } from './core/simulacao';
import { iniciarLaco } from './plataforma/laco-navegador';
import { gravarPreferencias, lerPreferencias, QUALIDADES } from './plataforma/preferencias';
import { Interpolador } from './render/interpolacao';
import { montarCena, type Cena } from './ui/cena';
import type { MedidaDaCena } from './bench/medida-quadro';

const AQUECIMENTO_MS = 2000;
const PAUSA_MS = 100;

export interface ResultadoBench {
  efeitosDeForja?: number;
  cena: TipoBench;
  qualidade: string;
  segundos: number;
  quadros: number;
  fps: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  pausas: number;
  memoriaInicialMb: number | null;
  memoriaFinalMb: number | null;
  pico: ReturnType<typeof contagens>;
  largura: number;
  altura: number;
  dpr: number;
  agente: string;
}

const percentil = (v: readonly number[], p: number) => {
  const o = [...v].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.floor(o.length * p))] ?? 0;
};
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Memória do heap em MB, quando o navegador expõe (`performance.memory`, Chromium). */
function memoriaMb(): number | null {
  const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return m ? r2(m.usedJSHeapSize / 1024 / 1024) : null;
}

interface Execucao {
  cena: Cena;
  parar: () => void;
}

/** Monta a cena e a roda; `aoQuadro` recebe a duração de cada quadro e as contagens. */
async function rodarCena(raiz: HTMLElement, tipo: TipoBench, aoQuadro?: (dtMs: number, c: ReturnType<typeof contagens>) => void, forja?: { emitidos: number; inicio:number }): Promise<Execucao | null> {
  const c = montarCenaBench(tipo, conteudoOficial());
  const { estado, ctx } = c;
  const cena = await montarCena({
    raiz,
    ctx,
    idLocal: c.idLocal,
    estado: () => estado,
    // O jogador local também é bot: a entrada da pessoa não chega à simulação.
    emitir: () => undefined,
    pausaOJogo: false,
  });
  if (!cena) return null;
  const rng = criarRng(7);
  const interp = new Interpolador();
  const eventos: EventoSimulacao[] = [];
  let iniciais = c.iniciais;
  const familias=assinaturasDaForja;
  let proximo = 0;
  let ultimo = performance.now();
  const parar = iniciarLaco({
    medidor: cena.desempenho?.medidor, // D-219: `?perf=1` também nos benchmarks
    simular: (dtMs) => {
      interp.registrarAntesDoTick(estado);
      eventos.length = 0;
      const comandos: ComandoDoTick[] = iniciais.map((x) => ({ tick: estado.tick, ...x }));
      iniciais = [];
      for (const b of c.bots) for (const cmd of b.agir(estado, ctx)) comandos.push({ tick: estado.tick, entidadeId: b.id, cmd });
      completarProjeteis(estado, ctx, PROJETEIS_BENCH[tipo], rng, eventos);
      simular(estado, ctx, comandos, eventos, dtMs);
      for (const ev of eventos) cena.bus.emitir(ev.t, ev);
    },
    renderizar: (alpha) => {
      const agora = performance.now();
      // Estresse visual opcional sobre a mesma cena. Não altera combate, RNG ou bots.
      if (forja && agora >= proximo) {
        const j = estado.entidades.find(e => e.id === c.idLocal);
        if (j) {
          const familia = familias[(forja.inicio+forja.emitidos) % familias.length] ?? 0;
          const lado = forja.emitidos % 2 ? 1 : -1;
          const pontos = Array.from({length:6}, (_,i) => ({x:j.x+(i+1)*lado, y:j.y+Math.round(Math.sin(i))}));
          cena.bus.emitir('poderItem',{ t:'poderItem',id:j.id,tick:estado.tick,x:j.x,y:j.y,familia,pontos });
          forja.emitidos++;
        }
        proximo = agora + 240;
      }
      aoQuadro?.(agora - ultimo, contagens(estado));
      ultimo = agora;
      cena.quadro({ alpha, agoraMs: agora, posicao: (e) => interp.posicao(e, alpha), aoRemover: (id) => { interp.esquecer(id); } });
    },
  });
  return { cena, parar };
}

/** 09/12/2026 (D-220): as linhas do painel da medida da cena (2D ou 3D). */
function linhasDaCena(m: MedidaDaCena): string[] {
  const g = m.cenaComGpuMs;
  return [
    `cena ${m.modo} · ${m.regiao} · zoom ${String(m.zoom)}${m.sombra ? ' · sombra' : ''}${m.passeio ? ' · passeio' : ''} · ${String(m.largura)}×${String(m.altura)} @${String(m.dpr)}`,
    `quadro: ${String(m.fps)} fps · p50 ${String(m.intervaloMs.p50)} ms · p95 ${String(m.intervaloMs.p95)} ms`,
    `cena (CPU): média ${String(m.cenaMs.media)} · p95 ${String(m.cenaMs.p95)} ms`,
    g ? `cena com GPU: média ${String(g.media)} · p50 ${String(g.p50)} · p95 ${String(g.p95)} · p99 ${String(g.p99)} ms` : 'cena com GPU: sem &finish=1',
    `${m.gpu} · ${Object.entries(m.contagens).map(([k, v]) => `${k} ${String(v)}`).join(' · ')}`,
  ];
}

function painel(raiz: HTMLElement, linhas: string[], json: unknown): void {
  const p = document.createElement('section');
  p.className = 'resultado-bench';
  p.setAttribute('role', 'status');
  const pre = document.createElement('pre');
  pre.textContent = linhas.join('\n');
  const dados = document.createElement('script');
  dados.type = 'application/json';
  dados.id = 'resultado-bench';
  dados.textContent = JSON.stringify(json);
  p.append(pre, dados);
  (raiz.querySelector('.camada-ui') ?? raiz).append(p);
}

export async function iniciarBench(raiz: HTMLElement, params: URLSearchParams): Promise<void> {
  const qualidade = params.get('qualidade');
  const nivel = QUALIDADES.find((q) => q === qualidade);
  if (nivel) gravarPreferencias({ ...lerPreferencias(), qualidade: nivel });
  const pedido = params.get('bench');

  if (pedido === 'trocas') {
    await iniciarTrocas(raiz);
    return;
  }
  if (pedido === 'mundo' && params.has('rota')) {
    // Marco 55 (26/11/2026, D-208): a rota pelo Mundo contínuo, cruzando as costuras (bench/mundo-rota.ts).
    await (await import('./bench/mundo-rota')).iniciarRotaNoAtlas(raiz, params, (m) => {
      painel(raiz, [`rota ${m.rota.join(', ')}: p95 ${m.p95Ms} ms, pior ${m.piorMs} ms, ${m.acimaDe100} quadros > 100 ms`, ...m.costuras.map((c) => `costura ${c.de} para ${c.para}: pior ${c.piorMs} ms`)], m);
      document.body.dataset.bench = 'pronto';
    });
    return;
  }
  if (pedido === 'mundo') {
    // Marco 43 (15/11/2026, D-177): a região do Mundo na página, sem servidor (bench/mundo-local.ts). D-220: a medida da
    // cena na régua da 3D e o `data-bench` (a ferramenta tools/bench/cena-3d.ts espera por ele).
    await (await import('./bench/mundo-local')).iniciarMundoLocal(raiz, params, (m) => {
      painel(raiz, m.cena ? linhasDaCena(m.cena) : [`mundo ${m.regiao}: ${m.fps} fps, p95 ${m.p95Ms} ms (${m.quadros} quadros)`], m.cena ?? m);
      document.body.dataset.bench = 'pronto';
    });
    return;
  }
  if (pedido === 'druida') {
    // Marco 61 (12/12/2026, D-223): as formas, as quimeras e os gigantes do Druida no palco vivo (bench/druida.ts).
    await (await import('./bench/druida')).iniciarBenchDruida(raiz, params);
    return;
  }
  if (pedido === 'artifice') {
    // Marco 63 (23/12/2026, D-239): os construtos e as máquinas do Artífice (bench/artifice.ts).
    await (await import('./bench/artifice')).iniciarBenchArtifice(raiz, params);
    return;
  }
  if (pedido === 'chefes') {
    // 24/12/2026 (D-243): os chefes no palco vivo, em várias poses (bench/chefes.ts).
    await (await import('./bench/chefes')).iniciarBenchChefes(raiz, params);
    return;
  }
  if (pedido === 'modelos3d') {
    // Marco 37 (04/11/2026): protótipo dos personagens 3D em tempo real (só no servidor de desenvolvimento).
    await (await import('./bench/modelos3d')).iniciarBenchModelos(raiz, params);
    return;
  }
  const tipo: TipoBench = pedido === 'carga' || pedido === 'necromante' ? pedido : 'padrao';
  const segundos = Math.min(600, Math.max(5, Number(params.get('segundos')) || 60));
  const quadros: number[] = [];
  const pico = { npcs: 0, invocacoes: 0, avatares: 0, armadilhas: 0, projeteis: 0 };
  // A montagem (incluindo a compilação dos shaders) pode durar mais que a própria amostra.
  // Só começamos o aquecimento no primeiro quadro da cena pronta.
  let inicio: number | undefined;
  let memoriaInicial: number | null = null;
  let terminado = false;
  const forja = params.get('forja') === '1' ? { emitidos: 0, inicio:24*Math.max(0,['minimo','baixo','medio','alto','auto'].indexOf(qualidade??'')) } : undefined;
  const exec = await rodarCena(raiz, tipo, (dtMs, c) => {
    const agora = performance.now();
    inicio ??= agora;
    const decorrido = agora - inicio;
    if (terminado || decorrido < AQUECIMENTO_MS) return;
    memoriaInicial ??= memoriaMb();
    quadros.push(dtMs);
    for (const k of Object.keys(pico) as (keyof typeof pico)[]) pico[k] = Math.max(pico[k], c[k]);
    if (decorrido < AQUECIMENTO_MS + segundos * 1000) return;
    terminado = true;
    terminar();
  }, forja);
  const terminar = () => {
    exec?.parar();
    const media = quadros.reduce((s, v) => s + v, 0) / Math.max(1, quadros.length);
    const r: ResultadoBench = {
      ...(forja && { efeitosDeForja: forja.emitidos }),
      cena: tipo,
      qualidade: lerPreferencias().qualidade,
      segundos,
      quadros: quadros.length,
      fps: r2(1000 / Math.max(1, media)),
      p50Ms: r2(percentil(quadros, 0.5)),
      p95Ms: r2(percentil(quadros, 0.95)),
      p99Ms: r2(percentil(quadros, 0.99)),
      pausas: quadros.filter((q) => q > PAUSA_MS).length,
      memoriaInicialMb: memoriaInicial,
      memoriaFinalMb: memoriaMb(),
      pico,
      largura: innerWidth,
      altura: innerHeight,
      dpr: devicePixelRatio,
      agente: navigator.userAgent,
    };
    painel(
      raiz,
      [
        `Benchmark ${r.cena} · qualidade ${r.qualidade} · ${String(r.segundos)} s · ${String(r.largura)}×${String(r.altura)} @${String(r.dpr)}`,
        `fps ${String(r.fps)} · p50 ${String(r.p50Ms)} ms · p95 ${String(r.p95Ms)} ms · p99 ${String(r.p99Ms)} ms · pausas > 100 ms: ${String(r.pausas)}`,
        `memória ${String(r.memoriaInicialMb ?? '—')} até ${String(r.memoriaFinalMb ?? '—')} MB`,
        `pico: ${String(pico.npcs)} NPCs, ${String(pico.invocacoes)} invocações, ${String(pico.avatares)} avatares, ${String(pico.armadilhas)} armadilhas, ${String(pico.projeteis)} projéteis`,
      ],
      r,
    );
    document.body.dataset.bench = 'pronto';
  };
}

/** Troca de fase repetida, no mesmo documento: a ferramenta mede o heap depois de cada uma. */
async function iniciarTrocas(raiz: HTMLElement): Promise<void> {
  const host = document.createElement('div');
  host.className = 'host-bench';
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.id = 'bench-trocar';
  botao.textContent = 'Próxima fase';
  raiz.textContent = '';
  raiz.append(host, botao);
  let exec: Execucao | null = null;
  let trocas = 0;
  const trocar = async () => {
    botao.disabled = true;
    exec?.parar();
    exec?.cena.desmontar();
    exec = await rodarCena(host, 'padrao');
    // Deixa a cena rodar um pouco antes de liberar a próxima medida.
    await new Promise((r) => setTimeout(r, 1500));
    trocas++;
    document.body.dataset.trocas = String(trocas);
    botao.disabled = false;
  };
  botao.addEventListener('click', () => void trocar());
  await trocar();
}
