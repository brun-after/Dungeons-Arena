// Elementos (D-057, D-059). Marco 14 (14/10/2026). Os 5 temas — fogo, gelo, raio, veneno e psíquico — vivem em
// dados (src/data/elementos.json): cada um traz o estado que aplica, a cor, o visual, o som, os pesos de forma
// do gerador e os fragmentos de nome. As sinergias (interacoes.json) são consultadas aqui, no impacto: o
// elemento que chega sobre um estado do alvo pode removê-lo, somar dano e aplicar efeitos.

import type { ContextoSimulacao } from '../core/contexto';
import { ehObjeto, Leitor } from '../core/validar';
import type { Entidade } from '../entities/entidade';
import { normalizarEfeito } from './normalizar-efeito';
import { PRESETS_VISUAIS, type PresetVisual } from './habilidades';
import type { EfeitoCanonico, TipoEfeito } from './registro-efeitos';
import { resistenciaDaAfinidade } from './afinidade';
import { resistenciaDaNatureza } from './naturezas';
import { passivosDe } from '../progression/ganchos-do-portador';
import { resistenciaPeloVinculo, type PontaElemental } from '../progression/vinculo';

export const ELEMENTOS = ['fogo', 'gelo', 'raio', 'veneno', 'psiquico', 'terra', 'trevas', 'sagrado', 'vento'] as const;
export type Elemento = (typeof ELEMENTOS)[number];

/**
 * Marco 18 (17/10/2026, D-068): os elementos que o gerador de habilidades sorteia continuam os 5 do marco 14 — as
 * habilidades geradas nascem da semente, e uma lista maior mudaria as que já estão nos saves.
 */
export const ELEMENTOS_DO_GERADOR: readonly Elemento[] = ['fogo', 'gelo', 'raio', 'veneno', 'psiquico'];

/** Formas que o gerador sorteia (§D-057): o elemento dá o peso de cada uma. */
export const FORMAS = ['contato', 'projetil', 'quadrado', 'linha', 'cone', 'ao_redor'] as const;
export type Forma = (typeof FORMAS)[number];

export interface DefinicaoElemento {
  id: Elemento;
  /** O estado que o elemento aplica (canônico, com os números de base). */
  estado: EfeitoCanonico;
  cor: string;
  icone: string;
  formas: Readonly<Record<Forma, number>>;
  visual: { conjuracao: PresetVisual | null; viagem: PresetVisual | null; impacto: PresetVisual | null; som: string };
  nomes: { nucleos: readonly string[]; qualidades: readonly string[]; porForma?: Partial<Record<Forma, readonly string[]>> };
}

export function ehElemento(v: unknown): v is Elemento {
  return typeof v === 'string' && (ELEMENTOS as readonly string[]).includes(v);
}

export function lerElementos(json: unknown): { elementos: Map<Elemento, DefinicaoElemento>; erros: string[] } {
  const elementos = new Map<Elemento, DefinicaoElemento>();
  const raiz = new Leitor('elementos.json');
  const lista = raiz.lista(raiz.objeto(json, 'raiz'), 'elementos');
  const erros = [...raiz.erros];
  for (const item of lista) {
    const id = ehObjeto(item) && typeof item.id === 'string' ? item.id : '?';
    const l = new Leitor(`elemento ${id}`);
    const o = l.objeto(item, 'elemento');
    const elemento = l.opcao(o, 'id', ELEMENTOS);
    const [estado] = normalizarEfeito(o.estado, l);
    const formasObj = l.objeto(o.formas, 'formas');
    const formas = Object.fromEntries(FORMAS.map((f) => [f, formasObj[f] === undefined ? 0 : l.numero(formasObj, f, { min: 0, max: 100 })])) as Record<Forma, number>;
    const v = l.objeto(o.visual, 'visual');
    const preset = (campo: string): PresetVisual | null => (v[campo] === undefined ? null : l.opcao(v, campo, PRESETS_VISUAIS));
    const n = l.objeto(o.nomes, 'nomes');
    const porForma: Partial<Record<Forma, readonly string[]>> = {};
    if (n.porForma !== undefined) {
      const grupos = l.objeto(n.porForma, 'porForma');
      for (const f of FORMAS) {
        if (grupos[f] === undefined) continue;
        const nomes = l.listaDeTextos(grupos, f);
        if (!nomes.length || nomes.some(nome => !nome.includes('{qualidade}'))) l.erro('nome por forma precisa conter {qualidade}');
        porForma[f] = nomes;
      }
    }
    const def: DefinicaoElemento = {
      id: elemento,
      estado: estado ?? { tipo: 'queimando', duracaoMs: 0, valor: 0, pct: 0, em: 'alvo', interno: null, ref: null },
      cor: l.texto(o, 'cor'),
      icone: l.icone(o, 'icone'),
      formas,
      visual: { conjuracao: preset('conjuracao'), viagem: preset('viagem'), impacto: preset('impacto'), som: l.texto(v, 'som') },
      nomes: { nucleos: l.listaDeTextos(n, 'nucleos'), qualidades: l.listaDeTextos(n, 'qualidades'), porForma },
    };
    if (!/^#[0-9a-f]{6}$/i.test(def.cor)) l.erro(`cor precisa ser #rrggbb ("${def.cor}")`);
    if (Object.values(formas).every((p) => p <= 0)) l.erro('precisa de ao menos uma forma com peso');
    if (def.nomes.nucleos.length === 0 || def.nomes.qualidades.length === 0) l.erro('precisa de fragmentos de nome');
    if (elementos.has(elemento)) l.erro('id repetido');
    erros.push(...l.erros);
    elementos.set(elemento, def);
  }
  for (const e of ELEMENTOS) if (!elementos.has(e)) erros.push(`elementos.json: falta o elemento "${e}"`);
  return { elementos, erros };
}

/**
 * Resistência do alvo ao elemento, em % (−100 a 100; 100 = imune), pelo preset. Marco 23 (D-092): a afinidade do
 * inimigo decide antes (passa de 100 no próprio elemento: o golpe vira cura, combat/golpe.ts).
 */
export function resistenciaPct(ctx: ContextoSimulacao, alvo: Entidade, elemento: Elemento | null, tick?: number): number {
  // Marco 39 (12/11/2026, D-150): o vínculo de quem tem ficha resiste (ou é fraco) a cada elemento, o Físico incluído
  // (o golpe sem elemento); fora do golpe (sem `tick`), não conta.
  const doVinculo = tick === undefined ? 0 : resistenciaPeloVinculo(ctx, alvo, elemento, tick);
  // Marco 60 (05/12/2026, D-215): a natureza trocada pelo círculo do Alquimista: sem resistência ao elemento novo, e fraco.
  const trocada = alvo.alquimia?.natureza;
  if (tick !== undefined && elemento && trocada && trocada.ateTick > tick && trocada.elemento === elemento) return -trocada.pct;
  if (!elemento) return resistenciaNaturalPct(ctx, alvo, null, doVinculo);
  const daAfinidade = resistenciaDaAfinidade(ctx, alvo, elemento);
  const encanto = alvo.criatura?.encanto;
  const bonus = encanto && tick !== undefined && encanto.ate > tick && encanto.elemento === elemento
    && !alvo.invocacao && !alvo.bolsa ? encanto.pct : 0;
  if (daAfinidade !== null) return daAfinidade >= 90 ? daAfinidade : Math.min(90, daAfinidade + bonus);
  // Marco 18 (D-069): o equipamento resiste a todo elemento ou a um só.
  const doEquipamento = alvo.bolsa ? passivosDe(ctx, alvo).resistencias.filter((r) => r.elemento === null || r.elemento === elemento).reduce((s, r) => s + r.pct, 0) : 0;
  return resistenciaNaturalPct(ctx, alvo, elemento, doEquipamento + doVinculo + bonus);
}

/** A ficha do Monstruário usa a mesma soma e os mesmos limites do combate. */
export function resistenciaNaturalPct(ctx: Pick<ContextoSimulacao, 'conteudo'>, alvo: Pick<Entidade, 'preset' | 'bolsa'>, elemento: Elemento | null, bonus = 0): number {
  const daNatureza = resistenciaDaNatureza(ctx, alvo, elemento);
  if (!elemento) return Math.min(90, bonus + daNatureza);
  const doPreset = ctx.conteudo.presets.get(alvo.preset)?.resistencias[elemento] ?? 0;
  return Math.max(-100, Math.min(90, doPreset + bonus + daNatureza));
}

export interface Sinergia {
  id: string;
  /** Marco 40 (13/11/2026, D-162): o golpe físico também reage (a matriz de 36 pares das 9 pontas). */
  elemento: PontaElemental;
  sobre: readonly TipoEfeito[];
  remove: readonly TipoEfeito[];
  danoExtraPct: number;
  aplicar: readonly EfeitoCanonico[];
  /** Marco 18 (D-068): o `aplicar` também cai nos hostis a até `raio` células do alvo (0 = só o alvo)… */
  raio: number;
  /** …e, com `soComEstado`, só nos que têm aquele estado (o eletrocutar salta entre os molhados). */
  soComEstado: TipoEfeito | null;
  /** Marco 18: cura quem lançou (purgar). */
  curarFonte: number;
  /** Marco 40 (D-162): o piso do d20 do golpe (4 = não erra, o Golpe certeiro; 20 = crítico, o Juízo). 0 = nenhum. */
  d20Minimo: number;
  /** D-162: quem bate se cura nesse % do dano que o golpe causou (Quebra-alma, Aço sagrado). */
  roubarPct: number;
  /** D-162: efeitos nos aliados de quem bate a até `raio` do alvo, quem bate incluído (Orvalho, Purgar). */
  aliados: readonly EfeitoCanonico[];
  /** D-162: com `aliados`, o `aplicar` não se espalha pelos hostis em volta. */
  soAliados: boolean;
  /** D-162: no espalhar, só os `maxOutros` mais perto (0 = todos); a Sobrecarga salta para um. */
  maxOutros: number;
  /** D-162: o `aplicar` cai só nos vizinhos, não no alvo (a Forja passa a queimadura adiante). */
  soVizinhos: boolean;
  /** D-162: o estado periódico do alvo fere uma vez a mais, na hora (Ferida aberta). */
  ticar: TipoEfeito | null;
}

/** As sinergias que o elemento dispara sobre os estados ativos do alvo (o dano extra vale no mesmo golpe). */
export function sinergiasAtivas(alvo: Entidade, elemento: PontaElemental, sinergias: readonly Sinergia[], tick: number): Sinergia[] {
  // Marco 40 (13/11/2026, D-162): a reação que acabou de disparar neste alvo espera o intervalo.
  return sinergias.filter((s) => s.elemento === elemento && (alvo.reacoesAte?.[s.id] ?? 0) <= tick && alvo.efeitos.some((f) => f.ateTick > tick && s.sobre.includes(f.tipo)));
}

