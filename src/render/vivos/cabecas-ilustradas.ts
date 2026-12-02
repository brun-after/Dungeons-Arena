import * as THREE from 'three';
import { construirForma } from './construcao-da-forma';
import { formaDoDesenho } from '../../data/formas-visuais';
import { Corpo, grupoEm, liso, metal, pano, V, type PecaSombria } from './sombrio-base';

import { mapaDoPainel, mapaDaViseira, type MapaDoPainel } from './paineis-de-cabeca';

type Material = THREE.Material;
type Ponto = THREE.Vector3;
type Grupo = THREE.Group;
const volta = 2 * Math.PI;

// Contornos em meias dimensões da cabeça nua. +Z aponta para o rosto na pose de bind.
function tecidoEntre(g: Grupo, linhas: Ponto[][], material: Material, mapa?: MapaDoPainel) {
  const pontos: number[] = [], indices: number[] = [], uv: number[] = [];
  for (const [j, linha] of linhas.entries()) {
    for (const [i, p] of linha.entries()) {
      pontos.push(p.x,p.y,p.z);
      const u=i/(linha.length-1), v=j/(linhas.length-1);
      uv.push(...(mapa?.(u,v) ?? [u,v]));
      const n = pontos.length/3-1;
      if (i && j) indices.push(n-linha.length-1,n-linha.length,n, n-linha.length-1,n,n-1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pontos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo,material));
}

function arco(raioX: number, raioZ: number, y: number, abertura=0, centroZ=0, queda=0) {
  return Array.from({length:41},(_,i)=>{
    const a = abertura + (volta-2*abertura)*i/40;
    return V(Math.sin(a)*raioX,y-queda*Math.cos(a),centroZ+Math.cos(a)*raioZ);
  });
}

// Um canudo afunilado acompanha a curva, inclusive quando muda de direção nos chifres.
function cordao(g: Grupo, pontos: Ponto[], raios: number[], mat: Material) {
  const curva = new THREE.CatmullRomCurve3(pontos,false,'centripetal');
  const n = Math.max(6,pontos.length*2), aneis: Ponto[][] = [];
  const eixos = curva.computeFrenetFrames(n,false);
  for (let i=0;i<=n;i++) {
    const t=i/n, p=curva.getPointAt(t), f=t*(raios.length-1), j=Math.floor(f);
    const r=THREE.MathUtils.lerp(raios[j] ?? 0,raios[Math.min(j+1,raios.length-1)] ?? 0,f-j);
    const normal=eixos.normals[i], binormal=eixos.binormals[i];
    if (!normal || !binormal) continue;
    aneis.push(Array.from({length:9},(_,k)=>p.clone()
      .addScaledVector(normal,r*Math.cos(k*volta/8))
      .addScaledVector(binormal,r*Math.sin(k*volta/8))));
  }
  tecidoEntre(g,aneis,mat);
}

function botao(g: Grupo,p: Ponto,x: number,y: number,z: number,m: Material) {
  const obj=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),m);
  obj.position.copy(p);
  obj.scale.set(x,y,z);
  g.add(obj);
}

function capuz(g: Grupo,ombros: Grupo,id: string,arte: Material) {
  const couro=id==='fixo-capuz_couro', azul=id==='capuz-colorida', claro=id==='capuz-arcana';
  const borda=pano(couro?'#795338':azul?'#c29857':claro?'#ded3ba':'#5d505d',102);
  const linha=pano(couro?'#c3a079':azul?'#e7c684':claro?'#716759':'#b3a0a2',103);
  const forro=pano(couro?'#3d281e':azul?'#514135':claro?'#777064':'#55292d',104);
  // A abertura acompanha bochechas e têmporas e termina numa pala sobre a testa.
  const aneis=[
    arco(1.22,1.12,-1.08,.77,-.13),arco(1.20,1.27,-.62,.86,-.06),
    arco(1.21,1.35,.09,.79,-.015),arco(1.17,1.34,.44,.62),
    arco(1.06,1.27,.67,.34),arco(.94,1.22,.78,.015),
    arco(.80,.95,.99,0,-.05),arco(.57,.70,1.13,0,-.12),
    arco(.27,.34,1.19,0,-.22),arco(.012,.016,1.21,0,-.27)
  ];
  // A touca escura cai numa ponta atrás da nuca.
  if (!couro && !azul && !claro) {
    for(const [i,anel] of aneis.slice(6).entries())
      for(const p of anel){p.z-=i*.36;p.y-=i*i*.056;}
  }
  // Os gomos cedem em alturas diferentes ao descer pelas têmporas.
  for(const [j,anel] of aneis.entries()) {
    for(const [i,p] of anel.entries()){
      const t=i/40, peso=Math.sin(Math.PI*t);
      const vinco=(.045*Math.sin(t*volta*6+j*.65)+.030*Math.cos(t*volta*9-j*.40))*peso*Math.max(0,1-j/7);
      p.x*=1+vinco;
      p.z*=1+vinco;
      p.y+=.043*Math.sin(t*volta*3+j*.6)*peso;
      if(j===5)p.z+=.14*Math.max(0,Math.cos(t*volta))**4;
    }
  }
  tecidoEntre(g,aneis,arte,mapaDoPainel(id,'casco',true));
  for(const i of [0,40]) {
    const orla=aneis.slice(0,6).map(a=>(a[i] ?? V()).clone());
    const avesso=orla.map(p=>V(p.x*.91,p.y-.018,p.z-.105));
    tecidoEntre(g,[orla,avesso],forro);
    cordao(g,orla,[.043,.048,.034],borda);
    if(azul || claro) cordao(g,orla.map(p=>V(p.x*1.05,p.y+.04,p.z-.02)),[.018,.027,.013],linha);
  }
  const costura=aneis.slice(5).map(a=>a[0] ?? V()).concat(aneis.slice(0,-1).reverse().map(a=>a[20] ?? V()));
  cordao(g,costura,[.021,.025,.013],borda);
  for(let i=0;i<costura.length-1;i++){
    const inicio=costura[i], fim=costura[i+1];
    if (!inicio || !fim) continue;
    const p=inicio.clone().lerp(fim,.5);
    cordao(g,[p.clone().add(V(-.04,.012,.015)),p.clone().add(V(.04,.018,-.015))],[.012,.012],linha);
  }
  // A gola abre sobre os ombros em duas camadas sobrepostas.
  const gola=(r:number,y:number,ponta:number)=>arco(r,r*.78,y).map((p,i)=>{
    const a=i*volta/40;
    p.y-=.21*Math.sin(a+.3)+ponta*Math.pow(Math.max(0,Math.cos(a-.60)),6);
    p.z+=.06*Math.cos(3*a+.6)-.20;
    const nuca=Math.max(0,-Math.cos(a));
    const abertura=Math.max(0,r-1);
    p.z-=.83*abertura*nuca*nuca;
    p.y-=.57*abertura*nuca;
    if(claro)p.y-=.12*(1+Math.sin(11*a));
    if(azul)p.y-=.065*Math.cos(4*a);
    return p;
  });
  const baixo=gola(azul?1.92:1.84,-1.43,azul?.52:.35);
  tecidoEntre(ombros,[baixo,gola(1.62,-1.11,.26),gola(1.04,-.91,.14)],arte,mapaDoPainel(id,'gola',true));
  const dobra=gola(1.58,-1.14,.29);
  tecidoEntre(ombros,[dobra,gola(1.28,-.94,.18),gola(1.10,-.83,.10)],arte,mapaDoPainel(id,'gola',true));
  cordao(ombros,dobra,[.034,.034],borda);
  cordao(ombros,baixo,[.02,.02],borda);
  if(couro) {
    const trespasse=(altura:number,raio:number)=>Array.from({length:25},(_,i)=>{
      const t=i/24,a=-2.55+3.70*t;
      return V(raio*Math.sin(a),altura-.45*t+.05*Math.sin(t*volta),raio*.84*Math.cos(a));
    });
    const bainha=trespasse(-1.03,1.57);
    tecidoEntre(ombros,[bainha,trespasse(-.79,1.27)],arte,mapaDoPainel(id,'gola',false));
    cordao(ombros,bainha,[.020,.032,.014],borda);
  }
  if(azul || (!couro&&!claro))botao(ombros,V(0,-1.09,1.02),.14,.13,.055,metal(azul?'#b79854':'#695855',105,.58));
}

function coroa(g: Grupo,id: string,arte: Material) {
  const goblin=id.includes('goblin'), folhas=id==='coroa-colorida';
  const liga=metal(goblin?'#895c3b':'#ada9a4',110,.58);
  const fio=metal(goblin?'#bc9259':folhas?'#bb9850':'#736d74',111,.64);
  const gema=liso(folhas?0x213f98:0x8b202a,.32,.18);
  const n=goblin?9:folhas?10:8;
  const faixa=arco(1.06,1.03,.25,0,-.06,.10);
  tecidoEntre(g,[faixa,arco(1.08,1.05,.51,0,-.06,.10)],liga);
  cordao(g,faixa,[.033,.033],fio);
  for(let i=0;i<n;i++){
    const a=i*volta/n, s=Math.sin(a),c=Math.cos(a);
    const ponto=(x:number,y:number,z:number)=>V((1.08+z)*s+x*c,y-.10*c,(1.05+z)*c-x*s-.06);
    const h=goblin?.98+.21*Math.sin(i*2.3):folhas?.80:i%2===0?1.44:1.01;
    const torcao=goblin?.20*Math.cos(i*2.1):folhas?.33:0;
    const contorno=[ponto(-.34,.40,.01),ponto(-.28,.63,.045),ponto(torcao,h,.11),ponto(.28,.61,.045),ponto(.34,.39,.01),ponto(0,.26,.04),ponto(-.34,.40,.01)];
    const centro=ponto(0,.52,.13);
    tecidoEntre(g,[contorno,contorno.map(()=>centro)],arte,mapaDoPainel(id,'casco',true));
    cordao(g,contorno.slice(0,5),[.019,.025,.014],fio);
    if(!goblin && i%2===0)botao(g,ponto(0,.53,.12),.085,.13,.08,gema);
  }
}

function elmo(g: Grupo,id: string,arte: Material) {
  const ferro=id==='fixo-elmo_ferro', chifres=id.includes('chifrudo'), presas=id.includes('presas');
  const gala=id==='elmo-colorida', cristal=id==='elmo-arcana', fechado=id==='elmo-medieval'||cristal;
  const aco=metal(gala?'#384055':cristal?'#494247':'#645e58',115,.42,.57);
  const guarnicao=metal(gala?'#bc985e':cristal?'#a98452':'#776f64',116,.34,.66);
  const couro=pano('#3e302a',117);
  const marfim=pano('#bba582',118);
  const brim=chifres||presas?1.38:gala?1.25:1.09;
  const anel=arco(brim,brim*1.02,.25,0,-.06,-.17);
  tecidoEntre(g,[anel,arco(1.08,1.07,.55,0,-.06),arco(1.01,1.04,.72,0,-.07),
    arco(.78,.88,.99,0,-.10),arco(.48,.62,1.13,0,-.11),arco(.015,.018,fechado?1.35:1.21,0,-.10)],arte,mapaDoPainel(id,'casco',true));
  cordao(g,anel,[.033,.033],guarnicao);
  const aba=arco(1.10,1.09,.52,0,-.06,-.07);
  if(!fechado)cordao(g,aba,[.032,.032],guarnicao);
  for(let i=0;i<12;i++)botao(g,aba[Math.round(i*40/12)] ?? V(),.041,.042,.04,guarnicao);
  const casco=arco(1.08,1.12,-.93,.90,-.07);
  tecidoEntre(g,[casco,arco(1.12,1.14,-.35,.86,-.07),arco(1.06,1.09,.35,.89,-.07)],ferro||chifres||presas?couro:aco);
  const nervura=[V(0,.24,1.075),V(0,.64,1.02),V(0,1.02,.71),V(0,1.20,.15),V(0,1.19,-.35),V(0,.91,-.94),V(0,.33,-1.15)];
  cordao(g,nervura,[.05,.05,.035],guarnicao);
  if(ferro)tecidoEntre(g,[[V(-.15,.32,1.11),V(0,.34,1.18),V(.15,.32,1.11)],
    [V(-.13,-.48,1.20),V(0,-.54,1.30),V(.13,-.48,1.20)],
    [V(0,-.62,1.24),V(0,-.62,1.24),V(0,-.62,1.24)]],aco);
  if(fechado) {
    const sombra=liso(0x211c1a,.92);
    tecidoEntre(g,[arco(1.06,1.08,-.04,0,.01),arco(1.04,1.07,.48,0,.02)],sombra);
  }
  for(const s of [-1,1]) {
    if(!ferro) {
      const r=[V(s*.62,.30,1.01),V(s*1.10,.38,.31),V(s*1.12,.12,-.54),V(s*1.08,-.68,-.48),
        V(s*.84,-1.00,.60),V(s*.78,-.64,.91),V(s*.62,.30,1.01)];
      placa(g,r,V(s*1.14,-.17,.40),arte,guarnicao,mapaDoPainel(id,'lado',false));
    }
    if(chifres || presas) {
      const pts:[Ponto,Ponto,Ponto,Ponto,Ponto]=chifres?[V(s*.88,.61,0),V(s*1.20,.72,.03),V(s*1.39,.95,.06),V(s*1.44,1.16,.12),V(s*1.26,1.39,.21)]:
        [V(s*.85,-.63,.66),V(s*.89,-.88,.80),V(s*.78,-1.05,1.04),V(s*.61,-1.04,1.17),V(s*.52,-.96,1.24)];
      botao(g,pts[0],.23,.21,.21,guarnicao);
      cordao(g,pts,[.19,.17,.12,.065,.006],marfim);
    }
    if(fechado){
      const lado=[V(0,.12,1.34),V(s*.67,.14,1.12),V(s*1.08,.18,.49),V(s*1.04,-.63,.50),
        V(s*.70,-.86,.91),V(0,-1.08,1.11),V(0,.12,1.34)];
      placa(g,lado,V(s*.52,-.30,1.24),arte,guarnicao,mapaDaViseira(cristal));
      if(cristal)for(let i=0;i<3;i++)cordao(g,[V(s*(.60+i*.16),.53,.86-i*.16),V(s*(.72+i*.17),.72+i*.09,.75-i*.18)],
        [.10,.004],liso(0x468f93,.28,.28));
      else for(let i=0;i<3;i++)cordao(g,[V(s*(.18+i*.16),-.20,1.30-i*.024),V(s*(.20+i*.16),-.52,1.26-i*.027)],[.021,.019],liso(0x241e20));
    }
  }
  if(gala) for(let i=-2;i<=2;i++){
    const x=i*.07;
    cordao(g,[V(x,1.03,.59),V(x*1.4,1.31,.24),V(x*1.5,1.40,-.45),V(x*1.4,1.12,-1.00),V(x,.58,-1.20)],
      [.10,.17,.19,.13,.015],pano(i%2?'#c4bba7':'#293854',119));
  }
}

function placa(g:Grupo,borda:Ponto[],centro:Ponto,mat:Material,remate:Material,mapa?:MapaDoPainel) {
  tecidoEntre(g,[borda,borda.map(()=>centro)],mat,mapa);
  cordao(g,borda,[.026,.026],remate);
}

export function cabecaIlustrada(c: Corpo, desenho: string, estilo: string, arte: Material, encaixe?: THREE.Matrix4 | null, encaixeDaGola?: THREE.Matrix4 | null): PecaSombria {
  const {id,motivo,indice}=formaDoDesenho(desenho);
  const real=id.includes('coroa');
  const g=grupoEm(c,c.p('Head').addScaledVector(V(0,.105,.012),c.u));
  g.scale.multiply(V(.12,.15,.14));
  const ombros = id.includes('capuz') ? g.clone() : null;
  if(ombros)capuz(g,ombros,id,arte);
  else if(real)coroa(g,id,arte);
  else elmo(g,id,arte);
  if(motivo) {
    const ornamento=construirForma(motivo,estilo,indice+3);
    ornamento.position.set(0,id.includes('capuz')?-.98:.54,id.includes('capuz')?1.10:1.04);
    ornamento.scale.set(.59,.47,.50);
    (ombros ?? g).add(ornamento);
  }
  if(encaixe)g.applyMatrix4(encaixe);
  const saida:PecaSombria={extras:[],esconder:real?'Hood':'Hood|^Hair_(?!Beard)'};
  c.prender('Head',g,saida.extras);
  if(ombros) {
    const ajuste=encaixeDaGola ?? encaixe;
    if(ajuste)ombros.applyMatrix4(ajuste);
    c.prender('spine_03',ombros,saida.extras);
  }
  return saida;
}
