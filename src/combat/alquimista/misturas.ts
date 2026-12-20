// Só os pares em que uma substância muda o movimento da outra precisam
// de uma regra aqui. Os demais compõem aderência, mira, divisão e ricochete.
import { atrairEscombros, vagasDeEscombros } from './escombros';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { tiroLivre } from '../linha-de-tiro';
import { aquecido, deslocar, distancia, ponto, proximos } from './impactos';
import { contem, livre, par, type Bomba, type Residuo } from './tipos';

export function emVoo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, idade: number, out: EventoSimulacao[]) {
  if (!b.b || b.sequencia || b.fragmento) return;
  if (par(b,'fulminato','enxofre') && idade % 3 === 1 && !b.manipulada) {
    const alvo = b.alvo && buscarEntidade(s,b.alvo);
    if (alvo && !aquecido(s,alvo) && proximos(s,ctx,e,b,8).some(o=>aquecido(s,o))) delete b.alvo;
  }
  if (!contem(b,'eter') || !contem(b,'mercurio') && !contem(b,'enxofre') || idade % 12) return;
  const foco = ponto(b);
  const n = atrairEscombros(s,ctx,e,b,b,3,vagasDeEscombros(s,e),out);
  if (n) b.detritos = (b.detritos ?? 0) + n;
  for (const o of proximos(s,ctx,e,b,3).slice(0,6)) if (o.id !== b.alvo && (o.tracao?.fim??0)<=s.tick) deslocar(s,ctx,o,foco,-1);
  for (const carga of s.bombas ?? []) {
    if (carga === b || carga.donoId !== e.id || !livre(carga) || (carga.controleAte ?? 0) > s.tick || distancia(carga,b)>3 || !tiroLivre(s,ctx,ponto(carga),foco)) continue;
    const d = Math.max(1,distancia(carga,b));
    carga.vx = (b.x-carga.x)*0.22/d; carga.vy = (b.y-carga.y)*0.22/d;
    carga.chegada = s.tick+8; carga.manipulada = true;
  }
}

export function quicarHospedeiro(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba, o: Entidade, out: EventoSimulacao[]) {
  if (!par(b,'mercurio','resina') || b.movida) return;
  const empurrao = out.some(f => f.t==='deslocado' && f.id===o.id && f.causa==='empurrao');
  if (!empurrao && distancia(b,o)<1.5) return;
  // Prolonga o impulso uma única vez. Se a parede impedir o avanço, devolve a criatura.
  const origem = ponto(b);
  if (!deslocar(s,ctx,o,origem,2)) deslocar(s,ctx,o,origem,-2);
  b.movida = true;
}

export function marcarTrilha(s: EstadoJogo, b: Bomba, r: Residuo) {
  if (!b.b || b.sequencia) return;
  if (contem(b,'fulminato')) r.rastro = b.id;
  if (contem(b,'resina')) r.endureceEm ??= s.tick+ticksDe(800);
}

export function acenderTrilha(s: EstadoJogo, b: Bomba) {
  if (!par(b,'oleo','fulminato')) return;
  const caminho = s.residuos?.filter(r => r.donoId === b.donoId && r.rastro === b.id && r.ateTick>s.tick).reverse() ?? [];
  for (const [i,r] of caminho.entries()) {
    r.acendeEm = s.tick + i*4;
    delete r.rastro;
  }
}
