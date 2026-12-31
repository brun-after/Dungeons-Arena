import { aoMover, blindar, marcarCalor, revidar } from './mutacoes';
import { revestirGolpe } from './revestimento';
import { subclasseDe } from '../../progression/subclasses';
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar } from '../../modos/relacao';
import { aplicarEfeito, movimentoBloqueado } from '../efeitos';
import { avancar } from '../efeitos-instantaneos';
import type { Habilidade } from '../habilidades';
import { construirEfeito } from '../registro-efeitos';
import { deixarResiduo } from './campos';
import { atrairEscombros, vagasDeEscombros } from './escombros';
import { RAIO_ETER } from './alcance';
import { aplicarFormula, deslocar, distancia, explosao, ferir, ponto, presa, proximos, puxarPeloEter } from './impactos';
import { curaDaBebidaPctPorS, duracaoDaBebidaMs } from './bebida';
import { contem, potenciaMistura, expirarCapturas, idFormula, par, retorta, type CuraDaBebida, type Dose, type Formula } from './tipos';
import { acertoImbuidoDaVia } from './vias';

export function beber(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Formula, b: Formula | undefined, out: EventoSimulacao[]) {
  const curas = retorta(e).curas ??= [];
  if (curas.length >= ctx.balance.ajustesClasses.alquimista.bebida.maxDoses) {
    // A ação vem antes do processamento do corpo. Preserve a última parcela se vencer agora.
    const antiga = curas.shift();
    if (antiga?.ateTick === s.tick) regenerar(s, ctx, e, antiga, out);
  }
  const ateTick = aplicarMutacao(s, ctx, e, a, b, out);
  curas.push({ a, ...(b && { b }), inicioTick: s.tick, ateTick });
}

/** O Metabolismo Duplo aplica a segunda mutação sem consumir outra bebida. */
export function aplicarMutacao(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Formula, b: Formula | undefined, out: EventoSimulacao[]) {
  const r = retorta(e);
  const duracaoMs = duracaoDaBebidaMs(ctx, e);
  const dose: Dose = { a, ...(b && {b}), ateTick: s.tick + ticksDe(duracaoMs) };
  r.mutacoes = [...(r.mutacoes ?? []).filter(m=>m.a !== a && m.ateTick>s.tick).slice(-1), dose];
  r.anterior = ponto(e);
  r.tocados = [];
  const origem = { id:e.id,...ponto(e) };
  const pecas = par(dose,'eter','resina') ? blindar(s,ctx,e,dose,out) : 0;
  if (contem(dose,'cristal') || par(dose,'eter','resina')) aplicarEfeito(s,ctx,e,construirEfeito('escudo',{valor:Math.ceil(e.hpMax*(0.12+pecas*0.02)*potenciaMistura(dose)),duracaoMs}),origem,null,out);
  if (contem(dose,'oleo') || contem(dose,'mercurio')) aplicarEfeito(s,ctx,e,construirEfeito('acelerado',{pct:45 * potenciaMistura(dose),duracaoMs}),origem,null,out);
  if (contem(dose,'enxofre')) {
    const o = presa(s,ctx,e,e);
    if (o) {
      if (contem(dose,'eter')) deslocar(s,ctx,o,e,-2);
      marcarCalor(s,ctx,e,dose,out);
      if (!movimentoBloqueado(e,s.tick)) avancar(s,ctx,e,o,4);
      if (distancia(e,o)<2) {
        if (contem(dose,'fulminato')) explosao(s,ctx,e,o,dose,2,0.85,out);
        if (contem(dose,'resina')) deixarResiduo(s,e,o,a,b).presa=o.id;
        aplicarFormula(s,ctx,e,o,a,b,out);
      }
    }
  }
  return dose.ateTick;
}

export function imbuir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, aliado: Entidade, a: Formula, b: Formula | undefined) {
  if (e === aliado || !vivo(aliado) || !podeAjudar(e,aliado,ctx.modo)) return;
  const artifice = subclasseDe(ctx,e)?.estilo.id === 'artifice';
  retorta(aliado).imbuida = { a, ...(b && { b }), ateTick:s.tick+ticksDe(artifice ? 13000 : 10000), donoId:e.id, cargas:artifice ? 6 : 5 };
}

export function reagirAoAcerto(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade, h: Habilidade, acao: number, out: EventoSimulacao[]) {
  const m = e.retorta?.imbuida;
  if (m && m.ateTick>s.tick && !h.tags.includes('ultimate') && !m.acoes?.includes(acao) && m.cargas>0) {
    const dono = buscarEntidade(s,m.donoId);
    if (dono && vivo(dono) && podeAjudar(dono,e,ctx.modo)) {
      m.acao = acao;
      (m.acoes ??= []).push(acao);
      m.cargas--;
      if (!m.avisou) { m.avisou = true; acertoImbuidoDaVia(s,ctx,dono,out); }
      revestirGolpe(s,ctx,dono,e,o,m,out);
    }
  }
  for (const d of o.retorta?.mutacoes ?? []) {
    if (d.ateTick>s.tick && contem(d,'cristal') && vivo(o)) {
      revidar(s,ctx,o,d,out);
    }
  }
}
function pulso(s:EstadoJogo,ctx:ContextoSimulacao,e:Entidade,d:Dose,antes:Celula,out:EventoSimulacao[]) {
  const termina = d.ateTick<=s.tick;
  if (!termina) aoMover(s,ctx,e,d,antes,out);
  const moveu = distancia(e,antes)>=1;
  if (contem(d,'fulminato') && (moveu || termina)) explosao(s,ctx,e,termina?e:antes,d,termina?3:1.6,termina?1:0.28,out);
  if (termina) {
    if (d.armadura) explosao(s,ctx,e,e,d,3,d.armadura * 0.18,out);
    if (par(d,'eter','resina') || par(d,'eter','fulminato')) for (const o of proximos(s,ctx,e,e,3)) deslocar(s,ctx,o,e,3);
    return;
  }
  const eter=contem(d,'eter'), cola=contem(d,'resina');
  if (moveu && (cola || contem(d,'oleo'))) {
    // O polo da dose acompanha quem bebeu. O rastro leva só o material derramado.
    const r = eter ? deixarResiduo(s,e,antes,cola?'resina':'oleo') : deixarResiduo(s,e,antes,d.a,d.b);
    if (cola && distancia(antes,e)<=3 && !r.frascoId) r.escorreAte=ponto(e);
  }
  if (moveu && eter) {
    const n = atrairEscombros(s,ctx,e,d,e,RAIO_ETER,vagasDeEscombros(s,e),out);
    if (n) d.detritos = (d.detritos ?? 0) + n;
  }
  if (moveu && (eter || cola)) for (const o of proximos(s,ctx,e,e,eter?RAIO_ETER:2.25).slice(0,eter?6:2)) {
    if ((o.tracao?.fim??0)>s.tick) continue;
    if (eter) puxarPeloEter(s,ctx,o,e,RAIO_ETER);
    else deslocar(s,ctx,o,e,-1);
  }
  if (moveu && (contem(d,'mercurio') || contem(d,'oleo'))) {
    for (const o of proximos(s,ctx,e,e,1.6)) {
      if (e.retorta?.tocados?.includes(o.id)) continue;
      e.retorta?.tocados?.push(o.id);
      ferir(s,ctx,e,o,d.a,0.62,out,d);
      if (d.presa!==o.id) deslocar(s,ctx,o,e,2);
    }
  }
  if (contem(d,'enxofre') && (d.ateTick-s.tick)%36===0) marcarCalor(s,ctx,e,d,out);
}

const SEGUNDO = ticksDe(1000);

function regenerar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dose: CuraDaBebida, out: EventoSimulacao[]) {
  const tempo = s.tick - dose.inicioTick;
  if (tempo <= 0 || s.tick > dose.ateTick || e.hp >= e.hpMax) return;
  const parcial = tempo % SEGUNDO;
  if (parcial && s.tick !== dose.ateTick) return;
  // Arredondar os totais preserva frações de HP entre pulsos e os 0,4 s finais da Fermentação.
  const porSegundo = e.hpMax * curaDaBebidaPctPorS(ctx, e, dose.a) * potenciaMistura(dose) / 100;
  const anterior = tempo - (parcial || SEGUNDO);
  const valor = Math.round(porSegundo * tempo / SEGUNDO) - Math.round(porSegundo * anterior / SEGUNDO);
  if (valor > 0) aplicarEfeito(s, ctx, e, construirEfeito('cura', { valor }), { id: e.id, ...ponto(e), habilidadeId: idFormula(dose.a) }, null, out);
}

export function processarCorpo(s:EstadoJogo,ctx:ContextoSimulacao,out:EventoSimulacao[]) {
  for (const e of s.entidades) {
    if (e.tracao && (s.tick >= e.tracao.fim || !vivo(e))) delete e.tracao;
    const r=e.retorta;
    if (!r) continue;
    if (!vivo(e)) { delete e.retorta; continue; }
    if (r.gesto && r.gesto.fim <= s.tick) delete r.gesto;
    if (r.imbuida && (r.imbuida.ateTick<=s.tick || r.imbuida.cargas<=0)) delete r.imbuida;
    if (r.rupturaAte && r.rupturaAte<=s.tick) delete r.rupturaAte;
    if (r.curas) {
      for (const cura of r.curas) regenerar(s, ctx, e, cura, out);
      if (r.curas.some(c => c.ateTick <= s.tick)) r.curas = r.curas.filter(c => c.ateTick > s.tick);
      if (!r.curas.length) delete r.curas;
    }
    if (!r.mutacoes?.length) continue;
    for (const d of r.mutacoes) {
      expirarCapturas(d,s.tick);
      if ((d.ateTick-s.tick)%12===0) pulso(s,ctx,e,d,r.anterior??e,out);
    }
    if (r.mutacoes.some(d=>(d.ateTick-s.tick)%12===0)) r.anterior=ponto(e);
    if (r.mutacoes.some(m=>m.ateTick<=s.tick)) r.mutacoes=r.mutacoes.filter(m=>m.ateTick>s.tick);
  }
}
