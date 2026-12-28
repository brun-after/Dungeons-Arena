// Buffs com regra própria (ajuste de 16/10/2026, D-067). Puro:
// - **buff ofensivo armado**: o orbe de efeito ofensivo não começa na hora — fica armado por `prazoArmadoMs`; se o
//   jogador entrar em combate dentro do prazo, o efeito começa e a duração conta dali; senão, some;
// - **refúgio**: o orbe de refúgio vira uma carga (uma só); ao abrir a mochila ou a loja, a carga é gasta e o jogador
//   fica imune por `refugioMs`;
// - **aparência**: o que está equipado (base da arma, mão secundária e a raridade do elmo, da armadura e da capa), num
//   campo público que a arena mostra para todos (a bolsa é privada).

import { dispararGanchosDe, passivosDe } from './ganchos-do-portador';
import { construirEfeito, type EfeitoCanonico, type TipoEfeito } from '../combat/registro-efeitos';
import { aplicarEfeito } from '../combat/efeitos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type AparenciaEquipada, type Entidade } from '../entities/entidade';
import { perseguido } from './recursos';
import { PECAS_DE_ARMADURA } from './graus';
import { codigoVisual } from './pecas';
import { desenhoEquipado, estiloDoEquipamento } from '../data/desenho-equipado';
import { SLOTS_DE_EQUIPAMENTO } from '../modos/modo';
import { PONTAS_ELEMENTAIS, vinculoDe } from './vinculo';

/** Os efeitos de orbe que reforçam o ataque: chegam armados. */
export const EFEITOS_OFENSIVOS: ReadonlySet<TipoEfeito> = new Set<TipoEfeito>(['bonus_dano', 'ab_dano', 'ab_recarga', 'ab_alcance', 'ab_multi_alvo', 'atravessar', 'rastro_dano']);

/** Janela (ticks) em que golpear ou ser golpeado conta como "em combate". */
const JANELA_COMBATE_MS = 3000;

/** Em combate: um hostil persegue, ou houve golpe recente dado ou levado. */
export function emCombate(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade): boolean {
  if (perseguido(estado, ctx, e)) return true;
  const janela = ticksDe(JANELA_COMBATE_MS);
  const recente = (tick: number) => estado.tick - tick <= janela;
  if (e.participacao.some((p) => recente(p.tick))) return true;
  return estado.entidades.some((o) => o !== e && vivo(o) && o.participacao.some((p) => p.id === e.id && recente(p.tick)));
}

/** Pegou um orbe ofensivo: o efeito fica armado (o mais novo do mesmo tipo substitui o anterior). */
export function armarBuff(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, efeito: EfeitoCanonico, saida: EventoSimulacao[]): void {
  // Marco 18 (D-069): o Amuleto da fúria contida alonga o prazo.
  const prazo = ctx.balance.efeitos.prazoArmadoMs * (1 + passivosDe(ctx, e).buffArmadoPrazoPct / 100);
  const ateTick = estado.tick + ticksDe(prazo);
  e.buffsArmados = [...e.buffsArmados.filter((b) => b.efeito.tipo !== efeito.tipo), { efeito: { ...efeito }, ateTick }];
  saida.push({ t: 'buffArmado', tick: estado.tick, id: e.id, tipo: efeito.tipo, ateTick });
}

/** Etapa do tick: os armados começam em combate ou somem no fim do prazo. */
export function processarBuffsArmados(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    if (e.buffsArmados.length === 0) continue;
    if (!vivo(e)) {
      e.buffsArmados = [];
      continue;
    }
    if (emCombate(estado, ctx, e)) {
      const armados = e.buffsArmados;
      e.buffsArmados = [];
      const duracao = 1 + passivosDe(ctx, e).buffArmadoDuracaoPct / 100;
      for (const b of armados) {
        const efeito = { ...b.efeito, duracaoMs: Math.round(b.efeito.duracaoMs * duracao) };
        aplicarEfeito(estado, ctx, e, efeito, { id: e.id, x: e.x, y: e.y }, null, saida);
        saida.push({ t: 'buffAtivado', tick: estado.tick, id: e.id, tipo: b.efeito.tipo });
      }
      continue;
    }
    const vencidos = e.buffsArmados.filter((b) => estado.tick >= b.ateTick);
    if (vencidos.length === 0) continue;
    e.buffsArmados = e.buffsArmados.filter((b) => estado.tick < b.ateTick);
    for (const b of vencidos) saida.push({ t: 'buffExpirou', tick: estado.tick, id: e.id, tipo: b.efeito.tipo });
  }
}

/** Abriu a mochila ou a loja: com carga de refúgio, gasta e fica imune por `refugioMs`. */
export function usarRefugio(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  if (!e.refugio || !vivo(e)) return;
  e.refugio = false;
  const ms = ctx.balance.efeitos.refugioMs;
  aplicarEfeito(estado, ctx, e, construirEfeito('imune_dano', { duracaoMs: ms }), { id: e.id, x: e.x, y: e.y }, null, saida);
  saida.push({ t: 'refugioUsado', tick: estado.tick, id: e.id, ateTick: estado.tick + ticksDe(ms) });
  // Marco 18 (D-069): o Manto do refúgio cura ao gastar a carga.
  dispararGanchosDe(estado, ctx, e, 'aoGastarRefugio', {}, saida);
}

// Os itens gerados antigos (`gi_`) dizem o desenho pelo ícone.
const BASES_DE_ARMA = new Set(['espada', 'machado', 'adaga', 'cajado', 'arco', 'clava', 'lanca']);

/**
 * O visual de um item equipado: a base da arma pelo ícone; nas peças, a raridade. Marco 18: os itens com forma dizem o
 * desenho da arma (`arma` da base; a maça usa o da clava) e as peças de mão sem arma (tomo, aljava) não desenham nada.
 */
export function baseDaArma(ctx: Pick<ContextoSimulacao, 'conteudo'>, itemId: string | undefined): string | null {
  const item = itemId ? ctx.conteudo.itens.get(itemId) : undefined;
  if (!item) return null;
  // Marco 27 (D-126): o desenho vem do item (as bases com forma e os fixos de armas.json).
  if (item.arma) return item.arma;
  if (item.base) {
    const base = ctx.conteudo.itensComFormas.bases.get(item.base);
    return base?.arma ?? (item.base === 'escudo' ? 'escudo' : null);
  }
  if (item.slotPadrao === 'arma_secundaria') return item.icone === 'escudo' ? 'escudo' : null;
  return BASES_DE_ARMA.has(item.icone) ? item.icone : item.icone === 'escudo' ? 'escudo' : 'espada';
}

const ORDEM_FORMAS = ['comum', 'epica', 'lendaria', 'ultima'];

/**
 * Marco 46 (16/11/2026, D-189): o elemento dominante do vínculo (sem o Físico, que não tem cor) e a força dele em
 * degraus de 0 a 4 (o degrau, e não o valor, para a aparência não mudar a cada tick com o uso esfriando).
 */
function elementoDaVeste(ctx: ContextoSimulacao, e: Entidade, tick: number): { elementoVeste: string | null; vinculoVeste: number } {
  const v = vinculoDe(ctx, e, tick);
  let melhor: string | null = null;
  let forca = 0;
  for (const p of PONTAS_ELEMENTAIS) if (p !== 'fisico' && v[p] > forca) [melhor, forca] = [p, v[p]];
  const degrau = Math.min(4, Math.floor(forca * 5));
  return degrau > 0 ? { elementoVeste: melhor, vinculoVeste: degrau } : { elementoVeste: null, vinculoVeste: 0 };
}

export function aparenciaDe(ctx: ContextoSimulacao, e: Entidade, tick = 0): AparenciaEquipada | null {
  const eq = e.bolsa?.equipamento;
  if (!eq) return e.aparencia;
  const raridade = (itemId: string | undefined) => (itemId ? (ctx.conteudo.itens.get(itemId)?.raridade ?? null) : null);
  const arma = eq.arma_principal ? ctx.conteudo.itens.get(eq.arma_principal.itemId) : undefined;
  let formaMaxima: string | null = null;
  for (const entrada of Object.values(eq)) {
    const forma = entrada ? ctx.conteudo.itens.get(entrada.itemId)?.forma : null;
    if (forma && (formaMaxima === null || ORDEM_FORMAS.indexOf(forma) > ORDEM_FORMAS.indexOf(formaMaxima))) formaMaxima = forma;
  }
  return {
    arma: baseDaArma(ctx, eq.arma_principal?.itemId),
    acabamentos: Object.fromEntries((['arma_principal','arma_secundaria'] as const).flatMap(slot=>{
      const entrada=eq[slot];
      const item=entrada && ctx.conteudo.itens.get(entrada.itemId);
      return item ? [[slot,estiloDoEquipamento(item)]] : [];
    })),
    desenhos: Object.fromEntries(SLOTS_DE_EQUIPAMENTO.flatMap(slot => {
      const entrada = eq[slot];
      const item = entrada && ctx.conteudo.itens.get(entrada.itemId);
      return item ? [[slot, desenhoEquipado(item)]] : [];
    })),
    secundaria: baseDaArma(ctx, eq.arma_secundaria?.itemId),
    cabeca: raridade(eq.cabeca?.itemId),
    corpo: raridade(eq.corpo?.itemId),
    capa: raridade(eq.capa?.itemId),
    maos: raridade(eq.maos?.itemId),
    pernas: raridade(eq.pernas?.itemId),
    pes: raridade(eq.pes?.itemId),
    formaArma: arma?.forma ?? null,
    elementoArma: arma?.elemento ?? null,
    formaMaxima,
    raridadeArma: raridade(eq.arma_principal?.itemId),
    raridadeSecundaria: raridade(eq.arma_secundaria?.itemId),
    // 06/11/2026: a skin vai na aparência pública (vai pela rede com ela); o equipamento segue no estado, só não aparece.
    skin: e.skin ?? null,
    vestes: Object.fromEntries(PECAS_DE_ARMADURA.flatMap((p) => {
      const peca = eq[p] ? ctx.conteudo.itens.get(eq[p].itemId)?.peca : undefined;
      return peca ? [[p, codigoVisual(peca)]] : [];
    })),
    ...elementoDaVeste(ctx, e, tick),
  };
}

const iguais = (a: AparenciaEquipada | null, b: AparenciaEquipada | null) =>
  a === b ||
  (!!a && !!b && a.arma === b.arma && a.secundaria === b.secundaria && a.cabeca === b.cabeca && a.corpo === b.corpo && a.capa === b.capa &&
    a.maos === b.maos && a.pernas === b.pernas && a.pes === b.pes &&
    a.formaArma === b.formaArma && a.elementoArma === b.elementoArma && a.formaMaxima === b.formaMaxima &&
    a.raridadeArma === b.raridadeArma && a.raridadeSecundaria === b.raridadeSecundaria && (a.skin ?? null) === (b.skin ?? null) &&
    (a.elementoVeste ?? null) === (b.elementoVeste ?? null) && (a.vinculoVeste ?? 0) === (b.vinculoVeste ?? 0) &&
    PECAS_DE_ARMADURA.every((p) => a.vestes?.[p] === b.vestes?.[p]) &&
    SLOTS_DE_EQUIPAMENTO.every(p => a.desenhos?.[p] === b.desenhos?.[p]) &&
    a.acabamentos?.arma_principal===b.acabamentos?.arma_principal && a.acabamentos?.arma_secundaria===b.acabamentos?.arma_secundaria);

// A ficha pública é substituída quando muda. Guardar as entradas do catálogo por slot
// também detecta uma troca feita dentro da mesma bolsa, inclusive por outra peça do mesmo grau.
interface VisualAnterior {
  conteudo: ContextoSimulacao['conteudo'];
  pecas: readonly (object | undefined)[];
  aparencia: AparenciaEquipada;
}
const visuais = new WeakMap<Entidade, VisualAnterior>();

/** Etapa do tick: a aparência pública segue o equipamento de quem tem bolsa. */
export function atualizarAparencias(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  for (const e of estado.entidades) {
    if (!e.bolsa) continue;
    const eq = e.bolsa.equipamento;
    const anterior = visuais.get(e);
    const peca = (slot: (typeof SLOTS_DE_EQUIPAMENTO)[number]) => {
      const entrada = eq[slot];
      return entrada ? ctx.conteudo.itens.get(entrada.itemId) : undefined;
    };
    if (anterior && anterior.conteudo === ctx.conteudo && anterior.aparencia === e.aparencia &&
        SLOTS_DE_EQUIPAMENTO.every((slot, i) => peca(slot) === anterior.pecas[i])) {
      // O vínculo continua envelhecendo mesmo sem troca de item. Não modificar snapshots anteriores.
      const veste = elementoDaVeste(ctx, e, estado.tick);
      const skin = e.skin ?? null;
      if (e.aparencia.skin !== skin || e.aparencia.elementoVeste !== veste.elementoVeste ||
          e.aparencia.vinculoVeste !== veste.vinculoVeste) {
        e.aparencia = { ...e.aparencia, skin, ...veste };
        anterior.aparencia = e.aparencia;
      }
      continue;
    }
    const nova = aparenciaDe(ctx, e, estado.tick);
    if (!iguais(nova, e.aparencia)) e.aparencia = nova;
    if (e.aparencia) visuais.set(e, { conteudo: ctx.conteudo, pecas: SLOTS_DE_EQUIPAMENTO.map(peca), aparencia: e.aparencia });
  }
}
