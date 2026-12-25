import { golpeDisponivel } from './artifice/golpes';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { atributosDoInimigo, habilidadesDoNivel } from '../entities/fabrica';
import { formaDeChefe } from '../entities/criaturas/generais';
import { pontosUteis } from '../progression/efeitos-atributo';
import { fatorDeDominio } from '../progression/dominio';
import { ehBasico, fatorDosServos } from './basico';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ataqueDoMorto } from './sintonia-necromante';
import { limiteDaHorda } from './reserva-necromante';
import { bonusDaReta } from './poder-base';

export const DISPARO_DA_HORDA = 'toque_funesto';

export function habilidadeDisponivel(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: string): boolean {
  if (ator.invocacao?.necromancia) {
    if (ator.invocacao.modo !== 'caster') return ehBasico(ator, id) || ataqueDoMorto(estado, ctx, ator)?.habilidade === id;
    const dono = buscarEntidade(estado, ator.invocacao.donoId);
    return !!dono && (id === DISPARO_DA_HORDA || magiasDaHorda(ctx, ator, dono).includes(id));
  }
  return ehBasico(ator, id) || ator.habilidades.includes(id) || golpeDisponivel(ctx, ator, id); // D-239: os golpes do Artífice
}

/** A mesma faixa usada na geração da espécie. Um general preserva o repertório próprio. */
function original(ctx: ContextoSimulacao, morto: Entidade) {
  const inv = morto.invocacao;
  const p = ctx.conteudo.presets.get(inv?.presetOriginal ?? morto.preset);
  return p && inv?.generalOriginal ? formaDeChefe(p) : p;
}

export function nivelDaHorda(ctx: ContextoSimulacao, morto: Entidade, dono: Entidade): number {
  const especie = original(ctx, morto);
  return Math.max(especie?.nivelMin ?? 1, Math.min(dono.nivel, especie?.nivelPico ?? dono.nivel));
}

// Os ecos de jogadores só copiam técnicas ofensivas comuns ou já usadas por criaturas.
// Assim não precisam de equipamento, barra de ultimate, formas, alquimia ou combos da ficha.
const tecnicas = new WeakMap<ContextoSimulacao['conteudo'], Set<string>>();
function tecnicaDeCriatura(ctx: ContextoSimulacao, id: string): boolean {
  let ids = tecnicas.get(ctx.conteudo);
  if (!ids) {
    ids = new Set();
    for (const base of ctx.conteudo.presets.values()) {
      const p = formaDeChefe(base);
      for (const h of p.habilidades) ids.add(h);
      for (const h of p.habilidadesPorNivel) ids.add(h.id);
    }
    tecnicas.set(ctx.conteudo, ids);
  }
  return ids.has(id);
}

/** IA e painel consultam o mesmo catálogo, inclusive se o dono subiu de nível ou mudou de sala. */
export function magiasDaHorda(ctx: ContextoSimulacao, morto: Entidade, dono: Entidade): readonly string[] {
  const p = original(ctx, morto);
  const nivel = nivelDaHorda(ctx, morto, dono);
  const eco = morto.invocacao?.magiasDoEco;
  const candidatas = eco ?? (p ? [...p.habilidades, ...habilidadesDoNivel(p, nivel)] : []);
  const ids = [...new Set(candidatas)].filter(id => {
    const h = ctx.conteudo.habilidades.get(id);
    if (!h?.formulaDano || h.passiva || h.politicaImpacto === 'proprio' || h.id === morto.ataqueBasico) return false;
    if (eco && (h.nivelMinimo > nivel || !(ctx.conteudo.definicoes.get(id)?.familiaGeral || tecnicaDeCriatura(ctx, id)))) return false;
    return true;
  });
  if (ids.length) return ids;
  const basico = p && ctx.conteudo.habilidades.get(p.ataqueBasico);
  if (basico?.formulaDano && basico.id !== morto.ataqueBasico && basico.politicaImpacto === 'projetil') return [basico.id];
  return [DISPARO_DA_HORDA];
}

const inteligenciaExtra = (ctx: ContextoSimulacao, dono: Entidade) =>
  Math.max(0, pontosUteis(dono.atributos.inteligencia, ctx.balance) - 10);

/**
 * 25/12/2026 (D-246): os mortos crescem pela mesma reta do dono. Começam em `poderInicial` e ganham
 * `poderDaRetaPct`% do que o bônus dele ganhou desde o nível 1 (antes, meio ponto por nível, fora da reta).
 */
function poderBaseDoMorto(ctx: ContextoSimulacao, dono: Entidade): number {
  const r = ctx.balance.necromancia;
  const reta = ctx.conteudo.classes.get(dono.classeId ?? dono.bolsa?.classeId ?? '')?.bonusDoNivel;
  const ganho = reta ? bonusDaReta(reta, dono.nivel) - reta.inicio : 0;
  return r.poderInicial + Math.round((ganho * r.poderDaRetaPct) / 100) + Math.floor(inteligenciaExtra(ctx, dono) * r.atributoPorInt);
}

/** Tanto os reanimados como os mortos das habilidades usam a força do dono no ataque básico. */
export function prepararPoderDoMorto(ctx: ContextoSimulacao, morto: Entidade, dono: Entidade): number {
  const servos = fatorDosServos(ctx, dono) * fatorDeDominio(ctx, dono, 'servos');
  const poder = Math.max(1, Math.round(poderBaseDoMorto(ctx, dono) * servos));
  morto.nivel = dono.nivel;
  morto.atributos = { ...morto.atributos, vontade: poder, inteligencia: poder };
  return servos;
}

/** A magia usa os atributos do catálogo, nunca os atributos ou o nível do cadáver. */
export function poderDaHorda(ctx: ContextoSimulacao, morto: Entidade, dono: Entidade) {
  const nivel = nivelDaHorda(ctx, morto, dono);
  const regra = ctx.balance.necromancia.caster;
  const bonus = Math.min(regra.bonusMaxPct, inteligenciaExtra(ctx, dono) * regra.bonusPorIntPct);
  const estilo = 1 + (morto.invocacao?.estiloPct ?? 0) / 100;
  const combinado = (1 + bonus / 100) * estilo * fatorDeDominio(ctx, dono, 'servos');
  const fator = Math.min(combinado, 1 + regra.bonusCombinadoMaxPct / 100) * fatorDosServos(ctx, dono);
  // Em grupos pequenos o poder do dono se divide entre menos mortos. O adicional vem
  // apenas do Necromante. A parcela original do monstro continua em 10%, mesmo num chefe.
  const n = Math.max(1, morto.invocacao?.exercito ?? 1);
  const divisao = Math.pow(Math.max(1, limiteDaHorda(ctx) / n), ctx.balance.necromancia.perdaPorQuantidade);
  const adicional = poderBaseDoMorto(ctx, dono) * (divisao - 1);
  return { atributos: atributosDoInimigo(nivel, ctx.balance), fator, adicional };
}
