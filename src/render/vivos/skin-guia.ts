import { type Ossos, type PecaSombria, V } from './sombrio-base';
import { Alfaiate, ang, corte, curva, girar, pi, type Peso } from './skin-guia-malha';
import { cabeca } from './skin-guia-rosto';
import { tecidos, type Tecidos } from './skin-guia-tecidos';
import { membros } from './skin-guia-membros';

// Referência de 660 px do cabelo à média das solas. Ombros a 15%, bainha a 43%
// e joelhos a 70% da altura. O tronco acompanha a torção da pose Idle_Loop.
function tronco(c: Alfaiate, m: Tecidos) {
  const bacia = c.ponto('pelvis'), pescoco = c.ponto('neck_01'), cab = c.ponto('Head');
  const ombros = c.ponto('upperarm_l').sub(c.ponto('upperarm_r'));
  const giro = -Math.atan2(ombros.z,ombros.x);
  const local = (x: number, y: number, z: number) => {
    const f = curva(925,1450,y);
    return girar(V(x,y,z),giro).add(V(bacia.x*(1-f)+pescoco.x*f,0,bacia.z*(1-f)+(pescoco.z-43)*f));
  };
  const peso = (y: number): Peso => y < 1130 ? ['spine_02','pelvis',curva(903,1130,y)] : ['spine_03','spine_02',curva(1130,1350,y)];
  c.grade('Pescoço',m.pescoco,72,40,(u,v)=>{
    const p = cab.clone().lerp(pescoco,v).add(V(0,51-94*v,22-8*v));
    const r = 47 + 14*v**3;
    return [p.add(V(r*Math.sin(ang(u)),0,(r+4)*Math.cos(ang(u)))),['Head','spine_03',1-v]];
  });
  c.grade('Casaca',m.casaca,112,86,(u,v)=>{
    const a = ang(u), s = Math.sin(a), f = Math.cos(a);
    const [x,z,av] = corte(v,[[0,58,64,43],[.04,129,100,21],[.1,193,112,6],[.23,190,129,2],[.34,179,127],[.56,147,111],
      [.67,140,109],[.705,148,117],[.73,144,111],[.81,151,113],[.94,174,130],[.977,182,138],[1,181,137]]);
    const ruga = (2.6*Math.sin(29*v+8*s)+2.9*Math.sin(53*v-12*s))*Math.sin(v*pi)**2 + 1.4*Math.cos(13*a+4*v);
    const y = 1480-510*v - curva(.86,1,v)*24*Math.abs(s) - 19*curva(.1,.99,f)*(1-v);
    return [local((x+ruga)*s,y,(z+ruga)*f+av),peso(y)];
  });
  c.grade('Gola interna',m.sola,72,26,(u,v)=>{
    const a = ang(u), r = 62+v*v*40 + 2*Math.sin(16*v+Math.sin(a)*4);
    return [local(r*Math.sin(a),1495-v*88-46*Math.max(0,Math.cos(a))**5*(1-v),31+r*Math.cos(a)),'spine_03'];
  });
  c.grade('Gola alta',m.gola,92,24,(u,v)=>{
    const a = ang(u), f = Math.cos(a);
    const [x,z] = corte(v,[[0,99,110],[.04,100,111],[.18,90,104],[.65,96,112],[1,153,132]]);
    const y = 1540-128*v-(1-v)*(48*curva(-.57,.8,f)+62*Math.max(0,f)**8)-30*curva(.28,1,f)*v;
    return [local(Math.sin(a)*x,y,34+z*f),'spine_03'];
  });
  for (const s of [-1,1]) {
    const osso = s>0 ? 'upperarm_l' : 'upperarm_r';
    const ombro = c.ponto(osso), cotovelo = c.ponto(s>0?'lowerarm_l':'lowerarm_r');
    c.grade('Sobremanga',m.gola,64,36,(u,v)=>{
      const a = ang(u), r = 68+8*Math.sin(pi*v)+6*v**5;
      const p = ombro.clone().lerp(cotovelo,.19+.68*v);
      const onda = 3*Math.cos(6*a+v*4);
      p.add(girar(V((r+onda)*Math.sin(a),16*s*Math.sin(a)*v,(r+onda+6)*Math.cos(a)),giro));
      return [p,osso];
    });
    // A manteleta cobre o ombro e acompanha o braço ao levantar a mão.
    c.grade('Manteleta',m.manteleta,64,38,(u,v)=>{
      const a = ang(u), f = Math.cos(a), lado = Math.sin(a);
      const [x,z] = corte(v,[[0,0,0],[.045,39,57],[.12,67,87],[.25,78,99],[.56,85,102],[.85,92,107],[1,94,110]]);
      const y = 1488-251*v + 58*(1-s*lado)*v - 12*Math.abs(f)*v;
      const centro = ombro.clone().lerp(cotovelo,Math.max(0,(ombro.y-y)/(ombro.y-cotovelo.y)));
      const dobra = 6*Math.sin(7*a+v*4)*v;
      const p = girar(V((x+dobra)*lado,y,(z+dobra)*f),giro);
      p.x += centro.x - s*13*(1-v);
      p.z += centro.z;
      return [p,[osso,'spine_03',curva(0,.17,v)*curva(-1,-.75,s*lado)]];
    });
  }
  for (const diagonal of [false,true]) {
    // Reduz a folga nas costas, onde não há fecho nem a frente das coxas.
    const profundidade = (a:number, r:number) => {
      const f = Math.cos(a);
      return (r-39)*f+(diagonal?24:18) + (diagonal?36:18)*Math.max(0,-f)**2;
    };
    const altura = (a: number) => diagonal ? 885 - 53*Math.sin(a) : 937;
    c.grade(diagonal?'Tahalí':'Cinturão',m.couro,96,14,(u,v)=>{
      const a = ang(u), y = altura(a)+(.5-v)*(diagonal?50:45);
      const r = (diagonal?198:178)+4*Math.sin(pi*v);
      return [local(r*Math.sin(a),y,profundidade(a,r)),peso(y)];
    });
    // Fivela retangular vazada com bisel contínuo.
    const x = diagonal ? -6 : -89;
    c.grade('Fivela',m.ouro,52,10,(u,v)=>{
      const a = ang(u), b = ang(v);
      const borda = (n: number) => Math.sign(n)*Math.abs(n)**.28;
      const dx = (diagonal?22:17)*borda(Math.sin(a))+4*Math.cos(b)*Math.sin(a);
      const y = altura((x+dx)/190) + 26*borda(Math.cos(a))+4*Math.cos(b)*Math.cos(a);
      return [local(x+dx,y,(diagonal?189:139)+5*Math.sin(b)),peso(y)];
    });
    for (const i of [-2,-1,1,2]) {
      c.grade('Passador', m.couro,24,12,(u,v)=>{
        const a = .52*i+.075*Math.sin(ang(u)), y = altura(a)+(.5-v)*66;
        const r = (diagonal?205:185)+7*Math.cos(ang(u));
        return [local(r*Math.sin(a),y,profundidade(a,r)),peso(y)];
      });
    }
  }
  // A correia lateral pende do cinto e acompanha a coxa a cada passada.
  c.grade('Correia do quadril',m.couro,32,28,(u,v)=>{
    const a = ang(u), ponta = curva(.88,1,v);
    const p = local(167+24*Math.sin(v*pi)+8*Math.cos(a),906-197*v,107+26*v+24*Math.sin(a)*(1-ponta));
    return [p,['thigh_l','pelvis',curva(0,1,v)]];
  });
}

export function vesteDoGuia(ossos: Ossos): PecaSombria {
  const c = new Alfaiate(ossos), m = tecidos();
  tronco(c,m);
  membros(c,m);
  cabeca(c);
  return { extras: c.extras, esconder: '.' };
}
