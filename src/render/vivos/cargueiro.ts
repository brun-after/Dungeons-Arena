import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { noOsso } from './filo/humanos-base';
import { aceso, comuns, Corpo, liso, pano, type Ossos, type PecaSombria } from './sombrio-base';

// O goblin rebelde leva a carga no tronco e a faixa vermelha na cabeça.
export function vesteCargueiro(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos);
  const extras: THREE.Object3D[] = [];
  const k = comuns();
  const vermelho = pano('#b72f20', 78);
  const couro = pano('#98552d', 79);
  const lona = pano('#49776a', 80);
  noOsso(c, 'Head', extras, g => {
    const faixa = new THREE.Mesh(new THREE.CylinderGeometry(.128, .134, .055, 14), vermelho);
    faixa.position.set(0, .15, .004);
    g.add(faixa);
    for (const s of [-1, 1]) {
      const orelha = new THREE.Mesh(new THREE.ConeGeometry(.055, .19, 6), liso(0x87ad48));
      orelha.rotation.z = -s * 1.08;
      orelha.position.set(s * .159, .123, .003);
      orelha.scale.z = .5;
      g.add(orelha);
    }
    const argola = new THREE.Mesh(new THREE.TorusGeometry(.026, .006, 5, 12), k.ouro);
    argola.position.set(-.156, .074, .012);
    g.add(argola);
  });
  noOsso(c, 'spine_03', extras, g => {
    function caixa(x: number, y: number, z: number, l: number, a: number, p: number, m: THREE.Material, raio = .012) {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(l, a, p, 1, raio), m);
      mesh.position.set(x, y, z);
      g.add(mesh);
    }
    caixa(0, .04, -.34, .6, .77, .4, couro, .09);
    caixa(0, .22, -.55, .57, .22, .06, k.couroClaro, .03);
    caixa(0, -.17, -.56, .47, .26, .12, k.couro, .04);
    const rolo = new THREE.Mesh(new THREE.CylinderGeometry(.118, .118, .81, 16), lona);
    rolo.rotation.z = Math.PI / 2;
    rolo.position.set(0, .51, -.337);
    g.add(rolo);
    for (const s of [-1, 1]) {
      caixa(s * .31, -.1, -.32, .14, .31, .28, k.couroClaro, .035);
      caixa(s * .32, .025, -.32, .15, .075, .29, couro);
      caixa(s * .16, .125, -.556, .05, .54, .06, k.couroNegro);
      caixa(s * .16, .09, -.59, .072, .06, .015, k.latao);
      const pontos = [[-.08, -.16], [.15, -.12], [.19, .015], [.09, .125], [-.1, .119], [-.23, -.17]];
      const curva = new THREE.CatmullRomCurve3(pontos.map(([y, z]) => new THREE.Vector3(s * .125, y, z)));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 16, .026, 6), k.couroClaro));
      caixa(s * .125, -.025, .147, .06, .05, .017, k.latao);
      const tira = new THREE.Mesh(new THREE.CylinderGeometry(.124, .124, .052, 16), k.couroNegro);
      tira.rotation.z = Math.PI / 2;
      tira.position.set(s * .16, .51, -.337);
      g.add(tira);
    }
    caixa(.366, .13, -.31, .076, .099, .076, aceso(0xffaa38, 2));
    for (const y of [.07, .19]) caixa(.366, y, -.31, .1, .025, .1, k.ferro);
  });
  return { extras, esconder: 'Hair' };
}
