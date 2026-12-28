import * as THREE from 'three';
import type { CampoTatico } from '../../combat/estado-tatico';
import { ticksDe } from '../../core/tempo';
import type { Frente } from '../vfx/grimorio/espaco';
import type { FonteDeLuz } from './luz3d';

const LIMITE = 72;

// Faces irregulares com um veio claro junto à fratura. As bases ficam
// enterradas no terreno, a ponta do cristal é uma pirâmide hexagonal.
function mineral(gelo: boolean): THREE.BufferGeometry {
  const n = gelo ? 6 : 7;
  const pontos: number[] = [], cores: number[] = [];
  const aneis = (gelo ? [0, 0.66, 1] : [0, 0.38, 0.44, 0.85, 1]).map((h, j) =>
    Array.from({ length: n }, (_, i) => {
      const a = i * 2 * Math.PI / n;
      const r = gelo ? (j === 2 ? 0 : 1 - j * 0.2) :
        (1 + 0.18 * Math.sin(i * 41)) * (j === 4 ? 0.43 : j === 2 ? 0.78 : 1 - h * 0.24);
      return [Math.cos(a) * r + h * 0.37, h + (gelo ? 0 : Math.cos(a) * 0.10), Math.sin(a) * r] as const;
    }));
  for (let j = 1; j < aneis.length; j++) {
    const baixo = aneis[j - 1], alto = aneis[j];
    if (!baixo || !alto) continue;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const a = baixo[i], b = baixo[k], c = alto[i], d = alto[k];
      if (!a || !b || !c || !d) continue;
      const tom = gelo ? 0.61 + i % 3 * 0.18 : (j === 2 ? 1 : 0.45 + 0.15 * Math.sin(i + j));
      pontos.push(...a, ...c, ...b, ...c, ...d, ...b);
      for (let l = 0; l < 6; l++) cores.push(tom, tom, tom);
      if (!gelo && j === aneis.length - 1) {
        pontos.push(...c, 0.37, 1.04, 0, ...d);
        for (let l = 0; l < 3; l++) cores.push(0.78, 0.78, 0.78);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.computeVertexNormals();
  return g;
}

function lote(g: THREE.BufferGeometry, op: THREE.MeshStandardMaterialParameters) {
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(op), LIMITE);
  m.count = 0;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return m;
}

export class Materia3d {
  private readonly rochas = new THREE.InstancedMesh(mineral(false), new THREE.MeshStandardMaterial({
    color: 0xb7906b, vertexColors: true, roughness: 0.91,
  }), 512);
  private readonly cristais = lote(mineral(true), {
    color: 0xa3d5e6, emissive: 0x274758, roughness: 0.19, vertexColors: true, transparent: true, opacity: 0.84,
  });
  private readonly gotas = lote(new THREE.SphereGeometry(1, 10, 7), {
    color: 0x789842, roughness: 0.18, emissive: 0x14210b,
  });
  private readonly lotes = [this.rochas, this.cristais, this.gotas];
  private readonly objeto = new THREE.Object3D();

  constructor(cena: THREE.Scene, private readonly altura: (x: number, y: number) => number) {
    this.rochas.frustumCulled = false;
    this.rochas.receiveShadow = this.rochas.castShadow = true;
    this.rochas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cena.add(...this.lotes);
  }

  /** Três placas saem do subsolo, travam e afundam na célula que bloqueia o movimento. */
  private relevo(campos: readonly CampoTatico[], tick: number, vista: readonly number[]): void {
    const necessarias = campos.length * 3;
    if (necessarias > this.rochas.instanceMatrix.count) {
      this.rochas.dispose();
      this.rochas.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(necessarias * 16), 16).setUsage(THREE.DynamicDrawUsage);
    }
    for (const c of campos) {
      if (c.tipo !== 'muralha' || c.elemento !== 'terra' || (!!c.construto && !c.habilidadeId) || c.ateTick <= tick) continue;
      if (c.x < (vista[0] ?? -Infinity) - 2 || c.x > (vista[2] ?? Infinity) + 2 ||
          c.y < (vista[1] ?? -Infinity) - 2 || c.y > (vista[3] ?? Infinity) + 2) continue;
      const base = this.altura(c.x, c.y);
      const s = Math.sin(c.x * 23 + c.y * 17);
      const sobe = Math.min(1, (tick - c.proximoPulso + 1) / ticksDe(280), (c.ateTick - tick) / ticksDe(360));
      for (let i = -1; i <= 1; i++) {
        const placa = this.objeto;
        const h = (1.14 - Math.abs(i) * 0.32 + s * 0.14) * (0.15 + 0.85 * sobe);
        placa.position.set(c.x + 0.5 + i * 0.25, base - 0.08, c.y + 0.5 + i * s * 0.17);
        placa.rotation.set(s * 0.13, s + i * 1.9, i * -0.13);
        placa.scale.set(0.33, h, 0.44);
        placa.updateMatrix();
        this.rochas.setMatrixAt(this.rochas.count++, placa.matrix);
      }
    }
  }

  quadro(frentes: readonly Frente[], luzes: FonteDeLuz[] | null, campos: readonly CampoTatico[] = [], tick = 0, vista: readonly number[] = []): void {
    for (const m of this.lotes) m.count = 0;
    this.relevo(campos, tick, vista);
    for (const f of frentes) {
      const { tinta, t, giro, muralha } = f;
      if (!luzes && tinta !== 'gelo' && tinta !== 'veneno') continue;
      const x = f.x + 0.5, z = f.y + 0.5, y = this.altura(f.x, f.y);
      const op = Math.min(1, t * 9, (1 - t) * 4);
      if (luzes && (tinta === 'fogo' || tinta === 'sagrado' || tinta === 'raio')) {
        const cor = tinta === 'fogo' ? 0xffaa64 : tinta === 'sagrado' ? 0xffedc4 : 0xffdf85;
        luzes.push({ x, y: z, z: y + 0.9, cor, forca: op * (tinta === 'sagrado' ? 2.3 : 1.55), raio: 2.6 });
      }
      if (tinta !== 'gelo' && tinta !== 'veneno') continue;
      const gelo = tinta === 'gelo', liquido = tinta === 'veneno';
      const m = gelo ? this.cristais : this.gotas;
      const solto = !giro && !muralha && !f.tumulo && !f.fincado;
      const n = giro ? 8 : muralha ? 5 : f.tumulo ? 7 : liquido ? 10 : 4;
      const r = Math.min(1.18, Math.max(0.42, f.raio * 0.71));
      for (let i = 0; i < n && m.count < LIMITE; i++) {
        const o = this.objeto;
        const b = giro ? (0.75 + t * 1.35) * 2 * Math.PI + (i >= 4 ? Math.PI : 0) - (i % 4) * 0.48 : i * 2.4;
        const s = 0.66 + 0.33 * Math.cos(i * 18.2);
        const d = giro ? 0.99 : r * (liquido || solto ? 1 - (1 - t) ** 3 : 0.92);
        const u = Math.cos(b) * d, v = Math.sin(b) * d;
        const dx = muralha ? (i - 2) * 0.28 : (u + v) * Math.SQRT1_2;
        const dz = muralha ? 0 : (v - u) * Math.SQRT1_2;
        const h = giro ? 0.43 + 0.09 * Math.sin(b * 3) : liquido || solto ? 2.9 * t * (1 - t) * s : -0.065;
        const largura = (liquido ? 0.133 : gelo ? 0.142 : 0.235) * (0.73 + 0.42 * s) * op;
        const alto = liquido ? largura * (1.4 - t * 0.8) :
          op * (giro || solto ? 0.42 : f.tumulo || muralha ? 1.14 : 0.73) * (0.52 + 0.61 * s);
        o.position.set(x + dx, y + h, z + dz);
        o.rotation.set(giro ? b : solto ? t * 5 + i : 0.16 * Math.sin(b), -b, giro ? 0.74 : 0.2 * Math.cos(i));
        o.scale.set(largura, alto, largura);
        o.updateMatrix();
        m.setMatrixAt(m.count++, o.matrix);
      }
    }
    for (const m of this.lotes) {
      m.visible = m.count > 0;
      if (m.visible) m.instanceMatrix.needsUpdate = true;
    }
  }

  destruir(): void {
    for (const m of this.lotes) {
      m.removeFromParent();
      m.dispose();
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
