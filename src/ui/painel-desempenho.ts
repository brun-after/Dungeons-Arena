// Painel e coleta do relatório de desempenho (`?perf=1`). 07/12/2026, D-219. O medidor puro
// (`pesquisa/medidor-desempenho.ts`) recebe as fases do laço e da cena; aqui entram o que só o navegador sabe: o heap
// (Chromium), os quadros longos com os scripts culpados (Long Animation Frames), a qualidade em uso e o aparelho.
// O painel mostra a média recente de cada fase e deixa copiar, baixar ou enviar o relatório ao servidor
// (`POST /desempenho`, anônimo). Fora do `?perf=1` nada disto existe (a cena recebe null).
// No Mundo (`ui/desempenho-mundo.ts`), o medidor passa de um lugar para o outro (`herdar`) e o lugar das travadas é
// a zona da posição (`definirLugar`).

import { versaoDoConteudo } from '../arena/protocolo';
import { t } from '../i18n';
import { MedidorDeDesempenho, type ContextoDoQuadro, type ScriptDoQuadro } from '../pesquisa/medidor-desempenho';
import type { Aparelho, RelatorioDesempenho } from '../pesquisa/relatorio-desempenho';
import { lerPreferencias } from '../plataforma/preferencias';
import { enderecoDoServidor, enderecoHttp } from '../plataforma/servidor';
import type { Palco } from '../render/stage';
import { mostrarAviso } from './aviso';

const INTERVALO_PAINEL_MS = 500;

/** `?perf=1` no endereço ou, 08/12/2026, a opção nas Configurações (o app instalado não deixa mudar o endereço). */
export function desempenhoAtivo(): boolean {
  return new URLSearchParams(location.search).get('perf') === '1' || lerPreferencias().relatorioDesempenho;
}

/** O modo de jogo pela URL (campanha, mundo, grupo, arena...), só para agrupar os relatórios. */
function modoDaUrl(): string {
  const p = new URLSearchParams(location.search);
  if (p.get('arena')) return `arena-${p.get('arena') ?? ''}`;
  if (p.get('bench')) return `bench-${p.get('bench') ?? ''}`;
  return p.get('jogo') ?? 'campanha';
}

/** O nome da GPU (WEBGL_debug_renderer_info), numa tela à parte que é descartada logo. */
function nomeDaGpu(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return 'sem webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return nome.slice(0, 160);
  } catch {
    return 'desconhecida';
  }
}

function navegador(): string {
  const ua = navigator.userAgent;
  const m = /(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/.exec(ua);
  const nome = m?.[1] === 'Version' ? 'Safari' : m?.[1] === 'Edg' ? 'Edge' : m?.[1] === 'OPR' ? 'Opera' : (m?.[1] ?? 'outro');
  const so = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'outro';
  return `${nome} ${m?.[2] ?? ''} · ${so}`;
}

function aparelho(palco: Palco, gpu: string): Aparelho {
  const r = palco.app.renderer;
  const memoria = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return {
    gpu,
    nucleos: navigator.hardwareConcurrency || 0,
    memoriaGb: typeof memoria === 'number' ? memoria : null,
    dpr: Math.round(devicePixelRatio * 100) / 100,
    tela: { largura: screen.width, altura: screen.height },
    palco: { largura: Math.round(palco.largura()), altura: Math.round(palco.altura()), resolucao: r.resolution },
    navegador: navegador(),
    toque: matchMedia('(pointer: coarse)').matches,
    renderizador: r.name,
  };
}

/** `/src/render/luz.ts?t=1` ou `https://x/assets/index-ab.js`: o caminho curto do arquivo. */
function arquivoCurto(url: string): string {
  try {
    const u = new URL(url, location.href);
    return u.pathname.replace(/^\//, '') || u.host;
  } catch {
    return url.slice(0, 80);
  }
}

interface ScriptLoaf {
  invoker?: string;
  sourceURL?: string;
  sourceFunctionName?: string;
  sourceCharPosition?: number;
  duration: number;
}

/** Observa os quadros longos (Chromium 123+); devolve como parar, ou null onde não há a API. */
function observarQuadrosLongos(medidor: () => MedidorDeDesempenho): (() => void) | null {
  if (!PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')) return null;
  const obs = new PerformanceObserver((lista) => {
    for (const e of lista.getEntries()) {
      const scripts = ((e as PerformanceEntry & { scripts?: ScriptLoaf[] }).scripts ?? [])
        .filter((s) => s.duration >= 5)
        .map((s): ScriptDoQuadro => {
          const funcao = s.sourceFunctionName || s.invoker || '?';
          const arquivo = s.sourceURL ? ` @ ${arquivoCurto(s.sourceURL)}${s.sourceCharPosition !== undefined && s.sourceCharPosition >= 0 ? `:${s.sourceCharPosition}` : ''}` : '';
          return { origem: `${funcao}${arquivo}`, ms: s.duration };
        });
      medidor().quadroLongo(e.startTime, e.duration, scripts);
    }
  });
  obs.observe({ type: 'long-animation-frame', buffered: false });
  return () => {
    obs.disconnect();
  };
}

export interface PainelDesempenho {
  /** O medidor em uso (o herdado, depois de `herdar`). */
  readonly medidor: MedidorDeDesempenho;
  /** Continua a medição de outra cena (a troca de lugar no Mundo): o relatório cobre a sessão inteira. */
  herdar: (m: MedidorDeDesempenho) => void;
  /** O lugar das travadas e das anotações de troca (a zona, no Mundo); null volta ao da cena. */
  definirLugar: (lugar: (() => string) | null) => void;
  elemento: HTMLElement;
  /** Fecha a fase `f` iniciada em `desdeMs` e devolve o agora (o começo da próxima). */
  ate: (f: 'interface' | 'efeitos', desdeMs: number) => number;
  /** O envio à GPU (`palco.renderizar`), somado à parte; o resto do desenho é o cenário. */
  gpu: (ms: number) => void;
  /** Fim do quadro da cena: o cenário é de `desdeMs` até agora, menos a GPU. */
  fim: (agoraMs: number, desdeMs: number, contexto: () => ContextoDoQuadro) => void;
  anotar: (texto: string) => void;
  relatorio: () => RelatorioDesempenho;
  desligar: () => void;
}

/** Null fora do `?perf=1`. */
export function criarPainelDesempenho(palco: Palco): PainelDesempenho | null {
  if (!desempenhoAtivo()) return null;
  let medidor = new MedidorDeDesempenho();
  const gpuNome = nomeDaGpu();
  const pararObservador = observarQuadrosLongos(() => medidor);
  let lugarExterno: (() => string) | null = null;
  let ultimoLugar: string | null = null;
  let gpuNoQuadro = 0;
  let painelEm = 0;

  const elemento = document.createElement('div');
  elemento.className = 'painel-desempenho';
  elemento.setAttribute('aria-label', t('perf.rotulo'));
  const texto = document.createElement('div');
  const comentario = document.createElement('input');
  comentario.type = 'text';
  comentario.maxLength = 300;
  comentario.placeholder = t('perf.comentario');
  const botao = (rotulo: string, acao: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = rotulo;
    b.addEventListener('click', acao);
    return b;
  };
  const relatorio = () =>
    medidor.relatorio({ conteudo: versaoDoConteudo(), modo: modoDaUrl(), aparelho: aparelho(palco, gpuNome), agoraMs: performance.now(), comentario: comentario.value.trim() });
  const json = () => JSON.stringify(relatorio(), null, 1);
  const avisar = (chave: 'perf.copiado' | 'perf.enviado' | 'perf.falhou' | 'perf.copiaFalhou') => {
    mostrarAviso(elemento.parentElement ?? document.body, t(chave));
  };
  const copiarRelatorio = async () => {
    try {
      await navigator.clipboard.writeText(json());
      avisar('perf.copiado');
    } catch {
      avisar('perf.copiaFalhou');
    }
  };
  const copiar = botao(t('perf.copiar'), () => { void copiarRelatorio(); });
  const baixar = botao(t('perf.baixar'), () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
    a.download = `desempenho-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); }, 1000);
  });
  const enviar = botao(t('perf.enviar'), () => {
    const servidor = enderecoDoServidor();
    if (!servidor) {
      avisar('perf.falhou');
      return;
    }
    enviar.disabled = true;
    // text/plain: requisição simples, sem preflight de CORS (como a pesquisa).
    void fetch(`${enderecoHttp(servidor)}/desempenho`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(relatorio()) })
      .then((r) => { avisar(r.status === 201 ? 'perf.enviado' : 'perf.falhou'); }, () => { avisar('perf.falhou'); })
      .finally(() => { enviar.disabled = false; });
  });
  const acoes = document.createElement('div');
  acoes.className = 'acoes';
  acoes.append(comentario, copiar, baixar, enviar);
  elemento.append(texto, acoes);

  const atualizarPainel = () => {
    const r = medidor.recente;
    const f = (v: number) => v.toFixed(1);
    texto.textContent = t('perf.fases', {
      quadro: f(medidor.recenteQuadroMs),
      simulacao: f(r.simulacao),
      rede: f(r.rede),
      interface: f(r.interface),
      efeitos: f(r.efeitos),
      cenario: f(r.cenario),
      gpu: f(r.gpu),
      fora: f(r.fora),
      travadas: medidor.travadasAcima50,
    });
  };

  return {
    get medidor() {
      return medidor;
    },
    herdar: (m) => {
      medidor = m;
    },
    definirLugar: (lugar) => {
      lugarExterno = lugar;
    },
    elemento,
    ate: (f, desdeMs) => {
      const agora = performance.now();
      medidor.fase(f, agora - desdeMs);
      return agora;
    },
    gpu: (ms) => {
      gpuNoQuadro += ms;
      medidor.fase('gpu', ms);
    },
    fim: (agoraMs, desdeMs, contexto) => {
      medidor.fase('cenario', Math.max(0, performance.now() - desdeMs - gpuNoQuadro));
      gpuNoQuadro = 0;
      medidor.contextoDoQuadro(lugarExterno ? () => ({ ...contexto(), lugar: lugarExterno?.() ?? '' }) : contexto);
      const memoria = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      if (memoria) medidor.heapMb(memoria.usedJSHeapSize / 1024 / 1024);
      medidor.qualidade(agoraMs, document.body.dataset.qualidade ?? '?');
      if (agoraMs - painelEm < INTERVALO_PAINEL_MS) return;
      painelEm = agoraMs;
      // A troca de zona fica anotada (a travada logo depois dela costuma ser a região nova chegando ao desenho).
      const lugar = lugarExterno?.() ?? null;
      if (lugar !== null && lugar !== ultimoLugar) {
        if (ultimoLugar !== null) medidor.anotar(agoraMs, `zona ${lugar}`);
        ultimoLugar = lugar;
      }
      atualizarPainel();
    },
    anotar: (texto) => {
      medidor.anotar(performance.now(), texto);
    },
    relatorio,
    desligar: () => {
      pararObservador?.();
    },
  };
}
