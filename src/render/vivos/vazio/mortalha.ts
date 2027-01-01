import * as THREE from 'three';
import { Corpo, liso, sorteio, V } from '../sombrio-base';
import { lamina, superficie, type Anel } from '../skin-pano';

type Mat = THREE.Material;
const pi = Math.PI;

/** A mortalha é presa às vértebras no dorso e livre nas pontas. As tiras não são
 * recortes de uma textura. Cada uma tem seu próprio avesso e uma trajetória ao vento. */
export function mortalha(c: Corpo, extras: THREE.Object3D[], pano: Mat, trapos: Mat): void {
  const u = c.u;
  const bacia = c.p('pelvis'), costas = c.p('spine_03');
  const ponto = (p: THREE.Vector3, x:number, y:number, z:number) => p.clone().add(V(x*u,y*u,z*u));
  const anel = (centro: THREE.Vector3, rx:number, rz:number): Anel => ({c:centro,rx:rx*u,rz:rz*u});
  const cinto = liso(0x211c2b, .69, .48);
  const linha = liso(0x4c425f, .55, .68);
  const rng = sorteio(118);
  const tronco = [
    anel(c.p('neck_01'),.083,.078),
    anel(ponto(costas,0,.095,.045),.195,.116),
    anel(ponto(costas,0,.058,.017),.216,.15),
    anel(costas,.184,.147), anel(c.p('spine_02'),.155,.124),
    anel(c.p('spine_01'),.109,.10), anel(bacia,.149,.122),
    anel(ponto(bacia,0,-.065,-.007),.165,.14), anel(ponto(bacia,0,-.115,0),.108,.09),
  ];
  extras.push(superficie({aneis:tronco,colunas:44,
    ruga:(i,_j,a)=>1+.043*Math.sin(13*a+i*.6)+.013*Math.sin(21*a-i*.9),
    pesos:i=>i<3?['spine_03','neck_01',.84]:i<5?['spine_03','spine_02',i===3?.85:.18]:['pelvis','spine_01',i===5?.15:1],
  },pano));
  // As voltas do cinto acompanham a curva das costelas.
  for (let j=0;j<4;j++) {
    const centro = ponto(bacia,0,.005+j*.026,.004+j*.004);
    extras.push(superficie({aneis:[-.016,-.01,.01,.016].map((y,i)=>anel(ponto(centro,0,y,0),
      .137+(3-j)*.007+(i===1||i===2?.004:0),.121+(3-j)*.006)),
      colunas:40, descer:(_i,_k,a)=>u*(.028*Math.cos(a+.2*j)+.012*Math.sin(2*a+j)),
      pesos:()=>['pelvis','spine_01',.82-j*.14],
    }, j===1?cinto:pano));
  }

  // A pala faz a ligação entre o pescoço, os ombros e as pontas soltas das costas.
  for(let camada=0;camada<2;camada++) {
    const aneis = [[.224,.086,.079],[.202,.154,.134],[.175,.21,.176],
      [.14,.255,.202],[.106,.284,.214],[.065,.296,.22],[.022,.293,.221],
      [-.024,.282,.211],[-.07,.261,.196]] as const;
    extras.push(superficie({
      aneis: aneis.map(([y,x,z])=>anel(ponto(costas,0,y+camada*.024,.017), x+camada*.009,z+camada*.008)),
      colunas:76,
      descer:(i,j,a)=>u*(-.019*Math.sin(a)+(i/8)**3*(-.008-.055*Math.cos(a*2+camada*.6)
        -.034*Math.sin(a*9+camada*4)-(i===8?.086*Math.abs(Math.cos(j*1.64+camada)):0))),
      solto:i=>.23*(i/8)**3, ruga:(i,_j,a)=>1+.035*Math.cos(a*15+i*.48)+.016*Math.cos(25*a+i*.2),
      pesos:i=>['spine_03','neck_01',i<=1?.77:1],
    },trapos));
  }
  // As bordas da gola se cruzam sob o capuz.
  for (let k=0;k<4;k++) {
    const alto = .146 + k*.018;
    const centro = ponto(costas,0,alto,.055+k*.009);
    const rx=.246-k*.023, rz=.196-k*.013;
    const aneis = [-.039,-.021,-.006,.004,.012].map((dy,i)=>anel(ponto(centro,0,dy,0),
      rx+.019*Math.sin(i*.85),rz+.016*Math.sin(i*.85)));
    const prega = (a:number)=>u*(-.082*Math.sin(a)-.025*Math.cos(a*2+k*.3)-.05*Math.cos(a+k*.7));
    extras.push(superficie({aneis,colunas:56,
      descer:(_i,_j,a)=>prega(a),ruga:(i,_j,a)=>1+.015*Math.sin(a*12+i*.49+k),
      pesos:()=>['spine_03','neck_01',.94-.1*k],
    },k===1?cinto:pano));
  }
  // Cada painel das costas se desfaz em duas pontas com quedas diferentes.
  for (let i=0;i<21;i++) {
    const a=(i/20-.5)*2.64;
    const lado=Math.sin(a), fundo=Math.cos(a);
    const comprimento=.72 + .43*rng()+.18*fundo;
    const fase = rng()*pi*2, largura = .048+.046*rng();
    const estacoes = Array.from({length:10},(_,j)=>{
      const t=j/9;
      const y=.115-comprimento*t;
      const x=lado*(.18+.21*t)+Math.sin(fase+t*6)*(.012+.058*t*t);
      const z=.037-(.21+.19*t)*fundo-.23*t-.15*t*t + Math.cos(t*10+fase)*t*.055;
      const w=largura*(1-.38*t)*(j===9?.026:j===8?.56:1);
      const l=Math.cos(a*.64+Math.sin(t*4+fase)*.29);
      const v=Math.sin(a*.64+Math.sin(t*4+fase)*.29);
      return {
        i:ponto(costas,x-l*w,y,z-v*w),
        o:ponto(costas,x+l*w,y-(j===8?.05:0),z+v*w),
      };
    });
    extras.push(lamina({estacoes,colunas:6,barriga:.135,
      dobra:(s,t)=>V(0,0,.014*u*Math.sin(8*t+3*s+fase)),
      solto:s=>s**1.75*(.78+.19*fundo),pesos:s=>['spine_03','pelvis',Math.max(0,1-s*2.1)],
    },trapos));
  }
  // As pontas da faixa caem entre as coxas. Há espaço para a passada de cada joelho.
  for (let i=0;i<12;i++) {
    const a=(i/11-.5)*pi*1.25;
    const lado=Math.sin(a), frente=Math.cos(a), f=rng()*6;
    const comp=.22+.30*rng()+.12*Math.abs(lado);
    const estacoes = Array.from({length:7},(_,j)=>{
      const t=j/6;
      const x=lado*(.142+.135*t)+.024*Math.sin(f+t*5)*t;
      const y=.034-comp*t;
      const z=frente*(.126+.07*t)-.12*t*t+.026*Math.cos(f+5*t);
      const w=.065*(j===6?.015:j===5?.6:1);
      return {i:ponto(bacia,x-w*frente,y,z+w*lado),o:ponto(bacia,x+w*frente,y,z-w*lado)};
    });
    extras.push(lamina({estacoes,colunas:5,barriga:.09,solto:s=>s*.54,
      pesos:s=>['pelvis',lado>0?'thigh_l':'thigh_r',1-.63*s],
    },trapos));
  }
  // O lacre em forma de losango repete o do caixão.
  for (const s of [-1,1]) {
    const de=ponto(costas,0,.004,.242), para=ponto(costas,s*.178,.108,.202);
    const estacoes=Array.from({length:5},(_,j)=>{
      const t=j/4;
      const centro=de.clone().lerp(para,t);
      return {i:ponto(centro,0,-.006,.038*Math.sin(t*pi)),o:ponto(centro,0,.006,.038*Math.sin(t*pi))};
    });
    extras.push(lamina({estacoes,colunas:2,pesos:()=>['spine_03','spine_03',1]},cinto));
    // Elos alternados do fecho, dos dois lados do lacre.
    for (let j=0;j<15;j++) {
      const t=j/14;
      const elo=new THREE.Mesh(new THREE.TorusGeometry(.0085*u,.0026*u,4,10),linha);
      elo.position.copy(de).lerp(para,t);
      elo.position.z+=u*(.004+.039*Math.sin(t*pi));
      elo.position.y-=u*.047*Math.sin(t*pi);
      elo.rotation.z=s*(t*1.4-.21);
      elo.rotateX(j%2?1.22:.1);
      elo.scale.y=.67;
      c.prender('spine_03',elo,extras);
    }
  }
  for(const [escala,m] of [[1,linha],[.78,liso(0x05040a,.56,.42)]] as const) {
    const o=new THREE.Mesh(new THREE.OctahedronGeometry(1),m);
    o.position.copy(ponto(costas,0,.003,.238+(1-escala)*.045));
    o.scale.set(.03*u*escala,.062*u*escala,.013*u);
    c.prender('spine_03',o,extras);
  }
}
