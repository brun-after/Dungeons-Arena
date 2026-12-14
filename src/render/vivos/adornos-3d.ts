// Os adornos vestidos em volume (14/12/2026): o anel, o amuleto e a aljava dos estilos (colorida, medieval, arcana).
// Antes eram o recorte da ilustração do inventário com 1 a 3 cm de espessura, que de perto parecia uma chapa colada
// no corpo. Medidas em metros do esqueleto (Corpo em sombrio-base.ts); o grau (0 a 5) acende a pedra e enche a aljava.

import * as THREE from 'three';
import { aceso, anel, Corpo, liso, metal, pano, torno } from './sombrio-base';
import { aljava } from './pecas-sombrias';

interface Liga { aro: THREE.Material; pedra: number; brilho: boolean }

function ligaDo(estilo: string, grau: number): Liga {
  if (estilo === 'colorida') return { aro: metal('#8a754b', 81, 0.85, 0.35), pedra: 0x4f9d6a, brilho: grau >= 4 };
  if (estilo === 'arcana') return { aro: metal('#504e4a', 82, 0.8, 0.45), pedra: 0x5fc8c0, brilho: grau >= 2 };
  return { aro: metal('#77777f', 83, 0.9, 0.4), pedra: 0x8e2f2f, brilho: grau >= 4 };
}

function pedra(liga: Liga, r: number): THREE.Mesh {
  const m = liga.brilho ? aceso(liga.pedra, 1.4) : liso(liga.pedra, 0.25, 0.1);
  const gema = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), m);
  gema.scale.set(1, 1.25, 0.6);
  return gema;
}

/** O anel no dedo: o aro em volta do dedo e a pedra no engaste. */
export function anelDoEstilo(estilo: string, grau: number): THREE.Group {
  const liga = ligaDo(estilo, grau), g = new THREE.Group();
  const aro = anel(0.011, 0.0028, liga.aro);
  aro.rotation.x = Math.PI / 2;
  g.add(aro);
  const engaste = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.004, 8), liga.aro);
  engaste.position.set(0, 0, 0.012);
  engaste.rotation.x = Math.PI / 2;
  const gema = pedra(liga, 0.0045);
  gema.position.set(0, 0, 0.016);
  g.add(engaste, gema);
  return g;
}

/** A corrente do amuleto, da nuca até o peito (presa no pescoço). */
export function correnteDoAmuleto(estilo: string): THREE.Group {
  const liga = ligaDo(estilo, 0), g = new THREE.Group();
  const fio = anel(0.085, 0.0025, liga.aro, Math.PI);
  fio.rotation.set(-0.5, 0, Math.PI);
  fio.scale.set(1, 1.35, 1);
  fio.position.set(0, 0, 0.045);
  g.add(fio);
  return g;
}

/** O medalhão do amuleto: o disco com borda, o relevo do estilo e a pedra no meio. */
export function medalhao(estilo: string, grau: number): THREE.Group {
  const liga = ligaDo(estilo, grau), g = new THREE.Group();
  const forma = estilo === 'arcana' ? 6 : estilo === 'medieval' ? 4 : 24;
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.007, forma), liga.aro);
  disco.rotation.x = Math.PI / 2;
  if (forma === 4) disco.rotation.y = Math.PI / 4;
  g.add(disco);
  const borda = anel(0.03, 0.0035, liga.aro);
  if (forma === 24) g.add(borda);
  const argola = anel(0.006, 0.0018, liga.aro);
  argola.position.y = 0.034;
  argola.rotation.y = Math.PI / 2;
  g.add(argola);
  const gema = pedra(liga, 0.012 + 0.001 * grau);
  gema.position.z = 0.008;
  g.add(gema);
  if (grau >= 3) for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, rebite = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 4), liga.aro);
    rebite.position.set(Math.cos(a) * 0.021, Math.sin(a) * 0.021, 0.005);
    g.add(rebite);
  }
  return g;
}

/** A aljava do estilo nas costas: o tubo de couro (ou de pano, ou de casca), o bocal e as penas das flechas. */
export function aljavaDoEstilo(c: Corpo, estilo: string, grau: number): THREE.Object3D[] {
  const saida: THREE.Object3D[] = [];
  const couro = estilo === 'arcana' ? pano('#3e4a4c', 91) : estilo === 'colorida' ? pano('#7a4a2c', 92) : pano('#4a3424', 93);
  const penas = liso(estilo === 'arcana' ? 0x6fa3a0 : estilo === 'colorida' ? 0xb0453a : 0xcbb193, 0.9);
  const bocal = estilo === 'colorida' ? metal('#8a754b', 94) : metal('#605d65', 95);
  aljava(c, grau, couro, penas, bocal, saida);
  // a alça que cruza o peito segura o tubo (mesmo tom do couro)
  const alca = torno([[0.17, -0.5], [0.17, 0.5]], couro, 24);
  alca.scale.set(1, 0.03, 0.75);
  alca.rotation.z = 0.62;
  const g = new THREE.Group();
  g.position.copy(c.p('spine_03'));
  g.scale.setScalar(c.u);
  g.add(alca);
  c.prender('spine_03', g, saida);
  return saida;
}
