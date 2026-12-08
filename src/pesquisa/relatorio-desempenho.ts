// Relatório de desempenho (`?perf=1`). 07/12/2026, D-219. Puro e compartilhado: o cliente monta, o servidor valida
// antes de gravar (`POST /desempenho`) e `npm run relatorios:desempenho` resume. Diz para onde foi o tempo de cada
// quadro (simulação, mensagens do servidor, interface, efeitos, cenário, envio à GPU e o que ficou fora do jogo: coleta
// de lixo, compositor), quais quadros travaram e o que acontecia naquela hora. Anônimo: nada de conta, nome, IP ou posição
// exata; o aparelho vai só como GPU, núcleos, memória e tela, para agrupar máquinas parecidas.

import { ehObjeto, type Objeto } from '../core/validar';

export const VERSAO_DESEMPENHO = 1;
export const MAX_BYTES_DESEMPENHO = 48 * 1024;
export const MAX_TRAVADAS = 30;
export const MAX_SCRIPTS = 15;
export const MAX_TROCAS_QUALIDADE = 20;
export const MAX_TEXTO = 160;
export const MAX_COMENTARIO_DESEMPENHO = 300;

/**
 * As fases medidas em cada quadro; `rede` é o que o cliente gastou lendo e aplicando as mensagens do servidor (online),
 * e `fora`, o intervalo entre quadros menos tudo o que o jogo mediu.
 */
export const FASES = ['simulacao', 'rede', 'interface', 'efeitos', 'cenario', 'gpu', 'fora'] as const;
export type Fase = (typeof FASES)[number];
export type TemposDasFases = Record<Fase, number>;

export interface Estatistica {
  mediaMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

export interface Travada {
  /** Segundos desde o começo da medição. */
  emS: number;
  /** Intervalo até o quadro anterior (o que a pessoa sente). */
  quadroMs: number;
  fases: TemposDasFases;
  ticks: number;
  entidades: number;
  /** Jogadores no estado (o Mundo cheio pesa na rede e no desenho). */
  jogadores: number;
  qualidade: string;
  lugar: string;
  /** Queda do heap no quadro (sinal de coleta de lixo), em MB; null sem queda ou sem a medida. */
  coletaMb: number | null;
  /** O que o jogo anotou no último segundo (troca de região, salvamento, troca de qualidade...). */
  anotacoes: string[];
  /** Os scripts que o navegador culpou por este quadro (Long Animation Frames), quando há. */
  scripts: string[];
}

export interface ScriptLongo {
  origem: string;
  vezes: number;
  totalMs: number;
  maxMs: number;
}

export interface Aparelho {
  gpu: string;
  nucleos: number;
  /** `navigator.deviceMemory` (arredondado pelo navegador); null quando não exposto. */
  memoriaGb: number | null;
  dpr: number;
  tela: { largura: number; altura: number };
  palco: { largura: number; altura: number; resolucao: number };
  navegador: string;
  toque: boolean;
  renderizador: string;
}

export interface RelatorioDesempenho {
  versao: typeof VERSAO_DESEMPENHO;
  tipo: 'desempenho';
  conteudo: string;
  modo: string;
  duracaoS: number;
  quadros: number;
  aparelho: Aparelho;
  fps: { media: number; baixo1: number };
  quadro: Estatistica;
  fases: Record<Fase, Estatistica>;
  ticksPorQuadro: { media: number; max: number };
  /** Mensagens do servidor (online): quantas, o volume médio e a maior; null fora do jogo online. */
  rede: { mensagens: number; kbPorS: number; maiorKb: number } | null;
  travadas: { acima50: number; acima100: number; lista: Travada[] };
  scriptsLongos: ScriptLongo[];
  memoria: { inicioMb: number; fimMb: number; maxMb: number; coletas: number; maiorColetaMb: number } | null;
  qualidade: { inicial: string; final: string; trocas: { emS: number; de: string; para: string }[] };
  comentario: string;
}

// ---------- validação (o servidor e a ferramenta de resumo) ----------

const num = (v: unknown, max = 1e7): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const texto = (v: unknown, max = MAX_TEXTO): v is string => typeof v === 'string' && v.length <= max;
const textos = (v: unknown, n: number): v is string[] => Array.isArray(v) && v.length <= n && v.every((s) => texto(s));

function estatistica(v: unknown): Estatistica | null {
  if (!ehObjeto(v)) return null;
  const { mediaMs, p50Ms, p95Ms, p99Ms, maxMs } = v;
  return num(mediaMs) && num(p50Ms) && num(p95Ms) && num(p99Ms) && num(maxMs) ? { mediaMs, p50Ms, p95Ms, p99Ms, maxMs } : null;
}

function tempos(v: unknown): TemposDasFases | null {
  if (!ehObjeto(v)) return null;
  const r = {} as TemposDasFases;
  for (const f of FASES) {
    const x = v[f];
    if (!num(x)) return null;
    r[f] = x;
  }
  return r;
}

function travada(v: unknown): Travada | null {
  if (!ehObjeto(v)) return null;
  const fases = tempos(v.fases);
  const { emS, quadroMs, ticks, entidades, jogadores, qualidade, lugar, coletaMb, anotacoes, scripts } = v;
  if (!fases || !num(emS) || !num(quadroMs) || !num(ticks, 1000) || !num(entidades) || !num(jogadores) || !texto(qualidade, 32) || !texto(lugar)) return null;
  if (!(coletaMb === null || num(coletaMb)) || !textos(anotacoes, 10) || !textos(scripts, 10)) return null;
  return { emS, quadroMs, fases, ticks, entidades, jogadores, qualidade, lugar, coletaMb, anotacoes: [...anotacoes], scripts: [...scripts] };
}

function aparelho(v: unknown): Aparelho | null {
  if (!ehObjeto(v) || !ehObjeto(v.tela) || !ehObjeto(v.palco)) return null;
  const { gpu, nucleos, memoriaGb, dpr, navegador, toque, renderizador } = v;
  const t: Objeto = v.tela;
  const p: Objeto = v.palco;
  if (!texto(gpu) || !num(nucleos, 1024) || !(memoriaGb === null || num(memoriaGb, 4096)) || !num(dpr, 10)) return null;
  if (!texto(navegador) || typeof toque !== 'boolean' || !texto(renderizador, 32)) return null;
  if (!num(t.largura, 20_000) || !num(t.altura, 20_000) || !num(p.largura, 20_000) || !num(p.altura, 20_000) || !num(p.resolucao, 10)) return null;
  return { gpu, nucleos, memoriaGb, dpr, tela: { largura: t.largura, altura: t.altura }, palco: { largura: p.largura, altura: p.altura, resolucao: p.resolucao }, navegador, toque, renderizador };
}

function memoria(v: unknown): RelatorioDesempenho['memoria'] | undefined {
  if (v === null) return null;
  if (!ehObjeto(v)) return undefined;
  const { inicioMb, fimMb, maxMb, coletas, maiorColetaMb } = v;
  return num(inicioMb) && num(fimMb) && num(maxMb) && num(coletas) && num(maiorColetaMb) ? { inicioMb, fimMb, maxMb, coletas, maiorColetaMb } : undefined;
}

function redeDe(v: unknown): RelatorioDesempenho['rede'] | undefined {
  if (v === null) return null;
  if (!ehObjeto(v)) return undefined;
  const { mensagens, kbPorS, maiorKb } = v;
  return num(mensagens) && num(kbPorS) && num(maiorKb) ? { mensagens, kbPorS, maiorKb } : undefined;
}

/** Valida e devolve uma cópia limpa, só com os campos conhecidos; null se algo não confere. */
export function lerRelatorioDesempenho(bruto: unknown): RelatorioDesempenho | null {
  if (!ehObjeto(bruto) || bruto.versao !== VERSAO_DESEMPENHO || bruto.tipo !== 'desempenho') return null;
  const { conteudo, modo, duracaoS, quadros, comentario } = bruto;
  if (!texto(conteudo, 64) || !texto(modo, 32) || !num(duracaoS) || !num(quadros) || !texto(comentario, MAX_COMENTARIO_DESEMPENHO)) return null;
  const ap = aparelho(bruto.aparelho);
  const quadro = estatistica(bruto.quadro);
  const fps = bruto.fps, tq = bruto.ticksPorQuadro, tr = bruto.travadas, ql = bruto.qualidade;
  if (!ap || !quadro || !ehObjeto(fps) || !num(fps.media, 1000) || !num(fps.baixo1, 1000)) return null;
  if (!ehObjeto(tq) || !num(tq.media, 1000) || !num(tq.max, 1000) || !ehObjeto(bruto.fases)) return null;
  const fasesBrutas: Objeto = bruto.fases;
  const fases = {} as Record<Fase, Estatistica>;
  for (const f of FASES) {
    const e = estatistica(fasesBrutas[f]);
    if (!e) return null;
    fases[f] = e;
  }
  if (!ehObjeto(tr) || !num(tr.acima50) || !num(tr.acima100) || !Array.isArray(tr.lista) || tr.lista.length > MAX_TRAVADAS) return null;
  const lista = tr.lista.map(travada);
  if (lista.some((x) => x === null)) return null;
  const sl = bruto.scriptsLongos;
  if (!Array.isArray(sl) || sl.length > MAX_SCRIPTS) return null;
  const scriptsLongos: ScriptLongo[] = [];
  for (const s of sl) {
    if (!ehObjeto(s) || !texto(s.origem) || !num(s.vezes) || !num(s.totalMs) || !num(s.maxMs)) return null;
    scriptsLongos.push({ origem: s.origem, vezes: s.vezes, totalMs: s.totalMs, maxMs: s.maxMs });
  }
  const mem = memoria(bruto.memoria);
  if (mem === undefined) return null;
  const rd = redeDe(bruto.rede);
  if (rd === undefined) return null;
  if (!ehObjeto(ql) || !texto(ql.inicial, 32) || !texto(ql.final, 32) || !Array.isArray(ql.trocas) || ql.trocas.length > MAX_TROCAS_QUALIDADE) return null;
  const trocas: RelatorioDesempenho['qualidade']['trocas'] = [];
  for (const t of ql.trocas) {
    if (!ehObjeto(t) || !num(t.emS) || !texto(t.de, 32) || !texto(t.para, 32)) return null;
    trocas.push({ emS: t.emS, de: t.de, para: t.para });
  }
  return {
    versao: VERSAO_DESEMPENHO,
    tipo: 'desempenho',
    conteudo,
    modo,
    duracaoS,
    quadros,
    aparelho: ap,
    fps: { media: fps.media, baixo1: fps.baixo1 },
    quadro,
    fases,
    ticksPorQuadro: { media: tq.media, max: tq.max },
    rede: rd,
    travadas: { acima50: tr.acima50, acima100: tr.acima100, lista: lista.filter((x): x is Travada => x !== null) },
    scriptsLongos,
    memoria: mem,
    qualidade: { inicial: ql.inicial, final: ql.final, trocas },
    comentario,
  };
}
