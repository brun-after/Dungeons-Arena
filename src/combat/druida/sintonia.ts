// A sintonia do Aventureiro (marco 24, 24/10/2026, D-095): a família das gerais de tecla muda o que ele faz; as
// vertentes somam as suas. Cada função é o ponto de entrada de um tipo do vocabulário (progression/sintonia-efeitos.ts);
// os números vêm de data/sintonia.json. Marco 61 (12/12/2026, D-223): o falcão saiu; o que era dele vale para o Druida
// em forma (a "fera" é a forma em que ele está). Em `habilidadeAplica`, `forma` é a entrada de qualquer forma e `fera`,
// todo golpe de animal (os do básico em forma e as peças da quimera).

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { efeitoDeSintonia, efeitosDeSintonia, somaDeSintonia } from '../../progression/sintonia';
import type { EfeitoSintonia } from '../../progression/sintonia-efeitos';
import { definicaoDe } from '../compilar-habilidade';
import type { FonteDeDano } from '../dano';
import { aplicarEfeito, REGISTRO_EFEITOS, type OrigemDoEfeito } from '../efeitos';
import { causarDano } from '../efeitos-fluxo';
import { celulaOcupada, chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { emForma, ehGolpeDeForma } from './formas';
import { construirEfeito, type EfeitoCanonico } from '../registro-efeitos';

const origemDe = (e: Entidade): OrigemDoEfeito => ({ id: e.id, x: e.x, y: e.y });
const ehDruida = (e: Entidade): boolean => (e.bolsa?.classeId ?? e.classeId ?? '') === 'aventureiro' && !e.invocacao;
/** Em forma (a fera golpeia, protege e absorve só com ele transformado). */
const naFera = (e: Entidade): boolean => ehDruida(e) && emForma(e);

/** A entrada de `habilidadeAplica` vale para esta skill? `forma`: a entrada de uma forma; `fera`: um golpe de animal. */
function casaSkill(ctx: ContextoSimulacao, alvo: string | null | undefined, hab: Habilidade): boolean {
  if (alvo === 'forma') return hab.tags.includes('forma');
  if (alvo === 'fera') return ehGolpeDeForma(ctx, hab.id);
  return alvo === hab.id;
}

/** A entrada vale para esta habilidade? Por família da geral, por id, ou `magico` (toda geral mágica). */
function valeParaHabilidade(ctx: ContextoSimulacao, ef: EfeitoSintonia, hab: Habilidade): boolean {
  const familia = definicaoDe(ctx, hab.id)?.familiaGeral;
  if (ef.familia) return familia === ef.familia;
  if (ef.habilidade === 'magico') return !!familia && hab.tipoAtaque === 'magico';
  return ef.habilidade === hab.id;
}

/** Uma vez a cada `ms` por entrada (0 = sem espera); marca em `sintoniaVistos`. */
function pronta(e: Entidade, chave: string, ms: number, tick: number): boolean {
  if (ms <= 0) return true;
  const vistos = e.sintoniaVistos ??= {};
  if (tick - (vistos[chave] ?? -Infinity) < ticksDe(ms)) return false;
  vistos[chave] = tick;
  return true;
}

/**
 * O acerto do Druida: técnica, arcana e as vertentes (em forma, a fera golpeia junto, com parte do dano); fogo, veneno,
 * terra e psíquico (as entradas e os golpes de fera aplicam estados, também em volta).
 */
export function aoAcertarDoDruida(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, alvo: Entidade, hab: Habilidade, dano: number, saida: EventoSimulacao[]): void {
  if (!ehDruida(dono)) return;
  const tick = estado.tick;
  if (dono !== alvo && podeFerir(dono, alvo, ctx.modo)) {
    if (dano > 0 && naFera(dono)) efeitosDeSintonia(ctx, dono, 'feraGolpeiaComGeral', tick).forEach((ef, i) => {
      if (!valeParaHabilidade(ctx, ef, hab) || !pronta(dono, `falcao:${i}`, ef.ms, tick)) return;
      const extra = Math.round(dano * ef.pct / 100);
      if (extra > 0) causarDano(estado, ctx, alvo, extra, dono.id, 'armadilha', saida);
      if (ef.efeito) aplicarEfeito(estado, ctx, alvo, ef.efeito, origemDe(dono), null, saida);
    });
    for (const ef of efeitosDeSintonia(ctx, dono, 'habilidadeAplica', tick)) {
      if (!ef.efeito || !casaSkill(ctx, ef.habilidade, hab)) continue;
      const centro = celulaOcupada(alvo);
      for (const e of estado.entidades) {
        if (e !== alvo && (ef.raio <= 0 || !vivo(e) || !podeFerir(dono, e, ctx.modo) || chebyshev(centro, celulaOcupada(e)) > ef.raio)) continue;
        aplicarEfeito(estado, ctx, e, ef.efeito, origemDe(dono), { x: e.x, y: e.y }, saida);
      }
    }
  }
}

/** Sagrado: a cura das garras (ao bater e ao trocar de forma) também cura os aliados perto. */
export function curaDasGarrasEmVolta(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, cura: number, saida: EventoSimulacao[]): void {
  if (cura <= 0 || !ehDruida(dono)) return;
  for (const ef of efeitosDeSintonia(ctx, dono, 'habilidadeCuraAliados', estado.tick)) {
    if (ef.habilidade !== 'garras') continue;
    const valor = Math.round(cura * ef.pct / 100);
    if (valor <= 0) continue;
    for (const e of estado.entidades) {
      if (e === dono || !vivo(e) || e.invocacao || !podeAjudar(dono, e, ctx.modo) || chebyshev(celulaOcupada(e), celulaOcupada(dono)) > ef.raio) continue;
      aplicarEfeito(estado, ctx, e, construirEfeito('cura', { valor }), origemDe(dono), null, saida);
    }
  }
}

/** Sombra: o primeiro golpe de fera depois de um tempo sem golpear é crítico (d20 mínimo). */
export function criticoDaFera(ctx: ContextoSimulacao, atacante: Entidade | undefined, hab: Habilidade, fonte: FonteDeDano, tick: number): FonteDeDano {
  if (!atacante || !ehDruida(atacante) || !ehGolpeDeForma(ctx, hab.id) || hab.formulaDano === null) return fonte;
  const ef = efeitoDeSintonia(ctx, atacante, 'feraCritico', tick);
  if (!ef) return fonte;
  const vistos = atacante.sintoniaVistos ??= {};
  const ultimo = vistos['fera:golpe'] ?? -Infinity;
  vistos['fera:golpe'] = tick;
  return tick - ultimo >= ticksDe(ef.ms) ? { ...fonte, d20Minimo: Math.max(fonte.d20Minimo ?? 0, ef.valor) } : fonte;
}

/** Suporte: em forma, os escudos que o Druida recebe rendem mais (o couro da fera soma). */
export function escudoNaFera(ctx: ContextoSimulacao, alvo: Entidade, ef: EfeitoCanonico, tick: number): EfeitoCanonico {
  if (!naFera(alvo) || !REGISTRO_EFEITOS[ef.tipo].escudo) return ef;
  const pct = somaDeSintonia(ctx, alvo, 'escudoNaFera', 'pct', tick);
  return pct > 0 ? { ...ef, valor: Math.round(ef.valor * (1 + pct / 100)) } : ef;
}

/** Guardião do bosque: em forma, a fera absorve um golpe a cada `ms` (devolve se absorveu). */
export function feraGuardiaAbsorve(ctx: ContextoSimulacao, alvo: Entidade, atacante: Entidade | undefined, hab: Habilidade, tick: number): boolean {
  if (!atacante || atacante === alvo || hab.formulaDano === null || !naFera(alvo) || !podeFerir(atacante, alvo, ctx.modo)) return false;
  const ef = efeitoDeSintonia(ctx, alvo, 'feraGuardia', tick);
  return !!ef && pronta(alvo, 'guardiao', ef.ms, tick);
}
