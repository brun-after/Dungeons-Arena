// Marco 63 (23/12/2026, D-239): a máquina sem ninguém dentro. O Núcleo assume o lugar do piloto: ela segue o Artífice,
// escolhe o alvo do jeito dela (`ia` em data/artifice.json), usa o básico, os dois golpes e os três saltos. Chamada de
// volta, larga a luta e vem aos saltos. Pensa a cada `buscaMs`; entre um pensamento e outro só anda. Puro.

import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar } from '../../modos/relacao';
import { pararMovimento, planejarCaminho } from '../../world/movimento';
import { alcanceDe, iniciarAcao, recargaRestante } from '../acao';
import { ataqueAutomaticoPausado } from '../pausa-automatica';
import { acaoBloqueada, movimentoBloqueado } from '../efeitos';
import { celulaOcupada, chebyshev } from '../geometria';
import { habilidadeDoAtor } from '../perfil';
import type { DefinicaoObra } from './dados';
import { obraDe, regrasDe, type EstadoMaquina } from './estado';
import { aoIniciarGolpeDaMaquina, saltar } from './maquina';
import { alvosPerto } from './golpes';
import { sucataMaisPerto } from './sucata';

const dist = (a: { px: number; py: number }, b: { px: number; py: number }): number => Math.hypot(a.px - b.px, a.py - b.py);

function rumoPara(e: Entidade, c: Celula): { dx: number; dy: number } {
  const n = Math.hypot(c.x - e.px, c.y - e.py) || 1;
  return { dx: (c.x - e.px) / n, dy: (c.y - e.py) / n };
}

/** Quantos dos `alvos` estão a até `raio` de `e`. */
const emVolta = (alvos: readonly Entidade[], e: { px: number; py: number }, raio: number): number => alvos.reduce((n, a) => n + (dist(a, e) <= raio ? 1 : 0), 0);

/** O alvo da vez, pelo que a obra procura. `alvos` já vem do mais perto para o mais longe. */
function escolher(obra: DefinicaoObra, alvos: readonly Entidade[], corpo: Entidade, dono: Entidade | undefined): Entidade | undefined {
  const [perto] = alvos;
  switch (obra.ia.alvo) {
    case 'conjurando': return alvos.find((a) => a.acao) ?? perto;
    case 'do_dono': return alvos.find((a) => a.id === dono?.alvoSelecionado) ?? perto;
    case 'perto_do_dono': return dono ? [...alvos].sort((a, b) => dist(a, dono) - dist(b, dono) || (a.id < b.id ? -1 : 1))[0] : perto;
    case 'menor_vida': return [...alvos].sort((a, b) => a.hp - b.hp || (a.id < b.id ? -1 : 1))[0];
    case 'grupo': return [...alvos].sort((a, b) => emVolta(alvos, b, 2) - emVolta(alvos, a, 2) || dist(a, corpo) - dist(b, corpo) || (a.id < b.id ? -1 : 1))[0];
    default: return perto;
  }
}

/** Onde ela quer ficar: ao lado do Artífice, entre ele e o inimigo, ou à distância de luta da obra. */
function lugarDeLuta(estado: EstadoJogo, corpo: Entidade, dono: Entidade | undefined, obra: DefinicaoObra, alvo: Entidade | undefined): Celula | null {
  if (obra.ia.buscaDestrocos && !alvo) {
    const sucata = sucataMaisPerto(estado, corpo, 6);
    if (sucata) return sucata;
  }
  if (!alvo) return dono && dist(corpo, dono) > 2.4 ? { x: dono.px, y: dono.py } : null;
  if (obra.ia.guarda && dono) {
    const r = rumoPara(dono, { x: alvo.px, y: alvo.py });
    const longe = Math.min(1.6, dist(dono, alvo) / 2);
    const posto = { x: dono.px + r.dx * longe, y: dono.py + r.dy * longe };
    return Math.hypot(posto.x - corpo.px, posto.y - corpo.py) > 0.7 ? posto : null;
  }
  const d = dist(corpo, alvo);
  if (d <= obra.ia.distancia + 0.4) return null;
  const r = rumoPara(alvo, { x: corpo.px, y: corpo.py });
  return { x: alvo.px + r.dx * obra.ia.distancia, y: alvo.py + r.dy * obra.ia.distancia };
}

function tentar(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, golpe: string, alvo: Entidade | undefined, saida: EventoSimulacao[]): boolean {
  const hab = habilidadeDoAtor(ctx, corpo, golpe, estado.tick);
  if (!hab || recargaRestante(estado, corpo.id, golpe) > 0 || acaoBloqueada(corpo, estado.tick, hab.tipoAtaque)) return false;
  const emSi = hab.politicaAlvo === 'proprio' || hab.politicaAlvo === 'aliados';
  if (!emSi) {
    if (!alvo) return false;
    const alcance = hab.tipoArea === 'ao_redor' ? hab.raioArea : Math.max(alcanceDe(ctx, corpo, hab, estado.tick), hab.tipoArea === 'cone' ? hab.raioArea : 0);
    if (chebyshev(celulaOcupada(corpo), celulaOcupada(alvo)) > alcance) return false;
  }
  if (!iniciarAcao(estado, ctx, corpo, golpe, emSi ? undefined : hab.politicaAlvo === 'celula' && alvo ? celulaOcupada(alvo) : alvo?.id, [], false, undefined, undefined, false)) return false;
  if (corpo.acao) saida.push({ t: 'acaoIniciada', tick: estado.tick, atorId: corpo.id, ...corpo.acao, custoMana: 0, custoVida: 0 });
  aoIniciarGolpeDaMaquina(estado, ctx, corpo, golpe);
  return true;
}

function golpear(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, m: EstadoMaquina, obra: DefinicaoObra, alvos: readonly Entidade[], alvo: Entidade | undefined, saida: EventoSimulacao[]): void {
  if (corpo.acao) return;
  const { ia } = obra;
  const ferido = (): boolean => vizinhosDe(estado, corpo.x, corpo.y, 4).some((e) => vivo(e) && !e.invocacao?.tecno && podeAjudar(corpo, e, ctx.modo) && e.hp * 100 < e.hpMax * 75);
  const cheio = !ia.primeiroCheio || (corpo.tecno?.cargas?.[ia.primeiroCheio] ?? 0) >= 6 || ferido();
  const podeSegundo = ia.segundoFerido ? ferido() : !!alvo && (ia.segundoCom === undefined || emVolta(alvos, corpo, 3) >= ia.segundoCom || emVolta(alvos, alvo, 2) >= ia.segundoCom);
  if (estado.tick >= m.prontos[1] && podeSegundo && tentar(estado, ctx, corpo, obra.golpes[1], alvo, saida)) return;
  if (estado.tick >= m.prontos[0] && alvo && cheio && tentar(estado, ctx, corpo, obra.golpes[0], alvo, saida)) return;
  const basico = obra.basico[0];
  if (basico && alvo) tentar(estado, ctx, corpo, basico, alvo, saida);
}

/** Os saltos da vazia: abre espaço quando cercada, chega num pulo e foge do corpo a corpo quando atira de longe. */
function saltarSozinha(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, obra: DefinicaoObra, alvos: readonly Entidade[], alvo: Entidade | undefined, saida: EventoSimulacao[]): boolean {
  if (corpo.acao || !alvo) return false;
  const d = dist(corpo, alvo);
  const para = rumoPara(corpo, { x: alvo.px, y: alvo.py });
  if (emVolta(alvos, corpo, 2) >= 3 && saltar(estado, ctx, corpo, 2, para, saida)) return true;
  if (obra.ia.distancia >= 4 && d < 1.8 && saltar(estado, ctx, corpo, 1, { dx: -para.dx, dy: -para.dy }, saida)) return true;
  return !obra.ia.guarda && obra.ia.distancia < 4 && d > obra.ia.distancia + 4 && d < 8 && saltar(estado, ctx, corpo, 0, para, saida);
}

/** Um pensamento da máquina vazia. */
export function comandarMaquina(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, m: EstadoMaquina, dono: Entidade | undefined, saida: EventoSimulacao[]): void {
  const obra = obraDe(ctx, m);
  const r = regrasDe(ctx).maquina;
  if (!obra || (m.salto && m.salto.ateTick > estado.tick)) return;
  if (m.reservada && dono) {
    // Chamada: vem aos saltos, sem esperar a recarga; perto, anda.
    if (corpo.acao) return;
    if (dist(corpo, dono) > 3 && saltar(estado, ctx, corpo, 0, rumoPara(corpo, { x: dono.px, y: dono.py }), saida, true)) return;
    if (!movimentoBloqueado(corpo, estado.tick)) planejarCaminho(corpo, { x: dono.px, y: dono.py }, ctx, estado.tick, []);
    return;
  }
  if ((estado.tick - m.desdeTick) % Math.max(1, ticksDe(r.buscaMs)) !== 0) return;
  const longe = !!dono && vivo(dono) && dist(corpo, dono) > r.raioSeguir;
  const alvos = longe || ataqueAutomaticoPausado(estado, ctx, corpo, dono) ? [] : alvosPerto(estado, ctx, corpo, r.raioBusca);
  const alvo = escolher(obra, alvos, corpo, dono);
  golpear(estado, ctx, corpo, m, obra, alvos, alvo, saida);
  if (saltarSozinha(estado, ctx, corpo, obra, alvos, alvo, saida)) return;
  if (longe && !corpo.acao && saltar(estado, ctx, corpo, 0, rumoPara(corpo, { x: dono.px, y: dono.py }), saida)) return;
  if (movimentoBloqueado(corpo, estado.tick)) return;
  const destino = lugarDeLuta(estado, corpo, dono && vivo(dono) ? dono : undefined, obra, alvo);
  if (destino) planejarCaminho(corpo, destino, ctx, estado.tick, []);
  else pararMovimento(corpo);
}
