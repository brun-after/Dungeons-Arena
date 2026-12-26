// O corpo do Artífice: o rig do jogo com o casaco, as costelas de latão, a gola alta e o visor de uma lente.
import * as THREE from 'three';
import { Corpo, grupoEm, type Ossos } from '@vivos/sombrio-base';
import { cinto, costelas, golaAlta, membros, ombreira, saia, bandoleira } from '@vivos/pecas-sombrias';
import { aro, caixa, cil, luz, M } from './materiais';

export function vestirArtifice(raiz: THREE.Object3D): Map<string, THREE.Bone> {
  const ossos = new Map<string, THREE.Bone>();
  raiz.traverse((o) => { if ((o as THREE.Bone).isBone) ossos.set(o.name, o as THREE.Bone); });
  raiz.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.frustumCulled = false;
    if (/Body|Arms/.test(m.name)) { if ((m.material as THREE.Material).name === 'MI_Peasant') m.material = M.casaco; }
    else if (/Legs/.test(m.name)) m.material = M.calca;
    else if (/Feet/.test(m.name)) m.material = M.couroNegro;
  });
  const c = new Corpo({ get: (n: string) => ossos.get(n) } as Ossos);
  const s: THREE.Object3D[] = [];
  s.push(...saia(c, 0.6, M.casaco, 1.15));
  s.push(...cinto(c, M.couroNegro, M.latao, 2, M.couro));
  costelas(c, M.latao, 4, s);
  golaAlta(c, M.casaco, 0.13, s, M.latao);
  ombreira(c, 'l', 'placa', M.chapa, M.latao, s, 2);
  bandoleira(c, M.couro, M.latao, s, 0.011);
  const liga = { leve: M.couro, placa: M.chapa, junta: M.latao, luva: [M.couroNegro, M.couroNegro] as const, borda: M.latao };
  s.push(...membros(c, 'maos', 2, liga), ...membros(c, 'pes', 3, liga));
  // o visor: a tira de couro e a lente acesa no olho direito
  const v = grupoEm(c, c.p('Head'));
  const tira = aro(0.108, 0.009, M.couroNegro);
  tira.rotation.x = Math.PI / 2;
  tira.scale.set(0.92, 1.08, 1.6);
  tira.position.set(0, 0.098, 0.012);
  const lente = new THREE.Group();
  const corpoLente = cil(0.032, 0.037, 0.034, M.latao);
  corpoLente.rotation.x = Math.PI / 2;
  const disco = cil(0.026, 0.026, 0.006, luz);
  disco.rotation.x = Math.PI / 2;
  disco.position.z = 0.017;
  lente.add(corpoLente, disco, caixa(0.01, 0.045, 0.01, M.latao, -0.034, 0.02, 0));
  lente.position.set(-0.034, 0.098, 0.112);
  v.add(tira, lente);
  c.prender('Head', v, s);
  for (const o of s) o.traverse((x) => { if ((x as THREE.Mesh).isMesh) x.castShadow = true; });
  return ossos;
}
