import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { movimentoBloqueado } from '../efeitos';
import { avancar } from '../efeitos-instantaneos';
import { deixarResiduo } from './campos';
import { aplicarFormula, deslocar, distancia, explosao, ferir, ponto, presa, proximos } from './impactos';
import { contem, par, type Dose } from './tipos';

/** Cada uso distribui uma única reação entre os vizinhos do impacto, mesmo numa rajada. */
export function revestirGolpe(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, e: Entidade, o: Entidade, m: Dose, out: EventoSimulacao[]) {
  const centro = ponto(o);
  const fogo = contem(m,'fulminato');
  const cola = contem(m,'resina');
  const eter = contem(m,'eter');
  const vidro = contem(m,'cristal');
  const oleo = contem(m,'oleo');
  const quica = contem(m,'mercurio');
  const calor = contem(m,'enxofre');
  const proximo = calor ? presa(s,ctx,e,centro,o.id) : undefined;
  if (calor && distancia(o,e)<=3 && !movimentoBloqueado(e,s.tick)) avancar(s,ctx,e,o,1);
  const presos = par(m,'resina','mercurio') && s.residuos?.find(r=>r.donoId===dono.id && r.presa===o.id && par(r,'resina','mercurio'));
  if (presos) {
    for (const alvo of proximos(s,ctx,e,o,2).slice(0,4)) deslocar(s,ctx,alvo,e,3);
    presos.ateTick=s.tick;
    return;
  }
  if (cola) {
    const alvo = proximo ?? o;
    const r = deixarResiduo(s,dono,alvo,m.a,m.b);
    if (vivo(alvo) && !vidro && !oleo) r.presa = alvo.id;
  }
  if (calor && proximo && (fogo || eter)) {
    if (fogo) explosao(s,ctx,e,proximo,m,2,0.45,out);
    else for (const alvo of proximos(s,ctx,e,proximo,3)) deslocar(s,ctx,alvo,proximo,-2);
    return;
  }
  aplicarFormula(s,ctx,e,o,m.a,m.b,out);
  if (fogo) {
    if (oleo) deixarResiduo(s,dono,centro,'oleo','fulminato');
    if (!cola) explosao(s,ctx,e,quica ? o : centro,m,2,0.38,out);
    if (eter) for (const alvo of proximos(s,ctx,e,centro,3)) deslocar(s,ctx,alvo,centro,3);
  }
  if (oleo && (calor || eter)) {
    const alvo = proximo ?? o;
    deixarResiduo(s,dono,alvo,'oleo');
    deslocar(s,ctx,alvo,e,2);
  }
  if (quica && !cola && distancia(o,centro)<2) deslocar(s,ctx,o,{ x:2*o.x-e.x,y:2*o.y-e.y },2);
  if (quica && eter) for (const alvo of proximos(s,ctx,e,o,3)) deslocar(s,ctx,alvo,o,-1);
  if (!vidro) return;
  const alvos = proximos(s,ctx,e,centro,calor || oleo ? 5 : 3).filter(a=>a!==o).slice(0,3);
  for (const alvo of alvos) {
    if (oleo && (alvo.x-centro.x)*(centro.x-e.x)+(alvo.y-centro.y)*(centro.y-e.y)<0) continue;
    if (fogo) explosao(s,ctx,e,alvo,m,1.2,0.2,out);
    else ferir(s,ctx,e,alvo,'cristal',0.22,out,undefined,1);
    if (eter) deixarResiduo(s,dono,alvo,'eter','cristal').raio=1.8;
    if (quica || oleo) deslocar(s,ctx,alvo,e,2);
  }
}
