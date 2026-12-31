import { ticksDe } from '../core/tempo';
import type { EstadoRng } from '../core/rng';
import { atingirPlaca, imunePorPlacas } from '../entities/criaturas/placas-vida';
// 01/11/2026: reservas de combate, sem renovação por cura ou passagem do tempo.
import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { noNivelDoNecromante } from './crescimento-necromante';
import { pontosUteis } from '../progression/efeitos-atributo';

export type FuncaoDoMorto = 'front' | 'caster';

/** 25/12/2026 (D-247): a vida do morto pela função dele, em % da do corpo que o ergueu. O Front segura a luta. */
function vidaDaFuncaoPct(ctx: ContextoSimulacao, morto: Entidade, modo: FuncaoDoMorto): number {
  const r = ctx.balance.necromancia;
  return noNivelDoNecromante(ctx.balance, modo === 'front' ? r.vidaFrontPct : r.vidaCasterPct, morto.nivel);
}

function vidaDaFuncao(ctx: ContextoSimulacao, morto: Entidade, modo: FuncaoDoMorto, base: number) {
  const antiga = Math.max(1, Math.round(base * vidaDaFuncaoPct(ctx, morto, modo) / 100));
  return Math.max(1, Math.round(antiga * ctx.balance.necromancia[modo].vidaPct / 100));
}

export function limiteDaHorda(ctx: ContextoSimulacao): number {
  return ctx.modo.limites.invocacoesPorJogador + ctx.balance.necromancia.servosExtras;
}

export function prepararReservas(morto: Entidade, dono: Entidade, ctx: ContextoSimulacao, estado: EstadoJogo): void {
  if (!morto.invocacao || (dono.classeId ?? dono.bolsa?.classeId) !== 'necromante') return;
  // 25/12/2026 (D-247): metade Front, metade Caster. Quem nasce entra na função com menos mortos (no empate, Front).
  // Decide uma única vez, depois de confirmar o nascimento. A comitiva leva a escolha entre salas.
  const de = (modo: FuncaoDoMorto) => estado.entidades.filter(e => e !== morto && e.hp > 0 && e.invocacao?.donoId === dono.id && e.invocacao.modo === modo).length;
  morto.invocacao.modo = de('front') <= de('caster') ? 'front' : 'caster';
  const r = ctx.balance.necromancia;
  const sab = Math.max(0, pontosUteis(dono.atributos.sabedoria, ctx.balance) - 10);
  const base = morto.hpMax * (1 + Math.min(r.resistenciaSabMaxPct, sab * r.resistenciaPorSabPct) / 100);
  morto.hpMax = vidaDaFuncao(ctx, morto, morto.invocacao.modo, base);
  morto.hp = morto.hpMax;
  const ataques = Math.round(noNivelDoNecromante(ctx.balance, r.ataquesPorInvocacao, morto.nivel));
  Object.assign(morto.invocacao, {
    expiraTick: morto.invocacao.extra ? morto.invocacao.expiraTick : Number.MAX_SAFE_INTEGER,
    vidaBaseHorda: base,
    ataquesRestantes: ataques,
    ataquesTotal: ataques,
    resistenciaRestante: morto.hpMax,
    resistenciaTotal: morto.hpMax,
  });
}

const pontos = (fracao: number, total: number) => fracao <= 0 ? 0 : Math.max(1, Math.round(fracao * total));

function fracaoAtual(valor: number, total: number, antes?: number) {
  return antes !== undefined && pontos(antes, total) === valor ? antes : Math.min(1, valor / Math.max(1, total));
}

/** Mantém a proporção de vida e de reserva separadamente. Cura não devolve a reserva nem os ataques. */
export function trocarFuncaoDoMorto(ctx: ContextoSimulacao, morto: Entidade, modo: FuncaoDoMorto): void {
  const inv = morto.invocacao;
  if (!inv || (inv.modo === modo && inv.vidaBaseHorda !== undefined)) return;
  if (inv.resistenciaRestante !== undefined && inv.resistenciaTotal !== undefined) {
    // Em partidas anteriores a reserva total já incluía a curva do nível e a Sabedoria.
    inv.vidaBaseHorda ??= inv.resistenciaTotal * 100 / vidaDaFuncaoPct(ctx, morto, inv.modo ?? 'front');
    const total = vidaDaFuncao(ctx, morto, modo, inv.vidaBaseHorda);
    inv.fracaoVidaTroca = fracaoAtual(morto.hp, morto.hpMax, inv.fracaoVidaTroca);
    inv.fracaoReservaTroca = fracaoAtual(inv.resistenciaRestante, inv.resistenciaTotal, inv.fracaoReservaTroca);
    morto.hpMax = inv.resistenciaTotal = total;
    morto.hp = pontos(inv.fracaoVidaTroca, total);
    inv.resistenciaRestante = pontos(inv.fracaoReservaTroca, total);
  }
  inv.modo = modo;
}

/** Retorna o dano efetivo uma vez, mesmo se o golpe afetou a placa e o corpo. */
export function retirarVida(alvo: Entidade, pedido: number, tick = 0, rng?: EstadoRng, perfura = false, deServoNecromante = false): number {
  if (pedido <= 0 || alvo.hp <= 0 || imunePorPlacas(alvo, tick)) return 0;
  const placa = atingirPlaca(alvo, pedido, tick, rng, deServoNecromante);
  if (placa !== null && !perfura) return placa;
  const defesa = alvo.invocacao;
  const dano = Math.min(alvo.hp, pedido, defesa?.resistenciaRestante ?? Infinity);
  alvo.hp -= dano;
  const c = alvo.criatura;
  if (dano > 0 && (c?.vinculo === 'torre' || c?.vinculo === 'pilar')) {
    c.reparoEm = tick + ticksDe(1250);
    c.danoParaReparo = (c.danoParaReparo ?? 0) + dano;
  }
  if (defesa?.resistenciaRestante !== undefined) {
    defesa.resistenciaRestante = Math.max(0, defesa.resistenciaRestante - dano);
    if (defesa.resistenciaRestante === 0) alvo.hp = 0;
  }
  return dano;
}

/** Uma ação lançada custa um ataque, mesmo se errar; área e múltiplos projéteis não multiplicam o custo. */
export function consumirAtaque(morto: Entidade, acaoId: number): boolean {
  const inv = morto.invocacao;
  if (inv?.ataquesRestantes === undefined) return true;
  if (inv.ultimoAtaqueId === acaoId) return true;
  if (inv.ataquesRestantes <= 0) return false;
  inv.ultimoAtaqueId = acaoId;
  inv.ataquesRestantes--;
  return true;
}
