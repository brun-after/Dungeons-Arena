import { celulaOcupada, chebyshev } from '../combat/geometria';
import { tiroLivre } from '../combat/linha-de-tiro';
import { mestre, servoReal } from '../combat/dominio-mortos';
import { frontAtivo } from '../combat/ordens-horda';
import type { ContextoSimulacao } from '../core/contexto';
import type { Celula } from '../core/comandos';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { celulaLivre, planejarCaminho } from '../world/movimento';
import { emPasso, vivo, type Entidade, type EstadoIa } from './entidade';
import { alvoDaIa } from './ia-estranhamento';

export function distribuir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, x: Entidade, distancia: number) {
  const caster = e.invocacao?.modo === 'caster';
  let ocupantes = 0, frentes = 0;
  for (const a of s.entidades) {
    if (a === e || !a.invocacao || a.invocacao.donoId !== e.invocacao?.donoId || a.ia?.alvoId !== x.id || !vivo(a)) continue;
    if (a.invocacao.modo !== 'caster') frentes++;
    ocupantes++;
  }
  if (caster) return distancia * .4 + ocupantes * .5 - (frentes >= 2 ? 2 : 0)
    - (ctx.conteudo.presets.get(x.preset)?.apoio ? 2 : 0) + (tiroLivre(s,ctx,e,x,e) ? 0 : 4) + x.hp/x.hpMax;
  return distancia + (frentes === 1 ? -1 : frentes > 1 ? 2 : 0) + (ocupantes >= 3 ? 1 : 0);
}

function vagas(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, centro: Celula, raio: number, fila: Entidade[]) {
  const celulas: Celula[] = [];
  for (let i = -raio; i <= raio; i++) for (let j = -raio; j <= raio; j++) {
    const x = centro.x + i, y = centro.y + j;
    if (!i && !j || !celulaLivre(e,x,y,s,ctx)) continue;
    if (!fila.some(a => {
      const c = a.caminho.at(-1) ?? celulaOcupada(a);
      return a !== e && c.x === x && c.y === y;
    })) celulas.push({x,y});
  }
  return celulas;
}

/** Na defensiva segura a linha. Em ataque, o segundo Front fecha o lado oposto. */
export function posicionar(s: EstadoJogo,ctx: ContextoSimulacao,e: Entidade,alvo: Entidade,protegido?: Entidade) {
  const inv = e.invocacao;
  if (!inv || e.acao || emPasso(e) || !servoReal(e)) return false;
  const perigo = inv.perigoHorda;
  const caster = inv.modo === 'caster';
  const fugir = perigo && perigo.ate > s.tick && chebyshev(e,perigo) <= perigo.raio;
  if (!fugir && caster && s.tick >= (e.ia?.proximoAtaqueTick ?? 0)) return false;
  if (!fugir && (e.caminho.length || (inv.reposicionarEm ?? 0) > s.tick)) return !caster && chebyshev(e,alvo)>1 && (!!protegido || !!e.caminho.length);
  inv.reposicionarEm = s.tick + ticksDe(400);
  const fila = s.entidades.filter(a => a.invocacao?.donoId === inv.donoId && servoReal(a) && vivo(a));
  const fronts = fila.filter(a => a !== e && frontAtivo(a,s.tick));
  const distancia = chebyshev(e,alvo);
  let pos: Celula | undefined;
  if (fugir) {
    pos = vagas(s,ctx,e,e,1,fila).filter(c => chebyshev(c,perigo) > chebyshev(e,perigo))
      .sort((a,b) => chebyshev(b,perigo)-chebyshev(a,perigo))[0];
  } else if (caster) {
    const frente = fronts.sort((a,b)=>chebyshev(a,alvo)-chebyshev(b,alvo))[0];
    const custo = (c: Celula) => {
      const d = chebyshev(c,alvo);
      const atras = frente && d > chebyshev(frente,alvo) && chebyshev(c,frente) <= 3;
      return Math.abs(d-4) + (d < 3 ? 3 : 0) + (atras ? 0 : 2) + (tiroLivre(s,ctx,c,alvo,e) ? 0 : 6)
        + (protegido ? Math.max(0,chebyshev(c,protegido)-3) : 0);
    };
    let nota = custo(e);
    for (const c of vagas(s,ctx,e,e,1,fila)) {
      const n = custo(c);
      if (n < nota) { nota = n; pos = c; }
    }
  } else if (protegido) {
    const custo = (c: Celula) => chebyshev(c,alvo) * 5 + chebyshev(c,e);
    pos = vagas(s,ctx,e,protegido,1,fila).sort((a,b)=>custo(a)-custo(b))[0];
    if (chebyshev(e,protegido) === 1 && (!pos || custo(pos) >= custo(e))) return distancia > 1;
  } else {
    const outro = fronts.find(a=>a.ia?.alvoId === alvo.id && chebyshev(a,alvo) === 1 && (distancia > 1 || a.id < e.id));
    if (outro) {
      const lado = (c: Celula) => (c.x-alvo.x)*(outro.x-alvo.x)+(c.y-alvo.y)*(outro.y-alvo.y);
      if (distancia === 1 && lado(e) < 0) return false;
      pos = vagas(s,ctx,e,alvo,1,fila).filter(c=>lado(c)<0).sort((a,b)=>chebyshev(e,a)-chebyshev(e,b))[0];
    }
  }
  if (!pos || !chebyshev(pos,e)) return !caster && !!protegido && distancia > 1;
  planejarCaminho(e,pos,ctx,s.tick,[],ctx.balance.ia.maxPassosPerseguicao);
  return e.caminho.length > 0 || e.waypoints.length > 0;
}

function visivel(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, x: Entidade) {
  return vivo(x) && chebyshev(e,x) <= Math.min(8,ctx.balance.ia.perseguicaoMaxCelulas) &&
    alvoDaIa(s,ctx,e,x) && tiroLivre(s,ctx,e,x,e);
}

/** A leitura do dono continua a cargo de perceberComando, com seu tempo e sua rolagem. */
export function lerLinha(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade) {
  const t = s.tick;
  if (e.invocacao || e.acao || (ia.focoAte ?? 0) > t || (ia.enganoAte ?? 0) > t ||
    (ia.estranhoAteTick ?? 0)>t || e.efeitos.some(f=>f.tipo === 'desafiado' && f.ateTick > t)) return;
  const frente = ia.ameacaFront && (ia.ameacaFrontAte ?? 0)>t && buscarEntidade(s,ia.ameacaFront);
  if (frente && frente !== alvo && frontAtivo(frente,t) && chebyshev(frente,e)<=2 && visivel(s,ctx,e,frente) &&
      (e.nivel < 41 || (ia.alertaDoBando ?? 0) <= t && e.nivel < 81)) {
    ia.focoAte = t + ticksDe(650);
    return frente;
  }
  if (e.nivel <= 20 || (ia.rondaHordaAte ?? 0) > t || (ia.alertaDoBando ?? 0) > t) return;
  const dono = servoReal(alvo) && alvo.invocacao ? buscarEntidade(s,alvo.invocacao.donoId) : alvo;
  if (!dono || !mestre(dono) || !vivo(dono) || dono.movimentoClasse?.modo?.tipo === 'nevoa') return;
  ia.rondaHordaAte = t + ticksDe(400);
  const fila = s.entidades.filter(a=>a.invocacao?.donoId === dono.id && servoReal(a) && !a.invocacao.posto && visivel(s,ctx,e,a));
  const fronts = fila.filter(a=>frontAtivo(a,t));
  const casters = fila.filter(a=>a.invocacao?.modo === 'caster' && a !== alvo && chebyshev(a,e) <= (e.nivel >= 41 ? 7 : 4));
  const exposto = (a: Entidade) => !fronts.some(f=>chebyshev(f,a)<=2 && chebyshev(e,f)<chebyshev(e,a));
  const veterano = e.nivel >= 81;
  // Evita que o bando inteiro abandone a frente para caçar um único alvo.
  const candidato = casters.filter(a=> (exposto(a) || e.nivel >= 41 && (!frontAtivo(alvo,t) || e.nivel >= 61)) &&
    !s.entidades.some(b=>b !== e && b.equipe === e.equipe && vivo(b) && (b.ia?.miraHorda === a.id && (b.ia.miraHordaEm ?? 0) >= t || b.ia?.alvoId === a.id)))
    .sort((a,b)=>Number(!!b.acao && veterano)-Number(!!a.acao && veterano) || Number(exposto(b))-Number(exposto(a)) || chebyshev(e,a)-chebyshev(e,b))[0];
  if (!candidato) { delete ia.miraHorda; return; }
  if (ia.miraHorda !== candidato.id) {
    ia.miraHorda = candidato.id;
    ia.miraHordaEm = t + ticksDe(veterano && (candidato.acao || casters.length > fronts.length) ? 500 : 850);
    ia.rondaHordaAte = ia.miraHordaEm;
    if (dono.dominioMortos) dono.dominioMortos.alertaCasterAte = Math.max(dono.dominioMortos.alertaCasterAte ?? 0,ia.miraHordaEm);
    return;
  }
  if ((ia.miraHordaEm ?? 0)>t) return;
  delete ia.miraHorda;
  ia.focoAte = t + ticksDe(1600);
  if (e.nivel >= 41) ia.desvioHordaAte = t + ticksDe(1200);
  return candidato;
}

export function flanquear(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Celula) {
  if ((ia.desvioHordaAte ?? 0)<=s.tick || chebyshev(e,alvo)<3) return alvo;
  const f = s.entidades.find(a=>frontAtivo(a,s.tick) && a.equipe !== e.equipe && chebyshev(a,e)<=2 && chebyshev(a,alvo)<chebyshev(e,alvo));
  if (!f) return alvo;
  const dx = Math.sign(alvo.x-e.x), dy = Math.sign(alvo.y-e.y);
  const lado = (f.x-e.x)*dy - (f.y-e.y)*dx >= 0 ? 1 : -1;
  const pos = {x:e.x+dx-lado*dy, y:e.y+dy+lado*dx};
  return celulaLivre(e,pos.x,pos.y,s,ctx) ? pos : alvo;
}
