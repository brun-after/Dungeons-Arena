import * as THREE from 'three';
import { montarCarcaca } from './carcaca-kingmachina';
import { aceso, caixa, esfera, liso, type Ossos, type PecaSombria, seg, V } from './sombrio-base';

export const KINGMACHINA = 'tecnoartifice-kingmachina';

type Mat = THREE.Material;
type Ponto = readonly [number, number];
type Anel = readonly [number, number, number, number?];

// A roupa e os hologramas acompanham a carcaça na mesma pose T.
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
  const n = o.geometry.getAttribute('normal'), v = V(0,0,0), d = .001;
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i,p.getZ(i)+f(x,y));
    // Corrige a normal com a inclinação da superfície sem alisar o bisel.
    const dx = (f(x+d,y)-f(x-d,y))/(2*d), dy = (f(x,y+d)-f(x,y-d))/(2*d);
    v.set(n.getX(i)-dx*n.getZ(i), n.getY(i)-dy*n.getZ(i), n.getZ(i)).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
  }
  return o;
}

// Preserva o antebraço esquerdo e retira os trechos de orelha e barba
// sob o metal. O recorte afeta só as cópias da skin, nunca o GLB comum.
function recortarPele(pele: THREE.SkinnedMesh, limite: number, altura = -Infinity) {
  const g = pele.geometry.clone(), p = g.getAttribute('position'), idx: number[] = [];
  const manter = (i: number) => p.getX(i) > limite && p.getY(i) > altura;
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
    const a = g.index?.getX(i) ?? i, b = g.index?.getX(i+1) ?? i+1, c = g.index?.getX(i+2) ?? i+2;
    if (manter(a) || manter(b) || manter(c)) idx.push(a,b,c);
  }
  pele.geometry = g.setIndex(idx);
}

// As projeções ficam ligeiramente acima da pele. O filete sai dos mesmos
// pontos da película para que os dois acompanhem a curva da articulação.
function projetor(faixas: THREE.Vector3[][], vidro: Mat, fio: Mat) {
  const g = new THREE.Group(), pontos: THREE.Vector3[] = [], triangulos: number[] = [];
  for (const faixa of faixas) {
    const n = faixa.length;
    for (let j = 0; j < n; j++) {
      const p = faixa[j];
      if (!p) continue;
      const i = pontos.length;
      pontos.push(p);
      if (i >= n && j) triangulos.push(i-n-1,i-n,i,i-n-1,i,i-1);
    }
  }
  const superficie = new THREE.BufferGeometry().setFromPoints(pontos);
  superficie.setIndex(triangulos);
  superficie.computeVertexNormals();
  g.add(new THREE.Mesh(superficie,vidro));
  const inicio = faixas[0], fim = faixas.at(-1);
  if (inicio && fim) {
    const borda = [...inicio,...faixas.slice(1,-1).flatMap(l => l.slice(-1)),
      ...fim.slice().reverse(),...faixas.slice(1,-1).reverse().flatMap(l => l.slice(0,1))];
    const curva = new THREE.CatmullRomCurve3(borda,true,'centripetal');
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curva,seg(60,32),.00165,4,true),fio));
  }
  return g;
}

export function vesteKingMachina(ossos: Ossos): PecaSombria {
  const malha = ossos.modelo?.getObjectByName('Male_Peasant_Arms_2');
  if (!(malha instanceof THREE.SkinnedMesh)) throw new Error('KingMachina requer o rig humano do Artífice');
  const pele = malha as THREE.SkinnedMesh;
  montarCarcaca(pele);
  recortarPele(pele, .43);
  const cabeca = ossos.modelo?.getObjectByName('SuperHero_Male');
  if (cabeca instanceof THREE.SkinnedMesh) recortarPele(cabeca as THREE.SkinnedMesh, -.071, 1.605);
  const barba = ossos.modelo?.getObjectByName('Hair_Beard');
  if (barba instanceof THREE.SkinnedMesh) recortarPele(barba as THREE.SkinnedMesh, -.021);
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
  const prata = liso(0xe4ecf5,.24,.42), grafite = liso(0x68758a,.31,.48), junta = liso(0x171b26,.63);
  const vinho = liso(0x791d39), pano = liso(0x312b40), rosa = aceso(0xdf5989,.5);
  const holo = new THREE.MeshStandardMaterial({ color: 0xd074ae, emissive: 0xea418c, emissiveIntensity: .48,
    transparent: true, opacity: .33, side: THREE.DoubleSide, depthWrite: false, roughness: .22 });
  const fio = new THREE.MeshBasicMaterial({color:0xf493c9});
  const visor = projetor([0,1].map(k => Array.from({length:19},(_,i) => {
    const a = (i-9)*.15, z = Math.cos(a);
    return V(.098*Math.sin(a),1.759+.029*k+.021*z,.110*z-.009);
  })),holo,fio);
  prender('Head',visor,oval(rosa,-.034,1.702,.094,.006,.006,.004),
    oval(fio,-.034,1.703,.098,.0025,.0025,.001));
  const cristal = new THREE.Mesh(new THREE.OctahedronGeometry(.022),rosa);
  cristal.position.set(0,1.443,.181);
  cristal.scale.set(.88,1.78,.56);
  cristal.rotation.x=-.42;
  prender('spine_03',cristal);
  // Materiais próprios permitem recolher as duas projeções com o Colosso.
  const vidroDoBraco = holo.clone(), bordaDoBraco = fio.clone();
  vidroDoBraco.name = bordaDoBraco.name = 'braco-kingmachina';
  const ombreira = projetor([0,.34,.68,1].map(k => Array.from({length:11},(_,i) => {
    const t = (i-5)/5;
    return V(-.167-.181*k+.015*t*t,1.637+.023*k-.088*k*k-.038*t*t,
      -.056+t*(.078+.036*Math.sin(k*Math.PI)));
  })),vidroDoBraco,bordaDoBraco);
  prender('clavicle_r',ombreira);
  prender('pelvis',
    casco(junta,0,[[.942,.175,.139,-.012],[.951,.204,.176,-.012],[1.039,.193,.168,-.009],[1.048,.153,.129,-.006]]),
    caixa(.082,.063,.026,prata,0,.995,.166),caixa(.056,.038,.03,junta,0,.995,.172),
    caixa(.072,.114,.045,pano,-.123,.942,.163),caixa(.024,.083,.027,grafite,-.068,.949,.18),
    caixa(.011,.047,.01,rosa,-.068,.949,.197),
    caixa(.076,.045,.048,junta,-.123,.983,.17),caixa(.015,.042,.007,grafite,-.123,.967,.198),
    caixa(.046,.009,.009,grafite,.008,.995,.192),
    curvar(placa(grafite,[[-.215,.627],[.043,.753],[.038,.766],[-.213,.644]],.192,.002,.001), (x,y)=>-1.4*x*x+(.96-y)*.19),
    curvar(placa(vinho,[[.053,.945],[.19,.945],[.241,.645],[.065,.724]],.155,.01),(x,y)=>-1.04*x*x+(.96-y)*.26),
    curvar(placa(pano,[[-.185,.955],[.085,.953],[.047,.746],[-.217,.618]],.175,.01),(x,y)=>-1.4*x*x+(.96-y)*.19),
    curvar(placa(pano,[[-.18,.969],[.18,.969],[.198,.659],[-.155,.735]],-.172,.009),(x,y)=>1.95*x*x-(.96-y)*.105),
    curvar(placa(vinho,[[-.184,.957],[-.113,.963],[-.09,.696],[-.193,.668]],-.182,.009),(x,y)=>1.95*x*x-(.96-y)*.105));
  // A manga esquerda segue o braço humano na pose T.
  function braco(lado: number, m: Mat, perfil: Anel[]) {
    const o = casco(m,0,perfil);
    o.rotation.z = -lado*Math.PI/2;
    o.position.set(0,1.455,-.064);
    return o;
  }
  prender('upperarm_l',oval(vinho,.198,1.451,-.062,.099,.099,.106),braco(1,vinho,[[.12,.064,.069],[.196,.092,.102],[.31,.081,.079],[.426,.066,.068],[.44,.082,.086],[.48,.074,.075],[.49,.06,.058]]));
  prender('lowerarm_l',oval(vinho,.452,1.455,-.068,.066,.078,.075));
  const emissor = projetor([0,1].map(k => [V(-.522,1.456+k*.014,.031),
    V(-.542,1.447+k*.032,.029),V(-.608,1.454+k*.018,.012),V(-.623,1.458+k*.01,.008)]),
    vidroDoBraco,bordaDoBraco);
  prender('lowerarm_r',emissor);
  return {extras, esconder:'Peasant_(Arms_1|Body|Feet|Legs)'};
}
