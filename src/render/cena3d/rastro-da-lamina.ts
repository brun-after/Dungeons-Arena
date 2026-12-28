// O rastro da lâmina no golpe de perto (12/12/2026). Pela técnica de rastro de arma dos motores de jogo (o "weapon
// trail" entre dois pontos presos à arma): a cada quadro do golpe, a base e a ponta da lâmina são gravadas em
// coordenadas do mundo; a faixa entre elas, suavizada por Catmull-Rom (a 30 quadros por segundo o arco de um golpe
// tem poucas amostras), brilha mais quanto mais rápido a ponta anda (a carga e a volta, lentas, quase não deixam
// rastro) e some em VIDA_MS (devagar, para o corte ficar no ar um instante depois do acerto). Mistura aditiva, sem
// escrever profundidade: a parede da frente cobre o rastro, como cobre o corpo.

import * as THREE from 'three';
import type { FumacaIra } from './fumaca-ira';

/** Quanto o rastro fica no ar (ms). */
const VIDA_MS = 380;
/** Amostras guardadas por ator (o golpe mais longo, a 60 quadros por segundo, cabe com folga). */
const MAX_AMOSTRAS = 40;
/** Pontos entre duas amostras (Catmull-Rom). */
const SUBDIVISOES = 4;
const MAX_LINHAS = (MAX_AMOSTRAS - 1) * SUBDIVISOES + 1;
/** A velocidade da ponta (unidades por segundo) em que o rastro começa a aparecer e em que fica inteiro. */
const VELOCIDADE_MIN = 2.2;
const VELOCIDADE_CHEIA = 6;
/** Onde começa a faixa na lâmina (fração da empunhadura à ponta) e quanto passa da ponta. */
const BASE_DA_FAIXA = 0.32;
const ALEM_DA_PONTA = 1.04;
/** Sem amostra nova por isso, o golpe acabou: o que resta só some. */
const PAUSA_MS = 90;

interface Amostra {
  t: number;
  base: THREE.Vector3;
  ponta: THREE.Vector3;
  forca: number;
}

interface Rastro {
  amostras: Amostra[];
  malha: THREE.Mesh;
  geometria: THREE.BufferGeometry;
  posicoes: Float32Array;
  cores: Float32Array;
  cor: THREE.Color;
  clara: THREE.Color;
}

/** A empunhadura e a ponta da lâmina no espaço da arma (o maior eixo da caixa, a ponta no extremo mais longe da mão). */
interface Lamina {
  base: THREE.Vector3;
  ponta: THREE.Vector3;
}

const laminas = new WeakMap<THREE.Object3D, Lamina | null>();

export function laminaDe(arma: THREE.Object3D): Lamina | null {
  const pronta = laminas.get(arma);
  if (pronta !== undefined) return pronta;
  arma.updateMatrixWorld(true);
  const inverso = arma.matrixWorld.clone().invert();
  // 26/12/2026: a arma que não corta ao longo do cabo (a gadanha) diz onde a lâmina dela começa e acaba.
  const ditas: Lamina[] = [];
  arma.traverse((o) => {
    const r = o.userData.rastro as readonly (readonly [number, number, number])[] | undefined;
    if (!r?.[0] || !r[1]) return;
    const paraArma = inverso.clone().multiply(o.matrixWorld);
    ditas.push({ base: new THREE.Vector3(...r[0]).applyMatrix4(paraArma), ponta: new THREE.Vector3(...r[1]).applyMatrix4(paraArma) });
  });
  const dita = ditas[0];
  if (dita) {
    laminas.set(arma, dita);
    return dita;
  }
  const caixa = new THREE.Box3();
  const parte = new THREE.Box3();
  const m = new THREE.Matrix4();
  arma.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundingBox) return;
    caixa.union(parte.copy(g.boundingBox).applyMatrix4(m.multiplyMatrices(inverso, o.matrixWorld)));
  });
  let lamina: Lamina | null = null;
  if (!caixa.isEmpty()) {
    const tam = caixa.getSize(new THREE.Vector3());
    const eixo = tam.x >= tam.y && tam.x >= tam.z ? 'x' : tam.y >= tam.z ? 'y' : 'z';
    const centro = caixa.getCenter(new THREE.Vector3());
    const extremo = Math.abs(caixa.max[eixo]) >= Math.abs(caixa.min[eixo]) ? caixa.max[eixo] : caixa.min[eixo];
    // Arma curta demais (a mão vazia, o escudo) não risca.
    if (Math.abs(extremo) > 0.12) {
      const base = centro.clone();
      base[eixo] = extremo * BASE_DA_FAIXA;
      const ponta = centro.clone();
      ponta[eixo] = extremo * ALEM_DA_PONTA;
      lamina = { base, ponta };
    }
  }
  laminas.set(arma, lamina);
  return lamina;
}

const suave = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Catmull-Rom uniforme entre p1 e p2. */
function catmull(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, saida: THREE.Vector3): THREE.Vector3 {
  const t2 = t * t;
  const t3 = t2 * t;
  const k = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return saida.set(k(p0.x, p1.x, p2.x, p3.x), k(p0.y, p1.y, p2.y, p3.y), k(p0.z, p1.z, p2.z, p3.z));
}

export class RastrosDaLamina {
  private readonly rastros = new Map<string, Rastro>();
  private readonly material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, forceSinglePass: true });
  private readonly indices: THREE.BufferAttribute;
  private readonly v = new THREE.Vector3();
  /** 24/12/2026 (D-240): na cena desde o começo, sem aparecer, para o carregamento compilar o rastro antes do primeiro golpe. */
  private readonly preparo = new THREE.Mesh(new THREE.BufferGeometry(), this.material);

  constructor(private readonly cena: THREE.Scene) {
    const idx = new Uint16Array((MAX_LINHAS - 1) * 6);
    for (let i = 0; i < MAX_LINHAS - 1; i++) {
      const a = i * 2;
      idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6);
    }
    this.indices = new THREE.BufferAttribute(idx, 1);
    const g = this.preparo.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 4));
    this.preparo.visible = false;
    cena.add(this.preparo);
  }

  /** Grava a lâmina de `arma` (o grupo preso à mão, já com a pose do quadro) no rastro de `id`. */
  amostrar(id: string, arma: THREE.Object3D, cor: number, agoraMs: number, ira?: { fumaca: FumacaIra; escala: number; reduzido: boolean }): void {
    const lamina = laminaDe(arma);
    if (!lamina) return;
    const r = this.rastros.get(id) ?? this.novo(id);
    r.cor.setHex(cor);
    r.clara.copy(r.cor).lerp(new THREE.Color(ira ? 0xff5035 : 0xffffff), ira ? 0.8 : 0.55);
    const base = lamina.base.clone().applyMatrix4(arma.matrixWorld);
    const ponta = lamina.ponta.clone().applyMatrix4(arma.matrixWorld);
    const ultima = r.amostras.at(-1);
    if (ultima && agoraMs - ultima.t < 4) return; // o mesmo quadro
    const dt = ultima ? Math.max(1, agoraMs - ultima.t) / 1000 : 1;
    const vel = ultima && agoraMs - ultima.t < PAUSA_MS ? ponta.distanceTo(ultima.ponta) / dt : 0;
    if (ira && ultima && vel > VELOCIDADE_MIN && ponta.distanceTo(ultima.ponta) < 2 * ira.escala) {
      ira.fumaca.corte(ultima.ponta, ponta, agoraMs, ira.escala, ira.reduzido);
    }
    r.amostras.push({ t: agoraMs, base, ponta, forca: suave(VELOCIDADE_MIN, VELOCIDADE_CHEIA, vel) });
    if (r.amostras.length > MAX_AMOSTRAS) r.amostras.shift();
  }

  private novo(id: string): Rastro {
    const geometria = new THREE.BufferGeometry();
    const posicoes = new Float32Array(MAX_LINHAS * 2 * 3);
    const cores = new Float32Array(MAX_LINHAS * 2 * 4);
    geometria.setAttribute('position', new THREE.BufferAttribute(posicoes, 3).setUsage(THREE.DynamicDrawUsage));
    geometria.setAttribute('color', new THREE.BufferAttribute(cores, 4).setUsage(THREE.DynamicDrawUsage));
    geometria.setIndex(this.indices);
    const malha = new THREE.Mesh(geometria, this.material);
    malha.frustumCulled = false;
    malha.renderOrder = 5;
    this.cena.add(malha);
    const r: Rastro = { amostras: [], malha, geometria, posicoes, cores, cor: new THREE.Color(), clara: new THREE.Color() };
    this.rastros.set(id, r);
    return r;
  }

  /** Refaz as faixas do quadro e solta as que sumiram. */
  quadro(agoraMs: number): void {
    for (const [id, r] of this.rastros) {
      while (r.amostras.length > 0 && agoraMs - (r.amostras[0]?.t ?? 0) > VIDA_MS) r.amostras.shift();
      if (r.amostras.length < 2) {
        if (r.amostras.length === 0) {
          this.cena.remove(r.malha);
          r.geometria.dispose();
          this.rastros.delete(id);
        } else r.malha.visible = false;
        continue;
      }
      r.malha.visible = true;
      this.montar(r, agoraMs);
    }
  }

  private montar(r: Rastro, agoraMs: number): void {
    const a = r.amostras;
    const n = a.length;
    let linha = 0;
    const por = (i: number): Amostra => a[Math.min(n - 1, Math.max(0, i))] as Amostra;
    for (let i = 0; i < n - 1; i++) {
      const [s0, s1, s2, s3] = [por(i - 1), por(i), por(i + 1), por(i + 2)];
      const passos = i === n - 2 ? SUBDIVISOES + 1 : SUBDIVISOES;
      for (let k = 0; k < passos && linha < MAX_LINHAS; k++, linha++) {
        const t = k / SUBDIVISOES;
        const idade = (agoraMs - (s1.t + (s2.t - s1.t) * t)) / VIDA_MS;
        const forca = s1.forca + (s2.forca - s1.forca) * t;
        // Some devagar no começo e rápido no fim (o corte fica no ar um instante).
        const vida = Math.max(0, 1 - idade);
        const alfa = forca * vida * vida * (0.4 + 0.6 * vida);
        catmull(s0.base, s1.base, s2.base, s3.base, t, this.v).toArray(r.posicoes, linha * 6);
        catmull(s0.ponta, s1.ponta, s2.ponta, s3.ponta, t, this.v).toArray(r.posicoes, linha * 6 + 3);
        r.cores.set([r.cor.r, r.cor.g, r.cor.b, alfa * 0.12, r.clara.r, r.clara.g, r.clara.b, alfa * 0.95], linha * 8);
      }
    }
    const pos = r.geometria.getAttribute('position') as THREE.BufferAttribute;
    const cor = r.geometria.getAttribute('color') as THREE.BufferAttribute;
    pos.needsUpdate = true;
    cor.needsUpdate = true;
    r.geometria.setDrawRange(0, Math.max(0, linha - 1) * 6);
  }

  destruir(): void {
    for (const r of this.rastros.values()) {
      this.cena.remove(r.malha);
      r.geometria.dispose();
    }
    this.rastros.clear();
    this.cena.remove(this.preparo);
    this.preparo.geometry.dispose();
    this.material.dispose();
  }
}
