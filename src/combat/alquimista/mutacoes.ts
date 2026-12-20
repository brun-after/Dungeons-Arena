import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { aplicarEfeito, movimentoBloqueado } from '../efeitos';
import { empurrar } from '../efeitos-instantaneos';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { recolherDestrocos } from '../telecinese';
import { deixarResiduo } from './campos';
import { deslocar, distancia, explosao, ferir, ponto, presa, propriedade, proximos } from './impactos';
import { contem, par, type Dose } from './tipos';

export function blindar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, d: Dose) {
  const usados = (s.residuos ?? []).reduce((n,r)=>n+(r.donoId===e.id ? r.detritos ?? 0 : 0),0);
  if (usados >= 6) return 0;
  const pecas = recolherDestrocos(s,ctx,e,e,'telecinese_puxao',{minimo:1,limite:6-usados});
  d.armadura = pecas?.reduce((n,o)=>n+o.quantidade,0) ?? 0;
  return d.armadura;
}

// O movimento do jogador aponta a próxima quicada. Sem entrada, conserva o impulso.
function rolar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, d: Dose, antes: Celula, out: EventoSimulacao[]) {
  if (movimentoBloqueado(e,s.tick) || e.morto || (d.quicou ?? 0)>=4) return;
  let x = Math.sign(e.x-antes.x) || 0, y = Math.sign(e.y-antes.y) || 0;
  if (!x && !y) { x = d.rumoX ?? 0; y = d.rumoY ?? 0; }
  if (!x && !y) return;
  const andar = () => empurrar(s,ctx,e,{x:e.x-x,y:e.y-y},1);
  if (!andar()) {
    if (!contem(d,'mercurio')) { delete d.rumoX; delete d.rumoY; return; }
    d.quicou = (d.quicou ?? 0)+1;
    if (contem(d,'fulminato')) explosao(s,ctx,e,e,d,2,0.6,out);
    if (d.presa) {
      const o = buscarEntidade(s,d.presa);
      if (o && vivo(o) && podeFerir(e,o,ctx.modo) && distancia(e,o)<3) deslocar(s,ctx,o,e,3);
      delete d.presa;
    }
    const alvo = contem(d,'enxofre') && presa(s,ctx,e,e);
    x = alvo ? Math.sign(alvo.x-e.x) : -x;
    y = alvo ? Math.sign(alvo.y-e.y) : -y;
    andar();
  }
  d.rumoX=x; d.rumoY=y;
  if (par(d,'oleo','mercurio') && d.quicou) andar();
}

export function aoMover(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, d: Dose, antes: Celula, out: EventoSimulacao[]) {
  if (contem(d,'oleo') || contem(d,'mercurio')) rolar(s,ctx,e,d,antes,out);
  if (par(d,'eter','cristal')) {
    for (const p of s.projeteis) {
      if (p.habilidadeId.startsWith('ult_') || ctx.conteudo.definicoes.get(p.habilidadeId)?.base.tags.includes('ultimate')) continue;
      if (!podeFerir(e,{id:p.donoId,equipe:p.equipeDono},ctx.modo) || distancia(e,p)>2.6 || !tiroLivre(s,ctx,e,ponto(p))) continue;
      if (p.dirX*(p.x-e.x) + p.dirY*(p.y-e.y) >= 0) continue;
      const n = Math.max(0.01,distancia(p,e));
      p.dirX=(e.y-p.y)/n; p.dirY=(p.x-e.x)/n;
    }
  }
  const movendo = distancia(antes,e)>0;
  if (par(d,'resina','oleo') && !movendo && d.presa) {
    const o=buscarEntidade(s,d.presa);
    if (o && vivo(o) && distancia(e,o)<3 && podeFerir(e,o,ctx.modo)) propriedade(s,ctx,e,o,d,e,out);
    delete d.presa;
  }
  if (!movendo) return;
  if (par(d,'cristal','oleo')) {
    for (const o of proximos(s,ctx,e,antes,3).slice(0,4)) {
      if ((o.x-e.x)*(e.x-antes.x)+(o.y-e.y)*(e.y-antes.y)>0) continue;
      ferir(s,ctx,e,o,'cristal',0.24,out,undefined,1);
      deslocar(s,ctx,o,e,1);
    }
  }
  if (contem(d,'resina') && (contem(d,'mercurio') || contem(d,'oleo'))) {
    if (!d.presa) d.presa = proximos(s,ctx,e,antes,1.6).find(o=>o.arquetipo!=='boss')?.id ?? '';
    const o = d.presa && buscarEntidade(s,d.presa);
    if (o && distancia(e,o)<=4 && tiroLivre(s,ctx,e,o) && podeFerir(e,o,ctx.modo)) deslocar(s,ctx,o,e,-2);
    else delete d.presa;
  }
}

export function revidar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, d: Dose, out: EventoSimulacao[]) {
  if (contem(d,'resina')) deixarResiduo(s,e,e,'resina','cristal');
  if (contem(d,'fulminato')) { explosao(s,ctx,e,e,d,2,0.48,out); return; }
  for (const alvo of proximos(s,ctx,e,e,3).slice(0,4)) {
    ferir(s,ctx,e,alvo,'cristal',0.26,out,undefined,1);
    if (contem(d,'mercurio')) {
      const outro = proximos(s,ctx,e,alvo,3).find(o=>o!==alvo);
      if (outro) ferir(s,ctx,e,outro,'mercurio',0.18,out,undefined,1);
    }
  }
}

export function marcarCalor(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, d: Dose, out: EventoSimulacao[]) {
  const o = presa(s,ctx,e,e);
  if (!o) return;
  aplicarEfeito(s,ctx,o,construirEfeito('marcado',{duracaoMs:850}),{id:e.id,...ponto(e)},null,out,false);
  if (contem(d,'cristal')) ferir(s,ctx,e,o,'cristal',0.35,out);
}
