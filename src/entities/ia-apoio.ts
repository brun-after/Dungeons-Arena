import { preparoComPlacas } from './criaturas/placas-vida';
// As três funções compartilham linha de visão, sinalização e regras de interrupção.
// O servidor decide a partir do que aconteceu na luta, sem prever o próximo comando.
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { acaoBloqueada, aplicarEfeito, movimentoBloqueado } from '../combat/efeitos';
import { resistenciaPct, type Elemento } from '../combat/elementos';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { tiroLivre } from '../combat/linha-de-tiro';
import { construirEfeito } from '../combat/registro-efeitos';
import { alvoOfensivoValido } from '../combat/selecao-de-alvos';
import { podeAjudar } from '../modos/relacao';
import { celulaDeParada, pararMovimento, planejarCaminho } from '../world/movimento';
import { emPerigo } from '../world/perigos';
import { memoria, ritmoDeApoio } from './criaturas/ameacas';
import type { CanalDeApoio, Praga } from './criaturas/tipos';
import { emPasso, vivo, type Entidade, type EstadoIa } from './entidade';
import type { FuncaoDeApoio } from './presets';
import { vizinhosDe } from './vizinhanca';

const alcance = 7;

const apto = (e: Entidade) => e.controlador === 'ia' && e.equipe === 'inimigos' && !e.bolsa && !e.invocacao
  && !e.arvore && !e.bonecoAte && e.arquetipo !== 'boneco' && !e.criatura?.donoId && vivo(e);

function companheiro(ctx: ContextoSimulacao, e: Entidade, a: Entidade, tick: number) {
  return a !== e && apto(a) && podeAjudar(e, a, ctx.modo) && !a.criatura?.remontaTick
    && !(e.ia?.estranhoId === a.id && (e.ia.estranhoAteTick ?? 0) > tick)
    && !(a.ia?.estranhoId === e.id && (a.ia.estranhoAteTick ?? 0) > tick);
}

const ocupado = (e: Entidade, tick: number) => acaoBloqueada(e, tick, 'magico')
  || e.efeitos.some(f => f.ateTick > tick && (f.tipo === 'desafiado' || f.tipo === 'cego'));

function visivel(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Entidade) {
  return chebyshev(e, a) <= alcance && tiroLivre(estado, ctx, celulaOcupada(e), celulaOcupada(a), e);
}

/** Um golpe pesado conta mais que um arranhão. A memória perde peso e expira. */
export function elementoMaisPerigoso(aliados: readonly Entidade[], tick: number): Elemento | null {
  const risco = new Map<Elemento, number>();
  for (const a of aliados) for (const g of a.ia?.ameacas ?? []) {
    if (!g.elemento || tick - g.tick >= memoria) continue;
    const peso = 1 - (tick - g.tick) / memoria;
    risco.set(g.elemento, (risco.get(g.elemento) ?? 0) + g.dano * peso / a.hpMax);
  }
  let melhor: Elemento | null = null, maior = 0;
  for (const [el, valor] of risco) if (valor > maior) { maior = valor; melhor = el; }
  return melhor;
}

/** Triagem por risco de morte. Em níveis altos contam também o dano que o
 * aliado conseguiu causar nesta luta, seu porte e seu papel na formação. */
export function prioridadeDeCura(a: Entidade, tick: number, grau: number): number {
  const ferida = (a.hpMax - a.hp) / a.hpMax;
  if (ferida < (a.arquetipo === 'boss' ? 0.035 : 0.08) || (a.ia?.curadoAte ?? 0) > tick) return 0;
  const recente = a.ia?.ameacas?.reduce((s, g) => s + (tick - g.tick <= ticksDe(1800) ? g.dano : 0), 0) ?? 0;
  const urgencia = ferida + Math.min(0.45, recente / a.hpMax) + (ferida > 0.78 ? 0.65 : 0);
  const ataque = tick - (a.ia?.ofensivaTick ?? -memoria) < memoria ? a.ia?.ofensivaRecente ?? 0 : 0;
  const valor = (a.arquetipo === 'boss' ? 0.4 : 0) + Math.min(0.5, ataque * 2) + Math.min(0.15, a.hpMax / 6000);
  return urgencia + grau * valor;
}

function escolherPraga(alvo: Entidade, aliados: readonly Entidade[], tick: number): Praga {
  const pressao = aliados.some(a => a.ia?.ameacas?.some(g => tick - g.tick < ticksDe(1600) && g.dano > a.hpMax * 0.12));
  if (pressao || alvo.acao || alvo.efeitos.some(f => f.tipo === 'cura_periodica' && f.ateTick > tick)) return 'definhando';
  return emPasso(alvo) || alvo.caminho.length ? 'resfriado' : 'exposto';
}

function reservar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, papel: FuncaoDeApoio, alvo: Entidade,
  aliados: Entidade[], grau: number): Pick<CanalDeApoio, 'elemento' | 'praga'> & { destino: Entidade } | null {
  const t = estado.tick;
  const reservado = (a: Entidade) => vizinhosDe(estado, a.x, a.y, alcance).some(o => {
    const c = o.criatura?.canal;
    return c?.papel === papel && c.alvo === a.id && c.fim >= t && apto(o) && podeAjudar(e, o, ctx.modo);
  });
  if (papel === 'agoureiro') {
    if (alvo.tipo === 'avatar') return null;
    const j = alvo.invocacao ? buscarEntidade(estado, alvo.invocacao.donoId) : alvo;
    if (!j?.bolsa || !alvoOfensivoValido(estado, ctx, e, j) || !visivel(estado, ctx, e, j) || reservado(j)
      || j.efeitos.some(f => f.ateTick > t && ['definhando', 'exposto', 'resfriado'].includes(f.tipo))) return null;
    return { destino: j, elemento: null, praga: escolherPraga(j, aliados, t) };
  }
  const elemento = papel === 'encantador' ? elementoMaisPerigoso([e, ...aliados], t) : null;
  if (papel === 'encantador' && !elemento) return null;
  let destino, maior = 0;
  for (const a of aliados) {
    if (!visivel(estado, ctx, e, a)) continue;
    let valor;
    if (elemento) {
      const ativo = a.criatura?.encanto;
      if (ativo && ativo.ate > t && ativo.elemento === elemento) continue;
      if (resistenciaPct(ctx, a, elemento, t) >= 90) continue;
      const golpes = a.ia?.ameacas ?? [];
      const risco = golpes.reduce((v, g) => v + (g.elemento === elemento && t - g.tick < memoria ? g.dano / a.hpMax : 0), 0);
      valor = risco * 3 + 1 - a.hp / a.hpMax + (a.arquetipo === 'boss' ? 0.4 : 0.05);
    } else valor = prioridadeDeCura(a, t, grau);
    if (valor > maior && !reservado(a)) { maior = valor; destino = a; }
  }
  return destino ? { destino, elemento } : null;
}

/** O preparo fixa origem, alvo e resposta. Deslocar, interromper ou cortar a linha cancela. */
export function concluirApoio(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, canal: CanalDeApoio, saida: EventoSimulacao[]): boolean {
  const t = estado.tick;
  const a = buscarEntidade(estado, canal.alvo);
  const validos = a && a.geracao === canal.geracao && apto(e) && e.ia?.modo === 'perseguindo' && !ocupado(e, t)
    && !e.acao && e.x === canal.x && e.y === canal.y && visivel(estado, ctx, e, a)
    && (canal.papel === 'agoureiro' ? a.bolsa && alvoOfensivoValido(estado, ctx, e, a) : companheiro(ctx, e, a, t));
  if (validos && t < canal.fim) return true;
  if (e.criatura) e.criatura.canal = null;
  if (!a || !validos || t !== canal.fim) return false;
  const origem = { id: e.id, x: e.x, y: e.y };
  const grau = ritmoDeApoio(e.nivel,ctx.balance.veteranos.apoio).grau;
  if (canal.elemento) {
    (a.criatura ??= {}).encanto = {
      fonte: e.id, elemento: canal.elemento, ate: t + ticksDe(4800), pct: Math.round(18 + 12 * grau),
    };
  } else if (canal.praga) {
    const pct = Math.round((canal.praga === 'resfriado' ? 16 : 10) + grau * 8);
    aplicarEfeito(estado, ctx, a, construirEfeito(canal.praga, { pct, duracaoMs: 2200 }), origem, null, saida);
  } else {
    if (!a.ia || (a.ia.curadoAte ?? 0) > t || a.hp >= a.hpMax) return false;
    const pct = a.arquetipo === 'boss' ? 0.035 : 0.16;
    const valor = Math.max(1, Math.round(Math.min(a.hpMax * pct, e.hpMax * 0.45)));
    aplicarEfeito(estado, ctx, a, construirEfeito('cura', { valor }), origem, null, saida);
    a.ia.curadoAte = t + ticksDe(3600);
  }
  return false;
}

const passos = [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]] as const;

function reposicionar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, aliados: Entidade[], grau: number, saida: EventoSimulacao[]) {
  if (movimentoBloqueado(e, estado.tick) || !aliados.length) return false;
  const origem = celulaOcupada(e);
  let melhor, nota = -Infinity;
  for (const [dx, dy] of passos) {
    const p = { x: origem.x + dx, y: origem.y + dy };
    if ((dx || dy) && (!celulaDeParada(e, p.x, p.y, estado, ctx) || emPerigo(estado, ctx, e, p.x, p.y))) continue;
    const d = chebyshev(p, alvo);
    let valor = -Math.abs(d - (3 + 2 * grau)) * 2;
    if (emPerigo(estado, ctx, e, p.x, p.y)) valor -= 6;
    for (const a of aliados) {
      const distancia = chebyshev(p, a);
      if (distancia > alcance || !tiroLivre(estado, ctx, p, celulaOcupada(a), e)) continue;
      valor += 1 + (a.hp < a.hpMax ? 1 : 0);
      if (grau >= 0.3 && distancia <= 1) valor -= 2;
      if (grau >= 0.4 && ctx.conteudo.presets.get(a.preset)?.apoio && distancia < 3) valor -= 3;
      if (grau >= 0.4 && (a.criatura?.guardaAte ?? 0) > estado.tick && chebyshev(a,alvo) < d && distancia <= 4) valor += 3;
      if (grau >= 0.5 && chebyshev(a, alvo) < d && distancia <= 4) valor += 1;
    }
    if (valor > nota) { nota = valor; melhor = p; }
  }
  return !!melhor && chebyshev(origem, melhor) > 0 && planejarCaminho(e, melhor, ctx, estado.tick, saida, 2);
}

export function tentarApoio(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, papel: FuncaoDeApoio,
  alvo: Entidade, saida: EventoSimulacao[]): boolean {
  const t = estado.tick;
  if (!apto(e) || e.acao || emPasso(e) || t < (ia.analisarEm ?? 0) || ocupado(e, t)
    || (ctx.modo.id !== 'mundo' && ctx.modo.id !== 'campanha')) return false;
  const ritmo = ritmoDeApoio(e.nivel,ctx.balance.veteranos.apoio);
  ia.analisarEm = t + ticksDe(ritmo.pensar);
  const aliados = vizinhosDe(estado, e.x, e.y, alcance + 1).filter(a =>
    chebyshev(e, a) <= alcance + 1 && companheiro(ctx, e, a, t));
  if (t >= (ia.apoioEm ?? 0)) {
    const escolha = reservar(estado, ctx, e, papel, alvo, aliados, ritmo.grau);
    if (escolha) {
      pararMovimento(e);
      const { destino, ...efeito } = escolha;
      const fim = t + ticksDe(preparoComPlacas(e, ritmo.preparo));
      (e.criatura ??= {}).canal = { ...efeito, papel, inicio: t, fim, alvo: destino.id, geracao: destino.geracao, x: e.x, y: e.y };
      ia.apoioEm = fim + ticksDe(ritmo.recarga);
      ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick, fim + ticksDe(400));
      return true;
    }
  }
  // Guardar a ação nos primeiros 950 ms de perseguição. Antes, um ataque
  // básico ou um passo podia ocupar toda a janela para salvar um aliado.
  if (e.nivel >= 41 && papel !== 'agoureiro' && t >= (ia.apoioEm ?? 0)
    && t - ia.modoDesdeTick < ticksDe(ctx.balance.veteranos.apoio.reservaMs) && aliados.some(a => visivel(estado,ctx,e,a))) {
    ia.analisarEm = Math.min(ia.analisarEm,t + ticksDe(ctx.balance.veteranos.apoio.reavaliarMs));
    ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick,ia.analisarEm);
    if (!emPerigo(estado,ctx,e,e.x,e.y) && chebyshev(e,alvo) >= 3) return true;
  }
  if (t < (ia.reposicionarEm ?? 0)) return false;
  ia.reposicionarEm = t + ticksDe(ritmo.manobra);
  return reposicionar(estado, ctx, e, alvo, aliados, ritmo.grau, saida);
}
