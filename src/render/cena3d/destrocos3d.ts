import * as THREE from 'three';
import type { Peca } from '../pecas-de-cenario';
import type { AlturaDoChao3d } from './chao-elemental3d';

/** Secções irregulares ao longo da peça. A tala tem um veio e lascas nas pontas,
 * o prisma afina até a ponta, a cerâmica tem uma face externa curva. */
function geometria(tipo: Peca['modelo']): THREE.BufferGeometry {
  const tala = tipo === 'tala', prisma = tipo === 'prisma', caco = tipo === 'caco';
  const n = tala ? 8 : prisma ? 6 : 7;
  const rx = tala ? 0.235 : prisma ? 0.21 : 0.165;
  const ry = tala ? 0.062 : caco ? 0.055 : prisma ? 0.094 : 0.13;
  const rz = tala ? 0.086 : prisma ? 0.103 : 0.14;
  const aneis = [-1, -0.66, prisma ? -0.18 : 0.73, 1].map((u, j) => Array.from({ length: n }, (_, i) => {
    const a = i * 2 * Math.PI / n + (tala ? Math.PI / 8 : 0.19);
    const r = [0.68, 1, caco ? 0.65 : 0.98, prisma ? 0.04 : caco ? 0.31 : 0.65][j] ?? 1;
    const k = tala ? 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) : prisma ? 1 : 1 + 0.15 * Math.sin(27 * i + j);
    const fratura = (j === 0 || j === 3) && !prisma ? 0.195 * Math.cos(5 * i + j) : 0;
    const veio = tala && (i === 0 || i === 4) ? 0.75 : 1;
    return new THREE.Vector3(rx * (u + fratura), ry * (r * k * veio * Math.cos(a) + (caco ? 0.7 * u * u : 0)),
      rz * (r * k * Math.sin(a) + (prisma ? 0.18 * u : 0)));
  }));
  const pontos: number[] = [], cores: number[] = [];
  function face(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, luz: number) {
    for (const p of [a, b, c]) {
      pontos.push(p.x, p.y, p.z);
      cores.push(luz, luz, luz);
    }
  }
  for (const [j, anel] of aneis.entries()) {
    const proximo = aneis[j + 1];
    for (const [i, a] of anel.entries()) {
      const k = (i + 1) % n, b = anel[k];
      if (!b) continue;
      const c = proximo?.[i], d = proximo?.[k];
      if (c && d) {
        const luz = j !== 1 ? 1.34 : tala && i === 0 ? 0.55 : 0.78 + 0.16 * (i % 3);
        face(a, b, c, luz);
        face(c, b, d, luz);
      }
      if ((j === 0 || j === 3) && anel[0] && i > 0 && k > 0) {
        face(anel[0], j === 0 ? b : a, j === 0 ? a : b, 1.5);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.computeVertexNormals();
  return g;
}

/** Marco 63 (23/12/2026, D-236): a engrenagem da sucata, deitada: oito dentes, o aro rebaixado e o furo. */
function engrenagem(): THREE.BufferGeometry {
  const N = 32, pontos: number[] = [], cores: number[] = [];
  const quina = (r: number, i: number, y: number) => new THREE.Vector3(r * Math.cos(i * 2 * Math.PI / N), y, r * Math.sin(i * 2 * Math.PI / N));
  const quadro = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, luz: number) => {
    for (const p of [a, b, c, a, c, d]) { pontos.push(p.x, p.y, p.z); cores.push(luz, luz, luz); }
  };
  const fora = (i: number) => i % 4 < 2 ? 0.215 : 0.162, FURO = 0.058, ARO = 0.128, H = 0.045, FUNDO = 0.018;
  for (let i = 0; i < N; i++) {
    const j = i + 1, r = fora(i);
    for (const s of [1, -1]) {
      const [a, b] = s > 0 ? [j, i] : [i, j];
      quadro(quina(ARO, a, s * H), quina(r, a, s * H), quina(r, b, s * H), quina(ARO, b, s * H), 1.32);
      quadro(quina(FURO, a, s * FUNDO), quina(ARO, a, s * H), quina(ARO, b, s * H), quina(FURO, b, s * FUNDO), 0.8);
    }
    quadro(quina(r, i, -H), quina(r, i, H), quina(r, j, H), quina(r, j, -H), 0.95);
    quadro(quina(FURO, j, -FUNDO), quina(FURO, j, FUNDO), quina(FURO, i, FUNDO), quina(FURO, i, -FUNDO), 0.35);
    // O flanco do dente, onde o raio muda.
    const q = fora(j % N);
    if (q < r) quadro(quina(r, j, -H), quina(r, j, H), quina(q, j, H), quina(q, j, -H), 0.7);
    else if (q > r) quadro(quina(q, j, -H), quina(q, j, H), quina(r, j, H), quina(r, j, -H), 0.7);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.computeVertexNormals();
  return g;
}

function lote(g: THREE.BufferGeometry, m: THREE.Material) {
  const malha = new THREE.InstancedMesh(g, m, 128);
  malha.frustumCulled = false;
  malha.count = 0;
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  malha.setColorAt(0, new THREE.Color());
  return malha;
}
type Lote = ReturnType<typeof lote>;

function incluir(l: Lote, objeto: THREE.Object3D, cor: THREE.Color): void {
  if (l.count === l.instanceMatrix.count) {
    // O lote inteiro é reescrito por vista. Cresce apenas se a câmera encontrar mais pilhas.
    const n = l.count * 2;
    const matrizes = new Float32Array(n * 16), cores = new Float32Array(n * 3);
    matrizes.set(l.instanceMatrix.array);
    if (l.instanceColor) cores.set(l.instanceColor.array);
    l.dispose();
    l.instanceMatrix = new THREE.InstancedBufferAttribute(matrizes, 16).setUsage(THREE.DynamicDrawUsage);
    l.instanceColor = new THREE.InstancedBufferAttribute(cores, 3).setUsage(THREE.DynamicDrawUsage);
  }
  objeto.updateMatrix();
  l.setColorAt(l.count, cor);
  l.setMatrixAt(l.count++, objeto.matrix);
}

export class Destrocos3d {
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly sombra = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.37, depthWrite: false });
  private readonly modelos = {
    tala: lote(geometria('tala'), this.material), bloco: lote(geometria('bloco'), this.material),
    prisma: lote(geometria('prisma'), this.material), caco: lote(geometria('caco'), this.material),
    engrenagem: lote(engrenagem(), this.material),
  };
  private readonly sombras = lote(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), this.sombra);
  private readonly lotes = [...Object.values(this.modelos), this.sombras];
  private readonly objeto = new THREE.Object3D();
  private readonly cor = new THREE.Color();
  private readonly escura = new THREE.Color(0x211923);

  constructor(cena: THREE.Scene, private readonly altura: AlturaDoChao3d) {
    for (const l of Object.values(this.modelos)) l.receiveShadow = l.castShadow = true;
    cena.add(...this.lotes);
  }

  iniciar(): void {
    for (const l of this.lotes) l.count = 0;
  }

  desenhar(p: Peca): void {
    const o = this.objeto, base = this.altura(p.x, p.y);
    o.position.set(p.x + 0.5, base + p.altura, p.y + 0.5);
    o.rotation.set(p.giro, -p.rumo, Math.sin(p.giro) * 0.51, 'YXZ');
    o.scale.set(p.tamanho * p.comprimento, p.tamanho, p.tamanho);
    incluir(this.modelos[p.modelo], o, this.cor.setHex(p.cor));
    o.position.y = base + 0.018;
    o.rotation.set(0, -p.rumo, 0);
    const s = p.tamanho / (1 + 0.48 * p.altura);
    o.scale.set(0.21 * s * p.comprimento, 1, 0.128 * s);
    incluir(this.sombras, o, this.escura);
  }

  finalizar(): void {
    for (const l of this.lotes) {
      l.visible = l.count > 0;
      if (!l.visible) continue;
      l.instanceMatrix.needsUpdate = true;
      if (l.instanceColor) l.instanceColor.needsUpdate = true;
    }
  }

  destruir(): void {
    for (const l of this.lotes) {
      l.removeFromParent();
      l.dispose();
      l.geometry.dispose();
    }
    this.material.dispose();
    this.sombra.dispose();
  }
}
