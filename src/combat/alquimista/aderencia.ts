// 21/12/2026: a ligação entre criaturas pertence ao frasco. A gota que ele
// deixou pode vencer ou reagir com outra fórmula sem separar as vítimas.
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { provocarPorAderencia } from '../../entities/ia';
import { invalidarVizinhanca } from '../../entities/vizinhanca';
import { podeFerir } from '../../modos/relacao';
import { celulaLivrePara } from '../../world/colisao';
import { linhaAte, reposicionar, terrenoParaDeslocamento } from '../efeitos-instantaneos';
import { tiroLivre } from '../linha-de-tiro';
import { deslocar, distancia, ponto, proximos } from './impactos';
import { origemTracao, registrarTracao } from './tracao';
import type { Bomba, Residuo } from './tipos';

/** Uma visita por criatura, inclusive quando a fileira já está toda em contato.
 * Os resíduos soltos perdem a ligação à distância. Os frascos acompanham o grupo. */
export function vincular(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Bomba | Residuo, out: EventoSimulacao[]) {
  const frasco = 'chegada' in r;
  const vistos = new Set<string>();
  const fontes: Entidade[] = [];
  const aderidos: NonNullable<Residuo['aderidos']> = [];
  function incluir(o: Entidade, de?: string, novo = false) {
    if (vistos.has(o.id) || !vivo(o) || !podeFerir(e,o,ctx.modo) ||
        o.efeitos.some(f=>f.tipo==='imune_dano' && f.ateTick>s.tick)) return;
    vistos.add(o.id);
    fontes.push(o);
    if (frasco && novo) provocarPorAderencia(s,ctx,e,o,out);
    if (o.id !== r.presa) aderidos.push({id:o.id,...(de && {de})});
  }
  const host = r.presa && buscarEntidade(s,r.presa);
  if (host) {
    incluir(host,undefined,!r.aderidos);
    // Não registre uma primeira adesão enquanto a criatura ainda é imune.
    if (frasco && !r.aderidos && !vistos.has(host.id)) return fontes;
  }
  for (const a of r.aderidos??[]) {
    const o = buscarEntidade(s,a.id);
    if (o) incluir(o,a.de);
  }
  if (!frasco && r.escorreAte && !r.presa) for (const o of proximos(s,ctx,e,r,r.raio)) incluir(o);
  for (const o of fontes) {
    for (const vizinho of proximos(s,ctx,e,o,1.65)) incluir(vizinho,o.id,true);
  }
  if (aderidos.length || frasco) r.aderidos = aderidos;
  else delete r.aderidos;
  for (const a of aderidos) {
    if (frasco && (!a.de || !vistos.has(a.de)) && r.presa) a.de = r.presa;
    if (!a.de) continue;
    const de = buscarEntidade(s,a.de), alvo = buscarEntidade(s,a.id);
    if (!de || !alvo || !vistos.has(a.de) || (!frasco && distancia(de,alvo)>3) || !tiroLivre(s,ctx,de,alvo)) {
      if (!frasco) delete a.de;
    } else if (distancia(de,alvo)>1.65 && (alvo.tracao?.fim??0)<=s.tick && !(frasco && r.arrastar)) {
      deslocar(s,ctx,alvo,de,-1);
    }
  }
  return fontes;
}

/** Resolve o deslocamento célula a célula. Todos avançam juntos até a primeira
 * barreira, sem bloquear o passo seguinte com a posição anterior de um vizinho. */
function moverGrupo(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, alvo: Entidade, grupo: Entidade[],
  atrair: boolean, movidos: Set<string>) {
  if (movidos.has(alvo.id)) return;
  const moveis = grupo.filter(o => !movidos.has(o.id) && o.arquetipo !== 'boss' &&
    !o.efeitos.some(f => f.ateTick > s.tick && (f.tipo === 'imune_dano' || f.tipo === 'firme')));
  if (!moveis.includes(alvo)) return;
  const d = distancia(alvo,dono);
  if (!d) return;
  // O mesmo impulso de um frasco solto, inclusive o alcance do recolhimento.
  const alcance = atrair ? -Math.min(d,12) : Math.min(4.32,10-d);
  if (!atrair && alcance <= 0) return;
  const destino = ponto({ x:alvo.x+(alvo.x-dono.x)*alcance/d, y:alvo.y+(alvo.y-dono.y)*alcance/d });
  const caminho = linhaAte(alvo,destino);
  const corpos = new Set(moveis);
  const fora = s.entidades.filter(o => !corpos.has(o));
  const origens = moveis.map(o => origemTracao(o,s.tick));
  let passos = 0;
  for (const c of caminho) {
    if (!atrair && distancia(c,dono)>10) break;
    const dx = c.x-alvo.x, dy = c.y-alvo.y;
    const livre = moveis.every(o => {
      const x = o.x+dx, y = o.y+dy;
      return (x !== dono.x || y !== dono.y) && terrenoParaDeslocamento(s,ctx,o,x,y) &&
        celulaLivrePara(o,x,y,fora,ctx.balance.colisao);
    });
    if (!livre) break;
    for (const o of moveis) reposicionar(o,o.x+dx,o.y+dy);
    passos++;
  }
  if (!passos) return;
  invalidarVizinhanca(s);
  for (const [i,o] of moveis.entries()) {
    const de = origens[i];
    if (de) registrarTracao(o,s.tick,de,atrair ? dono : destino,Math.min(32,6+passos*3));
    movidos.add(o.id);
  }
}

export function acompanharGrupo(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, b: Bomba, out: EventoSimulacao[], movidos: Set<string>) {
  if (!b.presa || b.transportada || b.fragmento || b.mina) return;
  const alvo = buscarEntidade(s,b.presa);
  if (!alvo || !vivo(alvo)) return;
  if (!b.aderidos || b.arrastar || s.tick%6===0) {
    const grupo = vincular(s,ctx,dono,b,out);
    if (b.arrastar) {
      moverGrupo(s,ctx,dono,alvo,grupo,b.arrastar==='atrair',movidos);
      delete b.arrastar;
    }
  }
  b.x=alvo.x; b.y=alvo.y;
}
