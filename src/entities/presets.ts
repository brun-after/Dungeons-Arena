// Presets de inimigo (§2.5) e classes jogáveis, lidos e validados dos JSONs de conteúdo.
// Preset visual (modelo) e arquétipo de IA são campos independentes (§2.6).
// Marco 14 (14/10/2026): resistências por elemento e imunidades a efeitos nos presets.

import { ehObjeto, Leitor, type Objeto } from '../core/validar';
import { formulaValida } from '../combat/dados';
import type { RetaDoNivel } from '../combat/poder-base';
import { ehElemento, type Elemento } from '../combat/elementos';
import { MAGIAS_DA_ESPECIE, type TipoDeMagia } from '../combat/segredos-especie';
import { lerPassiva, type Passiva } from '../combat/habilidades';
import { ehTipoEfeito, type TipoEfeito } from '../combat/registro-efeitos';
import { lerChefe, lerFaixa, lerNaFenda, lerTracos } from './criaturas/ler';
import type { MecanicaDeChefe, NaFenda, Traco } from './criaturas/tipos';
import { ATRIBUTOS_NEUTROS, type Arquetipo, type Atributos, type ClasseCombate, type ComportamentoInvocacao } from './entidade';

const CLASSES: readonly ClasseCombate[] = ['corpo_a_corpo', 'conjurador', 'atirador'];
const ARQUETIPOS: readonly Exclude<Arquetipo, 'jogador'>[] = ['perseguidor', 'atirador', 'controlador', 'boss', 'boneco'];

export const FUNCOES_DE_APOIO = ['encantador', 'curandeiro', 'agoureiro'] as const;
export type FuncaoDeApoio = (typeof FUNCOES_DE_APOIO)[number];

export interface PresetInimigo {
  apoio?: FuncaoDeApoio;
  id: string;
  nome: string;
  hpBase: number;
  hesitacaoS: number;
  deteccao: number;
  xp: number;
  modelo: string;
  /** D-173: a tinta do modelo (a criatura própria de uma classe que reusa um modelo de outra), em #rrggbb. */
  tinta?: string;
  arquetipo: Exclude<Arquetipo, 'jogador'>;
  classe: ClasseCombate;
  defesa: number;
  ataqueBasico: string;
  /** Técnicas de classe da espécie, presentes desde o primeiro nível. */
  habilidades: string[];
  /** Forma que a espécie assume quando comanda a dungeon. Mantém o id para missões e materiais. */
  general?: { nome: string; habilidade: string; comum: string };
  intervaloAtaqueMs: number;
  /** 08/11/2026 (D-139): skills que o inimigo ganha a partir de um nível (somadas às `habilidades` ao nascer). */
  habilidadesPorNivel: readonly HabilidadePorNivel[];
  /** Marco 10A-3: presets feitos para serem invocados (§2.9); null nos inimigos comuns. */
  invocacao: PresetInvocacao | null;
  /** Marco 14: resistência por elemento, em % (−100 a 100; 100 = imune), e tipos de efeito que não pegam. */
  resistencias: Readonly<Partial<Record<Elemento, number>>>;
  /** Modifica o dano direto pela forma da magia. Valor negativo é fraqueza. */
  resistenciasMagias?: Readonly<Partial<Record<TipoDeMagia, number>>>;
  imunidades: readonly TipoEfeito[];
  /**
   * 06/11/2026 (D-135): o jeito próprio de caçar (entities/ia-especiais.ts) — o saltador corre e pula no alvo; o
   * armadilheiro circula e salta deixando fileiras de runas. null: a IA do arquétipo.
   */
  comportamento: ComportamentoEspecial | null;
  /** 06/11/2026 (D-135): só nasce onde os dados do Mundo o põem (fora da geração da campanha). */
  soMundo: boolean;
  /** 06/11/2026 (D-135): só entra na geração pelos pesos do tema (as fases sem tema, já salvas, saem iguais). */
  soPorTema: boolean;
  /**
   * Marco 45 (16/11/2026, D-182): a dimensão de onde a criatura vem (data/dimensoes.json; null nas invocações), a faixa
   * de nível (acima do pico a fenda não a traz mais), os traços, as reações aos terrenos e a mecânica do chefe.
   */
  dimensao: string | null;
  nivelMin: number;
  nivelPico: number | null;
  tracos: readonly Traco[];
  naFenda: NaFenda;
  chefe: MecanicaDeChefe | null;
}

export interface HabilidadePorNivel {
  aPartirDoNivel: number;
  id: string;
}

// Marco 45 (D-182): os jeitos de caçar das criaturas de Filo (entities/criaturas/comportamentos.ts).
export const COMPORTAMENTOS_ESPECIAIS = ['saltador', 'armadilheiro', 'fole', 'rolante', 'torre', 'ladrao', 'circular', 'pousar', 'fixo', 'fujao', 'plantador'] as const;
export type ComportamentoEspecial = (typeof COMPORTAMENTOS_ESPECIAIS)[number];

export interface PresetInvocacao {
  comportamento: ComportamentoInvocacao;
  /** Avatar: isca conjurada que sempre bloqueia, atrai os hostis e aguenta `golpes` (fórmula) golpes. */
  avatar: boolean;
  golpes: string | null;
  /** Curador: quanto cura o dono e de quanto em quanto tempo. */
  cura: { valor: number; recargaMs: number } | null;
  /** Isca explosiva: dano em área quando cai. */
  explosao: { raio: number; dano: number } | null;
}

const COMPORTAMENTOS: readonly ComportamentoInvocacao[] = ['agressivo', 'assassino', 'protetor', 'curador', 'isca', 'torre', 'escoltado'];

function lerInvocacao(l: Leitor, v: unknown): PresetInvocacao | null {
  if (v === undefined || v === null) return null;
  const o = l.objeto(v, 'invocacao');
  const golpes = o.golpes === undefined ? null : l.texto(o, 'golpes');
  if (golpes !== null && !formulaValida(golpes)) l.erro(`invocacao.golpes: fórmula inválida "${golpes}"`);
  const cura = o.cura === undefined ? null : l.objeto(o.cura, 'cura');
  const explosao = o.explosao === undefined ? null : l.objeto(o.explosao, 'explosao');
  return {
    comportamento: l.opcao(o, 'comportamento', COMPORTAMENTOS),
    avatar: o.avatar === undefined ? false : l.booleano(o, 'avatar'),
    golpes,
    cura: cura ? { valor: l.numero(cura, 'valor', { min: 1 }), recargaMs: l.numero(cura, 'recargaMs', { min: 0 }) } : null,
    explosao: explosao ? { raio: l.numero(explosao, 'raio', { min: 0, max: 5, inteiro: true }), dano: l.numero(explosao, 'dano', { min: 0 }) } : null,
  };
}

/** Marco 18 (D-068): o quanto a Destreza rende na recarga do básico (o arqueiro rende mais que o padrão). */
export interface PerfilDestreza {
  recargaBasicoPorPontoPct: number;
  recargaBasicoMaxPct: number;
}

export interface ClasseJogador {
  id: string;
  nome: string;
  hpBase: number;
  defesa: number;
  classe: ClasseCombate;
  atributos: Atributos;
  ataqueBasico: string;
  /** Marco 24 (D-094): o kit inicial — as 2 iniciais e a geral inicial (derivado de `iniciais` e `geralInicial`). */
  habilidades: string[];
  /** Mochila inicial (marco 6): referências ao catálogo de itens. */
  itensIniciais: { id: string; qtd: number }[];
  /** Marco 27 (29/10/2026, D-126): a arma de partida, já na mão principal (sem ela, a classe perde parte da passiva). */
  armaInicial: string | null;
  /** Marco 14: afinidades por etiqueta (mudam como cada habilidade funciona para a classe). */
  afinidades: Passiva[];
  /** Marco 14: o modelo de criatura (render) e a frase da tela de escolha (chave do i18n). */
  modelo: string;
  descricao: string;
  /** Marco 18 (D-068): o quanto a Destreza rende na recarga do básico (o arqueiro rende mais); null = o padrão. */
  destreza: PerfilDestreza | null;
  /** 25/12/2026 (D-246): o bônus de dano do nível, uma reta por classe com a razão de cada trecho. */
  bonusDoNivel: RetaDoNivel;
  /** Marco 39 (12/11/2026, D-151): a runa que já vem nos encaixes das skills de classe e das ultimates. */
  runaPadrao: 'fisico' | Elemento;
  /** Marco 24 (D-094): as 8 skills exclusivas (teclas 1–2), as 2 que a classe já sabe e a geral inicial. */
  exclusivas: string[];
  iniciais: string[];
  geralInicial: string | null;
  /**
   * Marco 40 (12/11/2026, D-159): as skills de classe que saíram do kit. Seguem da classe (para as ultimates antigas até a
   * etapa 4 e para não virarem gerais), mas o jogador não as tem mais.
   */
  saidas: string[];
  /**
   * Marco 61 (12/12/2026, D-223): as skills de classe trocadas por outras (a antiga -> a nova, que está nas exclusivas).
   * O personagem que tinha a antiga passa a ter a nova (o rank de classe vem do nível), na barra e no estudo.
   */
  renomeadas: Record<string, string>;
  /** Marco 40 (13/11/2026, D-165): a skill de classe que fica sempre na tecla 1 (a Troca de companheiro do Aventureiro). */
  fixa: string | null;
}

function idDe(item: unknown): string {
  return ehObjeto(item) && typeof item.id === 'string' ? item.id : '?';
}

export function lerPresets(json: unknown): { presets: Map<string, PresetInimigo>; erros: string[] } {
  const raiz = new Leitor('inimigos.json');
  const lista = raiz.lista(raiz.objeto(json, 'raiz'), 'presets');
  const erros = [...raiz.erros];
  const presets = new Map<string, PresetInimigo>();
  for (const item of lista) {
    const l = new Leitor(`preset ${idDe(item)}`);
    const o = l.objeto(item, 'preset');
    const p: PresetInimigo = {
      id: l.texto(o, 'id'),
      nome: l.texto(o, 'nome'),
      hpBase: l.numero(o, 'hpBase', { min: 1 }),
      hesitacaoS: l.numero(o, 'hesitacaoS', { min: 0 }),
      deteccao: l.numero(o, 'deteccao', { min: 0, inteiro: true }),
      xp: l.numero(o, 'xp', { min: 0, inteiro: true }),
      modelo: l.texto(o, 'modelo'),
      arquetipo: l.opcao(o, 'arquetipo', ARQUETIPOS),
      ...(o.apoio !== undefined && { apoio: l.opcao(o, 'apoio', FUNCOES_DE_APOIO) }),
      classe: l.opcao(o, 'classe', CLASSES),
      defesa: l.numero(o, 'defesa', { min: 0, inteiro: true }),
      ataqueBasico: l.texto(o, 'ataqueBasico'),
      habilidades: l.listaDeTextos(o, 'habilidades'),
      intervaloAtaqueMs: l.numero(o, 'intervaloAtaqueMs', { min: 0 }),
      habilidadesPorNivel: lerHabilidadesPorNivel(l, o.habilidadesPorNivel),
      invocacao: lerInvocacao(l, o.invocacao),
      resistencias: lerResistencias(l, o.resistencias),
      ...(o.resistenciasMagias !== undefined && { resistenciasMagias: lerResistenciasMagias(l, o.resistenciasMagias) }),
      imunidades: o.imunidades === undefined ? [] : l.listaDeTextos(o, 'imunidades').filter((t): t is TipoEfeito => {
        if (ehTipoEfeito(t)) return true;
        l.erro(`imunidades: tipo de efeito desconhecido "${t}"`);
        return false;
      }),
      comportamento: o.comportamento === undefined ? null : l.opcao(o, 'comportamento', COMPORTAMENTOS_ESPECIAIS),
      soMundo: o.soMundo === undefined ? false : l.booleano(o, 'soMundo'),
      soPorTema: o.soPorTema === undefined ? false : l.booleano(o, 'soPorTema'),
      ...(o.tinta !== undefined && { tinta: l.texto(o, 'tinta') }),
      dimensao: o.dimensao === undefined ? null : l.texto(o, 'dimensao'),
      ...lerFaixa(l, o),
      tracos: lerTracos(l, o.tracos),
      naFenda: lerNaFenda(l, o.naFenda),
      chefe: lerChefe(l, o.chefe),
    };
    if (o.general !== undefined) {
      const g = l.objeto(o.general, 'general');
      p.general = { nome: l.texto(g, 'nome'), habilidade: l.texto(g, 'habilidade'), comum: l.texto(g, 'comum') };
    }
    if (p.dimensao && !p.invocacao && p.arquetipo !== 'boneco') {
      if (p.arquetipo === 'boss') {
        if (p.habilidades.length < 1 || p.habilidades.length > 3) l.erro('um chefe precisa de 1 a 3 habilidades de classe');
      } else if (!p.general || p.habilidades.length !== 1 || p.habilidades.includes(p.general.habilidade)) {
        l.erro('a espécie precisa de uma habilidade de classe e outra própria da forma de general');
      }
    }
    if (presets.has(p.id)) l.erro('id repetido');
    erros.push(...l.erros);
    presets.set(p.id, p);
  }
  return { presets, erros };
}

function lerHabilidadesPorNivel(l: Leitor, v: unknown): HabilidadePorNivel[] {
  if (v === undefined) return [];
  return l.lista({ habilidadesPorNivel: v }, 'habilidadesPorNivel').map((item) => {
    const o = l.objeto(item, 'habilidadesPorNivel');
    return { aPartirDoNivel: l.numero(o, 'aPartirDoNivel', { min: 1, max: 100, inteiro: true }), id: l.texto(o, 'id') };
  });
}

function lerResistencias(l: Leitor, v: unknown): Partial<Record<Elemento, number>> {
  if (v === undefined) return {};
  const o = l.objeto(v, 'resistencias');
  const saida: Partial<Record<Elemento, number>> = {};
  for (const chave of Object.keys(o)) {
    if (ehElemento(chave)) saida[chave] = l.numero(o, chave, { min: -100, max: 100 });
    else l.erro(`resistencias: elemento desconhecido "${chave}"`);
  }
  return saida;
}

function lerResistenciasMagias(l: Leitor, v: unknown): Partial<Record<TipoDeMagia, number>> {
  const o = l.objeto(v, 'resistenciasMagias');
  const saida: Partial<Record<TipoDeMagia, number>> = {};
  for (const chave of Object.keys(o)) {
    if (!Object.hasOwn(MAGIAS_DA_ESPECIE, chave)) l.erro(`resistenciasMagias: tipo desconhecido "${chave}"`);
    else saida[chave as TipoDeMagia] = l.numero(o, chave, { inteiro: true, min: -100, max: 100 });
  }
  return saida;
}

function lerAtributos(l: Leitor, o: Objeto): Atributos {
  const a = l.objeto(o.atributos, 'atributos');
  const saida = { ...ATRIBUTOS_NEUTROS };
  for (const chave of Object.keys(ATRIBUTOS_NEUTROS) as (keyof Atributos)[]) {
    saida[chave] = l.numero(a, chave, { min: 1, max: 100, inteiro: true });
  }
  return saida;
}

/** Marco 39 (D-151): a runa padrão da classe (o Físico ou um elemento); ausente = Físico. */
function lerRunaPadrao(l: Leitor, v: unknown): 'fisico' | Elemento {
  if (v === undefined || v === 'fisico') return 'fisico';
  if (ehElemento(v)) return v;
  l.erro(`runaPadrao desconhecida "${JSON.stringify(v)}"`);
  return 'fisico';
}

/** Marco 61 (D-223): o mapa antiga -> nova das skills de classe trocadas. */
function lerRenomeadas(l: Leitor, v: unknown): Record<string, string> {
  const o = l.objeto(v, 'renomeadas');
  return Object.fromEntries(Object.keys(o).map((antiga) => [antiga, l.texto(o, antiga)]));
}

/**
 * 25/12/2026 (D-246): a reta do bônus de dano. Os trechos `[desde, razao]` começam no nível 1 e sobem de nível, e a
 * razão nunca é negativa (subir de nível não pode tirar dano).
 */
function lerBonusDoNivel(l: Leitor, v: unknown): RetaDoNivel {
  const o = l.objeto(v, 'bonusDoNivel');
  const inicio = l.numero(o, 'inicio', { min: 0, max: 100 });
  const porNivel: [number, number][] = [];
  for (const par of l.lista(o, 'porNivel')) {
    const [desde, razao] = Array.isArray(par) ? (par as unknown[]) : [];
    if (typeof desde !== 'number' || !Number.isInteger(desde) || typeof razao !== 'number' || !(razao >= 0 && razao <= 20)) {
      l.erro('bonusDoNivel.porNivel precisa ser uma lista de [nível, razão de 0 a 20]');
      continue;
    }
    const anterior = porNivel[porNivel.length - 1]?.[0];
    if (anterior === undefined ? desde !== 1 : desde <= anterior) l.erro('bonusDoNivel.porNivel precisa começar no nível 1 e subir de nível');
    porNivel.push([desde, razao]);
  }
  if (porNivel.length === 0) l.erro('bonusDoNivel.porNivel precisa de ao menos um trecho');
  return { inicio, porNivel };
}

function lerPerfilDestreza(l: Leitor, v: unknown): PerfilDestreza {
  const o = l.objeto(v, 'destreza');
  return {
    recargaBasicoPorPontoPct: l.numero(o, 'recargaBasicoPorPontoPct', { min: 0, max: 10 }),
    recargaBasicoMaxPct: l.numero(o, 'recargaBasicoMaxPct', { min: 0, max: 75 }),
  };
}

export function lerClasses(json: unknown): { classes: Map<string, ClasseJogador>; erros: string[] } {
  const raiz = new Leitor('classes.json');
  const lista = raiz.lista(raiz.objeto(json, 'raiz'), 'classes');
  const erros = [...raiz.erros];
  const classes = new Map<string, ClasseJogador>();
  for (const item of lista) {
    const l = new Leitor(`classe ${idDe(item)}`);
    const o = l.objeto(item, 'classe');
    const c: ClasseJogador = {
      id: l.texto(o, 'id'),
      nome: l.texto(o, 'nome'),
      hpBase: l.numero(o, 'hpBase', { min: 1 }),
      defesa: l.numero(o, 'defesa', { min: 0, inteiro: true }),
      classe: l.opcao(o, 'classe', CLASSES),
      atributos: lerAtributos(l, o),
      ataqueBasico: l.texto(o, 'ataqueBasico'),
      habilidades: [],
      itensIniciais: l.lista(o, 'itensIniciais').map((v) => {
        const i = l.objeto(v, 'itensIniciais[]');
        return { id: l.texto(i, 'id'), qtd: l.numero(i, 'qtd', { min: 1, max: 99, inteiro: true }) };
      }),
      armaInicial: o.armaInicial === undefined ? null : l.texto(o, 'armaInicial'),
      afinidades: o.afinidades === undefined ? [] : l.lista(o, 'afinidades').flatMap((a) => lerPassiva(l, a) ?? []),
      modelo: o.modelo === undefined ? 'aventureiro' : l.texto(o, 'modelo'),
      descricao: o.descricao === undefined ? '' : l.texto(o, 'descricao'),
      destreza: o.destreza === undefined ? null : lerPerfilDestreza(l, o.destreza),
      bonusDoNivel: lerBonusDoNivel(l, o.bonusDoNivel),
      runaPadrao: lerRunaPadrao(l, o.runaPadrao),
      exclusivas: o.exclusivas === undefined ? [] : l.listaDeTextos(o, 'exclusivas'),
      iniciais: o.iniciais === undefined ? [] : l.listaDeTextos(o, 'iniciais'),
      geralInicial: o.geralInicial === undefined ? null : l.texto(o, 'geralInicial'),
      saidas: o.saidas === undefined ? [] : l.listaDeTextos(o, 'saidas'),
      renomeadas: o.renomeadas === undefined ? {} : lerRenomeadas(l, o.renomeadas),
      fixa: o.fixa === undefined ? null : l.texto(o, 'fixa'),
    };
    if (c.fixa !== null && !c.iniciais.includes(c.fixa)) l.erro('a skill fixa precisa estar entre as iniciais');
    if (c.saidas.some((id) => c.exclusivas.includes(id))) l.erro('uma skill que saiu não pode estar entre as exclusivas');
    if (Object.entries(c.renomeadas).some(([antiga, nova]) => !c.exclusivas.includes(nova) || c.exclusivas.includes(antiga))) l.erro('a renomeada vai de uma skill que saiu para uma exclusiva');
    if (c.iniciais.some((id) => !c.exclusivas.includes(id))) l.erro('as iniciais precisam estar entre as exclusivas');
    c.habilidades = [...c.iniciais, ...(c.geralInicial ? [c.geralInicial] : [])];
    if (classes.has(c.id)) l.erro('id repetido');
    erros.push(...l.erros);
    classes.set(c.id, c);
  }
  return { classes, erros };
}
