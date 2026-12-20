import { DURACAO_CAPTURA_VISUAL, type FocoDeCaptura } from '../../../combat/alquimista/tipos';
import { posicaoTracao } from '../../../combat/alquimista/tracao';
import type { UltimateAlquimica } from '../../../combat/alquimista/ultimates-tipos';
import type { Celula } from '../../../core/comandos';
import { buscarEntidade, type EstadoJogo } from '../../../core/estado';
import { ciclo, unitario, type LotesAlquimicos as Palco } from './retorta-lotes';
import { alturaBomba, faseNucleo, TINTA } from './retorta-visual';
export { posicaoTracao } from '../../../combat/alquimista/tracao';

/** A carga adesiva se prende ao ombro e deixa o rosto e a barra de vida livres. */
export function ancoraVisual(c: Celula) {
  return 'presa' in c && c.presa && 'raio' in c ? { x:c.x+.38, y:c.y-.38 } : c;
}

function alturaDoCentro(p:Palco,s:EstadoJogo,c:Celula) {
  const piso = p.altura(c.x,c.y);
  if ('tipo' in c && 'capturados' in c) return piso + 2.27*faseNucleo(c as UltimateAlquimica,s.tick).escala;
  return piso + ('presa' in c && c.presa ? 1.19 : 'hp' in c ? .87 : .49);
}

/** Um pulso afilado. A cauda fina fica sempre do lado da origem. A cabeça acelera até o centro. */
export function fluxo(p:Palco, de:Celula, ate:Celula, z:number, h:number, k:number, cor:number, rocha=false) {
  const dx=ate.x-de.x, dy=ate.y-de.y, d=Math.hypot(dx,dy);
  if (d<.15 || k<0 || k>=1) return;
  const curva=Math.min(.5,d*.1)/d;
  const cabeca=k*(.64+.36*k);
  const passo=Math.min(.082,.33/d);
  let x=0,y=0,altura=0;
  for(let i=0;i<=4;i++) {
    const u=Math.max(0,cabeca-(4-i)*passo), arco=4*u*(1-u);
    const a=de.x+dx*u-dy*curva*arco, b=de.y+dy*u+dx*curva*arco;
    const c=z+(h-z)*u+arco*(rocha?.53:.27);
    if(i && u>0) p.ligar('fita',cor,x,y,altura,a,b,c,.009*i,0xffebb6);
    x=a; y=b; altura=c;
  }
  const r=(rocha?.129:.084)*Math.min(1,(1-k)*6);
  p.peca('halo',cor,x,y,altura,r*3.4,r*3.4,r*3.4);
  p.peca(rocha?'pedra':'brilho',rocha?0xb58558:0xffeac5,x,y,altura,r,r*1.17,r,k*6,0,k*5,cor);
}

export function corposEmTracao(p: Palco, s:EstadoJogo, vista?:readonly number[]) {
  let vistos=0;
  for (const e of s.entidades) {
    const a=e.tracao;
    if (!a || e.morto || s.tick>=a.fim || s.tick<a.desde) continue;
    if (vista && (e.x < (vista[0]??0)-3 || e.y < (vista[1]??0)-3 ||
        e.x > (vista[2]??Infinity)+3 || e.y > (vista[3]??Infinity)+3)) continue;
    const atual=posicaoTracao(e,s.tick);
    if (!atual) continue;
    if (++vistos>32) break;
    const foco = typeof a.centro==='string' ? buscarEntidade(s,a.centro) :
      s.residuos?.find(r=>r.id===a.centro) ?? s.ultimatesAlquimicas?.find(u=>u.id===a.centro) ?? s.bombas?.find(b=>b.id===a.centro);
    const destino=foco ?? { x:a.paraX,y:a.paraY };
    const cor=foco && 'a' in foco && foco.a==='resina' && !foco.b ? TINTA.resina : TINTA.eter;
    const k=unitario((s.tick-a.desde)/(a.fim-a.desde));
    const piso=p.altura(a.x,a.y);
    // A trilha curta acompanha o corpo. O fluxo acima dele aponta para a âncora mesmo se ela andar.
    const altura=p.altura(atual.x,atual.y);
    if (k>.01) {
      p.ligar('faisca',cor,a.x,a.y,piso+.14,atual.x,atual.y,altura+.28,.051*(1-k),0xffefc8);
    }
    fluxo(p,a,ancoraVisual(destino),piso+.65,alturaDoCentro(p,s,destino),k,cor);
  }
}

export function materiaEmTracao(p:Palco, s:EstadoJogo, alvo:Celula, foco:FocoDeCaptura) {
  if (!foco.capturasVisuais?.length) return;
  const h=alturaDoCentro(p,s,alvo);
  const ancora=ancoraVisual(alvo);
  for (const [i,de] of foco.capturasVisuais.entries()) {
    const k=(s.tick-de.tick)/DURACAO_CAPTURA_VISUAL;
    if (k<0 || k>=1) continue;
    if (de.id===undefined) {
      const pedra=de.tipo==='pedra';
      fluxo(p,de,ancora,p.altura(de.x,de.y)+(pedra?.13:.76),h,pedra ? Math.max(0,(k-(i%4)*.042)/(1-(i%4)*.042)) : k,TINTA.eter,pedra);
      continue;
    }
    if (de.tipo==='bomba') {
      const b=s.bombas?.find(o=>o.id===de.id);
      if (!b || (b.controleAte??0)>s.tick) continue;
      // No instante da captura, a trilha liga o ponto real de entrada ao primeiro arco orbital.
      const z=p.altura(b.x,b.y)+alturaBomba(b,s.tick);
      if ('id' in alvo && b.captura===alvo.id) fluxo(p,de,b,p.altura(de.x,de.y)+.7,z,Math.min(1,k*2),TINTA[b.a]);
      else fluxo(p,b,ancora,z,h,ciclo(k*1.5),TINTA[b.a]);
    } else {
      const tiro=s.projeteis.find(o=>o.id===de.id);
      if (tiro) fluxo(p,de,tiro,p.altura(de.x,de.y)+.72,p.altura(tiro.x,tiro.y)+.72,Math.min(1,2*k),TINTA.eter);
    }
  }
}
