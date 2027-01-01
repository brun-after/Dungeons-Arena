// Táticas de PvE. A IA só observa ações iniciadas, posição e aliados próximos.
// Decisões e reservas ficam em EstadoIa (privado), avisos em EstadoCriatura.
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { custoDaHabilidade, podePagar, recargaRestante } from '../combat/acao';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { excedeLimite } from '../combat/efeitos-fluxo';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import type { Habilidade } from '../combat/habilidades';
import { semLinha, tiroLivre } from '../combat/linha-de-tiro';
import { ocultoDosMonstros } from '../combat/movimento-classe';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { celulaDeParada, pararMovimento, planejarCaminho } from '../world/movimento';
import { emPerigo } from '../world/perigos';
import { emPasso, vivo, type Entidade, type EstadoIa } from './entidade';
import { alvoDaIa } from './ia-estranhamento';
import { vizinhosDe } from './vizinhanca';
import { abrirGuarda, guardaNatural, moralDaEspecie, NIVEL, sobControle, veterano } from './criaturas/postura';

const distante = (e: Entidade) => e.arquetipo === 'atirador' || e.arquetipo === 'controlador';
const equipe = (ctx: ContextoSimulacao, e: Entidade, a: Entidade) =>
  a !== e && a.ia?.modo === 'perseguindo' && vivo(a) && veterano(ctx, a) && podeAjudar(e, a, ctx.modo)
  && a.ia.estranhoId !== e.id && e.ia?.estranhoId !== a.id;
const provocado = (e: Entidade, t: number) => e.efeitos.some(f => f.tipo === 'desafiado' && f.ateTick > t);
export const reconheceu = (ia: EstadoIa, tick: number) => (ia.lembrarAte ?? 0) > tick && (ia.repeticoes ?? 0) >= 2;
export const controla = (h: Habilidade) => h.efeitos.some(f =>
  ['atordoar', 'petrificado', 'congelado', 'adormecido', 'enraizado', 'sem_movimento', 'silenciar', 'confuso', 'aterrorizado'].includes(f.tipo));
const escudo = (h: Habilidade) => h.efeitos.some(f => f.tipo === 'escudo');
const area = (h: Habilidade) => h.politicaImpacto === 'area' || h.raioArea > 0;

/** O defensor firma a frente ao notar o jogador. Só cobre a formação que já
 * estava próxima nessa hora, sem renovar o efeito a cada mudança de alvo. */
export function fecharLinha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade): boolean {
  const t = estado.tick;
  if (!e.ia || !guardaNatural(e.preset) || e.arquetipo === 'boss' || e.nivel < NIVEL.cooperacao
    || !veterano(ctx,e) || !vivo(e) || (!alvo.bolsa && !alvo.invocacao) || !podeFerir(e,alvo,ctx.modo)
    || (e.ia.defesaPronta ?? 0) > t || (e.criatura?.brechaAte ?? 0) > t || (e.criatura?.moralAte ?? 0) > t
    || sobControle(e,t) || !tiroLivre(estado,ctx,celulaOcupada(e),celulaOcupada(alvo),e)) return false;
  const aliados = vizinhosDe(estado,e.x,e.y,4).filter(a => a !== e && a.ia && a.nivel >= NIVEL.cooperacao
    && a.arquetipo !== 'boss' && vivo(a) && veterano(ctx,a) && podeAjudar(e,a,ctx.modo)
    && chebyshev(e,a) <= 4 && chebyshev(a,alvo) >= chebyshev(e,alvo)
    && a.ia.estranhoId !== e.id && e.ia?.estranhoId !== a.id
    && tiroLivre(estado,ctx,celulaOcupada(e),celulaOcupada(a),e));
  if (aliados.length < 2) return false;
  abrirGuarda(e,alvo,t);
  const regra = ctx.balance.veteranos.linha;
  const ate = t + ticksDe(regra.baseMs + Math.min(regra.extraMaxMs,(e.nivel - 40) * regra.porNivelMs));
  for (const a of aliados) {
    if (!a.ia || (a.ia.linha?.ate ?? 0) > t || sobControle(a,t)) continue;
    a.ia.linha = { ate, dx: alvo.px - e.px, dy: alvo.py - e.py };
    const c = a.criatura ??= {};
    c.coberturaAte = Math.max(ate,c.coberturaAte ?? 0);
  }
  return true;
}

function observar(ia: EstadoIa, alvo: Entidade, tick: number): void {
  const ultima = alvo.ultimaHabilidade;
  if (ia.observado !== alvo.id || (ia.lembrarAte ?? 0) <= tick) {
    ia.observado = alvo.id;
    ia.repeticoes = 0;
    ia.golpeTick = -1;
    ia.golpeVisto = '';
  }
  if (alvo.x !== ia.vistoX || alvo.y !== ia.vistoY) {
    ia.paradoDesde = tick;
    ia.vistoX = alvo.x;
    ia.vistoY = alvo.y;
  }
  if (!ultima || ultima.tick === ia.golpeTick || ultima.id === alvo.ataqueBasico || tick - ultima.tick > ticksDe(800)) return;
  ia.repeticoes = ultima.id === ia.golpeVisto ? (ia.repeticoes ?? 0) + 1 : 1;
  ia.golpeVisto = ultima.id;
  ia.golpeTick = ultima.tick;
  ia.lembrarAte = tick + ticksDe(5000);
}

/** Um flanqueador, ou o próprio chefe, pode pressionar um invocador ou curandeiro visível.
 * O restante segura os servos. Nunca transfere a ameaça para um personagem alheio à luta. */
export function avaliarFormacao(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade): Entidade | null {
  const t = estado.tick;
  if (t < (ia.observarEm ?? 0) || sobControle(e, t)) return null;
  ia.observarEm = t + ticksDe(e.nivel >= NIVEL.mestre ? 250 : 450);
  const chefe = e.arquetipo === 'boss';
  if (e.nivel >= NIVEL.memoria) observar(ia, alvo, t);
  if (e.nivel < NIVEL.formacao && !chefe) return null;
  const c = e.criatura ??= {};
  const perto = vizinhosDe(estado, e.x, e.y, 7);
  const aliados = perto.filter(a => equipe(ctx, e, a) && chebyshev(e, a) <= 7);
  if (distante(e) && e.nivel >= NIVEL.cooperacao && !emPasso(e) && !e.caminho.length && !c.remontaTick) {
    ia.concentracaoDesde ??= t;
    if (t - ia.concentracaoDesde >= ticksDe(1600)) c.concentradoAte = t + ticksDe(500);
  } else ia.concentracaoDesde = t;
  const guarda = guardaNatural(e.preset);
  const sobAtaque = e.participacao.some(p => t - p.tick < ticksDe(1200));
  const emGrupo = aliados.some(a => distante(a) && chebyshev(e, a) <= 3);
  if (!chefe && guarda && !e.acao && (ia.defesaPronta ?? 0) <= t && (c.moralAte ?? 0) <= t
    && (emGrupo || sobAtaque || alvo.acao) && chebyshev(e, alvo) <= 5) {
    abrirGuarda(e, alvo, t);
    ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick, t + ticksDe(700));
  }
  if (e.nivel >= NIVEL.cooperacao && distante(e) && aliados.some(a =>
    guardaNatural(a.preset) && (a.criatura?.guardaAte ?? 0) > t && chebyshev(e, a) <= 2)) {
    c.coberturaAte = Math.max(c.coberturaAte ?? 0, t + ticksDe(500));
  }
  if (e.nivel < NIVEL.cooperacao || e.acao || alvo.tipo === 'avatar' || provocado(e, t) || (ia.focoAte ?? 0) > t || (ia.estranhoAteTick ?? 0) > t) return null;
  if (!chefe && (guarda || !aliados.some(a => a.ia?.alvoId === alvo.id))) return null;
  for (const a of perto) {
    if (a === alvo || !a.bolsa || !vivo(a) || chebyshev(e, a) > 7 || !alvoDaIa(estado, ctx, e, a)) continue;
    const dono = alvo.invocacao?.donoId === a.id;
    // Seguir a ligação do Necromante exige observação, mesmo para veteranos.
    if (dono && a.bolsa.classeId === 'necromante') continue;
    const u = a.ultimaHabilidade;
    const cura = u && u.alvoId === alvo.id && t - u.tick < ticksDe(1600) && resolverHabilidade(ctx, u.id)?.formulaCura;
    if ((!dono && !cura) || !tiroLivre(estado, ctx, celulaOcupada(e), celulaOcupada(a), e)) continue;
    if (!chefe && aliados.some(o => o.ia?.alvoId === a.id && (o.ia.focoAte ?? 0) > t)) continue;
    ia.focoAte = t + ticksDe(2100);
    return a;
  }
  return null;
}

const PASSOS = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]] as const;

/** Um passo com destino livre, sem teleporte. Evita empilhar toda a linha na mesma área. */
export function manobrar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade, saida: EventoSimulacao[]): boolean {
  const t = estado.tick;
  if (e.nivel < NIVEL.formacao || e.acao || emPasso(e) || t < (ia.reposicionarEm ?? 0)
    || sobControle(e, t) || provocado(e, t) || (e.criatura?.guardaAte ?? 0) > t) return false;
  ia.reposicionarEm = t + ticksDe(650);
  const d = chebyshev(e, alvo);
  if (d < 2 || d > 8) return false;
  const aliados = vizinhosDe(estado, e.x, e.y, 6).filter(o => equipe(ctx, e, o) && chebyshev(e, o) <= 6);
  const recua = (e.criatura?.moralAte ?? 0) > t && moralDaEspecie(e.preset) === 'abalo';
  const longe = distante(e);
  const junto = aliados.some(o => chebyshev(e, o) <= 1);
  const sentinela = aliados.find(o => o.preset === 'obelisco_vigia');
  const escolta = guardaNatural(e.preset) && aliados.find(o => distante(o) && chebyshev(o, alvo) <= 3);
  const flanco = !longe && !escolta && !guardaNatural(e.preset) && aliados.some(o => o.id < e.id && o.ia?.alvoId === alvo.id);
  const repetiu = reconheceu(ia, t);
  const retirada = e.nivel >= NIVEL.emboscada && e.hp < e.hpMax * 0.28 && (ia.retiradaAte ?? 0) <= t
    ? aliados.find(o => guardaNatural(o.preset) && o.hp > o.hpMax * 0.5) : undefined;
  if (!recua && !junto && !escolta && !flanco && !sentinela && !repetiu && !retirada) return false;
  const origem = celulaOcupada(e);
  const destino = celulaOcupada(alvo);
  let melhor, nota = 0;
  for (const [dx, dy] of PASSOS) {
    const p = { x: origem.x + dx, y: origem.y + dy };
    if (!celulaDeParada(e, p.x, p.y, estado, ctx) || emPerigo(estado, ctx, e, p.x, p.y)) continue;
    const dist = chebyshev(p, alvo);
    const separa = aliados.every(o => chebyshev(p, o) > 1);
    let valor = (d - dist) * (recua ? -4 : longe ? 0 : 2);
    if (junto && separa) valor += 3;
    if (longe) {
      if (dist < 3 || dist > 5 || !tiroLivre(estado, ctx, p, destino, e)) continue;
      valor += Math.abs(d - 4) - Math.abs(dist - 4);
    }
    if (sentinela && dist <= 5 && chebyshev(e, sentinela) > 4 && chebyshev(p, sentinela) <= 4) valor += 4;
    if (escolta) valor += 3 * (chebyshev(e, escolta) - chebyshev(p, escolta));
    if (retirada) valor += 5 * (chebyshev(e, retirada) - chebyshev(p, retirada));
    if (flanco || repetiu) {
      const lado = (dx * (alvo.y - e.y) - dy * (alvo.x - e.x)) / d;
      valor += lado * (e.id < alvo.id ? 1 : -1) * 2;
    }
    if (valor > nota) { melhor = p; nota = valor; }
  }
  if (!melhor || !planejarCaminho(e, melhor, ctx, t, saida, 3)) return false;
  if (retirada) ia.retiradaAte = t + ticksDe(5000);
  ia.reposicionarEm = t + ticksDe(recua ? 2400 : 1350);
  return true;
}

export function reagirABaixa(estado: EstadoJogo, ctx: ContextoSimulacao, morto: Entidade): void {
  if (!veterano(ctx, morto)) return;
  const perdeuApoio = morto.nivel >= NIVEL.cooperacao && !!ctx.conteudo.presets.get(morto.preset)?.apoio;
  for (const e of vizinhosDe(estado, morto.x, morto.y, 7)) {
    const ia = e.ia;
    if (!ia || e.nivel < NIVEL.formacao || e.arquetipo === 'boss' || !equipe(ctx, morto, e) || chebyshev(e, morto) > 7) continue;
    const desorganizado = perdeuApoio && e.nivel >= NIVEL.cooperacao;
    if (desorganizado && ia.linha) {
      delete ia.linha;
      if (e.criatura) e.criatura.coberturaAte = 0;
    }
    const moral = moralDaEspecie(e.preset);
    if (moral === 'firme' || (e.criatura?.moralAte ?? 0) > estado.tick) continue;
    ia.baixas = estado.tick - (ia.ultimaBaixa ?? -10000) <= ticksDe(3000) ? (ia.baixas ?? 0) + 1 : 1;
    ia.ultimaBaixa = estado.tick;
    if (ia.baixas < 2 && morto.arquetipo !== 'boss' && !desorganizado) continue;
    ia.baixas = 0;
    (e.criatura ??= {}).moralAte = estado.tick + ticksDe(1800);
    if (moral === 'abalo') {
      ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick, estado.tick + ticksDe(760));
      if (!emPasso(e)) pararMovimento(e);
    }
  }
}

/** Reserva curta entre aliados, inclusive durante o preparo. Não soma dois controles pesados. */
export function controleOcupado(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade): boolean {
  return sobControle(alvo, estado.tick) || alvo.efeitos.some(f => f.ateTick > estado.tick && ['sem_movimento','enraizado','silenciar'].includes(f.tipo))
    || vizinhosDe(estado, alvo.x, alvo.y, 12).some(o => equipe(ctx, e, o) && chebyshev(o, alvo) <= 12
      && o.ia?.reservouControle === alvo.id && (o.ia.controleAte ?? 0) > estado.tick);
}

export function escolherGolpe(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade,
  previsto: Habilidade, distancia: number, basico: Habilidade): Habilidade {
  const t = estado.tick;
  const ocupado = controleOcupado(estado, ctx, e, alvo);
  const parado = t - (ia.paradoDesde ?? t) >= ticksDe(1600);
  const cercado = vizinhosDe(estado, alvo.x, alvo.y, 3).some(o => o !== alvo && vivo(o) && chebyshev(o, alvo) <= 3
    && (o.bolsa || o.invocacao) && !ocultoDosMonstros(e, o, t) && podeFerir(e, o, ctx.modo));
  const conjura = alvo.acao && alvo.acao.habilidadeId !== alvo.ataqueBasico;
  const preparado = e.nivel >= NIVEL.combo && ocupado;
  const basicoCabe = distancia <= basico.alcanceCelulas && !semLinha(estado, ctx, e, basico, alvo);
  let melhor = basico;
  let nota = previsto === basico && basicoCabe ? 3 : 0;
  for (const id of e.habilidades) {
    const h = resolverHabilidade(ctx, id);
    if (!h || h.passiva || recargaRestante(estado, e.id, id) > 0 || (controla(h) && ocupado)) continue;
    if (h.politicaAlvo !== 'proprio' && (distancia > h.alcanceCelulas || semLinha(estado, ctx, e, h, alvo))) continue;
    if (h.tipoArea === 'ao_redor' && distancia > h.raioArea && !escudo(h)) continue;
    const custo = custoDaHabilidade(ctx, e, h);
    if (!podePagar(e, custo.custoMana, custo.custoVida) || excedeLimite(estado, ctx, e, h.efeitos)) continue;
    let valor = h.id === previsto.id ? 4 : 1;
    // O rei depende do bando para se proteger na abertura.
    if (e.preset === 'rei_goblin' && ia.ataquesFeitos === 0 && id === 'invocar_lacaios') valor += 15;
    if (controla(h) && conjura) valor += 6;
    if (e.nivel >= NIVEL.cooperacao && e.arquetipo !== 'boss' && !ocupado && controla(h) && (parado || ia.ataquesFeitos === 0)) valor += 4;
    if (h.efeitos.some(f => f.tipo === 'avanco') && distancia >= 3) valor += 6;
    if (escudo(h)) {
      if ((!conjura && e.hp > e.hpMax * 0.65) || e.efeitos.some(f => f.tipo === 'escudo' && f.ateTick > t)) continue;
      valor += 4;
    }
    if (area(h) && (cercado || parado)) valor += 4;
    if (preparado && h.formulaDano && !controla(h)) valor += 5;
    if (e.nivel >= NIVEL.emboscada && ia.ataquesFeitos === 0 && distancia > 2 && controla(h)) valor += 5;
    if (valor > nota) { melhor = h; nota = valor; }
  }
  return melhor;
}
