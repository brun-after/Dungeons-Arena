import type { Celula } from '../../../core/comandos';
import { ciclo, unitario, type LotesAlquimicos as Palco } from './retorta-lotes';

export const marfim = 0xffeac0;
export const prata = 0xd3e8e0;
export const brasa = 0xdb5924;
export const fuligem = 0x261c28;
export const pulso = (t:number) => .5+.5*Math.sin(t);
export const abrir = (k:number) => .15+.85*(1-(1-unitario(k*5))**3);

/** O pé das pontas permanece sobre a superfície mesmo quando elas se inclinam. */
export function lasca(p:Palco, o:Celula, yaw:number, inclinacao:number, altura:number, largura:number,
  base:number, ponta:number, suspensa=0) {
  const d = altura*Math.sin(inclinacao);
  const z = p.altura(o.x,o.y)+suspensa+altura*Math.cos(inclinacao);
  p.peca('gema',base,o.x+d*Math.sin(yaw),o.y+d*Math.cos(yaw),z,largura,altura,largura*.61,inclinacao,yaw,0,ponta);
}

export function chama(p:Palco, o:Celula, z:number, t:number, yaw:number, tamanho:number, cor=brasa) {
  const h = tamanho*(.61+.21*pulso(t*9+o.x)+.14*pulso(t*13+o.y));
  const incl = .24+.31*pulso(t*5.7+yaw);
  p.peca('labareda',cor,o.x+h*.2*Math.sin(yaw),o.y+h*.2*Math.cos(yaw),z+h*.84,
    tamanho*.45,h,tamanho*.38,incl,yaw,.12*Math.sin(t*6),marfim);
}

/** Um fio afilado com uma frente móvel. A curva baixa conserva os extremos exatos do golpe. */
export function fio(p:Palco, de:Celula, ate:Celula, z:number, h:number, t:number, cor:number,
  outra:number, arco=.3, lado=.18, n=8) {
  const dx=ate.x-de.x, dy=ate.y-de.y;
  const d=Math.hypot(dx,dy);
  if(d<.05 && Math.abs(z-h)<.05) return;
  const inv=1/Math.max(.1,d), fase=ciclo(t);
  let x=de.x,y=de.y,alto=z;
  for(let j=1;j<=n;j++) {
    const k=j/n;
    const c=Math.sin(k*Math.PI);
    const onda=c*(lado+.036*Math.sin(k*8-t*4))*inv;
    const a=de.x+k*dx-onda*dy, b=de.y+k*dy+onda*dx;
    const altura=z+(h-z)*k+c*(arco+.045*Math.cos(t*6+k*12));
    const avanco=unitario(1-Math.abs(fase-(j-.5)/n)*5);
    const r=(.004+.011*c+.011*avanco)*Math.min(1,d+.3);
    p.ligar('fita',avanco>.6?outra:cor,x,y,alto,a,b,altura,r,outra);
    if (j-1<=fase*n && fase*n<j) {
      const f=fase*n-(j-1);
      p.peca('halo',outra,x+(a-x)*f,y+(b-y)*f,alto+(altura-alto)*f,.19,.125,.19,0,0,0,cor);
    }
    x=a; y=b; alto=altura;
  }
}

/** Construir cada rastro ao longo do eixo local +Z acompanha curvas e ladeiras. */
export function veio(p:Palco, tipo:'petroleo'|'azougue'|'seiva', de:Celula, ate:Celula,
  largura:number, base:number, borda:number, espessura=.086) {
  const dx=ate.x-de.x, dy=ate.y-de.y;
  const x=(de.x+ate.x)*.5, y=(de.y+ate.y)*.5;
  const d=Math.hypot(dx,dy);
  const declive=Math.atan2(p.altura(de.x,de.y)-p.altura(ate.x,ate.y),Math.max(d,.1));
  p.peca(tipo,base,x,y,p.altura(x,y)+.031,largura,espessura,d*.55+largura*.42,
    declive,Math.atan2(dx,dy),0,borda);
}
