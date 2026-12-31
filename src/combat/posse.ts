import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade, type EstadoIa } from '../entities/entidade';
import { pararMovimento, planejarCaminho } from '../world/movimento';
import { chebyshev } from './geometria';
import { DISPARO_DA_HORDA, magiasDaHorda } from './magias-horda';
import { emViagem } from './posto-dos-mortos';
import { ataqueDoMorto } from './sintonia-necromante';

/** A ficha, o crédito de abate e a sessão continuam no corpo. Nunca trocamos controlador ou donoId. */
export function podePossuir(estado: EstadoJogo, dono: Entidade, e: Entidade): boolean {
  const inv = e.invocacao;
  return (dono.classeId ?? dono.bolsa?.classeId) === 'necromante' && !dono.invocacao && vivo(dono)
    && !dono.desconectada && !dono.sono && !dono.bonecoAte && !dono.quedaPortal && !emViagem(dono, estado.tick)
    && dono.movimentoClasse?.modo?.tipo !== 'nevoa' && vivo(e) && !!inv && inv.donoId === dono.id
    && !inv.dominado && !inv.avatar && !inv.posto && !inv.copiaPostoDe && !inv.tecno && !inv.golem && !inv.exercitoBoss
    && inv.comportamento !== 'escoltado' && inv.comportamento !== 'isca' && inv.comportamento !== 'torre'
    && (inv.nevoaAteTick ?? 0) <= estado.tick && inv.expiraTick > estado.tick;
}

export function invocacaoPossuida(estado: EstadoJogo, dono: Entidade): Entidade | undefined {
  const e = dono.posseId ? buscarEntidade(estado, dono.posseId) : undefined;
  return e && podePossuir(estado, dono, e) ? e : undefined;
}

/** A posição do saque segue o controle. Filtro, bolsa e eventos continuam no dono. */
export function origemDoSaque(estado: EstadoJogo, dono: Entidade): Entidade {
  return invocacaoPossuida(estado, dono) ?? dono;
}

/** Mesma ordem da Horda. Sem outra opção, continua na invocação atual. */
export function proximaPosse(estado: EstadoJogo, dono: Entidade): Entidade | undefined {
  const atual = invocacaoPossuida(estado, dono);
  if (!atual) return;
  const lista = estado.entidades;
  const inicio = lista.indexOf(atual);
  for (let i = 1; i < lista.length; i++) {
    const e = lista[(inicio + i) % lista.length];
    if (e?.invocacao?.donoId === dono.id && podePossuir(estado, dono, e)) return e;
  }
  return undefined;
}

function limparControle(e: Entidade) {
  pararMovimento(e);
  delete e.seguindo;
  delete e.seguirCanceladoDe;
  delete e.origemSeguimento;
  e.alvoSelecionado = null;
  e.alvoTravado = false;
}

export function trocarPosse(estado: EstadoJogo, dono: Entidade, alvo: string | null) {
  if ((dono.posseId ?? null) === alvo) return;
  const nova = alvo === null ? undefined : buscarEntidade(estado, alvo);
  if (alvo !== null && (!nova || !podePossuir(estado, dono, nova))) return;
  const anterior = dono.posseId && buscarEntidade(estado, dono.posseId);
  if (anterior && anterior.invocacao?.donoId === dono.id) {
    limparControle(anterior);
    anterior.autoAtaque = false;
    delete anterior.seguirAlvo;
  }
  limparControle(dono);
  delete dono.posseId;
  if (!nova) return;
  limparControle(nova);
  if (nova.ia) {
    nova.ia.alvoId = null;
    nova.ia.modo = 'patrulha';
  }
  nova.autoAtaque = dono.autoAtaque;
  nova.seguirAlvo = !!dono.seguirAlvo;
  dono.posseId = nova.id;
}

/** O corpo não persegue o inimigo. Refaz a rota quando a invocação muda de célula. */
export function acompanharPosse(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade) {
  const e = invocacaoPossuida(estado, dono);
  if (!e) {
    trocarPosse(estado, dono, null);
    return;
  }
  const destino = dono.caminho.at(-1);
  if (chebyshev(dono, e) <= ctx.balance.invocacoes.distanciaDono) {
    if (destino) pararMovimento(dono);
    return;
  }
  if (destino?.x === e.x && destino.y === e.y) return;
  // Um destino bloqueado não deve disparar uma busca de rota a cada tick.
  if (dono.seguindo?.id === e.id && dono.seguindo.x === e.x && dono.seguindo.y === e.y
      && (dono.seguindo.novaBuscaTick ?? 0) > estado.tick) return;
  if (planejarCaminho(dono, { x: e.x, y: e.y }, ctx, estado.tick, [], ctx.balance.ia.maxPassosPerseguicao)) {
    delete dono.seguindo;
  } else {
    pararMovimento(dono);
    dono.seguindo = { id: e.id, x: e.x, y: e.y, andando: false, novaBuscaTick: estado.tick + ticksDe(ctx.balance.combate.autoAtaqueMs) };
  }
}

export function basicoDaPosse(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): string {
  if (e.invocacao?.modo === 'caster') return DISPARO_DA_HORDA;
  return ataqueDoMorto(estado, ctx, e)?.habilidade ?? e.ataqueBasico;
}

/** Conserva o intervalo da criatura ao entrar e sair do controle manual. */
export function registrarAtaqueDaPosse(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa) {
  const intervalo = ctx.conteudo.presets.get(e.preset)?.intervaloAtaqueMs ?? 0;
  const minimo = e.invocacao?.modo === 'caster' ? ctx.balance.necromancia.caster.recargaMinMs : 0;
  ia.proximoAtaqueTick = estado.tick + ticksDe(Math.max(intervalo, minimo));
  ia.ataquesFeitos++;
}

export function barraDaPosse(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: Entidade) {
  const basico = basicoDaPosse(estado, ctx, e);
  const extras = e.invocacao?.modo === 'caster' ? magiasDaHorda(ctx, e, dono) : e.invocacao?.necromancia ? [] : e.habilidades;
  return [basico, ...extras.filter(id => id !== basico)];
}

/** Comandos da ficha continuam na ficha. Nenhum atalho de combate pode conjurar pelo corpo. */
export function atorDaPosse(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, cmd: Comando) {
  if (!dono.posseId) return dono;
  const e = invocacaoPossuida(estado, dono);
  switch (cmd.t) {
    case 'mover': case 'irPara': case 'selecionarAlvo': case 'ataqueBasico': case 'autoAtaque':
      return e;
    case 'seguirAlvo':
      dono.seguirAlvo = cmd.ligado;
      return e;
    case 'usarHabilidade':
      return e && barraDaPosse(estado, ctx, e, dono).includes(cmd.id) ? e : undefined;
    case 'movimentoClasse': case 'trocarMovimento': case 'viajarNasTrevas': case 'tecnicaEstilo':
    case 'usarUltimate': case 'usarItem': case 'ativarItem': case 'interagir': case 'ativarPassiva': case 'desativarPassiva':
      return undefined;
    default:
      return dono;
  }
}
