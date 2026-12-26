// O cajado do Orango (26/12/2026, D-248): raízes torcidas que sobem juntas e se fecham num gancho em volta do cristal
// laranja, com tiras de pano e folhas penduradas (a arte da skin). O cabo na origem (a mão), a arma para +y, como as
// outras armas (armas3d.ts, onde ele está como `cajado_orango`).

import * as THREE from 'three';
import type { Kit } from '../../armas3d';

const BASE = -0.38, ALTO = 0.52;

function raiz(pontos: readonly THREE.Vector3[], raio: number, ponta: number, m: THREE.Material): THREE.Mesh {
  const curva = new THREE.CatmullRomCurve3([...pontos], false, 'catmullrom', 0.5);
  const passos = pontos.length * 5, lados = 7, g = new THREE.TubeGeometry(curva, passos, raio, lados, false);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (lados + 1)) / passos, c = curva.getPointAt(Math.min(1, t));
    const f = (1 - t * (1 - ponta)) * (1 + 0.16 * Math.sin(t * 34 + (i % (lados + 1)) * 1.3));
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * f, c.y + (p.getY(i) - c.y) * f, c.z + (p.getZ(i) - c.z) * f);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

export function cajadoDoOrango(k: Kit): void {
  const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  const casca = k.mat(0x5a4029, { roughness: 0.95 }), clara = k.mat(0x7a5c3a, { roughness: 0.95 });
  const pano = k.mat(0x6a6a44, { roughness: 1, side: THREE.DoubleSide }), folha = k.mat(0xc8651c, { roughness: 0.8, side: THREE.DoubleSide });
  // Três raízes que se enroscam da ponta de baixo até a cabeça.
  for (let r = 0; r < 3; r++) {
    const pontos = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12, a = r * 2.094 + t * 7.5, d = 0.015 + 0.012 * t;
      return V(Math.cos(a) * d + 0.012 * Math.sin(t * 9), BASE + (ALTO - BASE) * t, Math.sin(a) * d);
    });
    k.add(raiz(pontos, 0.019, 1.1, r === 1 ? clara : casca));
  }
  // O gancho: sobe, dá a volta por cima do cristal e se enrola; duas raízes menores o seguram por baixo.
  k.add(raiz([V(0.005, ALTO - 0.05), V(-0.07, ALTO + 0.07), V(-0.085, ALTO + 0.2), V(0, ALTO + 0.29), V(0.1, ALTO + 0.23), V(0.105, ALTO + 0.13), V(0.06, ALTO + 0.1)], 0.03, 0.3, casca));
  k.add(raiz([V(0, ALTO - 0.06, 0.01), V(0.06, ALTO + 0.01, 0.03), V(0.075, ALTO + 0.08, 0.025), V(0.045, ALTO + 0.12, 0.03)], 0.018, 0.25, clara));
  k.add(raiz([V(0, ALTO - 0.06, -0.01), V(-0.03, ALTO + 0.03, -0.045), V(-0.02, ALTO + 0.1, -0.05)], 0.016, 0.25, casca));
  k.add(raiz([V(-0.075, ALTO + 0.1), V(-0.14, ALTO + 0.15), V(-0.15, ALTO + 0.22)], 0.014, 0.15, clara));
  const cristal = k.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), k.mat(0xff8a1e, { emissive: 0xff6a08, emissiveIntensity: 1.3, roughness: 0.2 })), 0.005, ALTO + 0.15, 0);
  cristal.scale.set(0.8, 1.45, 0.8);
  // Ele acende e cresce no golpe (manejo/golpe-com-a-arma.ts).
  cristal.material.userData.acende = 1.15;
  cristal.userData.cresce = 0.35;
  // As tiras de pano amarradas no pescoço do cajado e as folhas que pendem do gancho.
  k.add(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 6, 14), pano), 0, ALTO - 0.09, 0).rotation.x = Math.PI / 2;
  for (const [x, z, l, g] of [[0.035, 0.01, 0.26, 0.16], [-0.03, 0.02, 0.2, -0.12], [0.01, -0.035, 0.23, 0.05]] as const) {
    const tira = k.add(new THREE.Mesh(new THREE.PlaneGeometry(0.03, l, 1, 4), pano), x, ALTO - 0.1 - l / 2, z);
    tira.rotation.set(0, g * 5, g);
  }
  for (const [x, y, g] of [[0.1, 0.03, 0.2], [0.115, -0.03, -0.25], [-0.15, 0.12, 0.3], [-0.142, 0.05, -0.2]] as const) {
    const f = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), folha), x, ALTO + y, 0);
    f.scale.set(0.75, 1.7, 0.22);
    f.rotation.set(0, g * 2, g);
  }
}
