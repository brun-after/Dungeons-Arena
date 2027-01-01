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
function recortarPele(pele: THREE.SkinnedMesh, limite: number) {
  const g = pele.geometry.clone(), p = g.getAttribute('position'), idx: number[] = [];
  const manter = (i: number) => p.getX(i) > limite;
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
  montarCarcaca(pele);
  recortarPele(pele, .43);
  const cabeca = ossos.modelo?.getObjectByName('SuperHero_Male');
  if (cabeca instanceof THREE.SkinnedMesh) recortarPele(cabeca as THREE.SkinnedMesh, -.071);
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
  const holo = new THREE.MeshStandardMaterial({ color: 0xe4afcc, emissive: 0xd15b9a, emissiveIntensity: .36,
    transparent: true, opacity: .33, side: THREE.DoubleSide, depthWrite: false, roughness: .22 });
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(.113,.115,.027,seg(32,14),1,true,-1.24,2.48),holo);
  visor.position.set(0,1.763,-.005);
  visor.rotation.x = -.12;
  prender('Head',visor,oval(rosa,-.034,1.702,.093,.008,.005,.003));
  prender('pelvis',oval(pano,0,.929,-.034,.19,.148,.137),
    casco(junta,0,[[.942,.175,.139,-.012],[.951,.204,.176,-.012],[1.039,.193,.168,-.009],[1.048,.153,.129,-.006]]),
    caixa(.082,.063,.026,prata,0,.995,.166),caixa(.056,.038,.03,junta,0,.995,.172),
    caixa(.072,.114,.045,pano,-.123,.942,.163),caixa(.024,.083,.027,grafite,-.068,.949,.18),
    caixa(.011,.047,.01,rosa,-.068,.949,.197),
    curvar(placa(vinho,[[.035,.96],[.19,.95],[.241,.645],[.04,.736]],.157,.01),(x,y)=>-1.12*x*x+(.96-y)*.24),
    curvar(placa(pano,[[-.185,.955],[.063,.953],[.036,.746],[-.217,.618]],.163,.01),(x,y)=>-1.4*x*x+(.96-y)*.19),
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
  const emissor = holo.clone();
  emissor.name = 'braco-kingmachina';
  prender('lowerarm_r',placa(emissor,[[-.516,1.482],[-.613,1.463],[-.62,1.452],[-.518,1.456]],.023));
  return {extras, esconder:'Peasant_(Arms_1|Body|Feet|Legs)'};
}
