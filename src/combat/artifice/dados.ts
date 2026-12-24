// Marco 63 (23/12/2026, D-237): os dados da tecnomagia (data/artifice.json, gerado por tools/artifice): os sete
// construtos do Artífice, os 21 encaixes, as 21 máquinas das ultimates e os golpes de todos. Os golpes são definições
// internas de habilidade, executadas pelo motor de sempre; o que eles têm a mais (a zona, o avanço, a série, o conserto)
// fica em `tec`. As regras estão nos outros arquivos desta pasta. Puro.

import { Leitor, type Objeto } from '../../core/validar';
import { lerHabilidades, type DefinicaoHabilidade } from '../habilidades';
import { normalizarEfeitos } from '../normalizar-efeito';
import type { EfeitoCanonico } from '../registro-efeitos';

export const PECAS = ['canhao', 'barreira', 'bobina', 'fole', 'braco', 'serra', 'lente'] as const;
export type Peca = (typeof PECAS)[number];
export const ehPeca = (v: unknown): v is Peca => typeof v === 'string' && (PECAS as readonly string[]).includes(v);

/** As runas da tecnomagia, uma por construto. */
export const RUNAS_TECNOMAGIA = ['disparo', 'guarda', 'ruido', 'sopro', 'impacto', 'corte', 'foco'] as const;
export type RunaTecnomagia = (typeof RUNAS_TECNOMAGIA)[number];

/** O que as máquinas juntam para o golpe seguinte (brasa da Fornalha, vapor do Coração, sucata do Desmanche…). */
export const CARGAS = ['bloqueio', 'brasa', 'vapor', 'sucata', 'volta'] as const;
export type Carga = (typeof CARGAS)[number];
export const TIPOS_DE_ZONA = ['ruido', 'domo', 'risco', 'cofre', 'roda'] as const;
export type TipoDeZona = (typeof TIPOS_DE_ZONA)[number];

/** O que um golpe da tecnomagia faz além do que a habilidade já faz (combat/artifice/golpes.ts). */
export interface Operacoes {
  conserta?: { raio: number; pct: number };
  zona?: { tipo: TipoDeZona; raio: number; ms: number; linha?: number };
  comZona?: { tipo: TipoDeZona; danoPct: number };
  naZona?: { tipo: TipoDeZona; golpe?: string };
  avanca?: { celulas: number };
  postura?: { ms: number; raio: number };
  muralha?: { largura: number; ms: number };
  engole?: { raio: number; reparoPct: number; max: number };
  da?: { carga: Carga; max: number };
  usa?: { carga: Carga; pct: number; max?: number; cheia?: number };
  serie?: { golpe: string; vezes: number; intervaloMs: number; naMira?: boolean; noAlvo?: boolean; acelera?: number };
  solda?: { golpe: string; abaixoPct: number; consertaPct: number };
  cresce?: { pct: number; max: number };
  purifica?: { raio: number };
  atrasaMs?: number;
  noPrimeiro?: readonly EfeitoCanonico[];
  dobraAbaixoPct?: number;
  empurra?: { raio: number; celulas: number };
  curaAoAcertar?: { raio: number; valor: number };
  danoPct?: number;
}

export type Bloqueio = 'frente' | 'volta' | 'costas' | 'um_por_segundo';

/** O que vale enquanto a peça (ou a máquina) está montada, sem golpe nenhum. */
export interface Passiva {
  bloqueia?: Bloqueio;
  /** Plantada: quantas células de parede ela fecha (os tiros aliados passam). */
  muralha?: number;
  interrompeACada?: number;
  ruido?: { raio: number; ataquePct: number; tiroPct: number };
  curaAoConsertarPct?: number;
  /** Bate sozinha em volta, no ritmo da recarga de cada golpe (a Serra, o Muro Dentado, o Caleidoscópio). */
  pulso?: { golpes: readonly string[] };
  vaiEVolta?: { golpe: string };
  alcance?: number;
  /** Quem o golpe marca recebe isto a mais dos construtos. */
  marcaPct?: number;
  divide?: { partes: number; pct: number; raio: number };
  carrega?: { carga: Carga; max: number };
  domo?: { raio: number; max: number; renovaMs: number };
  devolve?: { golpe: string };
  tritura?: { raio: number; cadaMs: number; curaPct: number; reparoPct: number };
  aura?: { raio: number; alvo: 'hostil' | 'aliados'; cadaMs: number; efeitos: readonly EfeitoCanonico[] };
  velocidadePct?: number;
  atravessa?: boolean;
}

export interface Montagem {
  texto: string;
  golpes: readonly string[];
  passiva: Passiva;
}
export interface DefinicaoPeca { id: Peca; skill: string; nome: string; runa: RunaTecnomagia; vestido: Montagem; plantado: Montagem }
export interface DefinicaoEncaixe { id: string; pecas: readonly [Peca, Peca]; nome: string; vestido: Montagem; plantado: Montagem }

/** O que a máquina vazia procura fazer (combat/artifice/ia.ts). */
export interface IaDaObra {
  distancia: number;
  guarda?: boolean;
  alvo?: 'conjurando' | 'grupo' | 'perto_do_dono' | 'do_dono' | 'menor_vida';
  /** O segundo golpe espera este tanto de inimigos perto. */
  segundoCom?: number;
  /** O segundo golpe espera um aliado ferido. */
  segundoFerido?: boolean;
  /** O primeiro golpe espera a carga cheia. */
  primeiroCheio?: Carga;
  aproximaNoFoco?: boolean;
  buscaDestrocos?: boolean;
}

/** A mudança que cada obra tem só para o estilo que mais combina com ela. */
export interface EstiloDaObra {
  id: string;
  texto: string;
  cobre?: number;
  destrocosNoDomo?: number;
  auraMult?: number;
  auraConsertaPct?: number;
  auraRaio?: number;
  golpeB?: number;
  destrocosAoMatar?: number;
  zonaMs?: number;
  zonaQueima?: number;
  aoSair?: readonly EfeitoCanonico[];
  purifica?: number;
  muralhaMs?: number;
  devolvePct?: number;
  escudoB?: number;
  cargaPct?: number;
  repeteB?: number;
  executaPct?: number;
  curaA?: number;
  serieMult?: number;
  serieAtrasoMs?: number;
}

export type VidaDaObra = 'leve' | 'média' | 'pesada';
export interface DefinicaoObra {
  /** O id da ultimate (data/ultimates.json). */
  id: string;
  pecas: readonly [Peca, Peca];
  nome: string;
  papel: 'dano' | 'controle' | 'defesa' | 'cura';
  vida: VidaDaObra;
  /** Exoesqueleto (as seis do Braço de Colosso): veste no corpo. As outras envolvem quem está dentro. */
  exo: boolean;
  corpo: 'anda' | 'flutua' | 'desliza';
  golpes: readonly [string, string];
  basico: readonly string[];
  passiva: Passiva;
  ia: IaDaObra;
  textos: readonly string[];
  sozinha: string;
  estilo: EstiloDaObra;
}

export interface DadosArtifice {
  pecas: ReadonlyMap<Peca, DefinicaoPeca>;
  /** A skill de classe -> a peça dela. */
  porSkill: ReadonlyMap<string, Peca>;
  /** O par (em qualquer ordem, `parDe`) -> o encaixe. */
  encaixes: ReadonlyMap<string, DefinicaoEncaixe>;
  obras: ReadonlyMap<string, DefinicaoObra>;
  operacoes: ReadonlyMap<string, Operacoes>;
  /** Todos os golpes da tecnomagia. */
  golpes: ReadonlySet<string>;
  /** Os golpes das máquinas (os das peças ficam de fora). */
  deMaquina: ReadonlySet<string>;
}

/** A chave do par de peças, igual em qualquer ordem. */
export const parDe = (a: Peca, b: Peca): string => (PECAS.indexOf(a) <= PECAS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`);

const LISTAS_DE_EFEITOS = ['noPrimeiro', 'aoSair'] as const;

/** Copia um objeto de números, trocando os campos de efeito pelos canônicos. */
function comEfeitos(l: Leitor, o: Objeto): Objeto {
  const s: Objeto = { ...o };
  for (const k of LISTAS_DE_EFEITOS) if (s[k] !== undefined) s[k] = normalizarEfeitos([s[k]], l);
  return s;
}

function lerPassiva(l: Leitor, v: unknown, golpes: ReadonlySet<string>, onde: string): Passiva {
  const p: Objeto = { ...l.objeto(v ?? {}, onde) };
  const usados: unknown[] = [];
  if (p.pulso !== undefined) usados.push(...l.listaDeTextos(l.objeto(p.pulso, `${onde}.pulso`), 'golpes'));
  for (const k of ['vaiEVolta', 'devolve'] as const) if (p[k] !== undefined) usados.push(l.objeto(p[k], `${onde}.${k}`).golpe);
  for (const g of usados) if (typeof g !== 'string' || !golpes.has(g)) l.erro(`${onde}: golpe desconhecido ${JSON.stringify(g)}`);
  if (p.aura !== undefined) {
    const a = l.objeto(p.aura, `${onde}.aura`);
    p.aura = { ...a, efeitos: normalizarEfeitos(l.lista(a, 'efeitos'), l) };
  }
  return p as Passiva;
}

function lerMontagem(l: Leitor, v: unknown, golpes: ReadonlySet<string>, onde: string): Montagem {
  const o = l.objeto(v, onde);
  const lista = l.listaDeTextos(o, 'golpes');
  for (const g of lista) if (!golpes.has(g)) l.erro(`${onde}: golpe desconhecido "${g}"`);
  return { texto: o.texto === undefined ? '' : l.texto(o, 'texto'), golpes: lista, passiva: lerPassiva(l, o.passiva, golpes, onde) };
}

function lerPar(l: Leitor, o: Objeto): readonly [Peca, Peca] {
  const [a, b] = l.listaDeTextos(o, 'pecas');
  if (!ehPeca(a) || !ehPeca(b) || a === b) {
    l.erro('pecas: duas peças diferentes');
    return ['canhao', 'barreira'];
  }
  return [a, b];
}

export interface TecnomagiaLida { artifice: DadosArtifice; definicoes: ReadonlyMap<string, DefinicaoHabilidade>; erros: string[] }

export function lerArtifice(json: unknown): TecnomagiaLida {
  const l = new Leitor('artifice.json');
  const raiz = l.objeto(json, 'raiz');
  const h = lerHabilidades({ habilidades: raiz.golpes });
  const golpes = new Set(h.definicoes.keys());
  const pecas = new Map<Peca, DefinicaoPeca>();
  const porSkill = new Map<string, Peca>();
  const lidas = l.objeto(raiz.pecas, 'pecas');
  for (const id of PECAS) {
    const o = l.objeto(lidas[id], id);
    const skill = l.texto(o, 'skill');
    pecas.set(id, { id, skill, nome: l.texto(o, 'nome'), runa: l.opcao(o, 'runa', RUNAS_TECNOMAGIA),
      vestido: lerMontagem(l, o.vestido, golpes, `${id}.vestido`), plantado: lerMontagem(l, o.plantado, golpes, `${id}.plantado`) });
    porSkill.set(skill, id);
  }
  const encaixes = new Map<string, DefinicaoEncaixe>();
  for (const v of l.lista(raiz, 'encaixes')) {
    const o = l.objeto(v, 'encaixe');
    const par = lerPar(l, o);
    const id = l.texto(o, 'id');
    encaixes.set(parDe(...par), { id, pecas: par, nome: l.texto(o, 'nome'),
      vestido: lerMontagem(l, { texto: o.texto, ...l.objeto(o.vestido, 'vestido') }, golpes, `${id}.vestido`),
      plantado: lerMontagem(l, { texto: o.texto, ...l.objeto(o.plantado, 'plantado') }, golpes, `${id}.plantado`) });
  }
  const obras = new Map<string, DefinicaoObra>();
  const deMaquina = new Set<string>();
  for (const v of l.lista(raiz, 'obras')) {
    const o = l.objeto(v, 'obra');
    const id = l.texto(o, 'id');
    const [a, b] = l.listaDeTextos(o, 'golpes');
    const basico = l.listaDeTextos(o, 'basico');
    for (const g of [a, b, ...basico]) if (!g || !golpes.has(g)) l.erro(`${id}: golpe desconhecido "${String(g)}"`);
    obras.set(id, { id, pecas: lerPar(l, o), nome: l.texto(o, 'nome'), papel: l.opcao(o, 'papel', ['dano', 'controle', 'defesa', 'cura'] as const),
      vida: l.opcao(o, 'vida', ['leve', 'média', 'pesada'] as const), exo: o.exo === true, corpo: l.opcao(o, 'corpo', ['anda', 'flutua', 'desliza'] as const),
      golpes: [a ?? '', b ?? ''], basico, passiva: lerPassiva(l, o.passiva, golpes, id), ia: l.objeto(o.ia, `${id}.ia`) as unknown as IaDaObra,
      textos: l.listaDeTextos(o, 'textos'), sozinha: l.texto(o, 'sozinha'), estilo: comEfeitos(l, l.objeto(o.estilo, `${id}.estilo`)) as unknown as EstiloDaObra });
  }
  const operacoes = new Map<string, Operacoes>();
  for (const [id, v] of Object.entries(l.objeto(raiz.tec, 'tec'))) {
    const o = comEfeitos(l, l.objeto(v, `tec.${id}`));
    if (!golpes.has(id)) l.erro(`tec: golpe desconhecido "${id}"`);
    for (const k of ['serie', 'solda', 'naZona'] as const) {
      const g = o[k] === undefined ? undefined : l.objeto(o[k], `${id}.${k}`).golpe;
      if (g !== undefined && (typeof g !== 'string' || !golpes.has(g))) l.erro(`tec.${id}.${k}: golpe desconhecido`);
    }
    operacoes.set(id, o as Operacoes);
  }
  for (const id of golpes) if (id.startsWith('ob_')) deMaquina.add(id);
  if (encaixes.size !== 21) l.erro(`encaixes: são 21, vieram ${String(encaixes.size)}`);
  if (obras.size !== 21) l.erro(`obras: são 21, vieram ${String(obras.size)}`);
  return { artifice: { pecas, porSkill, encaixes, obras, operacoes, golpes, deMaquina }, definicoes: h.definicoes, erros: [...l.erros, ...h.erros] };
}

/** O que os dados do Artífice pedem ao resto do conteúdo: cada peça com a skill dela, cada obra com a ultimate dela. */
export function conferirArtifice(d: DadosArtifice, definicoes: ReadonlyMap<string, unknown>, ultimates: ReadonlyMap<string, unknown>): string[] {
  const erros: string[] = [];
  for (const p of d.pecas.values()) if (!definicoes.has(p.skill)) erros.push(`artifice.json: a skill "${p.skill}" não existe`);
  for (const o of d.obras.values()) if (!ultimates.has(o.id)) erros.push(`artifice.json: a ultimate "${o.id}" não existe`);
  return erros;
}
