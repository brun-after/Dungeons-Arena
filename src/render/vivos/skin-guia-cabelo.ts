import * as T from 'three';
import { sorteio, V } from './sombrio-base';
import { type Alfaiate, ang, pi } from './skin-guia-malha';
import { pintar } from './skin-guia-tecidos';

function fios(g: CanvasRenderingContext2D, azul: boolean) {
  const r = sorteio(667);
  const base = g.createLinearGradient(0, 0, 0, 1024);
  const cores = azul
    ? ['#07152e','#104585','#2479c3','#164d91','#0f3267','#071630']
    : ['#60596a','#afa49d','#d9d2c9','#b6afac','#888697','#55546a'];
  cores.forEach((cor,i)=>{ base.addColorStop(i/(cores.length-1),cor); });
  g.fillStyle = base; g.fillRect(0,0,1024,1024);
  for (let i = 0; i < 140; i++) {
    const x = r()*1024;
    g.strokeStyle = r() > .35 ? '#2017362b' : '#fffbef48';
    g.lineWidth = 1 + 9*r();
    g.beginPath(); g.moveTo(x,0); g.quadraticCurveTo(x+(r()-.5)*70,512,x,1024); g.stroke();
  }
  for (const l of [256,768]) {
    const linha = g.createLinearGradient(l-160,0,l+160,0);
    linha.addColorStop(0,'#18122500'); linha.addColorStop(.5,'#181225ce'); linha.addColorStop(1,'#18122500');
    g.fillStyle = linha; g.fillRect(l-160,0,320,1024);
  }
}

type P = [number,number,number];

export function cabelo(c: Alfaiate, local: (p: T.Vector3)=>T.Vector3) {
  const prata = pintar('prata',g=>{ fios(g,false); },.56,.08,.05);
  const azul = pintar('anil',g=>{ fios(g,true); },.51,.12,.045);
  c.grade('Coroa',azul,72,36,(u,v)=>{
    const a = ang(u), b = v*(1.89-.66*Math.cos(a));
    return [local(V(83*Math.sin(a)*Math.sin(b),105+92*Math.cos(b),-10+98*Math.cos(a)*Math.sin(b))), 'Head'];
  });

  // Transporta a seção achatada sem inverter a crista nas pontas que viram para cima.
  const mecha = (mat: T.Material, largura: number, normal: P, ...pontos: P[]) => {
    const eixo = new T.CatmullRomCurve3(pontos.map(p=>V(...p)));
    let x = V(...normal).cross(eixo.getTangent(0)).normalize();
    const secoes = Array.from({length:25},(_,i)=>{
      const t = i/24, dir = eixo.getTangent(t);
      const z = dir.clone().cross(x).normalize();
      x = z.clone().cross(dir);
      return {p:eixo.getPoint(t),x,z};
    });
    c.grade('Mecha',mat,16,24,(u,v)=>{
      const {p,x,z} = secoes[Math.round(v*24)] as typeof secoes[number];
      const f = largura*(.008 + Math.sin(pi*(.08+.92*v))**.8*(1-.38*v));
      const a = ang(u);
      const q = p.clone().addScaledVector(x,f*Math.sin(a))
        .addScaledVector(z,f*(.51*Math.cos(a)-.17*Math.abs(Math.sin(a))));
      return [local(q),'Head'];
    });
  };
  // Camadas da nuca, da base azul até a risca prateada.
  for (const s of [-1,1]) {
    for (let i=0;i<6;i++) {
      const b = .24*(i+.32)+s*.038, x = Math.sin(b)*s, z = -Math.cos(b);
      for (let j=0;j<3;j++) {
        const h = 46*j + 12*Math.sin(i*4+s);
        mecha(j===2?prata:azul,30-j*2,[x,.35,z],
          [x*40,183,-10+z*47],[x*80,129+21*j,-10+z*92],
          [x*89,54+h,-16+z*101],[x*(86+j*6),-24+h+26*b,-45+z*(85+j*5)]);
      }
    }
    for (let i=0;i<5;i++) {
      const h = 20*i;
      mecha(i<2?azul:prata,21,[s,.7,.3],[-22,171,67],[s*(73-i*7),123+h*.91,45],
        [s*(92-i*5),92+h,-12-i*8],[s*(94-i*6),84+h,-70-i*9],[s*(102-i*9),94+h,-111-i*7]);
    }
    mecha(azul,19,[s,0,.6],[s*51,157,58],[s*78,115,44],[s*82,82,32],[s*70,28,25]);
    mecha(azul,12,[s,0,.6],[s*65,128,44],[s*81,104,34],[s*91,83,8],[s*97,81,-6]);
  }

  const franja = (m:T.Material,w:number,...p:P[])=>{ mecha(m,w,[0,.33,1],...p); };
  franja(azul,26,[-11,147,78],[-41,139,92],[-62,96,76],[-54,50,63]);
  franja(azul,19,[-9,150,80],[-52,133,83],[-77,92,58],[-74,51,48]);
  franja(azul,11,[-17,151,86],[-35,128,99],[-46,95,91],[-31,64,92]);
  franja(azul,23,[-18,147,82],[9,144,93],[44,104,86],[66,66,64]);
  franja(azul,23,[-9,156,80],[40,137,81],[70,100,56],[67,53,51]);
  franja(azul,8,[-18,146,90],[5,129,103],[30,101,92],[49,80,83]);
  franja(prata,22,[-21,164,78],[-57,151,85],[-84,120,62],[-103,105,47]);
  franja(prata,16,[-20,163,85],[-52,155,93],[-72,128,79],[-87,89,63]);
  franja(prata,17,[-22,160,86],[12,151,97],[45,119,90],[73,89,71]);
  franja(prata,10,[-23,161,94],[2,146,105],[30,110,99],[51,91,83]);
  franja(prata,23,[-24,164,80],[20,163,87],[66,131,74],[92,111,41]);
  franja(prata,12,[-15,170,83],[37,155,91],[79,127,64],[103,126,35]);
  franja(prata,8,[-21,160,87],[-52,152,95],[-76,119,83],[-98,101,74]);
  for (const s of [-1,1]) {
    mecha(prata,19,[s,.6,.3],[-16,171,68],[s*54,180,47],[s*82,161,-12],
      [s*91,132,-44],[s*99,129,-78]);
    mecha(prata,15,[s,.7,.1],[s*26,179,47],[s*69,179,7],[s*84,153,-46],[s*89,149,-109]);
  }
  // É o redemoinho acima da testa que dá origem às mechas mais altas.
  for (let i=0;i<6;i++) {
    const x = i*24-64;
    mecha(prata,25,[0,1,1],[-22,157,78],[x*.72,189,45],[x,204-x*x*.006,-12],
      [x+9,184-x*x*.006,-76],[x+26,163-x*x*.006,-113]);
  }
  franja(prata,22,[-20,161,80],[10,182,83],[53,174,66],[93,146,24]);
  franja(prata,16,[-24,160,82],[-7,191,70],[25,208,35],[60,213,5]);
  franja(prata,14,[-24,162,82],[-18,191,74],[8,213,51],[36,246,33]);
  franja(prata,9,[-22,161,88],[-43,181,83],[-39,202,58],[-22,217,44]);
  franja(prata,6,[-23,162,86],[-52,168,91],[-70,181,76],[-68,200,68]);
}
