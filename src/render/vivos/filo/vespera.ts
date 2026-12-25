import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { arco, bola, brilho, ciclo, em, mat, pivo, type Fera } from './kit';

// As seis criaturas comuns de O Último Sino. 24/12/2026 (D-243): os dez guardiões saíram daqui para modelos próprios
// (sino-a.ts, sino-b.ts e sino-feras.ts), e a origem destas passou a ser o chão (antes era o meio do corpo, e no mundo
// em 3D elas apareciam enterradas até a cintura).
export const VESPERA_MODELOS: [string, number, number][] = [
  ['sino_raspa', 0xcda962, 0.85],
  ['sino_estalo', 0xff8650, 1.1],
  ['sino_mariposa', 0xd99bff, 1],
  ['sino_relicario', 0x67e5ce, 1.32],
  ['sino_agulhao', 0x86dfff, 0.97],
  ['sino_ceifaluz', 0xff526d, 1.45],
];


type G = T.Group;
type M = T.Material;
type P = [number,number,number,number];
const { sin, cos, PI } = Math;

// A espessura segue o gesto da peça da raiz à ponta, inclusive nas curvas de retorno.
function nervura(g:G,m:M,...perfil:P[]):void {
  const curva=new T.CatmullRomCurve3(perfil.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const n=(perfil.length-1)*4;
  const geo=new T.TubeGeometry(curva,n,1,9,false);
  const pos=geo.getAttribute('position');
  for(let i=0;i<=n;i++){
    const c=curva.getPoint(i/n), k=Math.min(perfil.length-2,Math.floor(i/4));
    const inicio=perfil[k],fim=perfil[k+1];
    if(!inicio||!fim)throw new RangeError('Perfil de nervura incompleto');
    const r=T.MathUtils.lerp(inicio[3],fim[3],i/4-k);
    for(let j=0;j<10;j++){
      const a=i*10+j, v=new T.Vector3().fromBufferAttribute(geo.getAttribute('normal'),a);
      v.multiplyScalar(Math.max(.002,r)).add(c);
      pos.setXYZ(a,v.x,v.y,v.z);
    }
  }
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo,m));
}

// Seções elípticas de túnicas, couraças e elmos. Pregas mais fundas na barra.
function veste(g:G,m:M,dobra:number,...aneis:P[]):void {
  const geo=new T.BufferGeometry(), xyz:number[]=[], indices:number[]=[];
  const n=48;
  aneis.forEach(([y,x,z,d],i)=>{
    for(let j=0;j<n;j++){
      const a=j*2*PI/n, b=dobra*cos(8*a)*(1-i/aneis.length);
      xyz.push(x*(1+b)*sin(a),y-b*.76,(1+b)*z*cos(a)+d);
      const v=i*n+j,w=i*n+(j+1)%n;
      if(i>0)indices.push(v-n,w-n,v,v,w-n,w);
    }
  });
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  g.add(new T.Mesh(geo,m));
}

function fundir(g:G):void {
  const lotes=new Map<M,T.BufferGeometry[]>();
  for(const o of [...g.children]){
    if(o instanceof T.Group)fundir(o as G);
    if(!(o instanceof T.Mesh))continue;
    o.updateMatrix();
    const {geometry:geo,material}=o as T.Mesh<T.BufferGeometry,M>;
    geo.applyMatrix4(o.matrix);geo.deleteAttribute('uv');
    const lote=lotes.get(material)??[];
    lote.push(geo.index?geo.toNonIndexed():geo);
    lotes.set(material,lote);
    g.remove(o);
  }
  for(const [m,partes] of lotes)g.add(new T.Mesh(mergeGeometries(partes),m));
}

export function esculpirVespera(id:string,cor:number):Fera {
  const grupo=new T.Group(), b=pivo('peito',grupo), h=pivo('rosto',b);
  const nome=id.slice(5);
  const luz=brilho(cor,.85),tom=mat(cor),osso=mat(0xffe1a8),noite=mat(0x171324);
  const ouro=mat(0xe8a74d,{metalness:.42,roughness:.38}),bronze=mat(0x985131,{metalness:.32});
  const ferro=mat(0x4d536e,{metalness:.36}),prata=mat(0xabbcd2,{metalness:.28});
  const seda=mat(nome==='ceifaluz'?0x582445:0x553966,{side:T.DoubleSide});
  const mov:((t:number,a:number,p:number,f:number)=>void)[]=[];
  const lados=[-1,1];
  function o(g:G,m:M,x:number,y:number,z:number,rx:number,ry=rx,rz=rx,rot=0,incl=0):void{
    g.add(em(bola(1,m,rx,ry,rz,14,10),x,y,z,incl,0,rot));
  }
  function joia(g:G,m:M,x:number,y:number,z:number,r:number,l=r*1.7,ang=0):T.Mesh{
    const j=new T.Mesh(new T.OctahedronGeometry(1),m);
    j.scale.set(r,l,r);g.add(em(j,x,y,z,0,0,ang));return j;
  }
  function aro(g:G,m:M,x:number,y:number,z:number,r:number,t=.026,rx=0,ry=0,rz=0):void{
    g.add(em(new T.Mesh(new T.TorusGeometry(r,t,7,36),m),x,y,z,rx,ry,rz));
  }
  function olhos(x:number,y:number,z:number,r:number,doce=false):void{
    for(const s of lados){
      o(h,noite,s*x,y,z,r*1.3,r*(doce?1.53:.85),r*.76,s*.31);
      o(h,luz,s*x,y,z+r*.41,r,r*(doce?1.15:.48),r*.52,s*.31);
      if(doce)o(h,noite,s*x,y,z+r*.86,r*.49,r*.86,r*.23);
      o(h,osso,s*x-.02,y+r*.29,z+r*.98,r*.19);
    }
  }
  function membro(s:number,y:number,x:number,z:number,fase=0):G{
    const g=pivo('junta'+String(mov.length),b,x*s,y,z);
    mov.push((t,a,p)=>{g.rotation.x=s*t*cos(fase)*.47-a*1.14-p*.54;g.rotation.z=s*(.1+p*.5)});
    return g;
  }
  const inseto=nome==='agulhao'||nome==='raspa',besta=nome==='estalo',voa=nome==='mariposa';
  if(inseto){
    const vidro=nome==='agulhao',casca=vidro?mat(0x316590):bronze;
    o(b,noite,0,.04,0,.48,.34,.74);
    h.position.set(0,.04,.55);
    o(h,casca,0,0,0,.39,.31,.36);olhos(.19,0,.275,.088);
    for(const s of lados){
      for(let i=0;i<3;i++){
        const z=.42-i*.41,g=membro(s,0,.32,z,i*PI);
        nervura(g,casca,[0,0,0,.115],[s*.39,.17,z*.6,.075],[s*.53,-.31,z*.92,.035],[s*.58,-.45,z*.97,0]);
        o(b,vidro?prata:ouro,s*.37,.22,z,.06,.065,.095);
      }
      if(vidro){
        const g=membro(s,0,.31,.42);
        nervura(g,casca,[0,0,0,.09],[.45*s,.1,.24,.125],[.39*s,.22,.61,.17],[.18*s,.24,.92,0]);
        joia(g,tom,s*.22,.21,.69,.105,.29,s*.22).rotation.x=1.24;
      }else{
        o(b,ouro,s*.215,.19,-.115,.274,.32,.644,s*-.27);
        for(let j=0;j<3;j++)o(b,osso,s*.219,.475-j*j*.017,-.01-j*.18,.14,.038,.042);
        nervura(h,osso,[s*.21,-.13,.17,.11],[s*.32,-.15,.5,.079],[s*.075,-.13,.71,0]);
        nervura(h,noite,[s*.16,.12,.14,.046],[s*.3,.53,.42,.022],[s*.51,.49,.6,.012]);
        o(h,luz,s*.51,.49,.6,.055);
      }
    }
    if(vidro){
      const q=pivo('cauda',b,0,.13,-.47);
      mov.push((t,a)=>{q.rotation.x=.81*a;q.rotation.z=.22*t});
      nervura(q,casca,[0,0,0,.2],[0,.4,-.49,.16],[0,.98,-.29,.145],[0,1.04,.19,.17],[0,.62,.42,0]);
      for(let i=0;i<5;i++)joia(q,tom,0,.28+.17*i,-.46+.05*i*i,.175,.17);
      for(let i=0;i<4;i++)joia(b,luz,0,.32,.31-i*.22,.17,.15);
    }
  }else if(besta){
    const pelagem=mat(0x693326),placa=ouro;
    o(b,pelagem,0,0,0,.49,.5,.91);
    nervura(b,pelagem,[0,0,.27,.46],[0,.2,.56,.4],[0,.22,.76,.28]);
    h.position.set(0,.09,.83);
    o(h,pelagem,0,0,0,.426,.44,.46);
    o(h,placa,0,-.15,.34,.38,.226,.34,0,-.27);
    o(h,noite,0,-.207,.586,.305,.134,.124);olhos(.242,.064,.323,.096);
    for(const s of lados){
      o(h,placa,s*.426,.23,-.06,.145,.322,.092,-s*.98);
      o(h,seda,s*.434,.232,.005,.093,.235,.051,-s*.98);
      for(const j of lados){
        const g=membro(s,-.05,.31,j*.53,j===1?0:PI);
        const l=.71;
        o(g,pelagem,0,0,0,.245,.42,.307,0,-j*.24);
        nervura(g,pelagem,[0,-.1,0,.18],[0,-l*.55,-j*.16,.117],[0,-l,.085,.075]);
        o(g,noite,0,-l,.108,.122,.123,.162);o(g,ouro,0,-l+.128,.042,.118,.045,.111);
      }
      nervura(h,osso,[s*.24,-.24,.4,.112],[s*.481,-.132,.594,.084],[s*.507,.25,.665,0]);
      for(let j=0;j<4;j++)o(b,j%2?ouro:bronze,s*.235,.329,.44-j*.31,.346,.31,.325,s*-.49);
    }
    nervura(h,bronze,[0,.16,.23,.185],[0,.39,.545,.127],[0,.78,.53,0]);
    nervura(b,placa,[0,.13,-.61,.162],[0,.26,-.97,.103],[0,.12,-1.22,0]);
  }else if(voa){
    const pena=mat(0x764894);
    o(b,pena,0,-.05,0,.432,.62,.394);
    h.position.set(0,.415,.173);
    o(h,pena,0,0,0,.529,.476,.453);
    for(const s of lados){
      const asa=pivo('asa'+String(s),b,s*.318,.138,0);
      mov.push((t,a,p)=>{asa.rotation.y=s*(.36+t*.67-a*.86);asa.rotation.z=s*(p*.51+.13*t)});
      for(let i=0;i<5;i++){
        const x=s*(.684-.062*i), y=.383-i*.212;
        o(asa,pena,x,y,-.149,.243,.785-i*.067,.084,-s*(1+i*.19));
        o(asa,tom,x*.893,y,.016,.105,.55-i*.043,.053,-s*(1+i*.19));
        o(b,tom,s*.15,.173-.129*i,.357-i*.015,.117,.155,.057,s*.365);
      }
      o(asa,noite,s*.936,.534,.034,.207,.222,.071);
      o(asa,luz,s*.936,.534,.088,.121,.132,.037);
      nervura(h,ouro,[s*.162,.275,0,.052],[s*.294,.746,.1,.032],[s*.588,.93,.028,0]);
      for(let i=0;i<3;i++)o(b,osso,s*(.253+i*.087),.197,.326-i*.123,.156,.205,.134,-s*.443);
    }
    olhos(.232,.026,.328,.176,true);
  }else if(nome==='relicario'){
    o(b,noite,0,0,0,.448,.485,.448);o(b,luz,0,0,.392,.282,.221,.122);
    joia(b,noite,0,0,.492,.072,.23);
    for(const s of lados){
      aro(b,ouro,0,s*.391,0,.358,.069,PI/2);
      joia(b,bronze,0,s*.53,0,.374,.26);
      joia(b,luz,0,s*.78,0,.104);
      for(let j=0;j<4;j++){
        const a=s*(.72+j*.654);
        nervura(b,ouro,[0,-.657,0,.029],[sin(a)*.496,0,cos(a)*.496,.045],[0,.674,0,.028]);
      }
      aro(b,ouro,.496*s,.126,0,.137);
    }
  }else{
    // o Ceifa-luz: o encapuzado com a foice e a lanterna roubada
    const l=.421;
    veste(b,seda,.127,[-.954,.748,.562,-.131],[-.726,.623,.497,-.101],[-.292,.359,.331,0],[.134,l,.34,0],[.426,.232,.212,0]);
    veste(b,ouro,.125,[-.921,.734,.562,-.124],[-.87,.714,.555,-.124]);
    veste(b,ferro,0,[-.352,.399,.36,0],[-.198,.382,.348,0],[.086,l,.41,0],[.284,l+.066,.38,0],[.459,.242,.236,0]);
    h.position.set(0,.672,.089);
    o(h,seda,0,.026,-.057,.419,.486,.408);
    o(h,noite,0,0,.14,.342,.351,.269);
    olhos(.13,.012,.375,.086);
    for(const s of lados){
      nervura(h,ouro,[s*.32,-.159,.183,.024],[s*.325,.126,.269,.041],[0,.281,.376,.059]);
      for(let i=0;i<4;i++)nervura(b,seda,[s*.215,.416,-.082,.128],[s*(.363+i*.051),.143,-.196,.111],[s*(.477+i*.092),-.441,-.352,.083],[s*(.601+i*.076),-1.19+i*.171,-.557,0]);
      nervura(b,ouro,[s*.29,.32,.125,.041],[s*.262,.18,.327,.05],[0,-.123,.393,.022]);
      const g=membro(s,.245,l+.047,0);
      nervura(g,seda,[0,0,0,.167],[s*.167,-.413,.063,.144],[s*.146,-.518,.425,.172]);
      o(g,noite,s*.146,-.518,.438,.137,.149,.148);
      for(let i=0;i<3;i++){
        const x=s*(.061+i*.051);
        o(g,seda,x,.067-i*.089,0,.139+i*.018,.167,.221,-s*.22);
        o(g,ferro,s*(.048+i*.081),-.515,.542,.044,.092,.061);
      }
      if(s===1){
        const x=.221;
        nervura(g,ouro,[x,-1.074,.516,.039],[x,-.49,.518,.048],[x,1.039,.51,.039]);
        nervura(g,prata,[x,.919,.501,.123],[-.28,1.237,.487,.081],[-.967,1.245,.451,0]);
      }
    }
    joia(b,luz,0,.182,.432,.108);
    aro(b,ouro,-.719,-.426,.449,.141);joia(b,luz,-.719,-.606,.45,.127,.23);
  }
  fundir(grupo);
  const base=h.position.y,chao=-new T.Box3().setFromObject(grupo).min.y;
  return {grupo,animar(estado,f){
    const caminha=estado==='andar'||estado==='correr',morte=estado==='morte'?f:0;
    const a=estado.startsWith('golpe')?arco(f):0,p=estado==='conjurar'?arco(f,.65):0;
    const t=ciclo(f),passo=caminha?t:.112*t;
    const flutua=!besta&&!inseto;
    b.position.set(0,chao*(1-.572*morte)+(flutua?.086*t:.034*Math.abs(passo))+.163*p-.256*morte,.293*a);
    b.rotation.set(.274*a-.154*p+.96*morte,.106*passo,.056*passo+.734*morte);
    b.scale.setScalar(1-.572*morte);
    h.position.y=base+.027*ciclo(f,.6);
    h.rotation.set(.251*a-.218*p,.098*t,0);
    for(const mover of mov)mover(voa||flutua?t:passo,a,p,f);
  }};
}
