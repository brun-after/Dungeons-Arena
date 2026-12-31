import { lerHistoricoXp } from '../progression/xp-antifarm';
import { conteudoOficial, type Conteudo } from '../core/conteudo';
import { recargaDaPosturaMs } from '../combat/guerreiro/estado';
import { parametros } from '../combat/movimentos-dados';
import { ticksDe } from '../core/tempo';
import { BALANCE_PADRAO } from '../core/contexto';
import { atualizarDanoDosItens, recalcularFicha } from '../progression/derivados';
import { creditoDeAtributos } from '../progression/nivel';
// Save da campanha (§3.5). Marco 6B (13/10/2026). Puro: sem IndexedDB, sem DOM (tsconfig.nucleo).
// Um registro por slot guarda o `EstadoJogo` inteiro da campanha (D-041): ficha, mochila, fase,
// posição, inimigos e respawns, PRNG e recargas. Gravar e ler é tarefa de `plataforma/saves.ts`.

import type { EstadoJogo } from '../core/estado';
import { ehObjeto, type Objeto } from '../core/validar';
import type { Entidade } from '../entities/entidade';
import { lerCertificado, type Certificado } from '../integridade/certificado';
import type { Dificuldade } from '../modos/dificuldade';
import { basicoDoPersonagem, basicoSecundario } from '../progression/armas';
import { migrarMovimentoLivre } from './migracao-25';
import { migrarSkillsDeClasse } from './migracao-24';
import { migrarForcaParaVontade, migrarSemAtributoDeClasse } from './migracao-39';
import { migrarSkillsDeNucleo } from './migracao-40';
import { prepararMagos } from './migracao-mago';
import { migrarSemFeras, prepararDruidas } from './migracao-61';
import { migrarMana } from './migracao-mana';
import { migrarCurvaDeXp } from './migracao-xp';
import { migrarKitDoArqueiro } from './migracao-arqueiro';
import { migrarMagiasUnificadas } from './magias-unificadas';
import { atualizarItensDaBolsa, itemAtual } from '../progression/itens-retirados';
import { MAX_REGRAS, RE_REGRA_ESTILO } from '../world/estilo';
import type { ParametrosGeracao } from '../world/gerador';

export const VERSAO_SCHEMA = 38;
// Marco 23 (24/10/2026, D-092): dez slots de personagem por jogador (eram três).
export const MAX_SLOTS = 10;
export const SLOTS: readonly number[] = Array.from({ length: MAX_SLOTS }, (_, i) => i + 1);
export const FORMATO_EXPORTACAO = 'dungeons-arena/save';

/**
 * De onde vem a fase: conteúdo oficial, aventura criada no editor (6C) ou fase gerada (10A-2), que
 * guarda só os parâmetros e é gerada de novo ao abrir (D-053).
 */
export type RefFase =
  | { tipo: 'oficial'; id: string }
  /** Marco 11A (D-066): `indice` é a fase da aventura (ausente = a primeira, como antes do 11A). */
  | { tipo: 'aventura'; id: string; indice?: number }
  | { tipo: 'gerada'; id: string; numero: number; params: ParametrosGeracao };

export interface Estatisticas {
  inimigosDerrotados: number;
  mortes: number;
}

export interface RegistroProgresso {
  versaoSchema: number;
  slot: number;
  criadoEm: number;
  atualizadoEm: number;
  faseRef: RefFase;
  nomeFase: string;
  estado: EstadoJogo;
  estatisticas: Estatisticas;
  /**
   * Marco 10A-1: estado das outras fases já visitadas (inimigos, objetos consumidos, respawns),
   * sem o jogador, pela chave de `chaveDaFase` (§3.5). A fase atual fica em `estado`.
   */
  fasesVisitadas: Record<string, EstadoJogo>;
  /** 17/10/2026: parâmetros exatos das fases visitadas, inclusive estilo e geração antiga. */
  referenciasFases?: Record<string, RefFase>;
  /** Marco 17 (D-063): o último certificado do servidor para o personagem deste slot (pode estar desatualizado). */
  certificado: Certificado | null;
}

/** Chave estável de uma fase no save (`oficial:fase-01`, `aventura:<id>`). */
export function chaveDaFase(ref: RefFase): string {
  // A primeira fase da aventura mantém a chave de antes do 11A (`aventura:<id>`).
  return ref.tipo === 'aventura' && ref.indice ? `aventura:${ref.id}#${ref.indice}` : `${ref.tipo}:${ref.id}`;
}

export interface ResumoSlot {
  slot: number;
  nivel: number;
  nomeFase: string;
  atualizadoEm: number;
  /** Marco 15: a dificuldade em que o slot foi jogado por último. */
  dificuldade: Dificuldade;
  /** Marco 18 (D-070): quantas entradas o diário do personagem tem. */
  descobertas: number;
  /** 25/10/2026: a classe do personagem do slot (null em saves sem bolsa). */
  classeId: string | null;
}

/** O jogador do save: a entidade com bolsa (a campanha tem um só). */
export function jogadorDoSave(estado: EstadoJogo): Entidade | undefined {
  return estado.entidades.find((e) => e.bolsa !== null);
}

export function resumoDoRegistro(r: RegistroProgresso): ResumoSlot {
  const jogador = jogadorDoSave(r.estado);
  return {
    slot: r.slot,
    nivel: jogador?.nivel ?? 1,
    nomeFase: r.nomeFase,
    atualizadoEm: r.atualizadoEm,
    dificuldade: r.estado.dificuldade,
    descobertas: jogador?.bolsa?.diario.length ?? 0,
    classeId: jogador?.bolsa?.classeId ?? null,
  };
}

export type ErroSave = 'formato' | 'versao_futura' | 'slot' | 'fase' | 'estado' | 'nao_finito';

export type LeituraSave = { ok: true; registro: RegistroProgresso } | { ok: false; erro: ErroSave };

/** Cada função leva um registro da versão `i` para a `i + 1`. Vazio enquanto só existe a v1. */
export type Migracao = (r: Objeto) => Objeto;

const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const comCampos = (v: unknown, campos: Objeto): unknown => (ehObjeto(v) ? { ...campos, ...v } : v);

/**
 * v1 -> v2 (marco 8A, 14/10/2026): efeitos ganharam magnitude e relógio de periódico; projéteis,
 * multiplicador de dano e perfuração; objetos, o efeito do orbe. Campos novos com valor neutro.
 */
function v1ParaV2(r: Objeto): Objeto {
  const e = r.estado;
  if (!ehObjeto(e)) return r;
  const entidades = lista(e.entidades).map((x) =>
    ehObjeto(x) ? { ...x, efeitos: lista(x.efeitos).map((f) => comCampos(f, { valor: 0, pct: 0, proximoTick: 0 })) } : x,
  );
  const projeteis = lista(e.projeteis).map((p) => comCampos(p, { multDano: 1, atravessa: false, atingidos: [] }));
  const objetos = lista(e.objetos).map((o) => comCampos(o, { efeito: null }));
  return { ...r, estado: { ...e, entidades, projeteis, objetos } };
}

/**
 * v2 -> v3 (marco 8A-2, 14/10/2026): efeitos carregam `interno` e `ref`; entidades, `invocacao`;
 * o estado ganha rastros, armadilhas e efeitos atrasados.
 */
function v2ParaV3(r: Objeto): Objeto {
  const e = r.estado;
  if (!ehObjeto(e)) return r;
  const entidades = lista(e.entidades).map((x) =>
    ehObjeto(x)
      ? { invocacao: null, ...x, efeitos: lista(x.efeitos).map((f) => comCampos(f, { interno: null, ref: null })) }
      : x,
  );
  const objetos = lista(e.objetos).map((o) =>
    ehObjeto(o) && ehObjeto(o.efeito) ? { ...o, efeito: comCampos(o.efeito, { interno: null, ref: null }) } : o,
  );
  return { ...r, estado: { rastros: [], armadilhas: [], atrasados: [], ...e, entidades, objetos } };
}

/**
 * v3 -> v4 (marco 9A, 14/10/2026): a bolsa ganha ouro; a entidade, a interação com baú ou loja; os
 * objetos, os campos de baú e loja. Campos novos com valor neutro.
 */
function v3ParaV4(r: Objeto): Objeto {
  const e = r.estado;
  if (!ehObjeto(e)) return r;
  const entidades = lista(e.entidades).map((x) =>
    ehObjeto(x) ? { interacao: null, ...x, bolsa: ehObjeto(x.bolsa) ? { ouro: 0, ...x.bolsa } : x.bolsa } : x,
  );
  const objetos = lista(e.objetos).map((o) => comCampos(o, { itens: [], ouro: 0, chave: null, abertoTick: 0, abridorId: null }));
  return { ...r, estado: { ...e, entidades, objetos } };
}

/**
 * v4 -> v5 (marco 9A-2, 14/10/2026): armadilhas ganham origem, permanência e rearme (as gravadas
 * antes só podiam ser de habilidade). Campos novos com valor neutro.
 */
function v4ParaV5(r: Objeto): Objeto {
  const e = r.estado;
  if (!ehObjeto(e)) return r;
  const armadilhas = lista(e.armadilhas).map((a) => comCampos(a, { origem: 'habilidade', permanente: false, rearmeTicks: 0, inerteAteTick: 0 }));
  return { ...r, estado: { ...e, armadilhas } };
}

/**
 * v5 -> v6 (marco 10A-1, 14/10/2026): o estado ganha `saidaAberta`; o registro, as fases visitadas.
 */
function v5ParaV6(r: Objeto): Objeto {
  const e = r.estado;
  return { fasesVisitadas: {}, ...r, estado: ehObjeto(e) ? { saidaAberta: false, ...e } : e };
}

/**
 * v6 -> v7 (marco 10A-2, 14/10/2026): a referência de fase ganhou a forma `gerada` e a interação, o
 * descanso. Nada a converter: registros antigos já são válidos na forma nova.
 */
const v6ParaV7: Migracao = (r) => r;

/**
 * v7 -> v8 (marco 10A-3, 14/10/2026): a invocação ganhou comportamento, avatar, golpes, rampa e nível
 * de dominação. Campos novos com valor neutro (dominados ficam no nível 1).
 */
function v7ParaV8(r: Objeto): Objeto {
  const e = r.estado;
  if (!ehObjeto(e)) return r;
  const completar = (x: unknown): unknown => {
    if (!ehObjeto(x) || !ehObjeto(x.invocacao)) return x;
    const neutros = { comportamento: 'agressivo', avatar: false, golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: x.invocacao.dominado === true ? 1 : 0 };
    return { ...x, invocacao: { ...neutros, ...x.invocacao } };
  };
  const visitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(
        Object.entries(r.fasesVisitadas).map(([k, v]) => [k, ehObjeto(v) ? { ...v, entidades: lista(v.entidades).map(completar) } : v]),
      )
    : r.fasesVisitadas;
  return { ...r, fasesVisitadas: visitadas, estado: { ...e, entidades: lista(e.entidades).map(completar) } };
}

/**
 * v8 -> v9 (marco 14, 14/10/2026), D-059: o personagem ganha classe, habilidades conhecidas (as atuais, no rank 1),
 * a barra (as 4 primeiras) e os pontos de habilidade dos níveis já ganhos; a ação e o projétil, a chave
 * compilada; os efeitos, início e acúmulos; mochila, equipamento e objetos, o `ref` do livro raro; os
 * respawns, as habilidades extras. Vale para a fase atual e para as visitadas.
 */
function v8ParaV9(r: Objeto): Objeto {
  const entidade = (x: unknown): unknown => {
    if (!ehObjeto(x)) return x;
    const efeitos = lista(x.efeitos).map((f) => comCampos(f, { inicioTick: 0, acumulos: 1 }));
    const acao = ehObjeto(x.acao) ? { chave: x.acao.habilidadeId, ...x.acao } : x.acao;
    const b = x.bolsa;
    if (!ehObjeto(b)) return { ...x, efeitos, acao };
    const habilidades = lista(x.habilidades).filter((h): h is string => typeof h === 'string');
    const nivel = typeof x.nivel === 'number' && Number.isInteger(x.nivel) ? x.nivel : 1;
    const comRef = (i: unknown) => comCampos(i, { ref: null });
    const equipamento = ehObjeto(b.equipamento) ? Object.fromEntries(Object.entries(b.equipamento).map(([k, v]) => [k, v === null ? null : comRef(v)])) : b.equipamento;
    const bolsa = {
      classeId: 'aventureiro',
      conhecidas: habilidades.map((id) => ({ id, rank: 1, caminhos: [] })),
      barra: Array.from({ length: 4 }, (_, i) => habilidades[i] ?? null),
      pontosHabilidade: Math.max(0, nivel - 1),
      ...b,
      mochila: lista(b.mochila).map(comRef),
      equipamento,
    };
    return { ...x, efeitos, acao, bolsa };
  };
  const estado = (e: unknown): unknown => {
    if (!ehObjeto(e)) return e;
    return {
      ...e,
      entidades: lista(e.entidades).map(entidade),
      projeteis: lista(e.projeteis).map((p) => (ehObjeto(p) ? { chave: p.habilidadeId, multCura: 1, ...p } : p)),
      objetos: lista(e.objetos).map((o) => comCampos(o, { ref: null })),
      respawns: lista(e.respawns).map((x) => comCampos(x, { habilidades: [] })),
    };
  };
  const visitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([k, v]) => [k, estado(v)])) : r.fasesVisitadas;
  return { ...r, fasesVisitadas: visitadas, estado: estado(r.estado) };
}

/**
 * v9 -> v10 (ajuste de 15/10/2026, D-060): a IA ganha `foraDaZonaTicks` (o tempo fora da zona durante o "?"), na
 * fase atual e nas visitadas. Valor neutro: 0.
 */
function v9ParaV10(r: Objeto): Objeto {
  const estado = (e: unknown): unknown =>
    ehObjeto(e)
      ? { ...e, entidades: lista(e.entidades).map((x) => (ehObjeto(x) && ehObjeto(x.ia) ? { ...x, ia: { foraDaZonaTicks: 0, ...x.ia } } : x)) }
      : e;
  const visitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([k, v]) => [k, estado(v)])) : r.fasesVisitadas;
  return { ...r, fasesVisitadas: visitadas, estado: estado(r.estado) };
}

/** v10 -> v11 (marco 15, 15/10/2026, D-061): a dificuldade do mundo, Normal, na fase atual e nas visitadas. */
function v10ParaV11(r: Objeto): Objeto {
  const estado = (e: unknown): unknown => (ehObjeto(e) ? { dificuldade: 'normal', ...e } : e);
  const visitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([k, v]) => [k, estado(v)])) : r.fasesVisitadas;
  return { ...r, fasesVisitadas: visitadas, estado: estado(r.estado) };
}

/**
 * v11 -> v12 (marco 17, 15/10/2026, D-063): a bolsa ganha `personagemId` (vazio; o jogo dá um ao abrir) e o registro,
 * o certificado do servidor (nulo até a primeira certificação).
 */
function v11ParaV12(r: Objeto): Objeto {
  const estado = (e: unknown): unknown =>
    ehObjeto(e)
      ? { ...e, entidades: lista(e.entidades).map((x) => (ehObjeto(x) && ehObjeto(x.bolsa) ? { ...x, bolsa: { personagemId: '', ...x.bolsa } } : x)) }
      : e;
  return { certificado: null, ...r, estado: estado(r.estado) };
}

/**
 * v12 -> v13 (ajuste de 16/10/2026, D-067): o descanso saiu (a interação de descanso vira nada) e as entidades ganham
 * os buffs armados, a carga de refúgio e a aparência (calculada de novo no primeiro tick).
 */
function v12ParaV13(r: Objeto): Objeto {
  const entidade = (x: unknown): unknown => {
    if (!ehObjeto(x)) return x;
    const interacao = ehObjeto(x.interacao) && x.interacao.tipo === 'descanso' ? null : x.interacao;
    return { buffsArmados: [], refugio: false, aparencia: null, ...x, interacao };
  };
  const estado = (e: unknown): unknown => (ehObjeto(e) ? { ...e, entidades: lista(e.entidades).map(entidade) } : e);
  const visitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([k, v]) => [k, estado(v)])) : r.fasesVisitadas;
  return { ...r, estado: estado(r.estado), fasesVisitadas: visitadas };
}

/**
 * Marco 18 (17/10/2026, D-068): o revide da IA (o último golpe já revidado), o multiplicador da rolagem e a potência
 * congelados nos projéteis, as armadilhas reveladas e, na ficha, o que o marco 18 acrescenta (`v14Bolsa`).
 */
function v13ParaV14(r: Objeto): Objeto {
  const estado = (e: unknown): unknown => {
    if (!ehObjeto(e)) return e;
    const tick = typeof e.tick === 'number' ? e.tick : 0;
    const entidade = (x: unknown): unknown => {
      if (!ehObjeto(x)) return x;
      const ia = ehObjeto(x.ia) ? { ultimaAgressaoVista: tick, ...x.ia } : x.ia;
      const bolsa = ehObjeto(x.bolsa) ? v14Bolsa(x.bolsa) : x.bolsa;
      return { ...v14Entidade(x), ia, bolsa };
    };
    return {
      ...e,
      entidades: lista(e.entidades).map(entidade),
      projeteis: lista(e.projeteis).map((p) => (ehObjeto(p) ? { multRolagem: 1, potencia: 1, ...p } : p)),
      armadilhas: lista(e.armadilhas).map((a) => (ehObjeto(a) ? { reveladaPara: [], ...a } : a)),
    };
  };
  const visitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([k, v]) => [k, estado(v)])) : r.fasesVisitadas;
  return { ...r, estado: estado(r.estado), fasesVisitadas: visitadas };
}

/** Marco 18: os campos novos da entidade (preenchidos ao longo do marco). */
function v14Entidade(x: Objeto): Objeto {
  const aparencia = ehObjeto(x.aparencia) ? { formaArma: null, elementoArma: null, formaMaxima: null, ...x.aparencia } : x.aparencia;
  return { ressonancias: [], estilos: [], ultimoGolpe: null, ultimaHabilidade: null, renascerFase: '', ultimaSinergia: null, ...x, aparencia };
}

/** Marco 18: os campos novos da ficha (preenchidos ao longo do marco). */
function v14Bolsa(b: Objeto): Objeto {
  return { estudo: null, missoes: {}, missoesConcluidas: [], diario: [], ...b };
}

/** D-075 (17/10/2026): reembolso comprovável do estudo e arquivo do XP no antigo teto. */
function v14ParaV15(r: Objeto): Objeto {
  const entidade = (v: unknown): unknown => {
    if (!ehObjeto(v) || !ehObjeto(v.bolsa)) return v;
    const b = v.bolsa;
    const antigo = ehObjeto(b.estudo) ? b.estudo : null;
    const reembolso = antigo && typeof antigo.aceleracoes === 'number' ? Math.max(0, Math.min(3, Math.floor(antigo.aceleracoes))) : 0;
    const estudo = antigo ? { ...antigo, aceleracoes: 0, velocidade12: 12, fracao12: 0 } : null;
    const legado = v.nivel === 20 && typeof v.xp === 'number' ? Math.max(0, v.xp) : 0;
    return { ...v, ...(legado > 0 ? { xp: 0 } : {}), bolsa: {
      ...b, estudo, pontosHabilidade: (typeof b.pontosHabilidade === 'number' ? b.pontosHabilidade : 0) + reembolso,
      tomosComprados: 0, pontosPorItens: 0, ranksPorItens: 0, xpFracao: 0, xpLegado: legado,
    } };
  };
  const estado = (e: unknown): unknown => ehObjeto(e) ? { ...e, entidades: lista(e.entidades).map(entidade) } : e;
  const fasesVisitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([k, v]) => [k, estado(v)])) : r.fasesVisitadas;
  return { ...r, estado: estado(r.estado), fasesVisitadas };
}

/** `MIGRACOES[v]` leva um registro da versão `v` para a `v + 1`. Não existiu versão 0. */
export const MIGRACOES: Readonly<Record<number, Migracao>> = {
  1: v1ParaV2,
  2: v2ParaV3,
  3: v3ParaV4,
  4: v4ParaV5,
  5: v5ParaV6,
  6: v6ParaV7,
  7: v7ParaV8,
  8: v8ParaV9,
  9: v9ParaV10,
  10: v10ParaV11,
  11: v11ParaV12,
  12: v12ParaV13,
  13: v13ParaV14,
  14: v14ParaV15,
  // Marco 19 (17/10/2026): campos e memória tática são opcionais nos estados antigos.
  15: (r) => r,
  // D-079 (17/10/2026): os campos novos são opcionais. A versão impede clientes antigos de
  // descartarem formato/ambientesVivos e regenerarem outro mapa sobre um estado de espiral salvo.
  16: (r) => r,
  // O marcador opcional preserva o terreno estilizado ao encerrar um enxame.
  17: (r) => r,
  // Trevas unifica o antigo elemento Sombra, inclusive nos saves v18 publicados com os enxames.
  18: (r) => {
    const migrar = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(migrar);
      if (!ehObjeto(v)) return v;
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, (k === 'elemento' || k === 'elementoArma') && x === 'sombra' ? 'trevas' : migrar(x)]));
    };
    // Não altera certificados assinados nem outros metadados do registro.
    return { ...r, estado: migrar(r.estado), fasesVisitadas: migrar(r.fasesVisitadas) };
  },
  // 18/10/2026: a base antiga do Necromante (42) vai para a de então (32); XP histórico começa vazio.
  19: (r) => migrarHpNecromante(r, 42, 32, true),
  // 18/10/2026: contadores por fase independentes; mantém todo valor histórico existente.
  20: (r) => {
    const migrar = (v: unknown): unknown => !ehObjeto(v) || !Array.isArray(v.entidades) ? v : {
      ...v, entidades: v.entidades.map((e: unknown) => !ehObjeto(e) || !ehObjeto(e.bolsa) ? e : {
        ...e, bolsa: { ...e.bolsa, xpPorFase: lerHistoricoXp(e.bolsa.xpPorFase) },
      }),
    };
    const fasesVisitadas = ehObjeto(r.fasesVisitadas)
      ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrar(fase)])) : r.fasesVisitadas;
    return { ...r, estado: migrar(r.estado), fasesVisitadas };
  },
  // Marco 22 (23/10/2026, D-090): a base do Necromante sobe de 32 para a do catálogo (50).
  21: (r) => migrarHpNecromante(r, 32, conteudoOficial().classes.get('necromante')?.hpBase ?? 32, false),
  // Marco 23 (24/10/2026, D-092): o tema das fases geradas é opcional; a versão impede um cliente antigo de descartá-lo
  // e regenerar a fase sem os pilares sobre um estado salvo com eles. D-093: quem já segurava uma arma de outra
  // família passa a usar o básico dela.
  22: (r) => migrarBasicoDaArma(r),
  // Marco 24 (24/10/2026, D-094): skills de classe sem ponto, barra de 6, gerais liberadas e o Guerreiro v1.2.
  23: (r) => migrarSkillsDeClasse(r),
  // Marco 26 (25/10/2026, D-104): o movimento livre — posição contínua no centro da célula, sem passo em curso.
  24: (r) => migrarMovimentoLivre(r),
  // Marco 26 (26/10/2026, D-113): os quebráveis (objeto novo e o marcador opcional `quebraveis` no estado). Nada a
  // mudar: a fase gravada antes ganha os seus ao abrir. A versão impede um cliente antigo de tomá-los por orbes.
  25: (r) => r,
  // Marco 27 (29/10/2026, D-126): as armas de classe — a arma de partida na mão vazia, o básico pela arma e o da mão
  // secundária.
  26: (r) => migrarArmasDeClasse(r),
  // Marco 28 (30/10/2026, D-127): o atributo de classe (`dominio`) começa neutro, em 10, sem devolver pontos.
  27: (r) => migrarAtributoDeClasse(r),
  // Marco 39 (12/11/2026, D-146): a Força vira Vontade; os pontos voltam na tela de atualização.
  28: (r) => migrarForcaParaVontade(r),
  // 12/11/2026 (D-155): o atributo de classe sai; os pontos dele voltam na tela de atualização.
  29: (r) => migrarSemAtributoDeClasse(r),
  // Marco 40 (12/11/2026, D-158): as gerais antigas viram as skills comuns de núcleo; os ranks acima do 1 voltam.
  // D-159: e as skills de classe que saíram do kit deixam o personagem.
  30: (r) => migrarSkillsDeNucleo(r, conteudoOficial().legadoDeSkills, conteudoOficial().skillsQueSairam),
  // Marco 50 (21/11/2026, D-196): as 4 fusões fixas viram a fusão aberta das mesmas partes (o mesmo mapa do legado,
  // que agora traz também elas); a runa de fusão fica na mochila como a runa curinga.
  31: (r) => migrarSkillsDeNucleo(r, conteudoOficial().legadoDeSkills, conteudoOficial().skillsQueSairam),
  32: (r) => migrarMagiasUnificadas(r, { conteudo: conteudoOficial(), balance: BALANCE_PADRAO }),
  // Marco 61 (12/12/2026, D-223): o Aventureiro virou o Druida; saem o companheiro e os campos das feras.
  33: (r) => migrarSemFeras(r),
  34: migrarMana,
  // 22/12/2026. Troca a essência de fusão na mochila, chão e estoques, inclusive em fases já visitadas.
  35: (r) => {
    const trocar = (id: unknown) => typeof id === 'string' ? itemAtual(id) : id;
    const fase = (v: unknown) => {
      if (!ehObjeto(v) || !Array.isArray(v.entidades) || !Array.isArray(v.objetos)) return v;
      const entidades = v.entidades.map((e: unknown) =>
        ehObjeto(e) && ehObjeto(e.bolsa) ? { ...e, bolsa: atualizarItensDaBolsa(e.bolsa) } : e);
      const objetos = v.objetos.map((o: unknown) => ehObjeto(o) ? {
        ...o,
        ...(typeof o.itemId === 'string' && { itemId: trocar(o.itemId) }),
        ...(Array.isArray(o.itens) && { itens: o.itens.map(trocar) }),
      } : o);
      return { ...v, entidades, objetos };
    };
    const fasesVisitadas = ehObjeto(r.fasesVisitadas)
      ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, v]) => [id, fase(v)])) : r.fasesVisitadas;
    return { ...r, estado: fase(r.estado), fasesVisitadas };
  },
  // 23/12/2026 (D-235): a curva de XP mudou; o XP guardado mantém a mesma parte da barra.
  36: migrarCurvaDeXp,
  // 26/12/2026 (D-251): o kit novo do Arqueiro.
  37: (r) => migrarKitDoArqueiro(r, { conteudo: conteudoOficial(), balance: BALANCE_PADRAO }),
};

/** D-127: toda entidade ganha `dominio: 10` nos atributos (e na base da ficha, quem tem bolsa). */
function migrarAtributoDeClasse(r: Objeto): Objeto {
  const comDominio = (a: unknown): unknown => (ehObjeto(a) && typeof a.dominio !== 'number' ? { ...a, dominio: 10 } : a);
  const migrar = (v: unknown): unknown => {
    if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
    return { ...v, entidades: v.entidades.map((x: unknown) => {
      if (!ehObjeto(x)) return x;
      const bolsa = ehObjeto(x.bolsa) ? { ...x.bolsa, atributosBase: comDominio(x.bolsa.atributosBase) } : x.bolsa;
      return { ...x, atributos: comDominio(x.atributos), ...(bolsa !== undefined && { bolsa }) };
    }) };
  };
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrar(fase)])) : r.fasesVisitadas;
  return { ...r, estado: migrar(r.estado), fasesVisitadas };
}

/** D-126: quem está de mãos vazias recebe a arma de partida da classe; o básico e o da secundária vêm das armas. */
function migrarArmasDeClasse(r: Objeto): Objeto {
  const conteudo = conteudoOficial();
  const migrar = (v: unknown): unknown => {
    if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
    return { ...v, entidades: v.entidades.map((x: unknown) => {
      if (!ehObjeto(x) || !ehObjeto(x.bolsa) || typeof x.bolsa.classeId !== 'string' || !ehObjeto(x.bolsa.equipamento)) return x;
      const arma = conteudo.classes.get(x.bolsa.classeId)?.armaInicial;
      const proximo = typeof x.bolsa.proximoInv === 'number' ? x.bolsa.proximoInv : 1;
      const vazia = !x.bolsa.equipamento.arma_principal && arma;
      const bolsa = vazia ? { ...x.bolsa, proximoInv: proximo + 1, equipamento: { ...x.bolsa.equipamento, arma_principal: { invId: `i${String(proximo)}`, itemId: arma, qtd: 1, ref: null } } } : x.bolsa;
      const e = { ...x, bolsa } as unknown as Entidade;
      const secundario = basicoSecundario({ conteudo }, e);
      return { ...x, bolsa, ataqueBasico: basicoDoPersonagem({ conteudo }, e), ...(secundario && { armas: { contador: 0, golpes: 0, secundario } }) };
    }) };
  };
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrar(fase)])) : r.fasesVisitadas;
  return { ...r, estado: migrar(r.estado), fasesVisitadas };
}

/** D-093: o ataque básico de cada personagem pela arma na mão (só lê a classe e a arma principal). */
function migrarBasicoDaArma(r: Objeto): Objeto {
  const conteudo = conteudoOficial();
  const migrar = (v: unknown): unknown => {
    if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
    return { ...v, entidades: v.entidades.map((x: unknown) => {
      if (!ehObjeto(x) || !ehObjeto(x.bolsa) || typeof x.bolsa.classeId !== 'string' || !ehObjeto(x.bolsa.equipamento)) return x;
      return { ...x, ataqueBasico: basicoDoPersonagem({ conteudo }, x as unknown as Entidade) };
    }) };
  };
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrar(fase)])) : r.fasesVisitadas;
  return { ...r, estado: migrar(r.estado), fasesVisitadas };
}

/** Troca a vida base do Necromante (`de` -> `para`) e refaz a ficha; `xp` também zera o histórico de XP (v19). */
function migrarHpNecromante(r: Objeto, de: number, para: number, xp: boolean): Objeto {
  const conteudo = conteudoOficial();
  const migrar = (v: unknown): unknown => {
    if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
    return { ...v, entidades: v.entidades.map((x: unknown) => {
      if (!ehObjeto(x) || !ehObjeto(x.bolsa)) return x;
      const e = (xp ? { ...x, bolsa: { ...x.bolsa, xpPorFase: lerHistoricoXp(x.bolsa.xpPorFase) } } : { ...x, bolsa: { ...x.bolsa } }) as unknown as Entidade;
      if (e.bolsa?.classeId === 'necromante' && e.bolsa.hpBase === de) {
        e.bolsa.hpBase = para;
        // A migração precede a validação do registro importado: não consultar fichas incompletas.
        const b = e.bolsa;
        const atributos = ['vontade', 'destreza', 'constituicao', 'inteligencia', 'sabedoria', 'carisma'] as const;
        const fichaCompleta = ehObjeto(b.atributosBase) && atributos.every(k => typeof b.atributosBase[k] === 'number')
          && ehObjeto(b.equipamento) && Object.values(b.equipamento).every(i => i === null || (ehObjeto(i) && typeof i.itemId === 'string'))
          && Array.isArray(b.conhecidas) && b.conhecidas.every(c => ehObjeto(c) && typeof c.id === 'string' && typeof c.rank === 'number')
          && Array.isArray(b.barra) && typeof b.defesaBase === 'number' && typeof e.nivel === 'number' && typeof e.hp === 'number';
        if (fichaCompleta) {
          // A ficha de hoje já deriva mana na escala nova. Mantenha a unidade do save até a migração da versão 34 para a 35.
          const { mana, manaMax } = e;
          recalcularFicha(e, { balance: BALANCE_PADRAO, conteudo });
          e.mana = mana;
          e.manaMax = manaMax;
        }
      }
      return e;
    }) };
  };
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrar(fase)])) : r.fasesVisitadas;
  return { ...r, estado: migrar(r.estado), fasesVisitadas };
}

function temNaoFinito(v: unknown): boolean {
  if (typeof v === 'number') return !Number.isFinite(v);
  if (Array.isArray(v)) return v.some(temNaoFinito);
  if (ehObjeto(v)) return Object.values(v).some(temNaoFinito);
  return false;
}

function lerParametros(v: unknown): ParametrosGeracao | null {
  if (!ehObjeto(v)) return null;
  const inteiro = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
  if (typeof v.id !== 'string' || typeof v.nome !== 'string') return null;
  if (!inteiro(v.semente, 0, 2 ** 32) || !inteiro(v.salas, 1, 50) || !inteiro(v.nivelInimigos, 1, 100) || !inteiro(v.matizGraus, 0, 359)) return null;
  if (v.ambientesVivos !== undefined && typeof v.ambientesVivos !== 'boolean') return null;
  if (v.enxameConcluido !== undefined && typeof v.enxameConcluido !== 'boolean') return null;
  if (v.formato !== undefined && v.formato !== 'salas' && v.formato !== 'espiral') return null;
  const p: ParametrosGeracao = { id: v.id, nome: v.nome, semente: v.semente, salas: v.salas, nivelInimigos: v.nivelInimigos, matizGraus: v.matizGraus };
  if (v.largura !== undefined || v.altura !== undefined) {
    if (!inteiro(v.largura, 8, 120) || !inteiro(v.altura, 8, 120)) return null;
    p.largura = v.largura;
    p.altura = v.altura;
  }
  if (v.ambientesVivos !== undefined) p.ambientesVivos = v.ambientesVivos;
  if (v.enxameConcluido !== undefined) p.enxameConcluido = v.enxameConcluido;
  if (v.formato === 'salas' || v.formato === 'espiral') p.formato = v.formato;
  // Marco 18 (D-070): os eventos da fase gerada.
  if (v.eventos !== undefined) {
    if (!Array.isArray(v.eventos) || v.eventos.length > 5 || !v.eventos.every((x): x is string => typeof x === 'string' && /^[a-z_]{1,30}$/.test(x))) return null;
    p.eventos = [...v.eventos];
  }
  // Marco 23 (D-092): o tema da fase gerada.
  if (v.tema !== undefined) {
    if (typeof v.tema !== 'string' || !/^[a-z_]{1,30}$/.test(v.tema)) return null;
    p.tema = v.tema;
  }
  // Marco 11A (D-066): as regras de estilo que geraram a fase (até 64, na forma compacta).
  if (v.estilo !== undefined) {
    if (!Array.isArray(v.estilo) || v.estilo.length > MAX_REGRAS || !v.estilo.every((r): r is string => typeof r === 'string' && RE_REGRA_ESTILO.test(r))) return null;
    p.estilo = [...v.estilo];
  }
  return p;
}

/** Marco 15: exportada para a sala cooperativa ler a fase pedida pelo anfitrião (não confiável). */
export function lerRefFase(v: unknown): RefFase | null {
  if (!ehObjeto(v) || typeof v.id !== 'string' || v.id === '') return null;
  if (v.tipo === 'oficial') return { tipo: v.tipo, id: v.id };
  if (v.tipo === 'aventura') {
    if (v.indice === undefined || v.indice === 0) return { tipo: 'aventura', id: v.id };
    return typeof v.indice === 'number' && Number.isInteger(v.indice) && v.indice > 0 && v.indice < 12 ? { tipo: 'aventura', id: v.id, indice: v.indice } : null;
  }
  if (v.tipo === 'gerada' && typeof v.numero === 'number' && Number.isInteger(v.numero) && v.numero >= 1) {
    const params = lerParametros(v.params);
    return params ? { tipo: 'gerada', id: v.id, numero: v.numero, params } : null;
  }
  return null;
}

/** 23/12/2026: saves antigos podiam trazer os ticks absolutos de outra fase, inclusive de cargas já vencidas. */
function corrigirRecargasDeMovimento(estado: EstadoJogo, conteudo: Conteudo): EstadoJogo {
  const tick = estado.tick;
  const entidades = estado.entidades.map(e => {
    if (!ehObjeto(e) || !e.bolsa || !e.movimentoClasse) return e;
    const mc = e.movimentoClasse;
    const cargas = new Map(Object.entries(mc.cargas));
    if (e.bolsa.classeId==='guerreiro') {
      cargas.delete('arremetida');
      for(let i=0;i<3;i++){
        const chave='postura_guerreiro_'+String(i);
        const prazo=cargas.get(chave)?.[0];
        if (!prazo || prazo<=tick || prazo>tick+ticksDe(recargaDaPosturaMs({ balance: BALANCE_PADRAO }, e.nivel))) cargas.delete(chave);
      }
    }
    for (const m of conteudo.movimentos.get(e.bolsa.classeId) ?? []) {
      const fins = cargas.get(m.id);
      if (!Array.isArray(fins) || !fins.length) continue;
      // Uma carga pode ter sido gasta em combate, antes de trocar de equipamento.
      const fator = m.principal ? 1 : Math.max(1, BALANCE_PADRAO.movimentoClasse.recargaEmCombatePct / 100);
      const limite = tick + ticksDe(parametros(m, e.nivel).recargaMs * fator);
      const validos = fins.filter(t => t <= limite);
      if (validos.length) cargas.set(m.id, validos);
      else cargas.delete(m.id);
    }
    const movimentoClasse = { ...mc, cargas: Object.fromEntries(cargas) };
    if (movimentoClasse.ativo==='arremetida') movimentoClasse.ativo='posturas';
    if (mc.modo && mc.modo.desdeTick > tick) delete movimentoClasse.modo;
    // D-254: um prazo maior que o efeito inteiro vem dos ticks de outra fase.
    const guerreiro = e.guerreiro && { ...e.guerreiro };
    if (guerreiro && (guerreiro.efeitoAte ?? 0) > tick + ticksDe(BALANCE_PADRAO.ajustesClasses.guerreiro.posturas.duracaoMs)) delete guerreiro.efeitoAte;
    return { ...e, movimentoClasse, ...(guerreiro && { guerreiro }) };
  });
  return { ...estado, entidades };
}

/**
 * Lê um registro vindo do banco ou de um arquivo importado: migra até a versão atual e confere a
 * forma antes de qualquer gravação (§3.5). `alvo` e `migracoes` são parâmetros para o teste.
 */
export function lerRegistro(bruto: unknown, migracoes: Readonly<Record<number, Migracao>> = MIGRACOES, alvo = VERSAO_SCHEMA): LeituraSave {
  if (!ehObjeto(bruto) || typeof bruto.versaoSchema !== 'number' || !Number.isInteger(bruto.versaoSchema)) {
    return { ok: false, erro: 'formato' };
  }
  if (bruto.versaoSchema > alvo) return { ok: false, erro: 'versao_futura' };
  let r: Objeto = bruto;
  for (let v = bruto.versaoSchema; v < alvo; v++) {
    const migrar = migracoes[v];
    if (!migrar) return { ok: false, erro: 'formato' };
    r = { ...migrar(r), versaoSchema: v + 1 };
  }
  if (typeof r.slot !== 'number' || !SLOTS.includes(r.slot)) return { ok: false, erro: 'slot' };
  const faseRef = lerRefFase(r.faseRef);
  if (!faseRef) return { ok: false, erro: 'fase' };
  const e = r.estado;
  const forma = (x: unknown): x is Objeto =>
    ehObjeto(x) &&
    x.versao === 1 &&
    typeof x.faseId === 'string' &&
    typeof x.tick === 'number' &&
    ehObjeto(x.rng) &&
    Array.isArray(x.entidades) &&
    ehObjeto(x.recargas) &&
    Array.isArray(x.projeteis) &&
    Array.isArray(x.objetos) &&
    Array.isArray(x.respawns) &&
    typeof x.proximoId === 'number';
  const visitadas = ehObjeto(r.fasesVisitadas) ? r.fasesVisitadas : null;
  if (!visitadas || !Object.values(visitadas).every(forma)) return { ok: false, erro: 'estado' };
  const estadoOk = forma(e) && (e.entidades as unknown[]).some((x) => ehObjeto(x) && ehObjeto(x.bolsa));
  if (!estadoOk) return { ok: false, erro: 'estado' };
  if (temNaoFinito(r)) return { ok: false, erro: 'nao_finito' };
  const contexto = alvo >= 34 ? { conteudo: conteudoOficial(), balance: BALANCE_PADRAO } : null;
  const preparar = (estado: unknown) => {
    if (!contexto) return estado as EstadoJogo;
    const preparado = prepararMagos(prepararDruidas(estado as EstadoJogo, contexto), contexto);
    const corrigido = corrigirRecargasDeMovimento(preparado, contexto.conteudo);
    corrigido.entidades = corrigido.entidades.map(j => {
      if (!ehObjeto(j) || !j.bolsa || !ehObjeto(j.bolsa.atributosBase)) return j;
      const credito = creditoDeAtributos(j.bolsa, j.nivel, contexto);
      const atualizado = { ...j };
      if (j.danoItensPct !== undefined && ehObjeto(j.bolsa.equipamento) &&
          Object.values(j.bolsa.equipamento).every(i => !i || typeof i.itemId === 'string')) {
        atualizarDanoDosItens(atualizado, contexto);
      }
      if (credito) atualizado.bolsa = { ...j.bolsa, atributosBase: { ...j.bolsa.atributosBase }, pontosAtributo: j.bolsa.pontosAtributo + credito };
      return atualizado;
    });
    return corrigido;
  };
  const est = ehObjeto(r.estatisticas) ? r.estatisticas : {};
  return {
    ok: true,
    registro: {
      versaoSchema: alvo,
      slot: r.slot,
      criadoEm: typeof r.criadoEm === 'number' ? r.criadoEm : 0,
      atualizadoEm: typeof r.atualizadoEm === 'number' ? r.atualizadoEm : 0,
      faseRef,
      nomeFase: typeof r.nomeFase === 'string' ? r.nomeFase : faseRef.id,
      // A forma foi conferida acima; o conteúdo do estado é dado do próprio jogo (§3.5).
      estado: preparar(e),
      estatisticas: {
        inimigosDerrotados: typeof est.inimigosDerrotados === 'number' ? est.inimigosDerrotados : 0,
        mortes: typeof est.mortes === 'number' ? est.mortes : 0,
      },
      // A forma de cada estado foi conferida acima (`forma`).
      fasesVisitadas: Object.fromEntries(Object.entries(visitadas).map(([id, fase]) => [id, preparar(fase)])),
      certificado: lerCertificado(r.certificado),
      ...(ehObjeto(r.referenciasFases) && { referenciasFases: Object.fromEntries(Object.entries(r.referenciasFases).flatMap(([k, v]) => {
        const ref = lerRefFase(v);
        return ref && chaveDaFase(ref) === k ? [[k, ref]] : [];
      })) }),
    },
  };
}

/** Arquivo `.json` para exportar (§3.5): formato identificado e versionado. */
export function exportarRegistro(r: RegistroProgresso): string {
  return JSON.stringify({ formato: FORMATO_EXPORTACAO, registro: r });
}

/** Lê um arquivo exportado; o slot de destino é escolhido por quem importa. */
export function importarRegistro(texto: string, slot: number): LeituraSave {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'formato' };
  }
  if (!ehObjeto(bruto) || bruto.formato !== FORMATO_EXPORTACAO || !ehObjeto(bruto.registro)) return { ok: false, erro: 'formato' };
  return lerRegistro({ ...bruto.registro, slot });
}
