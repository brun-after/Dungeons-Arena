import * as THREE from 'three';
import { BRACADEIRAS, PLACAS, Relevos, type Placa } from '../../vivos/relevos-kingmachina';
import { peca } from './assar';
import type { ModeloDeMaquina } from './maquina';
import { aro, curvo, em, holograma, junto, laser, laser2, M, malha, marcaDe, nervura, Q, vitral } from './materiais';

const transferidas = [...PLACAS,...BRACADEIRAS];

// A mesma superfície chanfrada do corpo, em metros e centrada no encaixe.
// O forno junta as placas ao lote opaco, sem um desenho por placa.
function moldeDaPlaca(placa: Placa) {
  const pos: number[] = [], idx: number[] = [];
  const [cx,cy,cz] = placa.centro;
  const r = new Relevos((x,y,z) => {
    const i = pos.length/3;
    pos.push((x-cx)/1000,(y-cy)/1000,(z-cz)/1000);
    return i;
  },(a,b) => {
    for (let i=0;i<a.length;i++) {
      const k = (i+1)%a.length;
      const ai = a[i], ak = a[k], bi = b[i], bk = b[k];
      if (ai===undefined || ak===undefined || bi===undefined || bk===undefined) throw new Error('Placa incompleta');
      idx.push(ai,ak,bk,ai,bk,bi);
    }
  });
  r.placa(placa);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  r.suavizar(g.getAttribute('normal') as THREE.BufferAttribute);
  return g;
}

// Liga a carcaça ao assento móvel, inclusive em máquinas de quatro patas,
// exoesqueletos e plataformas. A abertura no centro preserva o rosto do piloto.
export function projetarObra(modelo:ModeloDeMaquina, id:string) {
  modelo.raiz.traverse(o=>{
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material;
    const marca = marcaDe(m);
    if (marca.veu) {
      if (marca.veu.tipo==='casca' || (marca.veu.tipo==='liso' && id==='ult_ob_serra_lente')) {
        o.material = marca.veu.cor===2 ? vitral : holograma;
      }
      return;
    }
    if (marca.luz) o.material = marca.luz===1 ? laser : laser2;
    else if (m===M.latao || m===M.cobre) o.material = nervura;
    else if (m===M.aco || m===M.espelho) o.material = M.espelho;
    else o.material = holograma;
  });
  const {montado,aPe} = modelo.assento;
  const no = aPe ? modelo.raiz : modelo.assento.no;
  const largura = id.includes('braco') ? .4 : id.includes('barreira') ? .59 : .47;
  const altura = montado ? .68 : .86;
  for (const [i,placa] of transferidas.entries()) {
    const braco = i>=PLACAS.length;
    const s = braco ? (i===PLACAS.length ? -1 : 1) : Math.sign(placa.centro[0]), par = i%3;
    const escudo = peca(malha(()=>moldeDaPlaca(placa),M.espelho),braco ? 0 : .16+par*.12);
    escudo.userData.placa = i;
    escudo.userData.bracadeira = braco;
    if (braco) em(escudo,s*(largura-.17),altura+.04,.02,0,-s*.47,s*.42);
    else if (par===0) em(escudo,s*largura,altura+.11,.12,-.18,s*.45,-s*.35);
    else if (par===1) em(escudo,s*(largura-.06),altura-.18,.12,.15,s*.52,s*.23);
    else em(escudo,s*(largura+.12),altura+.36,-.035,-.48,s*.8,-s*.48);
    escudo.scale.setScalar(!braco && par===0 ? 1.54 : 1.28);
    no.add(escudo);
  }
  for (const s of [-1,1]) {
    const trilho = peca(junto(
      curvo([[s*.09,0,-.19],[s*(largura-.1),-.22,.02],[s*largura,.1,.05],
        [s*(largura+.12),.35,-.12],[s*(largura+.21),.55,-.25]],.014,laser),
      curvo([[s*.09,.08,-.19],[s*largura,.1,.02],[s*(largura+.09),.37,-.1]],.009,laser2),
      em(aro(.1,.012,laser),s*largura,.12,.04,0,s*Q*.25)
    ),.12);
    trilho.position.y=altura;
    no.add(trilho);
  }
  return modelo;
}

/** Centros e orientações no espaço local da cópia, já na pose do piloto. */
export function origensDasPlacas(corpo: THREE.SkinnedMesh, maquina: THREE.Object3D) {
  const inversa = maquina.matrixWorld.clone().invert();
  const rig = corpo.skeleton;
  return transferidas.map(placa=>{
    const osso = rig.getBoneByName(placa.osso);
    const inv = osso && rig.boneInverses[rig.bones.indexOf(osso)];
    const centro = new THREE.Vector3(...placa.centro).multiplyScalar(.001);
    const m = new THREE.Matrix4().makeTranslation(centro);
    if (osso && inv) m.premultiply(corpo.bindMatrix).premultiply(inv).premultiply(osso.matrixWorld);
    else m.premultiply(corpo.matrixWorld);
    return m.premultiply(inversa);
  });
}
