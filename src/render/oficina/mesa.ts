import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Oficio } from '../../progression/bancadas';
import { pergaminho, portal, textura, type Encaixes } from './gravuras';

const mel = 0x81411c, madeira = 0x471e11, cobre = 0xaa5227, ouro = 0xc28531, ferro = 0x222330, aco = 0x58647b;
const V = T.Vector3;
function malha(o: T.Object3D): o is T.Mesh<T.BufferGeometry,T.Material> {
  return o instanceof T.Mesh && o.material instanceof T.Material;
}

export function montarMesa(oficio: Oficio, detalhe = true) {
  const raiz = new T.Group(), mesa = new T.Group(), mao = new T.Group(), apoio = new T.Group();
  raiz.add(mesa,mao,apoio);
  const bases = new Map<number,T.Material>();
  function peca(g: T.BufferGeometry, cor: number, x: number, y: number, z: number, pai = mesa) {
    let mat = bases.get(cor);
    if (!mat) {
      const metal = [cobre,ouro,aco,ferro].includes(cor);
      mat = new T.MeshStandardMaterial({ color: cor, metalness: metal ? .57 : .04, roughness: metal ? .33 : .68 });
      bases.set(cor, mat);
    }
    const m = new T.Mesh(g,mat);
    m.position.set(x,y,z);
    pai.add(m);
    return m;
  }
  const caixa = (l:number,h:number,p:number,c:number,x:number,y:number,z:number,pai=mesa) => peca(new T.BoxGeometry(l,h,p),c,x,y,z,pai);
  const cil = (r:number,h:number,c:number,x:number,y:number,z:number,pai=mesa,r2=r) => peca(new T.CylinderGeometry(r,r2,h,16),c,x,y,z,pai);
  const bola = (r:number,c:number,x:number,y:number,z:number,pai=mesa) => peca(new T.SphereGeometry(r,16,12),c,x,y,z,pai);
  const luz = (cor:number) => new T.MeshBasicMaterial({color:cor});
  const vidro = new T.MeshStandardMaterial({ color:0xbff9fb, roughness:.12, transparent:true, opacity:.25, depthWrite:false });
  const quente = luz(0xff7126);
  const folha = oficio === 'Magias' ? textura(1024,512) : null;

  for (const lado of [-1,1]) {
    for (const frente of [-1,1]) {
      const x = lado*.437, z = frente*.208;
      caixa(.078,.48,.075,madeira,x,.244,z);
      caixa(.09,.05,.09,ferro,x,.038,z);
      caixa(.092,.015,.092,ouro,x,.067,z);
      caixa(.055,.24,.05,mel,x-lado*.082,.38,z).rotation.z = lado*.75;
      if (detalhe) bola(.017,ouro,x,.445,frente*.265);
    }
    caixa(.085,.062,.49,madeira,lado*.437,.135,0);
    caixa(.99,.078,.052,madeira,0,.446,lado*.226);
    caixa(1.02,.012,.062,ouro,0,.474,lado*.226);
    caixa(.061,.094,.594,ferro,lado*.497,.495,0);
    for (const z of [-.22,0,.22]) cil(.012,.006,ouro,lado*.497,.545,z);
  }
  caixa(.89,.045,.055,mel,0,.14,0);
  for (let i=0; i<6; i++) {
    const z = (i-2.5)*.096;
    caixa(1.07,.054,.094,i%2 ? 0x642b15 : 0x75341a,0,.512,z);
    if (detalhe) for (let k=0; k<5; k++) caixa(.1+.07*k,.001,.0025,madeira,.24*Math.cos(i+k),.54,z+.015*(k-2));
  }

  const tubo = (grupo:T.Group, cor:number) => {
    cil(.021,.143,0,0,0,0,grupo).material = vidro;
    cil(.022,.008,ouro,0,.073,0,grupo);
    cil(.019,.102,cor,0,-.022,0,grupo);
    bola(.019,cor,0,-.07,0,grupo);
    cil(.0195,.006,ouro,0,-.039,0,grupo);
  };

  if (folha) {
    pergaminho(folha,{vertices:[],runas:[false,false,false]});
    const papel = peca(new T.PlaneGeometry(.85,.48),0,0,.545,0);
    papel.rotation.x = -Math.PI/2;
    papel.material = new T.MeshBasicMaterial({ map:folha, toneMapped:false });
    for (const lado of [-1,1]) {
      cil(.034,.52,0xf4cf8d,.415*lado,.57,0).rotation.x = Math.PI/2;
      for (const f of [-1,1]) {
        cil(.036,.018,cobre,.415*lado,.57,.25*f).rotation.x = Math.PI/2;
        bola(.021,ouro,.415*lado,.57,.27*f);
      }
    }
    // Pena, tinteiro e sinete.
    cil(.036,.044,ferro,-.33,.57,-.16);
    cil(.026,.012,ouro,-.33,.596,-.16);
    cil(.003,.14,mel,0,.015,0,apoio);
    bola(.024,0x32abac,0,.1,0,apoio).scale.set(1,2.4,.35);
    cil(.031,.014,0xb83428,.31,.557,.165);
    cil(.022,.015,ouro,.31,.559,.165);
  } else if (oficio === 'Poções') {
    tubo(mao,0x12f9ce);
    tubo(apoio,0xaf52fc);
    for (const [i,cor] of [0x1daca5,0xe13360,0x974dce].entries()) {
      const x = .22+i*.094;
      const r = .041+i*.004;
      bola(r,0,x,.588,.16).material = vidro;
      bola(.85*r,cor,x,.579,.16).scale.y = .78;
      cil(.018,.062,0,x,.64,.16).material = vidro;
      cil(.023,.011,ouro,x,.669,.16);
      cil(.016,.02,mel,x,.68,.16);
    }
    // Alambique de cobre, serpentina e recipiente de coleta.
    cil(.102,.046,ferro,-.345,.565,.035);
    cil(.061,.082,0,-.345,.622,.035).material = quente;
    bola(.102,cobre,-.345,.728,.035);
    cil(.102,.014,ouro,-.345,.725,.035);
    cil(.027,.099,cobre,-.345,.834,.035,mesa,.084);
    cil(.04,.02,ouro,-.345,.885,.035);
    const pontos = [new V(-.345,.881,.035),new V(-.32,.95,.035),new V(-.19,.94,.085)];
    for (let i=0; i<55; i++) pontos.push(new V(-.186+.042*Math.cos(i*.36),.908-i*.0036,.12+.042*Math.sin(i*.36)));
    pontos.push(new V(-.17,.693,.12));
    peca(new T.TubeGeometry(new T.CatmullRomCurve3(pontos),80,.008,7),ouro,0,0,0);
    cil(.042,.104,0,-.17,.602,.12,mesa,.057).material = vidro;
    cil(.046,.047,0x29c0ff,-.17,.566,.12);
    for (let i=0; i<3; i++) {
      const x = .26+i*.07;
      cil(.021,.15,0,x,.628,-.115).material = vidro;
      cil(.016,.06+i*.02,[0xee5373,0x34b4cd,0x7bdb4a][i] ?? ouro,x,.59+i*.01,-.115);
      cil(.022,.012,ouro,x,.706,-.115);
    }
    for (const h of [.552,.648]) caixa(.26,.02,.076,madeira,.33,h,-.115);
    for (const x of [.21,.45]) caixa(.02,.12,.07,mel,x,.607,-.115);
  } else {
    caixa(.28,.055,.175,ferro,-.02,.57,.025);
    caixa(.165,.105,.115,ferro,-.02,.64,.025);
    caixa(.337,.06,.144,aco,-.02,.703,.025);
    cil(.009,.135,aco,.213,.7,.025,mesa,.06).rotation.z = -Math.PI/2;
    caixa(.31,.014,.034,0,0,.742,.025).material = quente;
    cil(.014,.28,madeira,0,.037,0,mao);
    caixa(.099,.074,.096,ferro,0,.151,0,mao);
    for (const x of [-.054,.054]) caixa(.024,.08,.101,aco,x,.151,0,mao);
    cil(.019,.015,ouro,0,-.1,0,mao);
    for (const d of [-1,1]) caixa(.012,.015,.235,ferro,d*.012,0,.055,apoio).rotation.y = -d*.19;
    for (const d of [-1,1]) {
      cil(.106,.122,ferro,.373*d,.603,.048);
      for (const h of [.56,.668]) cil(.113,.018,cobre,.373*d,h,.048);
      cil(.094,.012,d===1?0x307882:0xff8327,.373*d,.674,.048);
    }
    for (let i=0; i<16; i++) bola(.026,i%3 ? 0x302331 : 0xff6319,-.373+.07*Math.sin(i*7),.689,.048+.06*Math.cos(i*3));
  }

  // Agrupa as partes rígidas por material para reduzir as chamadas de desenho.
  const porMaterial = new Map<T.Material,T.BufferGeometry[]>();
  for (const m of [...mesa.children]) if (malha(m) && m.material !== vidro) {
    const geo = m.geometry;
    m.updateMatrix();
    const partes = porMaterial.get(m.material) ?? [];
    partes.push(geo.applyMatrix4(m.matrix));
    porMaterial.set(m.material,partes);
    mesa.remove(m);
  }
  for (const [mat,partes] of porMaterial) {
    const g = mergeGeometries(partes);
    mesa.add(new T.Mesh(g, mat));
    for (const p of partes) p.dispose();
  }
  const aro = new T.Mesh(new T.PlaneGeometry(1.52,1.52), new T.MeshBasicMaterial({ map:portal(), transparent:true, depthWrite:false }));
  aro.rotation.x = -Math.PI/2;
  aro.position.y = .012;
  raiz.add(aro);
  let gravado = '';
  const materiais = new Set<T.Material>([...bases.values(),vidro,quente,aro.material]);
  mesa.traverse(m => { if (malha(m)) materiais.add(m.material); });
  return {
    raiz, mesa, mao, apoio, aro,
    gravar(d: Encaixes) {
      if (!folha || JSON.stringify(d) === gravado) return;
      gravado = JSON.stringify(d);
      pergaminho(folha,d);
    },
    animar(ms:number, reduzido:boolean, alfa=1) {
      const t = reduzido ? 1 : Math.min(1,Math.max(0,ms/1150));
      const subiu = T.MathUtils.smoothstep(t,.17,.91);
      mesa.visible = subiu > 0 && alfa > 0;
      mesa.position.y = -.55*(1-subiu);
      mesa.scale.setScalar(.55+.45*subiu);
      aro.visible = t<1 && alfa===1;
      aro.scale.setScalar(T.MathUtils.smoothstep(t,0,.26));
      aro.rotation.z = t*2.5;
      aro.material.opacity = 1-T.MathUtils.smoothstep(t,.69,1);
      if (alfa < 1) for (const mat of materiais) {
        mat.transparent = true;
        mat.opacity = alfa*(mat === vidro ? .25 : 1);
      }
    },
    destruir() {
      raiz.removeFromParent();
      raiz.traverse(m => { if (malha(m)) m.geometry.dispose(); });
      for (const m of materiais) m.dispose();
      folha?.dispose();
      aro.material.map?.dispose();
    },
  };
}
