// O reino do modo Mundo (marco 29, 30/10/2026, D-128): dado em src/data/mundo/<reino>.json. O reino é uma grade de
// regiões; cada região tem o bioma, o perigo (seguro, normal, perigoso), a faixa de nível, o tema, a semente do
// terreno, a vila (quando tem) e as estruturas (as entradas das dungeons e dos covis). As dungeons com objetivo
// (`masmorras`, instanciadas por grupo) e os covis de boss (compartilhados) ficam em listas próprias. Puro.
// Marco 30 (30/10/2026, D-129): as missões do quadro, os materiais que os monstros deixam e os NPCs do banco e do
// mercado.
// Marco 38 (08/11/2026, D-142): os andarilhos (quem dá missão fora das vilas, com a cara de um monstro ou de gente),
// os mercadores errantes que andam pela região, o deserto, as passagens restritas (a travessia entre os reinos), as
// faixas de nível mistas e o reino de travessia no atlas, na coluna entre os outros dois.

import { TIPOS_AMBIENTE, type TipoAmbiente } from '../world/ambiente-tipos';
import { ehObjeto, Leitor, type Objeto } from '../core/validar';
import { conferirMissoes, lerMissaoDoMundo, type MissaoDoMundo } from './missoes-mundo';
import { BALANCE_PADRAO } from '../core/contexto';

export type Perigo = 'seguro' | 'normal' | 'perigoso';
export const PERIGOS: readonly Perigo[] = ['seguro', 'normal', 'perigoso'];

export type PapelNpc = 'mercador' | 'ferreiro' | 'alquimista' | 'missoes' | 'portal' | 'save' | 'banco' | 'mercado';
export const PAPEIS_NPC: readonly PapelNpc[] = ['mercador', 'ferreiro', 'alquimista', 'missoes', 'portal', 'save', 'banco', 'mercado'];

/** Marco 30: o material que um preset deixa ao morrer no Mundo (no chão, como o loot). */
export interface MaterialDeInimigo {
  itemId: string;
  chancePct: number;
}

export type Bioma = 'campo' | 'floresta' | 'pantano' | 'colinas' | 'ruinas' | 'neve' | 'deserto';
export const BIOMAS: readonly Bioma[] = ['campo', 'floresta', 'pantano', 'colinas', 'ruinas', 'neve', 'deserto'];

/** Marco 38 (D-142): os papéis que toda vila precisa ter (o mercado, o ferreiro e o alquimista). */
export const PAPEIS_OBRIGATORIOS: readonly PapelNpc[] = ['mercado', 'ferreiro', 'alquimista'];

/**
 * Marco 38 (D-142): quem dá missão fora do quadro: um slime que só quer conversar, um peregrino, um mercador. A
 * `aparencia` é o preset de quem ele parece (ou `gente`); as missões que o listam em `vilas` como `npc:<id>` são dele.
 */
export interface AndarilhoDoMundo {
  id: string;
  nome: string;
  aparencia: string;
  fala: string;
}

/** O id da fonte de missão do andarilho (o que as missões põem em `vilas`). */
export const fonteDoAndarilho = (id: string): string => `npc:${id}`;

export type TipoEstrutura = 'caverna' | 'castelo' | 'torre' | 'mina' | 'templo' | 'cripta';
export const TIPOS_ESTRUTURA: readonly TipoEstrutura[] = ['caverna', 'castelo', 'torre', 'mina', 'templo', 'cripta'];

/** O que muda com o perigo da região: PvP, quantos monstros, a chance de elite e o loot. */
export interface RegrasDePerigo {
  pvp: boolean;
  /** Inimigos por 1000 células andáveis. */
  densidadePor1000: number;
  hordaMin: number;
  hordaMax: number;
  raioHorda: number;
  elitePct: number;
  /** Marco 30 (D-129): a elite nasce estes níveis acima do topo da faixa da região. */
  eliteNiveis: number;
  /** Multiplicador da chance de item dos drops, em %. */
  lootPct: number;
  /** Marco 31 (D-130): casas abandonadas com telhado (`dentro`) e um monstro lá dentro, por região. */
  casas: number;
  /** 06/11/2026 (D-135): armadilhas escondidas por 1000 células andáveis do exterior. */
  armadilhasPor1000: number;
}

export interface DestinoDeEstrutura {
  tipo: 'masmorra' | 'covil';
  id: string;
}

/** Uma estrutura vista de fora: a fachada ocupa `largura`×`altura` células a partir de (x, y); a porta fica embaixo. */
export interface EstruturaDoMundo {
  id: string;
  nome: string;
  tipo: TipoEstrutura;
  x: number;
  y: number;
  largura: number;
  altura: number;
  destino: DestinoDeEstrutura;
  /** Escondida: só aparece no mapa de quem chegou perto (a descoberta). */
  escondida: boolean;
}

export interface VilaDoMundo {
  nome: string;
  /** Centro da praça e o raio dos muros. */
  x: number;
  y: number;
  raio: number;
  npcs: PapelNpc[];
}

export interface RegiaoDoMundo {
  id: string;
  nome: string;
  tamanho?: number;
  /** 02/11/2026: encontros externos por canal, sempre fora das vilas. */
  bosses?: { presets: readonly string[]; chancePct: number; quantidade: number };
  gx: number;
  gy: number;
  bioma: Bioma;
  perigo: Perigo;
  nivel: readonly [number, number];
  tema: string | null;
  semente: number;
  inimigos: readonly string[];
  vila: VilaDoMundo | null;
  estruturas: readonly EstruturaDoMundo[];
  /** Os pontos de coleta: o material e quantos espalhados pela região. */
  coleta: readonly { itemId: string; quantidade: number }[];
  /** 08/11/2026 (D-138): os terrenos fixos (a nascente, o lago gelado, a lava), perto do que os explica. */
  terrenos?: readonly TerrenoDaRegiao[];
  /** 08/11/2026 (D-138): os focos elementais que surgem por chance e expiram (às vezes com o chefe do elemento). */
  focos?: readonly FocoDaRegiao[];
  /** Marco 38 (D-142): só estes lados têm passagem (ausente = todos os que têm vizinha). */
  passagens?: readonly LadoDaRegiao[];
  /** Marco 38: as faixas de nível dos monstros (cada um sorteia uma); ausente = só `nivel`. */
  faixas?: readonly (readonly [number, number])[];
  /** Marco 38: a região estreita, um corredor entre as passagens (o deserto da travessia). */
  estreita?: boolean;
  /** Marco 38: os andarilhos que dão missão nesta região. */
  andarilhos?: readonly AndarilhoDoMundo[];
  /** Marco 38: quantos mercadores errantes andam pelas estradas da região. */
  mercadoresErrantes?: number;
  /** Marco 42 (15/11/2026, D-176): o escuro próprio da região (0 a 1; a floresta densa é 1: noite o dia todo). */
  escuroBase?: number;
  /** Marco 42 (D-176): as matas fechadas (sempre escuras), também dentro das regiões seguras. */
  matas?: readonly { x: number; y: number; raio: number }[];
  /** Marco 53 (22/11/2026, D-203): os ninhos da criatura que guarda uma receita (uma das `inimigos`; world/ninhos.ts). */
  ninhos?: readonly { preset: string; nome: string }[];
}

/** 08/11/2026 (D-138): onde o terreno nasce: livre pela região, em volta do chefe do elemento ou na porta da estrutura. */
export const PERTOS = ['livre', 'boss', ...TIPOS_ESTRUTURA] as const;
export type PertoDe = (typeof PERTOS)[number];

export interface TerrenoDaRegiao {
  tipo: TipoAmbiente;
  perto: PertoDe;
  quantidade: number;
  raio: number;
}

export interface FocoDaRegiao {
  id: string;
  tipo: TipoAmbiente;
  perto: PertoDe;
  /** O raio de cada área e quantas áreas o foco junta. */
  raio: number;
  areas: number;
  /** A chance de surgir em cada janela, o tamanho da janela e quanto dura. */
  chancePct: number;
  janelaMin: number;
  duracaoMin: number;
  /** O chefe do elemento que às vezes vem junto (some com o foco se ninguém lutou com ele). */
  boss: { preset: string; chancePct: number } | null;
}

/** Dungeon com objetivo: instanciada por grupo; derrotar o chefe conclui e entrega a recompensa. */
export interface MasmorraDoMundo {
  id: string;
  nome: string;
  nivel: number;
  salas: number;
  tema: string | null;
  inimigos: readonly string[];
  boss: string;
  recompensa: readonly string[];
  /** Horas até a recompensa valer de novo para o mesmo personagem. */
  recargaH: number;
  /** Marco 56 (27/11/2026, D-209): quantos andares; ausente, um a cada `balance.mundo.andares.salasPorAndar` salas. */
  andares?: number;
  /** Marco 57 (29/11/2026, D-211): a dimensão que domina a dungeon (só os monstros dela); ausente, a do chefe (resolvida ao carregar). */
  dimensao?: string;
}

/** Covil de boss: compartilhado; o boss renasce e quem lutou leva o próprio sorteio do drop exclusivo. */
export interface CovilDoMundo {
  id: string;
  nome: string;
  nivel: number;
  salas: number;
  tema: string | null;
  inimigos: readonly string[];
  boss: string;
  dropExclusivo: string;
  chanceDropPct: number;
  renascerMin: number;
  /** Marco 57 (29/11/2026, D-211): a dimensão que domina o covil (a do chefe, se ausente). */
  dimensao?: string;
}

export interface Reino {
  /** 02/11/2026: atlas dos reinos; os catálogos originais conservam suas lojas e progressão. */
  territorios?: readonly Reino[];
  /** Marco 38 (D-142): o reino de travessia fica no atlas na coluna vazia entre o anterior e o seguinte. */
  travessia?: boolean;
  id: string;
  nome: string;
  tamanhoRegiao: number;
  largura: number;
  altura: number;
  /** A região onde todo personagem novo começa (e a vila onde salva pela primeira vez). */
  inicio: string;
  perigos: Readonly<Record<Perigo, RegrasDePerigo>>;
  /** O estoque das lojas da vila, por papel (ids de item). */
  lojas: Readonly<Partial<Record<PapelNpc, readonly string[]>>>;
  /** Marco 30 (D-129): o estoque do mercador errante (o evento de região). */
  mercadorErrante: readonly string[];
  regioes: readonly RegiaoDoMundo[];
  masmorras: readonly MasmorraDoMundo[];
  covis: readonly CovilDoMundo[];
  /** Marco 30: as missões dos quadros das vilas. */
  missoes: readonly MissaoDoMundo[];
  /** Marco 30: preset -> os materiais que ele deixa ao morrer. */
  materiais: Readonly<Record<string, readonly MaterialDeInimigo[]>>;
}

export type LadoDaRegiao = 'norte' | 'sul' | 'leste' | 'oeste';
export const LADOS: readonly LadoDaRegiao[] = ['norte', 'sul', 'leste', 'oeste'];
const PASSO: Readonly<Record<LadoDaRegiao, readonly [number, number]>> = { norte: [0, -1], sul: [0, 1], leste: [1, 0], oeste: [-1, 0] };

export function nomeDaEntrada(reino: Reino, e: EstruturaDoMundo, dimensoes?: ReadonlyMap<string, { nome: string }>): string {
  const catalogo = e.destino.tipo === 'masmorra' ? reino.masmorras : reino.covis;
  const dimensao = catalogo.find(d => d.id === e.destino.id)?.dimensao;
  const nome = dimensao && dimensoes?.get(dimensao)?.nome;
  return nome ? `${e.nome} · ${nome}` : e.nome;
}

export function limitesDasCriaturas(reino: Reino, r: RegiaoDoMundo): readonly [number, number] {
  const perigo = reino.perigos[r.perigo];
  const faixas = r.faixas?.length ? r.faixas : [r.nivel];
  const bonus = Math.max(BALANCE_PADRAO.mundo.noite.niveisExtra[1], perigo.elitePct ? perigo.eliteNiveis : 0);
  return [Math.min(r.nivel[0], ...faixas.map(f => f[0])), Math.min(100, Math.max(...faixas.map(f => f[1]), r.nivel[1] + bonus))];
}

function lerNivel(l: Leitor, o: Objeto): readonly [number, number] {
  const n = l.lista(o, 'nivel');
  const min = typeof n[0] === 'number' ? n[0] : 1;
  const max = typeof n[1] === 'number' ? n[1] : min;
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 100 || min > max) l.erro('nivel: [min, max] entre 1 e 100');
  return [min, max];
}

function lerEstrutura(l: Leitor, v: unknown, tamanho: number): EstruturaDoMundo {
  const o = l.objeto(v, 'estrutura');
  const d = l.objeto(o.destino, 'destino');
  const e: EstruturaDoMundo = {
    id: l.texto(o, 'id'),
    nome: l.texto(o, 'nome'),
    tipo: l.opcao(o, 'tipo', TIPOS_ESTRUTURA),
    x: l.numero(o, 'x', { min: 2, max: tamanho - 3, inteiro: true }),
    y: l.numero(o, 'y', { min: 2, max: tamanho - 3, inteiro: true }),
    largura: l.numero(o, 'largura', { min: 3, max: 9, inteiro: true }),
    altura: l.numero(o, 'altura', { min: 2, max: 7, inteiro: true }),
    destino: { tipo: l.opcao(d, 'tipo', ['masmorra', 'covil'] as const), id: l.texto(d, 'id') },
    escondida: o.escondida === undefined ? false : l.booleano(o, 'escondida'),
  };
  if (e.x + e.largura >= tamanho - 2 || e.y + e.altura >= tamanho - 3) l.erro(`estrutura ${e.id}: fora da região`);
  return e;
}

function lerRegiao(l: Leitor, v: unknown, tamanho: number): RegiaoDoMundo {
  const o = l.objeto(v, 'regiao');
  tamanho = o.tamanho === undefined ? tamanho : l.numero(o, 'tamanho', { min: 64, max: 384, inteiro: true });
  const vila = o.vila === undefined || o.vila === null ? null : l.objeto(o.vila, 'vila');
  return {
    id: l.texto(o, 'id'),
    nome: l.texto(o, 'nome'),
    tamanho,
    gx: l.numero(o, 'gx', { min: 0, max: 15, inteiro: true }),
    gy: l.numero(o, 'gy', { min: 0, max: 15, inteiro: true }),
    bioma: l.opcao(o, 'bioma', BIOMAS),
    perigo: l.opcao(o, 'perigo', PERIGOS),
    nivel: lerNivel(l, o),
    tema: o.tema === undefined || o.tema === null ? null : l.texto(o, 'tema'),
    semente: l.numero(o, 'semente', { min: 0, inteiro: true }),
    inimigos: l.listaDeTextos(o, 'inimigos'),
    vila: vila
      ? {
          nome: l.texto(vila, 'nome'),
          x: l.numero(vila, 'x', { min: 20, max: tamanho - 21, inteiro: true }),
          y: l.numero(vila, 'y', { min: 20, max: tamanho - 21, inteiro: true }),
          raio: l.numero(vila, 'raio', { min: 10, max: 34, inteiro: true }),
          npcs: l.listaDeTextos(vila, 'npcs').map((p) => (PAPEIS_NPC.includes(p as PapelNpc) ? (p as PapelNpc) : (l.erro(`npc desconhecido "${p}"`), 'mercador'))),
        }
      : null,
    estruturas: (o.estruturas === undefined ? [] : l.lista(o, 'estruturas')).map((x) => lerEstrutura(l, x, tamanho)),
    ...(o.bosses === undefined ? {} : { bosses: lerBosses(l, o.bosses) }),
    ...(o.terrenos === undefined ? {} : { terrenos: l.lista(o, 'terrenos').map((x) => lerTerreno(l, x)) }),
    ...(o.focos === undefined ? {} : { focos: l.lista(o, 'focos').map((x) => lerFoco(l, x)) }),
    coleta: (o.coleta === undefined ? [] : l.lista(o, 'coleta')).map((x) => {
      const c = l.objeto(x, 'coleta');
      return { itemId: l.texto(c, 'itemId'), quantidade: l.numero(c, 'quantidade', { min: 1, max: 40, inteiro: true }) };
    }),
    ...lerExtrasDaRegiao(l, o),
  };
}

/** Marco 38 (D-142): passagens, faixas, corredor, andarilhos e mercadores errantes. */
function lerExtrasDaRegiao(l: Leitor, o: Objeto): Partial<RegiaoDoMundo> {
  const r: Partial<RegiaoDoMundo> = {};
  if (o.passagens !== undefined) r.passagens = l.listaDeTextos(o, 'passagens').map((x) => (LADOS.includes(x as LadoDaRegiao) ? (x as LadoDaRegiao) : (l.erro(`lado desconhecido "${x}"`), 'norte')));
  if (o.faixas !== undefined) r.faixas = l.lista(o, 'faixas').map((x) => lerNivel(l, { nivel: x }));
  if (o.estreita !== undefined) r.estreita = l.booleano(o, 'estreita');
  if (o.mercadoresErrantes !== undefined) r.mercadoresErrantes = l.numero(o, 'mercadoresErrantes', { min: 0, max: 4, inteiro: true });
  if (o.escuroBase !== undefined) r.escuroBase = l.numero(o, 'escuroBase', { min: 0, max: 1 });
  if (o.matas !== undefined) {
    r.matas = l.lista(o, 'matas').map((x) => {
      const m = l.objeto(x, 'mata');
      return { x: l.numero(m, 'x', { min: 0, inteiro: true }), y: l.numero(m, 'y', { min: 0, inteiro: true }), raio: l.numero(m, 'raio', { min: 4, max: 40, inteiro: true }) };
    });
  }
  if (o.ninhos !== undefined) {
    r.ninhos = l.lista(o, 'ninhos').map((x) => {
      const m = l.objeto(x, 'ninho');
      const preset = l.texto(m, 'preset');
      if (!l.listaDeTextos(o, 'inimigos').includes(preset)) l.erro(`o ninho de "${preset}" pede a criatura entre os inimigos da região`);
      return { preset, nome: l.texto(m, 'nome') };
    });
  }
  if (o.andarilhos !== undefined) {
    r.andarilhos = l.lista(o, 'andarilhos').map((x) => {
      const a = l.objeto(x, 'andarilho');
      return { id: l.texto(a, 'id'), nome: l.texto(a, 'nome'), aparencia: l.texto(a, 'aparencia'), fala: l.texto(a, 'fala') };
    });
  }
  return r;
}

function lerTerreno(l: Leitor, v: unknown): TerrenoDaRegiao {
  const t = l.objeto(v, 'terrenos');
  return { tipo: l.opcao(t, 'tipo', TIPOS_AMBIENTE), perto: l.opcao(t, 'perto', PERTOS), quantidade: l.numero(t, 'quantidade', { min: 1, max: 8, inteiro: true }), raio: l.numero(t, 'raio', { min: 1, max: 3, inteiro: true }) };
}

function lerFoco(l: Leitor, v: unknown): FocoDaRegiao {
  const f = l.objeto(v, 'focos');
  const boss = f.boss === undefined || f.boss === null ? null : l.objeto(f.boss, 'boss');
  return {
    id: l.texto(f, 'id'),
    tipo: l.opcao(f, 'tipo', TIPOS_AMBIENTE),
    perto: l.opcao(f, 'perto', PERTOS),
    raio: l.numero(f, 'raio', { min: 1, max: 3, inteiro: true }),
    areas: l.numero(f, 'areas', { min: 1, max: 6, inteiro: true }),
    chancePct: l.numero(f, 'chancePct', { min: 0, max: 100 }),
    janelaMin: l.numero(f, 'janelaMin', { min: 1, max: 1440 }),
    duracaoMin: l.numero(f, 'duracaoMin', { min: 1, max: 1440 }),
    boss: boss ? { preset: l.texto(boss, 'preset'), chancePct: l.numero(boss, 'chancePct', { min: 0, max: 100 }) } : null,
  };
}

function lerBosses(l: Leitor, v: unknown): NonNullable<RegiaoDoMundo['bosses']> {
  const b = l.objeto(v, 'bosses');
  return { presets: l.listaDeTextos(b, 'presets'), chancePct: l.numero(b, 'chancePct', { min: 0, max: 100 }), quantidade: l.numero(b, 'quantidade', { min: 1, max: 3, inteiro: true }) };
}

function lerPerigos(l: Leitor, v: unknown): Record<Perigo, RegrasDePerigo> {
  const o = l.objeto(v, 'perigos');
  const ler = (p: Perigo): RegrasDePerigo => {
    const r = l.objeto(o[p], p);
    return {
      pvp: l.booleano(r, 'pvp'),
      densidadePor1000: l.numero(r, 'densidadePor1000', { min: 0, max: 50 }),
      hordaMin: r.hordaMin === undefined ? 1 : l.numero(r, 'hordaMin', { min: 1, max: 12, inteiro: true }),
      hordaMax: r.hordaMax === undefined ? 1 : l.numero(r, 'hordaMax', { min: 1, max: 12, inteiro: true }),
      raioHorda: r.raioHorda === undefined ? 6 : l.numero(r, 'raioHorda', { min: 2, max: 12, inteiro: true }),
      elitePct: l.numero(r, 'elitePct', { min: 0, max: 100 }),
      eliteNiveis: r.eliteNiveis === undefined ? 0 : l.numero(r, 'eliteNiveis', { min: 0, max: 30, inteiro: true }),
      lootPct: l.numero(r, 'lootPct', { min: 0, max: 500 }),
      casas: r.casas === undefined ? 0 : l.numero(r, 'casas', { min: 0, max: 8, inteiro: true }),
      armadilhasPor1000: r.armadilhasPor1000 === undefined ? 0 : l.numero(r, 'armadilhasPor1000', { min: 0, max: 30 }),
    };
  };
  return { seguro: ler('seguro'), normal: ler('normal'), perigoso: ler('perigoso') };
}

/** Lê e confere o reino; os ids de preset, item e tema são conferidos por quem tem o catálogo (`conferirReino`). */
export function lerReino(json: unknown): { reino: Reino | null; erros: string[] } {
  const l = new Leitor('reino');
  const o = l.objeto(json, 'raiz');
  const tamanho = l.numero(o, 'tamanhoRegiao', { min: 64, max: 160, inteiro: true });
  const reino: Reino = {
    id: l.texto(o, 'id'),
    nome: l.texto(o, 'nome'),
    tamanhoRegiao: tamanho,
    largura: l.numero(o, 'largura', { min: 1, max: 16, inteiro: true }),
    altura: l.numero(o, 'altura', { min: 1, max: 16, inteiro: true }),
    inicio: l.texto(o, 'inicio'),
    ...(o.travessia === undefined ? {} : { travessia: l.booleano(o, 'travessia') }),
    perigos: lerPerigos(l, o.perigos),
    lojas: ehObjeto(o.lojas) ? Object.fromEntries(Object.entries(o.lojas).filter(([k]) => PAPEIS_NPC.includes(k as PapelNpc)).map(([k, v]) => [k, Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []])) : {},
    mercadorErrante: o.mercadorErrante === undefined ? [] : l.listaDeTextos(o, 'mercadorErrante'),
    regioes: l.lista(o, 'regioes').map((x) => lerRegiao(l, x, tamanho)),
    masmorras: l.lista(o, 'masmorras').map((x) => {
      const m = l.objeto(x, 'masmorra');
      return {
        id: l.texto(m, 'id'),
        nome: l.texto(m, 'nome'),
        nivel: l.numero(m, 'nivel', { min: 1, max: 100, inteiro: true }),
        salas: l.numero(m, 'salas', { min: 3, max: 20, inteiro: true }),
        tema: m.tema === undefined || m.tema === null ? null : l.texto(m, 'tema'),
        inimigos: l.listaDeTextos(m, 'inimigos'),
        boss: l.texto(m, 'boss'),
        recompensa: l.listaDeTextos(m, 'recompensa'),
        recargaH: l.numero(m, 'recargaH', { min: 0, max: 24 * 14 }),
        ...(m.andares !== undefined && { andares: l.numero(m, 'andares', { min: 1, max: 6, inteiro: true }) }),
        ...(m.dimensao !== undefined && { dimensao: l.texto(m, 'dimensao') }),
      };
    }),
    covis: l.lista(o, 'covis').map((x) => {
      const c = l.objeto(x, 'covil');
      return {
        id: l.texto(c, 'id'),
        nome: l.texto(c, 'nome'),
        nivel: l.numero(c, 'nivel', { min: 1, max: 100, inteiro: true }),
        salas: l.numero(c, 'salas', { min: 3, max: 20, inteiro: true }),
        tema: c.tema === undefined || c.tema === null ? null : l.texto(c, 'tema'),
        inimigos: l.listaDeTextos(c, 'inimigos'),
        boss: l.texto(c, 'boss'),
        dropExclusivo: l.texto(c, 'dropExclusivo'),
        chanceDropPct: l.numero(c, 'chanceDropPct', { min: 0, max: 100 }),
        renascerMin: l.numero(c, 'renascerMin', { min: 1, max: 24 * 60 }),
        ...(c.dimensao !== undefined && { dimensao: l.texto(c, 'dimensao') }),
      };
    }),
    missoes: o.missoes === undefined ? [] : l.lista(o, 'missoes').map((x) => lerMissaoDoMundo(l, x)),
    materiais: lerMateriais(l, o.materiais),
  };
  const erros = [...l.erros];
  const ids = new Set<string>();
  for (const id of [...reino.regioes.map((r) => r.id), ...reino.masmorras.map((m) => m.id), ...reino.covis.map((c) => c.id)]) {
    if (ids.has(id)) erros.push(`id repetido "${id}"`);
    ids.add(id);
  }
  for (const r of reino.regioes) {
    if (r.gx >= reino.largura || r.gy >= reino.altura) erros.push(`região ${r.id}: fora da grade`);
    if (reino.regioes.some((x) => x !== r && x.gx === r.gx && x.gy === r.gy)) erros.push(`região ${r.id}: célula da grade repetida`);
    for (const e of r.estruturas) {
      const lista = e.destino.tipo === 'masmorra' ? reino.masmorras : reino.covis;
      if (!lista.some((x) => x.id === e.destino.id)) erros.push(`estrutura ${e.id}: destino desconhecido "${e.destino.id}"`);
    }
  }
  if (!reino.travessia && !reino.regioes.some((r) => r.id === reino.inicio && r.vila)) erros.push('inicio: precisa ser uma região com vila');
  if (reino.travessia && reino.largura !== 1) erros.push('travessia: o reino de travessia tem uma coluna só');
  for (const r of reino.regioes) {
    for (const papel of r.vila ? PAPEIS_OBRIGATORIOS : []) if (!r.vila?.npcs.includes(papel)) erros.push(`vila ${r.id}: falta o ${papel}`);
    for (const a of r.andarilhos ?? []) {
      if (ids.has(fonteDoAndarilho(a.id))) erros.push(`andarilho repetido "${a.id}"`);
      ids.add(fonteDoAndarilho(a.id));
    }
  }
  erros.push(
    ...conferirMissoes(reino.missoes, {
      preset: () => true,
      item: () => true,
      regiao: (id) => reino.regioes.some((r) => r.id === id),
      vila: (id) => reino.regioes.some((r) => (r.id === id && r.vila) || (r.andarilhos ?? []).some((a) => fonteDoAndarilho(a.id) === id)),
      estrutura: (id) => reino.regioes.some((r) => r.estruturas.some((e) => e.id === id)),
      protegido: () => true,
      covil: (id) => reino.covis.some((c) => c.id === id),
      masmorra: (id) => reino.masmorras.some((m) => m.id === id),
    }),
  );
  return { reino: erros.length === 0 ? reino : null, erros };
}

function lerMateriais(l: Leitor, v: unknown): Record<string, readonly MaterialDeInimigo[]> {
  if (v === undefined) return {};
  const o = l.objeto(v, 'materiais');
  const r: Record<string, MaterialDeInimigo[]> = {};
  for (const [preset, lista] of Object.entries(o)) {
    r[preset] = (Array.isArray(lista) ? lista : []).map((x) => {
      const m = l.objeto(x, `materiais.${preset}`);
      return { itemId: l.texto(m, 'itemId'), chancePct: l.numero(m, 'chancePct', { min: 0, max: 100 }) };
    });
  }
  return r;
}

/** Confere os ids contra o catálogo (presets, itens e temas). */
export function conferirReino(reino: Reino, existe: { preset: (id: string) => boolean; item: (id: string) => boolean; tema: (id: string) => boolean; protegido?: (id: string) => boolean }): string[] {
  const erros: string[] = [];
  const presets = (dono: string, lista: readonly string[]) => {
    for (const p of lista) if (!existe.preset(p)) erros.push(`${dono}: preset desconhecido ou de invocação "${p}"`);
  };
  const itens = (dono: string, lista: readonly string[]) => {
    for (const i of lista) if (!existe.item(i)) erros.push(`${dono}: item desconhecido "${i}"`);
  };
  const tema = (dono: string, t: string | null) => {
    if (t !== null && !existe.tema(t)) erros.push(`${dono}: tema desconhecido "${t}"`);
  };
  for (const r of reino.regioes) {
    presets(r.id, [...r.inimigos, ...(r.bosses?.presets ?? []), ...(r.focos ?? []).flatMap((f) => (f.boss ? [f.boss.preset] : []))]);
    for (const a of r.andarilhos ?? []) if (a.aparencia !== 'gente' && !existe.preset(a.aparencia)) erros.push(`andarilho ${a.id}: aparência desconhecida "${a.aparencia}"`);
    itens(r.id, r.coleta.map((c) => c.itemId));
    tema(r.id, r.tema);
  }
  for (const m of reino.masmorras) {
    presets(m.id, [...m.inimigos, m.boss]);
    itens(m.id, m.recompensa);
    tema(m.id, m.tema);
  }
  for (const c of reino.covis) {
    presets(c.id, [...c.inimigos, c.boss]);
    itens(c.id, [c.dropExclusivo]);
    tema(c.id, c.tema);
  }
  for (const [papel, lista] of Object.entries(reino.lojas)) itens(`loja ${papel}`, lista);
  itens('mercadorErrante', reino.mercadorErrante);
  for (const [preset, lista] of Object.entries(reino.materiais)) {
    presets('materiais', [preset]);
    itens(`materiais ${preset}`, lista.map((m) => m.itemId));
  }
  erros.push(
    ...conferirMissoes(reino.missoes, { preset: existe.preset, item: existe.item, regiao: () => true, vila: () => true, covil: () => true, masmorra: () => true, estrutura: () => true, protegido: existe.protegido ?? (() => true) }),
  );
  return erros;
}

export function regiaoPorId(reino: Reino, id: string): RegiaoDoMundo | undefined {
  return reino.regioes.find((r) => r.id === id);
}

export function regiaoEm(reino: Reino, gx: number, gy: number): RegiaoDoMundo | undefined {
  return reino.regioes.find((r) => r.gx === gx && r.gy === gy);
}

/**
 * A região vizinha pelo lado (undefined na borda do reino). Marco 38 (D-142): só quando os dois lados aceitam a
 * passagem (`passagens`): a travessia do deserto só abre para onde o caminho segue.
 */
export function vizinha(reino: Reino, r: RegiaoDoMundo, lado: LadoDaRegiao): RegiaoDoMundo | undefined {
  const [dx, dy] = PASSO[lado];
  const v = regiaoEm(reino, r.gx + dx, r.gy + dy);
  if (!v) return undefined;
  if (r.passagens && !r.passagens.includes(lado)) return undefined;
  if (v.passagens && !v.passagens.includes(ladoOposto(lado))) return undefined;
  return v;
}

export function ladoOposto(lado: LadoDaRegiao): LadoDaRegiao {
  return lado === 'norte' ? 'sul' : lado === 'sul' ? 'norte' : lado === 'leste' ? 'oeste' : 'leste';
}

/** A estrutura que leva a um destino (para voltar à porta ao sair do interior). */
export function estruturaDoDestino(reino: Reino, destinoId: string): { regiao: RegiaoDoMundo; estrutura: EstruturaDoMundo } | null {
  for (const regiao of reino.regioes) {
    const estrutura = regiao.estruturas.find((e) => e.destino.id === destinoId);
    if (estrutura) return { regiao, estrutura };
  }
  return null;
}

/**
 * A célula da porta (embaixo, no meio da fachada) e a da frente dela. Marco 57 (28/11/2026, D-210): a frente é o alto
 * da escadaria de entrada (mundo/entradas.ts, ao sul da porta, descendo até ela), onde a estrada chega; a escondida
 * segue com a porta no rochedo.
 */
export function portaDa(e: Pick<EstruturaDoMundo, 'x' | 'y' | 'largura' | 'altura'> & { escondida?: boolean }): { porta: { x: number; y: number }; frente: { x: number; y: number } } {
  const x = e.x + Math.floor(e.largura / 2);
  if (e.escondida) return { porta: { x, y: e.y + e.altura - 1 }, frente: { x, y: e.y + e.altura } };
  const r = BALANCE_PADRAO.mundo.andares;
  return { porta: { x, y: e.y + e.altura - 1 }, frente: { x, y: e.y + e.altura + r.entrada.comprimento } };
}

/** O reino do Mundo no conteúdo (marco 29: o Reino Central, o único por enquanto). */
export function reinoDoConteudo(conteudo: { reinos: ReadonlyMap<string, Reino> }): Reino {
  const reino = conteudo.reinos.get('reino_central');
  if (!reino) throw new Error('reino_central ausente');
  const outros = [...conteudo.reinos.values()].filter(r => r.id !== reino.id);
  if (!outros.length) return reino;
  let deslocamento = reino.largura + 1;
  const regioes = [...reino.regioes];
  for (const outro of outros) {
    // Marco 38 (D-142): a travessia ocupa a coluna vazia que separa o anterior do seguinte.
    if (outro.travessia) {
      regioes.push(...outro.regioes.map(r => ({...r, gx: r.gx + deslocamento - 1})));
      continue;
    }
    regioes.push(...outro.regioes.map(r => ({...r, gx: r.gx + deslocamento})));
    deslocamento += outro.largura + 1;
  }
  return {...reino, territorios: [reino,...outros], largura: deslocamento - 1, altura: Math.max(reino.altura,...outros.map(r=>r.altura)), regioes,
    masmorras: [reino,...outros].flatMap(r=>r.masmorras), covis: [reino,...outros].flatMap(r=>r.covis), missoes: [reino,...outros].flatMap(r=>r.missoes)};
}

/** Catálogo de origem de uma região, dungeon ou covil do atlas. */
export function territorioDoLugar(reino: Reino, id: string): Reino {
  return reino.territorios?.find(r=>[...r.regioes,...r.masmorras,...r.covis].some(l=>l.id===id)) ?? reino;
}
export function capitalDoAtlas(reino: Reino, regiao: string): boolean {
  return (reino.territorios ?? [reino]).some(r=>r.inicio===regiao);
}
