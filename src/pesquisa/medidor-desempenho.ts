// Medidor de desempenho por fase (`?perf=1`). 07/12/2026, D-219. Puro (sem DOM): o laço e a cena dizem quanto cada
// fase do quadro durou; o lado do navegador (`ui/desempenho/`) acrescenta o heap, os quadros longos que o navegador
// culpa e a qualidade. A conta de um quadro fecha quando o próximo começa: o intervalo entre os dois menos o trabalho
// medido é a fase `fora` (coleta de lixo, compositor, outra aba...). Online, a leitura das mensagens do servidor, que
// roda entre os quadros, é a fase `rede` (o Mundo, D-219). Guarda histogramas, não os
// quadros, para caber numa sessão longa; os percentis saem pelo limite superior da faixa.

import {
  FASES,
  MAX_SCRIPTS,
  MAX_TRAVADAS,
  MAX_TROCAS_QUALIDADE,
  VERSAO_DESEMPENHO,
  type Aparelho,
  type Estatistica,
  type Fase,
  type RelatorioDesempenho,
  type ScriptLongo,
  type TemposDasFases,
  type Travada,
} from './relatorio-desempenho';

/** Quadro acima disto é uma travada (o olho percebe); acima de `GRAVE_MS`, uma travada grave. */
export const TRAVADA_MS = 50;
export const GRAVE_MS = 100;
/** Intervalo acima disto é pausa (aba escondida, depurador), não quadro: não entra na conta. */
export const PAUSA_MS = 3000;
/** Queda do heap entre dois quadros que conta como coleta de lixo. */
export const COLETA_MB = 2;
const ANOTACAO_MS = 1000;
const RECENTES = 20;

const LIMITES = [1, 2, 3, 4, 6, 8, 10, 12, 14, 16.7, 20, 25, 33.4, 40, 50, 66.7, 100, 150, 250, 500, 1000, 2000];
const r2 = (v: number) => Math.round(v * 100) / 100;

export class Histograma {
  private readonly faixas = new Uint32Array(LIMITES.length + 1);
  private soma = 0;
  n = 0;
  max = 0;

  somar(ms: number): void {
    let i = 0;
    while (i < LIMITES.length && ms > (LIMITES[i] ?? Infinity)) i++;
    this.faixas[i] = (this.faixas[i] ?? 0) + 1;
    this.soma += ms;
    this.n++;
    if (ms > this.max) this.max = ms;
  }

  get media(): number {
    return this.n === 0 ? 0 : this.soma / this.n;
  }

  /** O limite superior da faixa onde cai o percentil `p` (0–1); a última faixa devolve o máximo visto. */
  percentil(p: number): number {
    if (this.n === 0) return 0;
    const alvo = Math.ceil(this.n * p);
    let acumulado = 0;
    for (let i = 0; i < this.faixas.length; i++) {
      acumulado += this.faixas[i] ?? 0;
      if (acumulado >= alvo) return Math.min(LIMITES[i] ?? this.max, this.max);
    }
    return this.max;
  }

  estatistica(): Estatistica {
    return { mediaMs: r2(this.media), p50Ms: r2(this.percentil(0.5)), p95Ms: r2(this.percentil(0.95)), p99Ms: r2(this.percentil(0.99)), maxMs: r2(this.max) };
  }
}

export interface ContextoDoQuadro {
  entidades: number;
  jogadores: number;
  lugar: string;
}

export interface ScriptDoQuadro {
  origem: string;
  ms: number;
}

const zerado = (): TemposDasFases => ({ simulacao: 0, rede: 0, interface: 0, efeitos: 0, cenario: 0, gpu: 0, fora: 0 });

export class MedidorDeDesempenho {
  private comecoMs: number | null = null;
  private inicioAnterior: number | null = null;
  private atual = zerado();
  private ticksAtual = 0;
  private contexto: (() => ContextoDoQuadro) | null = null;
  private coletaAtual: number | null = null;
  private readonly hQuadro = new Histograma();
  private readonly hFases = Object.fromEntries(FASES.map((f) => [f, new Histograma()])) as Record<Fase, Histograma>;
  private somaTicks = 0;
  private maxTicks = 0;
  private acima50 = 0;
  private acima100 = 0;
  private readonly travadas: Travada[] = [];
  private readonly recentes: { de: number; ate: number; t: Travada }[] = [];
  private readonly anotacoes: { ms: number; texto: string }[] = [];
  private readonly scripts = new Map<string, ScriptLongo>();
  private heap: { inicio: number; fim: number; max: number; coletas: number; maior: number; anterior: number } | null = null;
  private qualidadeInicial: string | null = null;
  private qualidadeAtual = '?';
  private readonly trocas: RelatorioDesempenho['qualidade']['trocas'] = [];
  private readonly redeTotal = { mensagens: 0, bytes: 0, maior: 0 };
  /** Média móvel de cada fase, para o painel ao vivo. */
  readonly recente = zerado();
  recenteQuadroMs = 0;

  /** O laço começou um quadro: fecha a conta do anterior. */
  inicioDoQuadro(agoraMs: number): void {
    this.comecoMs ??= agoraMs;
    if (this.inicioAnterior !== null) this.fecharAnterior(this.inicioAnterior, agoraMs);
    this.inicioAnterior = agoraMs;
    this.atual = zerado();
    this.ticksAtual = 0;
    this.coletaAtual = null;
  }

  simulou(ms: number, ticks: number): void {
    this.atual.simulacao += ms;
    this.ticksAtual += ticks;
  }

  /** Uma mensagem do servidor lida e aplicada (entre os quadros): conta na fase `rede` do quadro em curso. */
  rede(ms: number, bytes: number): void {
    this.atual.rede += ms;
    this.redeTotal.mensagens++;
    this.redeTotal.bytes += bytes;
    this.redeTotal.maior = Math.max(this.redeTotal.maior, bytes);
  }

  fase(f: Exclude<Fase, 'fora' | 'simulacao' | 'rede'>, ms: number): void {
    this.atual[f] += ms;
  }

  /** O que acontecia no quadro, lido só se ele travar. */
  contextoDoQuadro(ler: () => ContextoDoQuadro): void {
    this.contexto = ler;
  }

  anotar(agoraMs: number, texto: string): void {
    this.anotacoes.push({ ms: agoraMs, texto: texto.slice(0, 80) });
    while (this.anotacoes.length > 0 && (this.anotacoes[0]?.ms ?? 0) < agoraMs - 2 * ANOTACAO_MS) this.anotacoes.shift();
  }

  /** O heap usado agora, em MB (só no Chromium). Uma queda grande entre dois quadros é coleta de lixo. */
  heapMb(mb: number): void {
    if (!this.heap) {
      this.heap = { inicio: mb, fim: mb, max: mb, coletas: 0, maior: 0, anterior: mb };
      return;
    }
    const queda = this.heap.anterior - mb;
    if (queda >= COLETA_MB) {
      this.heap.coletas++;
      this.heap.maior = Math.max(this.heap.maior, queda);
      this.coletaAtual = (this.coletaAtual ?? 0) + queda;
    }
    this.heap.anterior = this.heap.fim = mb;
    this.heap.max = Math.max(this.heap.max, mb);
  }

  qualidade(agoraMs: number, nivel: string): void {
    this.qualidadeInicial ??= nivel;
    if (nivel === this.qualidadeAtual) return;
    if (this.qualidadeAtual !== '?') {
      if (this.trocas.length < MAX_TROCAS_QUALIDADE) this.trocas.push({ emS: r2(this.segundos(agoraMs)), de: this.qualidadeAtual, para: nivel });
      this.anotar(agoraMs, `qualidade ${this.qualidadeAtual} para ${nivel}`);
    }
    this.qualidadeAtual = nivel;
  }

  /** Um quadro longo que o navegador mediu (Long Animation Frames), com os scripts que ele culpa. */
  quadroLongo(inicioMs: number, duracaoMs: number, scripts: readonly ScriptDoQuadro[]): void {
    for (const s of scripts) {
      const atual = this.scripts.get(s.origem) ?? { origem: s.origem.slice(0, 160), vezes: 0, totalMs: 0, maxMs: 0 };
      atual.vezes++;
      atual.totalMs += s.ms;
      atual.maxMs = Math.max(atual.maxMs, s.ms);
      this.scripts.set(s.origem, atual);
    }
    const fim = inicioMs + duracaoMs;
    for (const r of this.recentes) {
      if (r.ate < inicioMs || r.de > fim) continue;
      for (const s of scripts) if (r.t.scripts.length < 10 && !r.t.scripts.includes(s.origem)) r.t.scripts.push(`${s.origem.slice(0, 140)} (${Math.round(s.ms)} ms)`);
    }
  }

  get quadros(): number {
    return this.hQuadro.n;
  }

  get travadasAcima50(): number {
    return this.acima50;
  }

  relatorio(meta: { conteudo: string; modo: string; aparelho: Aparelho; agoraMs: number; comentario?: string }): RelatorioDesempenho {
    const fases = Object.fromEntries(FASES.map((f) => [f, this.hFases[f].estatistica()])) as Record<Fase, Estatistica>;
    const quadro = this.hQuadro.estatistica();
    const scripts = [...this.scripts.values()].sort((a, b) => b.totalMs - a.totalMs).slice(0, MAX_SCRIPTS);
    const h = this.heap;
    const duracaoS = this.segundos(meta.agoraMs);
    const rd = this.redeTotal;
    return {
      versao: VERSAO_DESEMPENHO,
      tipo: 'desempenho',
      conteudo: meta.conteudo.slice(0, 64),
      modo: meta.modo.slice(0, 32),
      duracaoS: r2(duracaoS),
      quadros: this.hQuadro.n,
      aparelho: meta.aparelho,
      fps: { media: r2(quadro.mediaMs > 0 ? 1000 / quadro.mediaMs : 0), baixo1: r2(quadro.p99Ms > 0 ? 1000 / quadro.p99Ms : 0) },
      quadro,
      fases,
      ticksPorQuadro: { media: r2(this.hQuadro.n === 0 ? 0 : this.somaTicks / this.hQuadro.n), max: this.maxTicks },
      rede: rd.mensagens === 0 ? null : { mensagens: rd.mensagens, kbPorS: r2(duracaoS > 0 ? rd.bytes / 1024 / duracaoS : 0), maiorKb: r2(rd.maior / 1024) },
      travadas: { acima50: this.acima50, acima100: this.acima100, lista: [...this.travadas].sort((a, b) => a.emS - b.emS).map((t) => ({ ...t, fases: { ...t.fases }, anotacoes: [...t.anotacoes], scripts: [...t.scripts] })) },
      scriptsLongos: scripts.map((s) => ({ origem: s.origem, vezes: s.vezes, totalMs: r2(s.totalMs), maxMs: r2(s.maxMs) })),
      memoria: h ? { inicioMb: r2(h.inicio), fimMb: r2(h.fim), maxMb: r2(h.max), coletas: h.coletas, maiorColetaMb: r2(h.maior) } : null,
      qualidade: { inicial: this.qualidadeInicial ?? this.qualidadeAtual, final: this.qualidadeAtual, trocas: this.trocas.map((t) => ({ ...t })) },
      comentario: (meta.comentario ?? '').slice(0, 300),
    };
  }

  private segundos(agoraMs: number): number {
    return this.comecoMs === null ? 0 : (agoraMs - this.comecoMs) / 1000;
  }

  private fecharAnterior(de: number, ate: number): void {
    const intervalo = ate - de;
    if (intervalo <= 0 || intervalo > PAUSA_MS) return;
    const t = this.atual;
    const medido = t.simulacao + t.rede + t.interface + t.efeitos + t.cenario + t.gpu;
    t.fora = Math.max(0, intervalo - medido);
    this.hQuadro.somar(intervalo);
    for (const f of FASES) {
      this.hFases[f].somar(t[f]);
      this.recente[f] += (t[f] - this.recente[f]) * 0.05;
    }
    this.recenteQuadroMs += (intervalo - this.recenteQuadroMs) * 0.05;
    this.somaTicks += this.ticksAtual;
    this.maxTicks = Math.max(this.maxTicks, this.ticksAtual);
    if (intervalo < TRAVADA_MS) return;
    this.acima50++;
    if (intervalo >= GRAVE_MS) this.acima100++;
    this.registrarTravada(de, ate, intervalo);
  }

  private registrarTravada(de: number, ate: number, intervalo: number): void {
    const c = this.contexto?.() ?? { entidades: 0, jogadores: 0, lugar: '' };
    const t: Travada = {
      emS: r2(this.segundos(de)),
      quadroMs: r2(intervalo),
      fases: Object.fromEntries(FASES.map((f) => [f, r2(this.atual[f])])) as TemposDasFases,
      ticks: this.ticksAtual,
      entidades: c.entidades,
      jogadores: c.jogadores,
      qualidade: this.qualidadeAtual,
      lugar: c.lugar.slice(0, 160),
      coletaMb: this.coletaAtual === null ? null : r2(this.coletaAtual),
      anotacoes: this.anotacoes.filter((a) => a.ms >= de - ANOTACAO_MS && a.ms <= ate).map((a) => a.texto).slice(-10),
      scripts: [],
    };
    this.recentes.push({ de, ate, t });
    if (this.recentes.length > RECENTES) this.recentes.shift();
    if (this.travadas.length < MAX_TRAVADAS) {
      this.travadas.push(t);
      return;
    }
    // Cheio: fica com as piores.
    let menor = 0;
    for (let i = 1; i < this.travadas.length; i++) if ((this.travadas[i]?.quadroMs ?? 0) < (this.travadas[menor]?.quadroMs ?? 0)) menor = i;
    if ((this.travadas[menor]?.quadroMs ?? 0) < t.quadroMs) this.travadas[menor] = t;
  }
}
