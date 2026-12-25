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
  const base = morto.hpMax * vidaDaFuncaoPct(ctx, morto, morto.invocacao.modo) / 100;
  const sab = Math.max(0, pontosUteis(dono.atributos.sabedoria, ctx.balance) - 10);
  morto.hpMax = Math.max(1, Math.round(base * (1 + Math.min(r.resistenciaSabMaxPct, sab * r.resistenciaPorSabPct) / 100)));
  morto.hp = morto.hpMax;
  const ataques = Math.round(noNivelDoNecromante(ctx.balance, r.ataquesPorInvocacao, morto.nivel));
  Object.assign(morto.invocacao, {
    expiraTick: morto.invocacao.extra ? morto.invocacao.expiraTick : Number.MAX_SAFE_INTEGER,
    ataquesRestantes: ataques,
    ataquesTotal: ataques,
    resistenciaRestante: morto.hpMax,
    resistenciaTotal: morto.hpMax,
  });
}

/** 25/12/2026 (D-247): a troca de função no painel leva junto a vida dela, na mesma proporção (não cura nem gasta). */
export function trocarFuncaoDoMorto(ctx: ContextoSimulacao, morto: Entidade, modo: FuncaoDoMorto): void {
  const inv = morto.invocacao;
  if (!inv || (inv.modo ?? 'front') === modo) return;
  const fator = vidaDaFuncaoPct(ctx, morto, modo) / vidaDaFuncaoPct(ctx, morto, inv.modo ?? 'front');
  inv.modo = modo;
  if (inv.resistenciaRestante === undefined || inv.resistenciaTotal === undefined) return;
  const ajustar = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.round(v * fator)));
  morto.hpMax = ajustar(morto.hpMax);
  morto.hp = Math.min(morto.hpMax, ajustar(morto.hp));
  inv.resistenciaRestante = ajustar(inv.resistenciaRestante);
  inv.resistenciaTotal = ajustar(inv.resistenciaTotal);
}

/** Só HP efetivamente retirado conta; escudo, imunidade e excesso letal não consomem reserva. */
export function retirarVida(alvo: Entidade, pedido: number): number {
  const defesa = alvo.invocacao;
  const dano = Math.max(0, Math.min(alvo.hp, pedido, defesa?.resistenciaRestante ?? Infinity));
  alvo.hp -= dano;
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
