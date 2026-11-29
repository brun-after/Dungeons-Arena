// Marco 49 (21/11/2026, D-194): o lançamento pela entrega. `lancar` (acao.ts) chama aqui quando a skill tem
// `entrega`: o canal começa (rajada, feixe); o sentido de volta fere o alvo e traz vida; a invocação lança do servo; a
// área que não viaja cai na hora (e deixa o chão e a erupção); o resto vira projéteis em rota (a trajetória, as
// origens, a salva, o par, os grãos), cada um com a sua parte do golpe. Puro e determinístico.

import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { novoId, type EstadoJogo, type Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { celulaOcupada, chebyshev } from '../geometria';
import { aplicarImpacto, type Impacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { impactoEmArea } from '../impacto-area';
import { iniciarCanal } from './canal';
import { deixarNoChao } from './no-alvo';
import { marcarPortadores, portaContato } from './portador';

export { chegaDepois } from './portador';
import { criarProjetil, fatorDaEntrega, ligarPares, planejarTiros, rotaDe } from './projetil';
import { direcaoEm } from './rota';
import { areaVoa } from './tipos';

/** O servo de quem lança mais perto do destino (a origem do sentido da invocação). */
function servoDe(estado: EstadoJogo, ator: Entidade, destino: Celula): Entidade | undefined {
  return estado.entidades
    .filter((e) => vivo(e) && e.invocacao?.donoId === ator.id)
    .sort((a, b) => chebyshev(celulaOcupada(a), destino) - chebyshev(celulaOcupada(b), destino) || (a.id < b.id ? -1 : 1))[0];
}

/** O retorno: sai de (x, y) e vai a quem lançou, sem ferir; ao chegar entrega a vida ou o escudo. */
function retorno(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, acaoId: number, de: { x: number; y: number }, traz: NonNullable<Projetil['traz']>, saida: EventoSimulacao[]): void {
  const r = ctx.balance.entrega;
  const id = novoId(estado);
  // Marco 58 (D-212): a volta faz o caminho da forma (a mente sai do alvo em espiral); a órbita e o par voltam retos.
  const t = hab.entrega?.trajetoria;
  const tipo = t === 'espiral' || t === 'caotica' || t === 'parabola' ? t : 'reta';
  const rota = rotaDe({ de, para: celulaOcupada(ator), tipo, lado: 1, desvio: 0, mult: 1, saiEmMs: 0 }, r, id);
  const d = direcaoEm(rota, 0);
  const p: Projetil = {
    id, acaoId, donoId: ator.id, equipeDono: ator.equipe, habilidadeId: hab.id, chave: hab.chave,
    x: rota.ox, y: rota.oy, dirX: d.x, dirY: d.y, restante: rota.comp, velocidade: r.volta.velocidade,
    bonusAtributo: 0, carisma: 0, multRolagem: 1, potencia: 1, multDano: 0, multCura: 1, atravessa: true, atingidos: [],
    rota, t: 0, traz,
  };
  estado.projeteis.push(p);
  saida.push({ t: 'projetilLancado', tick: estado.tick, projetilId: p.id, acaoId, donoId: ator.id, habilidadeId: hab.id, chave: hab.chave });
}

/** Alvo para usuário: a magia nasce no alvo (fere com a parte do golpe) e volta trazendo parte do dano como vida. */
function golpeDeVolta(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, base: Omit<Impacto, 'indice'>, alvo: Entidade, saida: EventoSimulacao[]): void {
  const e = hab.entrega;
  if (!e) return;
  const r = ctx.balance.entrega;
  const fonte = { ...base.fonte, multDano: base.fonte.multDano * fatorDaEntrega(e, r) };
  const antes = alvo.hp;
  aplicarImpacto(estado, ctx, alvo, { ...base, fonte, indice: 0 }, saida);
  const dano = Math.max(0, antes - alvo.hp);
  const c = celulaOcupada(alvo);
  deixarNoChao(estado, ctx, hab, c, ator, base.acaoId, fonte, saida);
  retorno(estado, ctx, ator, hab, base.acaoId, { x: alvo.x, y: alvo.y }, { tipo: 'vida', valor: Math.round((dano * r.volta.trazPct) / 100) }, saida);
}

/** A área que não viaja: cai agora, com a parte do golpe, e deixa o chão e a erupção no ponto. */
function areaNaHora(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, base: Omit<Impacto, 'indice'>, partida: Celula, mira: Celula, saida: EventoSimulacao[]): void {
  const e = hab.entrega;
  if (!e) return;
  const fonte = { ...base.fonte, multDano: base.fonte.multDano * fatorDaEntrega(e, ctx.balance.entrega) };
  impactoEmArea(estado, ctx, ator, hab, { ...base, fonte }, partida, mira, saida);
  deixarNoChao(estado, ctx, hab, mira, ator, base.acaoId, fonte, saida);
}

/**
 * Lança pela entrega da skill; devolve false se não há entrega (o lançamento comum segue). A fusão com várias emissões
 * (29/11/2026) lança cada uma com a forma inteira dela e a sua fatia do golpe (o dano total é o mesmo).
 */
export function lancarEntrega(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, base: Omit<Impacto, 'indice'>, partida: Celula, alvo: Entidade | null, mira: Celula, saida: EventoSimulacao[]): boolean {
  if (!hab.entrega) return false;
  const todas = [hab.entrega, ...(hab.emissoes ?? [])];
  if (todas.length === 1) return lancarUma(estado, ctx, ator, hab, base, partida, alvo, mira, saida, false);
  const n = todas.length;
  const fonte = { ...base.fonte, multDano: base.fonte.multDano / n, multCura: base.fonte.multCura / n };
  todas.forEach((entrega) => lancarUma(estado, ctx, ator, { ...hab, entrega }, { ...base, fonte }, partida, alvo, mira, saida, true));
  return true;
}

function lancarUma(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, base: Omit<Impacto, 'indice'>, partida: Celula, alvo: Entidade | null, mira: Celula, saida: EventoSimulacao[], varias: boolean): boolean {
  const e = hab.entrega;
  if (!e) return false;
  const r = ctx.balance.entrega;
  const comAlvo = alvo && alvo !== ator && vivo(alvo) ? alvo : null;
  // Marco 58 (D-212): o contato sem alvo (mirado numa célula) segue o caminho de sempre (quebra o que houver nela).
  if (portaContato(hab) && !comAlvo) return false;
  if (e.cadencia === 'rajada' || e.cadencia === 'feixe') {
    // Um canal por vez: o da primeira emissão que canaliza.
    if (!varias || !ator.canal) iniciarCanal(estado, ator, hab, base.fonte, base.acaoId, alvo, mira);
    return true;
  }
  const destino = comAlvo ? celulaOcupada(comAlvo) : mira;
  if (e.sentido === 'volta' && comAlvo) {
    golpeDeVolta(estado, ctx, ator, hab, base, comAlvo, saida);
    return true;
  }
  let de = partida;
  if (e.sentido === 'invocacao_alvo' || e.sentido === 'invocacao_usuario') {
    const servo = servoDe(estado, ator, destino);
    if (servo) {
      de = celulaOcupada(servo);
      if (e.sentido === 'invocacao_usuario') retorno(estado, ctx, ator, hab, base.acaoId, { x: servo.x, y: servo.y }, { tipo: 'escudo', valor: Math.round((ator.hpMax * r.invocacao.escudoPctVida) / 100) }, saida);
    }
  }
  // A área da mão em reta cai na hora; a que voa (outra trajetória, o céu, o círculo, o chão) chega por um projétil.
  if (hab.politicaImpacto === 'area' && !areaVoa(e)) {
    areaNaHora(estado, ctx, ator, hab, base, de, mira, saida);
    return true;
  }
  const plano = planejarTiros(e, r, de, hab.politicaImpacto === 'area' ? mira : destino, base.acaoId, hab.politicaImpacto === 'area' ? hab.raioArea : 0);
  const criados = plano.map((t) => criarProjetil(estado, ctx, ator, hab, base.acaoId, base.fonte, t, saida, varias ? e : undefined));
  ligarPares(criados, plano);
  marcarPortadores(criados, hab, comAlvo);
  return true;
}
