import * as THREE from 'three';
import { aceso, caixa, esfera, liso, type Ossos, type PecaSombria, seg, V } from './sombrio-base';

export const KINGMACHINA = 'tecnoartifice-kingmachina';

type Mat = THREE.Material;
type Ponto = readonly [number, number];
type Anel = readonly [number, number, number, number?];

// As medidas abaixo estão em metros na pose T de alquimista.glb. Uma carcaça
// por junta: as placas acompanham o osso e não amassam quando o braço dobra.
function placa(m: Mat, pontos: Ponto[], z: number, esp = .012, bisel = .006) {
  const forma = new THREE.Shape(pontos.map(([x,y]) => new THREE.Vector2(x,y)));
  const g = new THREE.ExtrudeGeometry(forma, { depth: esp, bevelSegments: 1, bevelThickness: bisel, bevelSize: bisel });
  const p = new THREE.Mesh(g,m);
  p.position.z = z;
  return p;
}

function casco(m: Mat, x: number, aneis: Anel[]) {
  const n = seg(32,12), p: number[] = [], idx: number[] = [];
  for (const [y,rx,rz,z = 0] of aneis) {
    for (let j = 0; j < n; j++) {
      const a = 2*Math.PI*j/n;
      const i = p.length/3, b = j === n-1 ? i+1-n : i+1;
      p.push(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
      if (i >= n) idx.push(i-n,b-n,i,b-n,b,i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g,m);
}

function oval(m: Mat, x: number,y: number,z: number, a: number,b: number,d: number) {
  const o = new THREE.Mesh(esfera(1,24,16),m);
  o.position.set(x,y,z);
  o.scale.set(a,b,d);
  return o;
}

// Curvatura na própria malha preserva os chanfros e aproxima a placa do corpo.
function curvar(o: THREE.Mesh, f: (x: number, y: number) => number) {
  const p = o.geometry.getAttribute('position');
  for (let i=0; i<p.count; i++) p.setZ(i,p.getZ(i)+f(p.getX(i),p.getY(i)));
  o.geometry.computeVertexNormals();
  return o;
}

// A malha dos braços contém as duas mãos. Conservamos o antebraço e a
// mão esquerda originais, recortando só a cópia da skin, nunca o GLB comum.
function recortarPele(pele: THREE.SkinnedMesh) {
  const g = pele.geometry.clone(), p = g.getAttribute('position'), idx: number[] = [];
  const manter = (i: number) => p.getX(i) > .43;
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
    const a = g.index?.getX(i) ?? i, b = g.index?.getX(i+1) ?? i+1, c = g.index?.getX(i+2) ?? i+2;
    if (manter(a) || manter(b) || manter(c)) idx.push(a,b,c);
  }
  pele.geometry = g.setIndex(idx);
}

export function vesteKingMachina(ossos: Ossos): PecaSombria {
  const malha = ossos.modelo?.getObjectByName('Male_Peasant_Arms_2');
  if (!(malha instanceof THREE.SkinnedMesh)) throw new Error('KingMachina requer o rig humano do Artífice');
  const pele = malha as THREE.SkinnedMesh;
  recortarPele(pele);
  const extras: THREE.Object3D[] = [];
  function prender(nome: string, ...objetos: THREE.Object3D[]) {
    const osso = ossos.get(nome);
    if (!osso) return;
    const inv = pele.skeleton.boneInverses[pele.skeleton.bones.indexOf(osso)];
    if (!inv) return;
    const g = new THREE.Group();
    g.name = 'kingmachina-' + nome;
    g.applyMatrix4(inv.clone().multiply(pele.bindMatrix));
    g.add(...objetos);
    osso.add(g);
    extras.push(g);
  }
  const prata = liso(0xc5c9da,.33,.49), grafite = liso(0x424257,.5,.32), junta = liso(0x191827,.68);
  const vinho = liso(0x791d39), pano = liso(0x312b40), rosa = aceso(0xff2785,1.45);
  const holo = new THREE.MeshStandardMaterial({ color: 0xff79cb, emissive: 0xff1981, emissiveIntensity: .85,
    transparent: true, opacity: .61, side: THREE.DoubleSide, depthWrite: false, roughness: .22 });
  const gema = (x: number,y: number,z: number, r: number) => {
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(r),rosa);
    o.position.set(x,y,z);
    o.scale.set(.63,1,.5);
    return o;
  };

  // Têmpora, maxilar e ocular independentes, com a viseira acima dos olhos.
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(.113,.115,.042,seg(32,14),1,true,-1.24,2.48),holo);
  visor.position.set(0,1.763,-.005);
  visor.rotation.x = -.12;
  const orelha = new THREE.Mesh(new THREE.CylinderGeometry(.036,.036,.021,16),grafite);
  orelha.rotation.z = Math.PI/2;
  orelha.position.set(-.09,1.683,-.013);
  prender('Head',visor,orelha,
    oval(grafite,-.047,1.687,.026,.055,.092,.067),
    placa(prata,[[-.084,1.71],[-.071,1.757],[-.017,1.752],[0,1.711],[-.046,1.704]],.076,.008,.003),
    placa(prata,[[-.085,1.699],[-.044,1.665],[-.018,1.67],[-.033,1.641],[-.068,1.632],[-.082,1.658]],.071,.013,.004),
    placa(prata,[[-.08,1.646],[-.04,1.629],[-.02,1.594],[-.005,1.59],[-.012,1.57],[-.074,1.606]],.062,.013,.004),
    oval(junta,-.04,1.692,.088,.038,.02,.013),
    oval(rosa,-.04,1.692,.099,.014,.011,.006),
    oval(rosa,-.102,1.683,-.013,.004,.016,.016));
  prender('neck_01',casco(grafite,0,[[1.448,.096,.097,-.028],[1.515,.075,.08,-.025],[1.646,.077,.083,-.024]]));
  prender('spine_03',casco(junta,0,[[1.19,.153,.112],[1.35,.219,.133,-.007],[1.445,.22,.116,-.026],[1.52,.074,.088,-.025]]),
    gema(0,1.43,.157,.045));
  for (const s of [-1,1]) {
    const lado = s < 0 ? 'r' : 'l', x = s*.091;
    const peitoral = placa(prata,[[.012*s,1.386],[.047*s,1.476],[.129*s,1.491],[.21*s,1.42],[.18*s,1.327],[.112*s,1.288],[.01*s,1.328]],.103,.038,.012);
    curvar(peitoral,(x,y)=>.028-1.95*x*x-3*(y-1.39)**2);
    const costas = placa(grafite,[[.009*s,1.45],[.122*s,1.473],[.2*s,1.402],[.152*s,1.288],[.015*s,1.25]],-.157,.022);
    prender('spine_03',peitoral,curvar(costas,(x,y)=>1.45*x*x+2*(y-1.4)**2),
      curvar(placa(grafite,[[s*.019,1.475],[s*.067,1.524],[s*.143,1.494],[s*.194,1.461],[s*.138,1.478],[s*.061,1.46]],.092),x=>-2*x*x));
    prender('thigh_'+lado,
      casco(grafite,x,[[.504,.067,.066,-.04],[.74,.086,.094,-.04],[.95,.093,.102,-.04],[1.001,.06,.069,-.04]]),
      placa(prata,[[x-.055,.696],[x+.055,.696],[x+.05,.62],[x,.579],[x-.05,.62]],.051,.016),
      oval(junta,x,.54,-.044,.076,.084,.079));
    prender('calf_'+lado,
      casco(prata,x,[[.075,.053,.064,-.075],[.185,.053,.065,-.076],[.4,.081,.09,-.061],[.49,.069,.076,-.038],[.52,.056,.06,-.04]]),
      placa(grafite,[[x-.046,.46],[x+.046,.46],[x+.028,.34],[x,.19],[x-.028,.34]],.033),
      placa(prata,[[x,.615],[x+.055,.572],[x+.043,.497],[x,.462],[x-.043,.497],[x-.055,.572]],.044,.026));
    prender('foot_'+lado,
      casco(grafite,x,[[.007,.003,.003],[.008,.075,.155],[.048,.077,.155],[.104,.069,.093,-.047],[.14,.056,.06,-.078]]),
      oval(prata,x,.067,.062,.074,.056,.097),oval(grafite,x,.115,-.077,.06,.062,.072));
  }
  prender('spine_02',oval(junta,0,1.16,0,.166,.207,.119));
  for (let i=0;i<3;i++) {
    const y = 1.224-i*.081, r = .16-i*.009;
    prender(i===0?'spine_02':'spine_01',
      casco(grafite,0,[[y-.097,r-.02,.115],[y-.02,r,.124],[y+.028,r,.118]]),
      curvar(placa(grafite,[[-r,y+.028],[0,y-.022],[r,y+.028],[r-.018,y-.04],[0,y-.11],[-r+.018,y-.04]],.121,.018),x=>-2.6*x*x));
  }
  prender('pelvis',oval(pano,0,.929,-.034,.19,.148,.137),
    casco(junta,0,[[.942,.175,.139,-.012],[.951,.204,.176,-.012],[1.039,.193,.168,-.009],[1.048,.153,.129,-.006]]),
    caixa(.082,.063,.026,prata,0,.995,.166),caixa(.056,.038,.03,junta,0,.995,.172),
    caixa(.072,.114,.045,pano,-.123,.942,.163),caixa(.024,.083,.027,grafite,-.068,.949,.18),
    caixa(.011,.047,.01,rosa,-.068,.949,.197),
    curvar(placa(vinho,[[.035,.96],[.177,.95],[.225,.645],[.04,.736]],.15,.01),(x,y)=>-1.33*x*x+(.96-y)*.18),
    curvar(placa(pano,[[-.185,.955],[.063,.953],[.036,.746],[-.217,.618]],.163,.01),(x,y)=>-1.4*x*x+(.96-y)*.19),
    curvar(placa(pano,[[-.18,.969],[.18,.969],[.198,.659],[-.155,.735]],-.172,.009),(x,y)=>1.95*x*x-(.96-y)*.105),
    curvar(placa(vinho,[[-.184,.957],[-.113,.963],[-.09,.696],[-.193,.668]],-.182,.009),(x,y)=>1.95*x*x-(.96-y)*.105));
  // Em T os braços seguem X. Aro de encaixe no cotovelo, emissor no antebraço.
  function braco(lado: number, m: Mat, perfil: Anel[]) {
    const o = casco(m,0,perfil);
    o.rotation.z = -lado*Math.PI/2;
    o.position.set(0,1.455,-.064);
    return o;
  }
  prender('upperarm_l',oval(vinho,.198,1.451,-.062,.099,.099,.106),braco(1,vinho,[[.12,.064,.069],[.196,.092,.102],[.31,.081,.079],[.426,.066,.068],[.44,.082,.086],[.48,.074,.075],[.49,.06,.058]]));
  prender('lowerarm_l',oval(vinho,.452,1.455,-.068,.066,.078,.075));
  const ombro = new THREE.Mesh(esfera(1,28,16,0,Math.PI*2,0,1.28),holo);
  ombro.position.set(-.245,1.457,-.061);
  ombro.scale.set(.122,.126,.133);
  ombro.rotation.z = .25;
  // O Colosso toma o lugar do braço. Os materiais próprios separam só essas
  // malhas na fusão, sem desligar os ossos usados na animação.
  function doBraco(m: THREE.MeshStandardMaterial) {
    const copia = m.clone();
    copia.name = 'braco-kingmachina';
    return copia;
  }
  const acoDoBraco = doBraco(prata), escuro = doBraco(grafite), juntaDoBraco = doBraco(junta), luzDoBraco = doBraco(holo);
  ombro.material = luzDoBraco;
  prender('upperarm_r',ombro,
    oval(acoDoBraco,-.222,1.454,-.062,.113,.103,.12),
    braco(-1,juntaDoBraco,[[.195,.082,.087],[.28,.085,.081],[.45,.054,.057]]),
    braco(-1,acoDoBraco,[[.284,.071,.072],[.31,.083,.087],[.378,.069,.072],[.41,.054,.06]]),
    oval(escuro,-.443,1.455,-.07,.072,.072,.072));
  prender('lowerarm_r',oval(juntaDoBraco,-.68,1.455,-.065,.054,.046,.048),braco(-1,acoDoBraco,[[.446,.046,.054],[.49,.08,.086],[.538,.086,.082],[.642,.061,.06],[.691,.047,.048]]),
    placa(escuro,[[-.495,1.509],[-.62,1.485],[-.658,1.445],[-.521,1.417],[-.487,1.454]],.014),
    placa(luzDoBraco,[[-.516,1.49],[-.613,1.473],[-.633,1.445],[-.518,1.436]],.033));
  prender('hand_r',oval(escuro,-.745,1.45,-.06,.077,.038,.055),oval(acoDoBraco,-.746,1.477,-.06,.061,.022,.052));
  const pos = (nome: string) => {
    const i = pele.skeleton.bones.findIndex(o => o.name === nome);
    const inv = pele.skeleton.boneInverses[i];
    return inv ? V(0,0,0).setFromMatrixPosition(inv.clone().invert()) : null;
  };
  for (const dedo of ['thumb','index','middle','ring','pinky']) {
    for (let k=1;k<=3;k++) {
      const a = `${dedo}_0${k}_r`, b = `${dedo}_0${k+1}${k===3 ? '_leaf' : ''}_r`;
      const p = pos(a), q = pos(b);
      if (!p || !q) continue;
      const falange = oval(acoDoBraco,0,0,0,.013,.013,p.distanceTo(q)*.61);
      falange.position.copy(p).lerp(q,.5);
      falange.lookAt(q);
      prender(a,falange,oval(juntaDoBraco,p.x,p.y,p.z,.012,.012,.012));
    }
  }
  return {extras, esconder:'Peasant_(Arms_1|Body|Feet|Legs)'};
}
