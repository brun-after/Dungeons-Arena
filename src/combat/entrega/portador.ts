// Marco 58 (29/11/2026, D-212): o portador. A forma de lançamento passa a valer também nas skills de contato (a
// maldição, a prisão, o dreno, a cura, a marca) e nas que deixam algo numa célula (o campo, a armadilha, a invocação).
// No contato, o efeito viaja pela forma e só se aplica no alvo escolhido, hostil ou aliado; se ele sai do caminho, o
// efeito se perde. Na célula, o que a skill soltava no lançamento (o campo, a armadilha, a invocação) sai quando o
// primeiro portador chega. Puro e determinístico.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { aplicarEfeito, REGISTRO_EFEITOS } from '../efeitos';
import { celulaOcupada, chebyshev } from '../geometria';
import { aplicarImpacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { fonteDoProjetil } from '../projeteis-variacoes';
import type { EfeitoCanonico } from '../registro-efeitos';
import { areaVoa } from './tipos';

/** O raio em que o portador alcança o alvo dele (a célula do alvo, com folga para quem anda). */
const RAIO_DO_PORTADOR = 0.75;

/** O gatilho é o único ataque. Uma Chuva de flechas que também arme
 * uma armadilha mantém a dispersão e o dano das próprias flechas. */
export function apenasArmaArmadilha(hab: Habilidade): boolean {
  return hab.politicaAlvo === 'celula' && hab.formulaDano === null && hab.efeitos.some(f => f.tipo === 'armadilha');
}

/** A skill de contato com forma: o efeito vai num portador até o alvo. */
export const portaContato = (hab: Habilidade): boolean => !!hab.entrega && hab.politicaImpacto === 'contato';

/** O que a skill solta no lançamento espera a forma chegar (o "próprio" com célula, a área que voa). */
export function adiaLancamento(hab: Habilidade): boolean {
  const e = hab.entrega;
  if (!e || e.cadencia === 'rajada' || e.cadencia === 'feixe') return false;
  return hab.politicaImpacto === 'proprio' || (hab.politicaImpacto === 'area' && areaVoa(e));
}

/** Este efeito de lançamento sai na chegada da forma (não a fase, nem o que move quem conjura). */
export function chegaDepois(hab: Habilidade, ef: EfeitoCanonico): boolean {
  const reg = REGISTRO_EFEITOS[ef.tipo];
  const terrenoNaMira = hab.politicaImpacto === 'proprio' && hab.politicaAlvo === 'celula' &&
    (ef.tipo === 'campo_veneno' || ef.tipo === 'campo_cura' || ef.tipo === 'muralha_pedra');
  return adiaLancamento(hab) && (reg.aoLancar || terrenoNaMira) && reg.fluxo !== 'fase' && ef.em !== 'conjurador' && !reg.deslocaConjurador;
}

/** Marca os projéteis da forma como portadores: o do contato leva o alvo; o da célula, a chegada. */
export function marcarPortadores(criados: readonly Projetil[], hab: Habilidade, alvo: Entidade | null): void {
  if (portaContato(hab) && alvo) {
    for (const p of criados) p.portaAlvoId = alvo.id;
    return;
  }
  if (!adiaLancamento(hab)) return;
  criados.forEach((p, i) => {
    // Na skill de "próprio", só o primeiro solta; os outros (os grãos, a salva) são o desenho da chegada.
    if (hab.politicaImpacto === 'proprio') {
      p.chegada = i === 0 ? 'efeitos' : 'visual';
      if (i > 0) p.multDano = 0;
    } else if (i === 0) p.chegada = 'efeitos';
  });
}

/** O alvo que o portador do contato alcança agora (só o dele), ou null. */
export function alvoDoPortador(estado: EstadoJogo, p: Projetil, toque: number): Entidade | null {
  if (!p.portaAlvoId || p.atingidos.includes(p.portaAlvoId)) return null;
  const alvo = buscarEntidade(estado, p.portaAlvoId);
  if (!alvo || !vivo(alvo)) return null;
  return Math.hypot(alvo.x - p.x, alvo.y - p.y) <= Math.max(RAIO_DO_PORTADOR, toque) ? alvo : null;
}

/**
 * O fim da rota do portador. A chegada da célula solta o que a skill soltava no lançamento; o contato que cai do céu
 * ou sobe do chão acerta o alvo se ele ainda está no ponto. Devolve true quando o portador já resolveu a chegada.
 */
export function chegarPortador(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, hab: Habilidade, saida: EventoSimulacao[]): boolean {
  if (!p.rota || (!p.portaAlvoId && !p.chegada)) return false;
  const destino = { x: Math.round(p.rota.dx), y: Math.round(p.rota.dy) };
  const dono = buscarEntidade(estado, p.donoId);
  if (p.chegada === 'efeitos' && dono && vivo(dono)) {
    for (const ef of hab.efeitos) {
      if (chegaDepois(hab, ef)) aplicarEfeito(estado, ctx, dono, ef, { ...(REGISTRO_EFEITOS[ef.tipo].fluxo === 'invocar' && { invocadora: hab }), habilidadeId: hab.id, acaoId: p.acaoId, id: dono.id, x: dono.x, y: dono.y }, destino, saida);
    }
  }
  if (!p.portaAlvoId) return hab.politicaImpacto !== 'area';
  const alvo = buscarEntidade(estado, p.portaAlvoId);
  const vemDeCima = p.rota.tipo === 'queda' || p.rota.tipo === 'coluna';
  if (vemDeCima && alvo && vivo(alvo) && !p.atingidos.includes(alvo.id) && chebyshev(destino, celulaOcupada(alvo)) <= 1) {
    aplicarImpacto(estado, ctx, alvo, { acaoId: p.acaoId, fonte: fonteDoProjetil(estado, p), hab, indice: 0 }, saida);
    p.atingidos.push(alvo.id);
  }
  return true;
}
