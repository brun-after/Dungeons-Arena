// 18/10/2026: diferença de nível e desgaste permanente, independente por fase.
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Bolsa, Entidade } from '../entities/entidade';
import { ehObjeto } from '../core/validar';
import { curvaDeXp, xpBaseDoNivel, xpParaProximo } from './curva-xp';
import { nivelParaXp, temFadigaDeXp } from '../modos/regras';

/** Confere fichas cooperativas e migra o rascunho anterior sem apagar os valores registrados. */
export function lerHistoricoXp(v: unknown): NonNullable<Bolsa['xpPorFase']> {
  if (!ehObjeto(v)) return {};
  return Object.fromEntries(Object.entries(v).flatMap(([id, r]) => {
    if (!id || id.length > 200 || !ehObjeto(r)) return [];
    const acumulado = r.xpBaseAcumulado ?? r.xp;
    if (typeof acumulado !== 'number' || !Number.isFinite(acumulado) || acumulado < 0) return [];
    const h = r.meiaVidaXp;
    return [[id, { xpBaseAcumulado: acumulado, ...(typeof h === 'number' && Number.isFinite(h) && h > 0 ? { meiaVidaXp: h } : {}) }]];
  }));
}

/** Retornos do grupo/arena não podem substituir contadores por um retrato mais antigo. */
export function unirHistoricosXp(atual: unknown, recebido: unknown): NonNullable<Bolsa['xpPorFase']> {
  const a = lerHistoricoXp(atual), b = lerHistoricoXp(recebido);
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(id => {
    const anterior = a[id], novo = b[id];
    const h = anterior?.meiaVidaXp ?? novo?.meiaVidaXp;
    return [id, { xpBaseAcumulado: Math.max(anterior?.xpBaseAcumulado ?? 0, novo?.xpBaseAcumulado ?? 0), ...(h !== undefined ? { meiaVidaXp: h } : {}) }];
  }));
}

/**
 * O nível contra o qual o do jogador é medido. Fases mistas usam o menor nível configurado; fases só com spawner, o da
 * criatura. 23/12/2026 (D-235): sem a fadiga por fase (o Mundo), é sempre o da criatura abatida. O Mundo contínuo é uma
 * fase só, e o menor nível dela é 1: todo monstro contava como nível 1, e o XP caía a cada nível do jogador.
 */
export function nivelDeReferencia(ctx: ContextoSimulacao, morto: Entidade): number {
  return temFadigaDeXp(ctx.modo) && ctx.fase.inimigos.length ? Math.min(...ctx.fase.inimigos.map(e => e.nivel ?? 1)) : morto.nivel;
}

export function aplicaAntifarmDeFase(ctx: ContextoSimulacao, jogador: Entidade, morto: Entidade): boolean {
  return !!jogador.bolsa && ctx.modo.sobrevivencia.estudoAvanca && !morto.invocacao && morto.controlador === 'ia';
}

/**
 * 08/11/2026 (D-138): o XP do chefe da masmorra do Mundo para quem já a fez: metade a cada vez (até 1 XP). Os outros
 * abates ficam como estão. A diferença de nível é a de toda criatura (D-235, `xpDeCriatura`).
 */
export function xpDoChefeDaDungeon(ctx: ContextoSimulacao, jogador: Entidade, morto: Entidade, xp: number): number {
  const chefe = jogador.bolsa?.dungeonChefe;
  // O piso de 1 XP da repetição não pode aumentar uma recompensa já reduzida pela diferença de nível.
  if (!chefe || morto.arquetipo !== 'boss' || chefe.preset !== morto.preset || xp <= 1) return xp;
  return Math.max(1, Math.round(xp * ctx.balance.mundo.repeticaoDungeon.fatorPorVez ** chefe.vezes));
}

/** O XP de um abate, pela diferença de nível e pela fadiga da fase, até o teto por abate (D-235). */
export function xpDeCriatura(estado: EstadoJogo, ctx: ContextoSimulacao, jogador: Entidade, morto: Entidade, bruto: number): number {
  if (!aplicaAntifarmDeFase(ctx, jogador, morto) || !jogador.bolsa || bruto <= 0) return bruto;
  const teto = (xpBaseDoNivel(jogador.nivel, curvaDeXp(ctx)) * ctx.balance.xp.tetoPorAbatePct) / 100;
  return Math.min(teto, pelaDiferencaDeNivel(estado, ctx, jogador.nivel, jogador.bolsa, morto, bruto));
}

function pelaDiferencaDeNivel(estado: EstadoJogo, ctx: ContextoSimulacao, nivelDoJogador: number, bolsa: Bolsa, morto: Entidade, bruto: number): number {
  // D-235: a criatura acima do jogador rende mais a cada nível (antes, só o chefe da masmorra, D-138), sem alterar A.
  const acima = morto.nivel - nivelDoJogador;
  if (acima > 0) {
    const s = ctx.balance.xp.criaturasSuperiores;
    return bruto * (1 + Math.min(s.bonusMaxPct, acima * s.bonusPorNivelPct) / 100);
  }
  const nivel = nivelDeReferencia(ctx, morto);
  const d = nivelParaXp(ctx.modo, nivelDoJogador) - nivel;
  // Mesmo com desgaste anterior, inimigos do mesmo nível dão XP integral sem alterar A.
  if (d <= 0) return bruto;
  const r = ctx.balance.xp.criaturasInferiores;
  // No Mundo cada nível desconta a mesma porcentagem da base que um nível acima acrescenta.
  // A penalidade segue até o piso absoluto, sem o limite percentual do bônus.
  if (!temFadigaDeXp(ctx.modo)) {
    const restantePct = Math.max(0, 100 - d * ctx.balance.xp.criaturasSuperiores.bonusPorNivelPct);
    return Math.max(r.xpMinimoMundo, bruto * restantePct / 100);
  }
  const fatorNivel = 0.5 ** (d / r.niveisPorMeiaVida);
  const historico = bolsa.xpPorFase ??= {};
  let registro = Object.hasOwn(historico, estado.faseId) ? historico[estado.faseId] : undefined;
  if (!registro) {
    registro = { xpBaseAcumulado: 0 };
    Object.defineProperty(historico, estado.faseId, { value: registro, enumerable: true, writable: true, configurable: true });
  }
  // H nunca depende do nível futuro do jogador e não muda com reajustes da tabela após ser fixado.
  const h = registro.meiaVidaXp ??= xpParaProximo(nivel, curvaDeXp(ctx));
  const fatorFadiga = 0.5 ** (registro.xpBaseAcumulado / h);
  const ganho = Math.max(r.xpMinimo, bruto * fatorNivel * fatorFadiga);
  // A soma usa a cota ANTES das duas reduções, inclusive quando já se atingiu o piso de 1 XP.
  registro.xpBaseAcumulado = Math.min(Number.MAX_VALUE, registro.xpBaseAcumulado + bruto);
  return ganho;
}
