import { iniciais } from './viagem';
import { pecaDaForja, pecaInscrita } from './obras-forja';
// Equipamento gerado por semente (marco 17, 15/10/2026, D-063): o item nasce do id — `gi_<base>_<nível>_<raridade>_<semente>`
// — como as habilidades geradas (D-057). O catálogo resolve esses ids sob demanda (`CatalogoDeItens`), então mochila,
// ficha, loja, conferência da sala e certificado funcionam sem saber que o item é gerado.
//
// Força do item: pontos de atributo = (base + por nível × nível) × multiplicador da raridade, repartidos 70/30 entre
// os atributos da base (anéis e amuletos sorteiam o par pela semente); defesa da base mais um pouco por nível. Tudo
// em balance.itensGerados; as bases e os nomes, em data/itens-base.json.

import type { Catalogo } from '../combat/habilidades';
import { aleatorio, criarRng, inteiro, type EstadoRng } from '../core/rng';
import { Leitor } from '../core/validar';
import { RARIDADES, SLOTS_DE_EQUIPAMENTO, type Raridade, type Slot } from '../modos/modo';
import { NOMES_ATRIBUTOS, type Bonus, type Item, type NomeAtributo } from './itens';
import type { DefinicaoElemento, Elemento } from '../combat/elementos';
import { ehIdItemBase, gerarItemBase, type ItensComFormas } from './gerar-item-base';
import { ehIdFundido, gerarItemFundido, type RegrasDeFusao } from './fusao-elemental';
import { perfilDaPeca, type RegrasDePecas } from './pecas';
import type { CatalogoAlquimia } from '../combat/fusao/catalogo';
import { ehIdEngastado, gerarItemEngastado, type RegrasDeEngaste } from './engaste';
import { gerarItemDeKit } from './kits-de-classe';

export interface BaseDeItem {
  base: string;
  nome: string;
  genero: 'm' | 'f';
  slot: Slot;
  icone: string;
  defesa: number;
  /** Os pares (ou unidades) de atributo que a base pode favorecer; a semente escolhe um. */
  atributos: NomeAtributo[][];
}

export interface BasesDeItem {
  bases: Catalogo<BaseDeItem>;
  /** O adjetivo da raridade, por gênero (o nome do item concorda com a base). */
  raridades: Readonly<Record<Raridade, { m: string; f: string }>>;
}

export interface RegrasItensGerados {
  pontosBase: number;
  pontosPorNivel: number;
  defesaPorNivel: number;
  valorPorPonto: number;
  /** Chance de um drop de equipamento ser gerado (o resto vem do catálogo fixo). */
  chanceGerado: number;
  multiplicador: Record<Raridade, number>;
  pesoRaridade: Record<Raridade, number>;
  /** Quanto cada nível do inimigo aumenta o peso das raridades acima de comum (%). */
  raridadePorNivelPct: number;
  nivelMax: number;
  /** Marco 28 (D-127): acima deste nível, os pontos e a defesa param; o item cresce pelo % de dano e de defesa. */
  nivelPontosMax: number;
  danoPorNivelPct: number;
  nivelDanoLinear: number;
  danoAposLinear: number;
  tetoDanoPct: number;
  defesaPorNivelPct: number;
  pesoPorSlot: Readonly<Record<string, number>>;
  defesaPorSlot: Readonly<Record<string, number>>;
  /** Marco 18 (D-069): chance de um item com forma sair na versão elemental (quando a base tem afinidade). */
  chanceElemental: number;
}

export function lerBasesDeItem(json: unknown): { bases: BasesDeItem; erros: string[] } {
  const l = new Leitor('itens-base.json');
  const o = l.objeto(json, 'raiz');
  const r = l.objeto(o.raridades, 'raridades');
  const raridades = Object.fromEntries(
    RARIDADES.map((x) => {
      const v = l.objeto(r[x], `raridades.${x}`);
      return [x, { m: l.texto(v, 'm'), f: l.texto(v, 'f') }];
    }),
  ) as Record<Raridade, { m: string; f: string }>;
  const bases = new Map<string, BaseDeItem>();
  for (const item of l.lista(o, 'bases')) {
    const b = l.objeto(item, 'bases[]');
    const base = l.texto(b, 'base');
    if (!/^[a-z]+$/.test(base)) l.erro(`base "${base}": só letras minúsculas (o id gerado usa "_" como separador)`);
    const atributos = l.lista(b, 'atributos').map((par) =>
      (Array.isArray(par) ? par : []).filter((a): a is NomeAtributo => typeof a === 'string' && (NOMES_ATRIBUTOS as string[]).includes(a)),
    );
    if (atributos.length === 0 || atributos.some((p) => p.length === 0)) l.erro(`base "${base}": atributos vazios ou desconhecidos`);
    bases.set(base, {
      base,
      nome: l.texto(b, 'nome'),
      genero: l.opcao(b, 'genero', ['m', 'f'] as const),
      slot: l.opcao(b, 'slot', SLOTS_DE_EQUIPAMENTO),
      icone: l.icone(b, 'icone'),
      defesa: l.numero(b, 'defesa', { min: 0, max: 20, inteiro: true }),
      atributos,
    });
  }
  return { bases: { bases, raridades }, erros: l.erros };
}

const PREFIXO = 'gi_';

export function idItemGerado(base: string, nivel: number, raridade: Raridade, semente: number): string {
  return `${PREFIXO}${base}_${nivel}_${raridade}_${(semente >>> 0).toString(36)}`;
}

export function lerIdItemGerado(id: string): { base: string; nivel: number; raridade: Raridade; semente: number } | null {
  const m = /^gi_([a-z]+)_(\d{1,3})_([a-z]+)_([0-9a-z]{1,7})$/.exec(id);
  if (!m?.[1] || !m[2] || !m[3] || !m[4]) return null;
  const raridade = RARIDADES.find((r) => r === m[3]);
  const semente = parseInt(m[4], 36);
  if (!raridade || !Number.isFinite(semente)) return null;
  return { base: m[1], nivel: Number(m[2]), raridade, semente };
}

/** O item de um id gerado (null: id fora da forma, base desconhecida ou nível fora da faixa). */
export function gerarItem(id: string, bases: BasesDeItem, regras: RegrasItensGerados): Item | null {
  const p = lerIdItemGerado(id);
  const base = p ? bases.bases.get(p.base) : undefined;
  if (!p || !base || p.nivel < 1 || p.nivel > regras.nivelMax) return null;
  const rng = criarRng(p.semente);
  const mult = regras.multiplicador[p.raridade];
  const pontos = Math.max(1, Math.round((regras.pontosBase + regras.pontosPorNivel * Math.min(p.nivel, regras.nivelPontosMax)) * mult));
  const par = base.atributos[inteiro(rng, 0, base.atributos.length - 1)] ?? base.atributos[0] ?? [];
  const bonusAtributos: Partial<Record<NomeAtributo, Bonus>> = {};
  const [a1, a2] = par;
  if (a1 && a2) {
    const principal = Math.max(1, Math.round(pontos * 0.7));
    bonusAtributos[a1] = { modo: 'abs', valor: principal };
    if (pontos - principal > 0) bonusAtributos[a2] = { modo: 'abs', valor: pontos - principal };
  } else if (a1) {
    bonusAtributos[a1] = { modo: 'abs', valor: pontos };
  }
  const defesa = base.defesa + Math.floor(Math.min(p.nivel, regras.nivelPontosMax) * mult * regras.defesaPorNivel);
  const adjetivo = bases.raridades[p.raridade][base.genero];
  return {
    id,
    nome: `${base.nome} ${adjetivo} · nv ${p.nivel}`,
    tipo: 'equipamento',
    descricao: '',
    icone: base.icone,
    raridade: p.raridade,
    valorBase: Math.round(regras.valorPorPonto * (pontos + defesa) * (1 + p.nivel / 10)),
    slotPadrao: base.slot,
    nivelMinimo: p.nivel,
    bonusAtributos,
    bonusDefesa: defesa,
    efeitos: [],
    dropavel: false,
    ensina: null,
    modificadores: [],
    base: null,
    forma: null,
    elemento: null,
    ganchos: [],
  };
}

/** Sorteia o id de um equipamento gerado para um drop de nível `nivel` (pesos de raridade sobem com o nível). */
export function sortearItemGerado(rng: EstadoRng, nivel: number, bases: BasesDeItem, regras: RegrasItensGerados, raridadeMin: Raridade = 'comum'): string | null {
  const lista = [...bases.bases.values()];
  if (lista.length === 0) return null;
  const candidatas = RARIDADES.slice(RARIDADES.indexOf(raridadeMin));
  const peso = (r: Raridade) => regras.pesoRaridade[r] * (r === 'comum' ? 1 : 1 + (regras.raridadePorNivelPct / 100) * (nivel - 1));
  const total = candidatas.reduce((s, r) => s + peso(r), 0);
  let sorteio = aleatorio(rng) * total;
  let raridade: Raridade = candidatas[0] ?? 'comum';
  for (const r of candidatas) {
    raridade = r;
    sorteio -= peso(r);
    if (sorteio < 0) break;
  }
  const base = lista[inteiro(rng, 0, lista.length - 1)];
  if (!base) return null;
  const n = Math.max(1, Math.min(regras.nivelMax, Math.round(nivel)));
  return idItemGerado(base.base, n, raridade, inteiro(rng, 0, 0x7fffffff));
}

/**
 * O catálogo de itens: os fixos de data/itens.json e, sob demanda, os gerados (que ficam guardados depois da primeira
 * vez). Iterar dá só os fixos — os pools de drop e de loja não mudam.
 */
export class CatalogoDeItens extends Map<string, Item> {
  constructor(
    fixos: ReadonlyMap<string, Item>,
    private readonly bases: BasesDeItem,
    private readonly regras: RegrasItensGerados,
    /** Marco 18 (D-069): os itens com forma (`ib_`) e os elementos (o gancho elemental). */
    private readonly comFormas: ItensComFormas | null = null,
    private readonly elementos: ReadonlyMap<Elemento, DefinicaoElemento> = new Map(),
    /** Marco 38 (08/11/2026, D-142): as peças fundidas (`fu_`) com um troféu elemental. */
    private readonly fusao: RegrasDeFusao | null = null,
    /** Marco 46 (16/11/2026, D-189): o perfil das peças de armadura (propósito, estilo e efeitos), fixo pelo id. */
    private readonly pecas: RegrasDePecas | null = null,
    /** Marco 51 (21/11/2026, D-197): as peças engastadas (`en_`) com materiais alquímicos. */
    private readonly engaste: { alquimia: CatalogoAlquimia; regras: RegrasDeEngaste } | null = null,
  ) {
    super(fixos);
    this.gerados = new Map();
    if (pecas) for (const [id, item] of fixos) if (this.comPeca(item) !== item) super.set(id, this.comPeca(item));
  }

  /** O item com o perfil de peça (o mesmo objeto se não for armadura ou se já tiver). */
  private comPeca(item: Item): Item {
    if (!this.pecas || item.peca || item.tipo !== 'equipamento') return item;
    const peca = perfilDaPeca(this.pecas, item);
    return peca ? { ...item, peca } : item;
  }

  private readonly gerados: Map<string, Item>;

  override get(id: string): Item | undefined {
    const fixo = super.get(id);
    if (fixo) return fixo;
    if (id.startsWith('vinc_')) {
      const original = id.slice(5);
      const base = original.startsWith('ib_') ? this.get(original) : super.get(original);
      if (base && (base.tipo==='equipamento'||base.ensina)) return {
        ...base,id,nome:base.nome+' · Vinculado',dropavel:false,valorBase:0,
      };
      return undefined;
    }
    if (id.startsWith('viagem_') && iniciais.includes(id.slice(7))) {
      const base = super.get(id.slice(7));
      if (base) return { ...base, id, nome: base.nome + ' · Viagem', valorBase: 0, dropavel: false,
        descricao: 'Reserva vinculada. Pode guardar ou trocar. Ao retirar a substituta, a reserva volta se não estiver na mochila. ' + base.descricao };
    }
    if (id.startsWith('obra_') || id.startsWith('sig_')) {
      const pronta = this.gerados.get(id);
      if (pronta) return pronta;
      const gerada = id.startsWith('obra_') ? pecaDaForja(id, b => super.get(b)) : pecaInscrita(id, b => this.get(b));
      if (gerada) this.gerados.set(id, gerada);
      return gerada;
    }
    const comForma = ehIdItemBase(id);
    const fundido = this.fusao !== null && ehIdFundido(id);
    const engaste = ehIdEngastado(id) ? this.engaste : null;
    const kit = id.startsWith('kit_') ? this.pecas : null;
    if (!comForma && !fundido && !engaste && !kit && !id.startsWith(PREFIXO)) return undefined;
    const pronto = this.gerados.get(id);
    if (pronto) return pronto;
    if (kit) {
      const item = gerarItemDeKit(id, b => this.get(b), kit);
      if (item) this.gerados.set(id, item);
      return item ?? undefined;
    }
    if (engaste) {
      const { alquimia, regras } = engaste;
      const item = gerarItemEngastado(id, (b) => this.get(b), alquimia, this.elementos, (m) => this.get(m)?.valorBase ?? 0, regras);
      if (item) this.gerados.set(id, item);
      return item ?? undefined;
    }
    if (fundido) {
      const bruto = gerarItemFundido(id, (b) => this.get(b), this.elementos, this.fusao);
      const item = bruto ? this.comPeca({ ...bruto, peca: undefined }) : null;
      if (item) this.gerados.set(id, item);
      return item ?? undefined;
    }
    const bruto = comForma ? (this.comFormas ? gerarItemBase(id, this.comFormas, this.regras, this.elementos) : null) : gerarItem(id, this.bases, this.regras);
    const item = bruto ? this.comPeca(bruto) : null;
    if (item) this.gerados.set(id, item);
    return item ?? undefined;
  }

  override has(id: string): boolean {
    return this.get(id) !== undefined;
  }

  get basesDeItem(): BasesDeItem {
    return this.bases;
  }

  get regrasDeItem(): RegrasItensGerados {
    return this.regras;
  }

  /** Marco 18: os itens com forma (null num catálogo montado à mão). */
  get itensComFormas(): ItensComFormas | null {
    return this.comFormas;
  }
}

/** O catálogo sabe gerar? (o conteúdo oficial sempre sabe; um catálogo montado à mão em teste, não) */
export function ehCatalogoDeItens(c: Catalogo<Item>): c is CatalogoDeItens {
  return c instanceof CatalogoDeItens;
}

