import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { montadoNoDruida, posicionar, vivo, type Entidade } from '../entities/entidade';
import { podeFerir, relacao } from '../modos/relacao';
import { seloImpedePasso } from '../mundo/selos';
import { linhaLivre } from '../world/corpo';
import { celulaDeParada, pararMovimento } from '../world/movimento';
import { desnivel, passaDesnivel } from '../world/relevo';
import { comecarDeslize } from './deslize';
import { movimentoBloqueado } from './efeitos';
import { chebyshev } from './geometria';
import { tiroLivre } from './linha-de-tiro';
import { semVisao } from './mente';
import { movimentoAtivo } from './movimento-classe';

export const ENVOLVER_POSTO_MS = 400;
const POSTO = 'posto_dos_mortos';

/** Apenas os servos da passiva, inclusive no modo Caster. */
export function servoDoPosto(s: Entidade, dono: Entidade): boolean {
  return s.invocacao?.donoId === dono.id && (s.invocacao.necromancia === 'servo' || (!!s.invocacao.copiaPostoDe && !!s.invocacao.posto)) && vivo(s);
}

/** Mesma decisão para o botão e a simulação, sem sortear o servo ao consultar o HUD. */
export function acaoDoPosto(estado: EstadoJogo, dono: Entidade, maxPostos: number): 'deixar' | 'trocar' | null {
  let livre = false;
  let troca = false;
  let ocupados = 0;
  for (const s of estado.entidades) {
    if (!servoDoPosto(s, dono)) continue;
    const posto = s.invocacao?.posto;
    if (!posto) livre = true;
    else {
      ocupados++;
      if (!posto.aliadoId && (posto.ateTick ?? 0) > estado.tick) troca = true;
    }
  }
  // A carga paga apenas a colocação. No nível 50, só oferecer o segundo posto quando puder colocá-lo.
  if (troca && dono.movimentoClasse?.cargas[POSTO]?.some(fim => fim > estado.tick)) return 'trocar';
  return livre && ocupados < Math.max(1, maxPostos) ? 'deixar' : troca ? 'trocar' : null;
}

/** No Mundo a equipe do servo não carrega o grupo. O PvP é conferido entre os dois jogadores. */
export function aliadoDaViagem(ctx: ContextoSimulacao, aliado: Entidade, dono: Entidade): boolean {
  return aliado.arquetipo === 'jogador' && dono.arquetipo === 'jogador' && vivo(aliado) && vivo(dono)
    && (dono.bolsa?.classeId ?? dono.classeId) === 'necromante'
    && relacao(aliado, dono, ctx.modo) === 'aliado' && !podeFerir(aliado, dono, ctx.modo);
}

export function aliadoEmTravessia(estado: EstadoJogo, aliado: Entidade): boolean {
  return (aliado.movimentoClasse?.travessiaAteTick ?? -1) >= estado.tick;
}

export function emViagem(aliado: Entidade, tick: number): boolean {
  return montadoNoDruida(aliado) || !!aliado.movimentoClasse?.passageiroDe || (aliado.movimentoClasse?.travessiaAteTick ?? -1) >= tick;
}

function podePartir(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, servo: Entidade): boolean {
  const inv = servo.invocacao;
  const posto = inv?.posto;
  if (!inv || !posto || (inv.necromancia !== 'servo' && !inv.copiaPostoDe) || !vivo(servo) || (posto.ateTick ?? 0) <= estado.tick || inv.donoId === aliado.id) return false;
  const modo = aliado.movimentoClasse?.modo?.tipo;
  if (aliado.arquetipo !== 'jogador' || !vivo(aliado) || aliado.bonecoAte || aliado.quedaPortal || aliado.sono || aliado.movimentoClasse?.passageiroDe
    || modo === 'salto' || modo === 'tirolesa' || modo === 'nevoa') return false;
  const limite = ctx.balance.movimentoClasse.posto.limite;
  if (chebyshev(aliado, posto) > (ctx.modo.areaDeInteresse?.raio ?? limite) || relacao(aliado, servo, ctx.modo) !== 'aliado') return false;
  if (movimentoBloqueado(aliado, estado.tick) || semVisao(aliado, estado.tick)) return false;
  const dono = buscarEntidade(estado, inv.donoId);
  // O posto pode ser visível no recorte do cliente mesmo com o dono fora dele. A simulação exige ambos.
  if (!dono) return !!ctx.modo.areaDeInteresse;
  return !dono.quedaPortal && !dono.sono && !dono.bonecoAte
    && aliadoDaViagem(ctx, aliado, dono) && Math.hypot(dono.px - posto.x, dono.py - posto.y) <= limite;
}

export function podeUsarPostoAliado(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, servo: Entidade): boolean {
  return !servo.invocacao?.posto?.aliadoId && podePartir(estado, ctx, aliado, servo) && !aliadoEmTravessia(estado, aliado);
}

function interromperCaminho(e: Entidade): void {
  pararMovimento(e);
  if (e.seguindo) {
    e.seguirCanceladoDe = e.seguindo.id;
    delete e.seguindo;
  }
}

/** Reserva só o posto clicado. O próprio dono e outro aliado não podem gastá-lo durante a animação. */
export function usarPostoAliado(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, servoId: EntidadeId): boolean {
  const servo = buscarEntidade(estado, servoId);
  const inv = servo?.invocacao;
  if (!servo || !inv?.posto || !buscarEntidade(estado, inv.donoId) || !podeUsarPostoAliado(estado, ctx, aliado, servo)) return false;
  inv.posto.aliadoId = aliado.id;
  inv.posto.travessiaTick = estado.tick + ticksDe(ENVOLVER_POSTO_MS);
  const mc = aliado.movimentoClasse ??= { ativo: movimentoAtivo(ctx, aliado)?.id ?? '', cargas: {} };
  mc.travessiaAteTick = inv.posto.travessiaTick;
  interromperCaminho(aliado);
  return true;
}

/** Libera a reserva sem consumir o posto nem interferir em outro movimento. */
export function liberarTravessia(estado: EstadoJogo, servo: Entidade): void {
  const posto = servo.invocacao?.posto;
  if (!posto?.aliadoId) return;
  const mc = buscarEntidade(estado, posto.aliadoId)?.movimentoClasse;
  if (mc && mc.travessiaAteTick === posto.travessiaTick) delete mc.travessiaAteTick;
  delete posto.aliadoId;
  delete posto.travessiaTick;
}

// Primeiro os flancos do Necromante, depois as demais vizinhas e, se a horda as ocupar, o segundo anel.
const VIZINHAS = [
  [-1, 0], [1, 0], [0, 1], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1],
  [-2, 0], [2, 0], [0, 2], [0, -2], [-2, 1], [2, 1], [-2, -1], [2, -1],
  [-1, 2], [1, 2], [-1, -2], [1, -2], [-2, 2], [2, 2], [-2, -2], [2, -2],
] as const;

/** Dois lugares livres distintos, ao lado de onde o dono está agora. Jamais salta só um dos dois. */
function destinos(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, aliado: Entidade, servo: Entidade): Celula[] {
  const vagas: Celula[] = [];
  const raio = ctx.balance.movimento.raioCorpo;
  for (const [dx, dy] of VIZINHAS) {
    const x = dono.x + dx, y = dono.y + dy;
    const viajante = vagas.length === 0 ? aliado : servo;
    if (!celulaDeParada(viajante, x, y, estado, ctx)
      || (ctx.modo.acampamento && seloImpedePasso(estado, viajante, x, y, false))
      || !passaDesnivel(ctx.balance.relevo, desnivel(ctx.fase, dono, { x, y }), 'andar')
      || !linhaLivre(ctx.fase, dono, { x, y }, raio) || !tiroLivre(estado, ctx, dono, { x, y })) continue;
    if (estado.entidades.some(e => e !== aliado && e !== servo && vivo(e)
      && ((e.x === x && e.y === y) || Math.hypot(e.px - x, e.py - y) < 2 * raio))) continue;
    vagas.push({ x, y });
    if (vagas.length === 2) return vagas;
  }
  return vagas;
}

/** A reserva pertence ao posto. Morte, troca de equipe, falta de espaço e saída de alcance não consomem o uso. */
export function processarTravessia(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, servo: Entidade, saida: EventoSimulacao[]): boolean {
  const inv = servo.invocacao;
  const posto = inv?.posto;
  if (!posto?.aliadoId || posto.travessiaTick === undefined || !inv) return false;
  const aliado = buscarEntidade(estado, posto.aliadoId);
  if (!aliado || aliado.movimentoClasse?.travessiaAteTick !== posto.travessiaTick || !podePartir(estado, ctx, aliado, servo)) {
    liberarTravessia(estado, servo);
    return false;
  }
  const tick = estado.tick;
  if (tick < posto.travessiaTick) return false;
  liberarTravessia(estado, servo);
  const [chegada, volta] = destinos(estado, ctx, dono, aliado, servo);
  if (!chegada || (!volta && !inv.copiaPostoDe)) return false;
  delete inv.posto;
  if (dono.movimentoClasse) delete dono.movimentoClasse.cargas.posto_dos_mortos;
  const { x: deX, y: deY } = aliado;
  interromperCaminho(aliado);
  posicionar(aliado, chegada.x, chegada.y);
  comecarDeslize(ctx, aliado, tick, 'teleporte', deX, deY);
  saida.push({ t: 'deslocado', tick, id: aliado.id, deX, deY, paraX: aliado.x, paraY: aliado.y, origemId: servo.id, causa: 'teleporte', habilidadeId: POSTO });
  if (inv.copiaPostoDe || !volta) {
    servo.hp = 0;
    return true;
  }
  saida.push({ t: 'deslocado', tick, id: servo.id, deX: servo.x, deY: servo.y, paraX: volta.x, paraY: volta.y, origemId: dono.id, causa: 'teleporte' });
  posicionar(servo, volta.x, volta.y);
  return true;
}
