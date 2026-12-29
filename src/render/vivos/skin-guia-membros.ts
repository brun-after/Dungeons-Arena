import { V } from './sombrio-base';
import { Alfaiate, ang, corte, curva, girar, pi } from './skin-guia-malha';
import type { Tecidos } from './skin-guia-tecidos';

function braco(c: Alfaiate, m: Tecidos, s: number, lado: string) {
  const braco = 'upperarm_'+lado, ante = 'lowerarm_'+lado, mao = 'hand_'+lado;
  const a = c.ponto(braco), b = c.ponto(ante), d = c.ponto(mao);
  const centro = (v: number) => v<.5 ? a.clone().lerp(b,v*2) : b.clone().lerp(d,2*v-1);
  c.grade('Manga',m.manga,52,64,(u,v)=>{
    v = .175+.825*v;
    const t = ang(u);
    const [r] = corte(v,[[0,61,0],[.24,72,0],[.4,62,0],[.48,53,0],[.51,59,0],[.55,54,0],[.64,60,0],[.9,39,0],[1,37,0]]);
    const f = r+(1.4+1.5*Math.sin(14*v))*Math.sin(v*55+Math.cos(t)*5)+1.2*Math.cos(11*t+v*4);
    return [centro(v).add(V(f*Math.sin(t),0,f*Math.cos(t))),[ante,braco,curva(.42,.58,v)]];
  });
  c.grade('Braçadeira',m.metal,64,44,(u,v)=>{
    const t = ang(u), ponta = Math.max(0,s*Math.sin(t))**6;
    const [r] = corte(v,[[0,64,0],[.05,68,0],[.11,66,0],[.19,57,0],[.72,45,0],[.85,47,0],[.94,53,0],[1,51,0]]);
    const p = centro(.735+v*.25).add(V(r*Math.sin(t),31*ponta*(1-v)-10*v,r*Math.cos(t)));
    return [p,ante];
  });
  const local = (x: number,y: number,z: number) => girar(V(x*s,y,z),-.4*s).add(d);
  const material = s>0 ? m.pele : m.couro;
  c.grade('Mão',material,40,24,(u,v)=>{
    const a = ang(u);
    const [x,z] = corte(v,[[0,29,30],[.28,29,36],[.65,27,44],[.88,23,41],[1,15,34]]);
    return [local(x*Math.sin(a),12-v*91,11*v+z*Math.cos(a)),mao];
  });
  for (let i=0; i<5; i++) {
    c.grade('Dedo',material,16,18,(u,v)=>{
      const t = ang(u), polegar = i===4;
      const r = (polegar ? 14 : 11-i*.43) * (1-.13*v+.05*Math.sin(6*pi*v))*Math.sqrt(1-curva(.81,1,v));
      const x = polegar ? -13-28*Math.sin(v*2.2) : 4-25*v*v;
      const y = polegar ? -19-62*v : -66-v*(70-5*Math.abs(1-i)**1.6)+14*v**3;
      const z = polegar ? 27+23*v : 41-i*20+(1-i)*2*v;
      return [local(x+r*Math.sin(t),y,z+r*Math.cos(t)),mao];
    });
  }
  if (s>0) {
    for (const aro of [true,false]) {
      c.grade(aro?'Engaste':'Selo azul',aro?m.ouro:m.selo,36,18,(u,v)=>{
        const t = ang(u), r = aro?24+3*Math.sin(2*pi*v):22*Math.sin(pi*v);
        const x = aro?29+3*Math.cos(2*pi*v):31+10*Math.cos(pi*v);
        return [local(x,-39+r*Math.cos(t),6+.85*r*Math.sin(t)),mao];
      });
    }
  }
}

// A parte superior é um único contorno de quadril. Abaixo do gancho a costura
// se divide em duas circunferências, sem uma faixa de tecido entre os joelhos.
function calca(c: Alfaiate, m: Tecidos) {
  const bacia = c.ponto('pelvis');
  const lados = ['r','l'].map(l => ({
    nome: 'thigh_'+l, a:c.ponto('thigh_'+l), b:c.ponto('calf_'+l),
  }));
  const geo = c.grade('Calça',m.calca,129,70,(u,v)=>{
    const esquerda = u>.5, s = esquerda?1:-1;
    const lado = lados[esquerda?1:0] as typeof lados[number];
    const f = (u*129-(esquerda?65:0))/64;
    const t = (f-.5)*2*pi + s*pi/2;
    const h = v*1.26-.18, solta = curva(.11,.3,v);
    const p = lado.a.clone().lerp(lado.b,h);
    const [x,z] = corte(v,[[0,87,101],[.23,92,108],[.45,87,95],[.75,69,73],[1,59,64]]);
    const r = (1.2+1.5*Math.sin(v*9))*Math.sin(v*41+Math.cos(t)*7)+1.4*Math.sin(11*t+v*6);
    p.add(girar(V((x+r)*Math.sin(t),0,(z+r)*Math.cos(t)), -.29));
    const q = (f-.5)*pi + s*pi/2;
    const cintura = girar(V((147+v*117)*Math.sin(q),p.y,(108+v*80)*Math.cos(q)), -.29);
    cintura.x += bacia.x;
    cintura.z += bacia.z+21;
    p.lerp(cintura,1-solta);
    return [p,[lado.nome,'pelvis',curva(.15,.56,v)]];
  },false).geometry;
  const uv = geo.getAttribute('uv');
  for (let k=0;k<uv.count;k++) {
    const x = k%130;
    uv.setX(k,(x%65)/64);
  }
  const indices: number[] = [];
  for (let j=0;j<70;j++) {
    for (let i=0;i<129;i++) {
      if (i===64 && j>=20) continue;
      const a = j*130+i;
      indices.push(a,a+130,a+131,a,a+131,a+1);
    }
    if (j<20) {
      const a = j*130;
      indices.push(a+129,a+259,a+130,a+129,a+130,a);
    }
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
}

function perna(c: Alfaiate, m: Tecidos, s: number, lado: string) {
  const canela = 'calf_'+lado, pe = 'foot_'+lado;
  const b = c.ponto(canela), d = c.ponto(pe);
  const ponta = c.ponto('ball_'+lado).sub(d);
  const giro = Math.atan2(ponta.x,ponta.z);
  const eixo = (v: number) => b.clone().lerp(d,v);
  const virar = (x: number,y: number,z: number) => girar(V(x,y,z),giro);
  c.grade('Greva',m.metal,64,64,(u,v)=>{
    const t = ang(u);
    const [x,z] = corte(v,[[0,71,72],[.18,78,83],[.31,71,76],[.36,79,84],[.42,75,80],[.63,59,66],
      [.86,47,54],[.94,52,60],[1,48,56]]);
    const f = Math.cos(t);
    return [eixo(v).add(virar(x*Math.sin(t),0,z*f+11*Math.max(f,0)**14)),canela];
  });
  for (const i of [0,1,2]) {
    const joelho = i===0;
    c.grade(joelho?'Joelheira':'Escama da greva',joelho?m.metal:m.prata,64,32,(u,v)=>{
      const t = ang(u), f = Math.cos(t), x = Math.sin(t);
      const bico = Math.max(0,f)**5;
      const y = joelho ? 74-142*v+bico*(51-109*v) : -40-55*i-66*v-43*bico;
      const plano = Math.cos(((Math.abs(t)+pi/8)%(pi/4))-pi/8);
      const r = ((joelho?93:86-i*2) + (joelho?11:6)*Math.sin(v*pi) - (joelho?9:7)*v)*.966/plano;
      const relevo = bico*(joelho?51:24)*(1-.3*v);
      const p = eixo(-y/418).add(virar(x*r,0,r*f+relevo));
      return [p,canela];
    });
  }
  // Crista facetada sobre o joelho, embutida na guarda.
  c.grade('Crista da joelheira',m.prata,48,28,(u,v)=>{
    const t = ang(u), x = Math.sin(t), f = Math.cos(t);
    const w = 79*(1-Math.abs(2*v-1)**1.2);
    const y = 120-216*v-36*Math.abs(x)*Math.sin(pi*v);
    const z = 128-50*Math.abs(x)*Math.sin(pi*v)+30*f*Math.sin(pi*v);
    return [eixo(-y/418).add(virar(x*w,0,z)),canela];
  });
  // A bota tem peito do pé, calcanhar e biqueira na mesma superfície.
  for (const sola of [false,true]) {
    c.grade(sola?'Sola':'Bota',sola?m.sola:m.couro,64,sola?10:54,(u,v)=>{
      const t = ang(u), f = Math.cos(t);
      const [x,z,av] = sola ? [64,146,72] : corte(v,[[0,52,60,0],[.09,61,66,0],[.14,58,61,1],[.2,51,57,1],
        [.36,54,69,6],[.51,56,84,17],[.65,57,118,46],[.72,59,138,69],[.88,61,141,71],[1,61,142,72]]);
      const y = sola ? 28-25*v+9*v*Math.exp(-((f+.37)**2)*15) : 161-137*v;
      const w = x*(1+.14*f)*(sola?1+.035*Math.sin(pi*v):1);
      const p = virar(w*Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**.79,y-d.y,av+z*f);
      return [p.add(d),pe];
    });
  }
  c.grade('Tira do tornozelo',m.metal,52,12,(u,v)=>{
    const t = ang(u);
    return [virar(62*Math.sin(t),55-51*v-22*Math.cos(t),72*Math.cos(t)+4).add(d),pe];
  });
  for (const i of [0,1]) {
    c.grade('Correia da bota',m.couro,28,8,(u,v)=>{
      const a = (u-.5)*3.4;
      return [virar(61*Math.sin(a),-63+(64-15*i)*Math.cos(a),79+i*39+22*v).add(d),pe];
    },false);
  }
}

export function membros(c: Alfaiate, m: Tecidos) {
  calca(c,m);
  for (const s of [-1,1]) {
    const lado = s>0 ? 'l' : 'r';
    braco(c,m,s,lado);
    perna(c,m,s,lado);
  }
}
