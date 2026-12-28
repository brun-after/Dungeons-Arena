// O escultor (28/12/2026, D-260): peças de uma malha só, como argila. Cada peça é um campo de distância, a soma macia de
// volumes simples (cápsulas, elipsoides, mechas), e a pele dela sai contínua, sem emenda entre um volume e outro. É o que faz
// o rosto, o cabelo e cada roupa da skin Herdeiro Carmesim serem uma peça só.
//
// - `Barro`: os volumes e a união macia; `d` é a distância à pele (negativa por dentro) e `normal`, para onde ela olha;
// - `esculpir`: a malha da pele (surface nets), com os vértices levados até ela e as normais do próprio campo;
// - `cordao`: uma fita com relevo assentada na pele (os galões de ouro, as costuras, os cintos);
// - `uvDeCaixa`: a trama do pano sem costura, pelo eixo para onde cada triângulo olha.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';


export const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
export type P3 = readonly [number, number, number];
export type Campo = (x: number, y: number, z: number) => number;
/** Um volume: a distância até ele e a esfera que o contém. `tira` cava em vez de somar; `k` é a largura da emenda macia. */
export interface Volume { d: Campo; c: P3; r: number; k: number; tira?: boolean }
/** Os dois ossos de um vértice e o peso do primeiro. */
export type PesosEm = (p: THREE.Vector3) => readonly [string, string, number];

export const em01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
export const passo = (a: number, b: number, x: number): number => { const t = em01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const entre = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sino = (d: number, largura: number): number => Math.exp(-((d / largura) ** 2));

export type Tabela = readonly (readonly [number, ...number[]])[];
/** Lê a coluna `col` da tabela em `x`, por uma curva que passa pelos pontos sem quina (Hermite). */
export function ler(t: Tabela, x: number, col = 1): number {
  const n = t.length, em = (i: number): readonly number[] => t[i < 0 ? 0 : i >= n ? n - 1 : i] ?? [0, 0];
  if (x <= (em(0)[0] ?? 0)) return em(0)[col] ?? 0;
  if (x >= (em(n - 1)[0] ?? 0)) return em(n - 1)[col] ?? 0;
  let i = 0;
  while (i < n - 2 && x > (em(i + 1)[0] ?? 0)) i++;
  const X = (k: number) => em(k)[0] ?? 0, Y = (k: number) => em(k)[col] ?? 0;
  const h = X(i + 1) - X(i), s = (x - X(i)) / h;
  const m0 = i === 0 ? (Y(1) - Y(0)) / h : (Y(i + 1) - Y(i - 1)) / (X(i + 1) - X(i - 1));
  const m1 = i + 2 >= n ? (Y(i + 1) - Y(i)) / h : (Y(i + 2) - Y(i)) / (X(i + 2) - X(i));
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * Y(i) + (s3 - 2 * s2 + s) * h * m0 + (3 * s2 - 2 * s3) * Y(i + 1) + (s3 - s2) * h * m1;
}

// ---------- os volumes ----------
/** Uma cápsula que afina de `ra` a `rb`. */
export function capsula(a: P3, b: P3, ra: number, rb = ra, k = 0.02): Volume {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz || 1e-9;
  return {
    k, c: [ax + bx / 2, ay + by / 2, az + bz / 2], r: Math.sqrt(l2) / 2 + Math.max(ra, rb),
    d: (x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az, t = em01((px * bx + py * by + pz * bz) / l2);
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
    },
  };
}

/** Um elipsoide, com um giro opcional (rad, em x, y e z). */
export function elipsoide(c: P3, r: P3, k = 0.02, giro: P3 = [0, 0, 0]): Volume {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro)).transpose().elements;
  const [cx, cy, cz] = c, [rx, ry, rz] = r, torto = giro.some((g) => g !== 0);
  return {
    k, c, r: Math.max(rx, ry, rz),
    d: (x, y, z) => {
      let px = x - cx, py = y - cy, pz = z - cz;
      if (torto) [px, py, pz] = [m[0] * px + m[4] * py + m[8] * pz, m[1] * px + m[5] * py + m[9] * pz, m[2] * px + m[6] * py + m[10] * pz];
      const k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
      return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    },
  };
}

/** Uma caixa de cantos redondos; `eixos` a gira (as colunas são o x, o y e o z dela). */
export function bloco(c: P3, meia: P3, canto: number, k = 0.005, eixos?: THREE.Matrix4): Volume {
  const m = (eixos ?? new THREE.Matrix4()).clone().transpose().elements, [cx, cy, cz] = c;
  const hx = meia[0] - canto, hy = meia[1] - canto, hz = meia[2] - canto;
  return {
    k, c, r: Math.hypot(...meia),
    d: (x, y, z) => {
      const px = x - cx, py = y - cy, pz = z - cz;
      const qx = Math.abs(m[0] * px + m[4] * py + m[8] * pz) - hx, qy = Math.abs(m[1] * px + m[5] * py + m[9] * pz) - hy, qz = Math.abs(m[2] * px + m[6] * py + m[10] * pz) - hz;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - canto;
    },
  };
}

/** Um tubo de pontas cortadas (a manga, o cano da bota), de `ra` em `a` até `rb` em `b`, com a beira arredondada. */
export function tubo(a: P3, b: P3, ra: number, rb: number, canto = 0.004, k = 0.01): Volume {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l = Math.hypot(bx, by, bz);
  return {
    k, c: [ax + bx / 2, ay + by / 2, az + bz / 2], r: Math.hypot(l / 2, Math.max(ra, rb)),
    d: (x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az, s = (px * bx + py * by + pz * bz) / l, t = em01(s / l);
      const q = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - s * s)) - (ra + (rb - ra) * t) + canto, v = Math.abs(s - l / 2) - l / 2 + canto;
      return Math.hypot(Math.max(q, 0), Math.max(v, 0)) + Math.min(Math.max(q, v), 0) - canto;
    },
  };
}

/** Uma prega do pano: um vinco (`alto` < 0) ou uma dobra (`alto` > 0) de `a` a `b`, que some nas pontas. */
export interface Prega { a: P3; b: P3; alto: number; larga: number }
export function pregas(lista: readonly Prega[]): Campo {
  const prontas = lista.map(({ a, b, alto, larga }) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, m = [a[0] + d[0] / 2, a[1] + d[1] / 2, a[2] + d[2] / 2] as const;
    return { a, d, alto, larga, l2, m, longe2: (Math.sqrt(l2) / 2 + larga * 2.6) ** 2 };
  });
  return (x, y, z) => {
    let s = 0;
    for (const { a, d, alto, larga, l2, m, longe2 } of prontas) {
      const mx = x - m[0], my = y - m[1], mz = z - m[2];
      if (mx * mx + my * my + mz * mz > longe2) continue;
      const px = x - a[0], py = y - a[1], pz = z - a[2], t = em01((px * d[0] + py * d[1] + pz * d[2]) / l2), q = Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) / larga;
      if (q < 2.6) s -= alto * Math.exp(-q * q) * Math.min(1, 4 * t + 0.15) * Math.min(1, 4 * (1 - t) + 0.15);
    }
    return s;
  };
}

/** Várias geometrias numa só. */
export function juntar(lista: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries([...lista]) as THREE.BufferGeometry | null;
  if (!g) throw new Error('geometrias que não se juntam');
  return g;
}

/** A sombra de contato (0,2 a 1): quanto do caminho para fora da pele fica livre dos barros dados. */
export function sombra(cena: readonly Barro[], p: THREE.Vector3, n: THREE.Vector3, longe: number): number {
  let s = 0;
  for (const [f, peso] of [[0.2, 0.35], [0.55, 0.35], [1.1, 0.3]] as const) {
    const h = longe * f;
    let d = h;
    for (const b of cena) if (b.aQuanto(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h) < d) d = Math.min(d, b.d(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h));
    s += peso * em01(d / h);
  }
  return entre(0.2, 1, passo(0.02, 0.88, s));
}

// ---------- o barro ----------
/** A peça: os volumes somados na ordem, e o que `desloca` faz com a pele pronta (dobras, sulcos; até `folga` de altura). */
export class Barro {
  constructor(readonly volumes: readonly Volume[], readonly desloca?: Campo, readonly folga = 0) {}

  private caixa: THREE.Box3 | undefined;
  /** O mínimo que falta até a peça (a distância à caixa dela). */
  aQuanto(x: number, y: number, z: number): number {
    const c = this.caixa ??= this.volumes.reduce((s, v) => (v.tira ? s : s.expandByPoint(V(...v.c).addScalar(v.r)).expandByPoint(V(...v.c).addScalar(-v.r))), new THREE.Box3());
    return Math.hypot(Math.max(c.min.x - x, 0, x - c.max.x), Math.max(c.min.y - y, 0, y - c.max.y), Math.max(c.min.z - z, 0, z - c.max.z)) - this.folga;
  }

  private unir(lista: readonly Volume[], x: number, y: number, z: number): number {
    let d = 1e3;
    for (const v of lista) {
      const k = v.k;
      if (!v.tira && d < 1e2) {
        // longe demais para mudar a pele aqui
        const ax = x - v.c[0], ay = y - v.c[1], az = z - v.c[2], l = d + k + v.r;
        if (l > 0 && ax * ax + ay * ay + az * az > l * l) continue;
      }
      const e = v.d(x, y, z);
      if (v.tira) {
        const h = k - Math.abs(d + e);
        d = Math.max(d, -e) + (h > 0 ? (h * h) / (4 * k) : 0);
      } else {
        const h = k - Math.abs(d - e);
        d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * k) : 0);
      }
    }
    return this.desloca && Math.abs(d) < this.folga * 6 ? d + this.desloca(x, y, z) : d;
  }

  d(x: number, y: number, z: number): number { return this.unir(this.volumes, x, y, z); }
  em(lista: readonly Volume[]): Campo { return (x, y, z) => this.unir(lista, x, y, z); }

  normal(p: THREE.Vector3, e = 1e-3, campo: Campo = (x, y, z) => this.d(x, y, z)): THREE.Vector3 {
    const { x, y, z } = p;
    return V(campo(x + e, y, z) - campo(x - e, y, z), campo(x, y + e, z) - campo(x, y - e, z), campo(x, y, z + e) - campo(x, y, z - e)).normalize();
  }

  /** Leva o ponto até a pele, pelo caminho mais curto, e o ergue `altura` acima dela. */
  assentar(p: THREE.Vector3, altura = 0, e = 1e-3): THREE.Vector3 {
    const q = p.clone();
    for (let i = 0; i < 12; i++) {
      const d = this.d(q.x, q.y, q.z);
      if (Math.abs(d) < e * 0.05) break;
      q.addScaledVector(this.normal(q, e), -d * 0.9);
    }
    return altura === 0 ? q : q.addScaledVector(this.normal(q, e), altura);
  }

  /** O ponto da pele visto de `de` na direção `para` (o primeiro que o raio encontra, vindo de fora). */
  naPele(de: THREE.Vector3, para: THREE.Vector3, longe: number): THREE.Vector3 {
    const n = para.clone().normalize(), q = de.clone().addScaledVector(n, longe);
    for (let i = 0; i < 90; i++) {
      const d = this.d(q.x, q.y, q.z);
      if (d < longe * 1e-4) break;
      q.addScaledVector(n, -d * 0.7);
    }
    return q;
  }
}

export interface OpcoesDaEscultura {
  min: P3;
  max: P3;
  /** O lado da célula: o menor detalhe que a malha guarda. */
  celula: number;
  /** O passo da normal (padrão: uma célula). Menor, a normal mostra o sulco fino. */
  passoDaNormal?: number;
}

const BLOCO = 8;
/** A malha da pele do barro. Só os blocos por onde ela passa são calculados, cada um com os volumes que o alcançam. */
export function esculpir(b: Barro, o: OpcoesDaEscultura): THREE.BufferGeometry {
  const { celula: h, min } = o;
  const nb = [0, 1, 2].map((i) => Math.ceil(((o.max[i] ?? 0) - (min[i] ?? 0)) / (h * BLOCO)) + 1) as [number, number, number];
  const [nx, ny, nz] = nb.map((n) => n * BLOCO) as [number, number, number];
  const campo = new Float32Array(nx * ny * nz), onde = new Int32Array(nx * ny * nz).fill(-1);
  const daVez: { i: number; j: number; k: number; f: Campo }[] = [];
  const meia = (h * BLOCO * Math.sqrt(3)) / 2, kMax = Math.max(...b.volumes.map((v) => v.k));
  const ds = new Float64Array(b.volumes.length);
  for (let bk = 0; bk < nb[2]; bk++) for (let bj = 0; bj < nb[1]; bj++) for (let bi = 0; bi < nb[0]; bi++) {
    const cx = min[0] + (bi + 0.5) * BLOCO * h, cy = min[1] + (bj + 0.5) * BLOCO * h, cz = min[2] + (bk + 0.5) * BLOCO * h;
    let perto = 1e3;
    b.volumes.forEach((v, q) => {
      const longe = Math.hypot(cx - v.c[0], cy - v.c[1], cz - v.c[2]) - v.r;
      const d = longe > perto + 4 * meia + kMax ? longe : v.d(cx, cy, cz);
      ds[q] = d;
      if (!v.tira && d < perto) perto = d;
    });
    const lista = b.volumes.filter((v, q) => (ds[q] ?? 0) < (v.tira ? 2 * meia + v.k + Math.abs(perto) : perto + 4 * meia + kMax));
    const f = b.em(lista), noMeio = f(cx, cy, cz), passa = Math.abs(noMeio) < meia * 1.8 + b.folga + kMax * 0.25;
    if (passa) daVez.push({ i: bi * BLOCO, j: bj * BLOCO, k: bk * BLOCO, f });
    for (let k = 0; k < BLOCO; k++) for (let j = 0; j < BLOCO; j++) for (let i = 0; i < BLOCO; i++) {
      const x = bi * BLOCO + i, y = bj * BLOCO + j, z = bk * BLOCO + k;
      campo[x + nx * (y + ny * z)] = passa ? f(min[0] + x * h, min[1] + y * h, min[2] + z * h) : noMeio;
    }
  }
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const e = (o.passoDaNormal ?? h) * 0.5, p = V();
  const cantos = Array.from({ length: 8 }, (_, q) => (q & 1) + nx * (((q >> 1) & 1) + ny * ((q >> 2) & 1)));
  const v8 = new Float64Array(8);
  for (const { i: i0, j: j0, k: k0, f } of daVez) for (let k = k0; k < Math.min(k0 + BLOCO, nz - 1); k++) for (let j = j0; j < Math.min(j0 + BLOCO, ny - 1); j++) for (let i = i0; i < Math.min(i0 + BLOCO, nx - 1); i++) {
    const q = i + nx * (j + ny * k);
    let dentro = 0;
    for (let c = 0; c < 8; c++) { v8[c] = campo[q + (cantos[c] ?? 0)] ?? 1; if ((v8[c] ?? 1) < 0) dentro++; }
    if (dentro === 0 || dentro === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let c = 0; c < 8; c++) for (const eixo of [1, 2, 4]) {
      if (c & eixo) continue;
      const a = v8[c] ?? 0, d = v8[c | eixo] ?? 0;
      if (a < 0 === d < 0) continue;
      const t = a / (a - d);
      sx += (c & 1) + (eixo === 1 ? t : 0); sy += ((c >> 1) & 1) + (eixo === 2 ? t : 0); sz += ((c >> 2) & 1) + (eixo === 4 ? t : 0);
      n++;
    }
    p.set(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
    // Até a pele de verdade: a média das arestas arredonda, e dois passos pelo declive devolvem a quina. Nunca sai da célula.
    for (let v = 0; v < 2; v++) {
      const { x, y, z } = p, d = f(x, y, z), gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e), gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
      const g2 = Math.max(0.2, gx * gx + gy * gy + gz * gz), anda = Math.max(-0.6 * h, Math.min(0.6 * h, d / g2));
      p.set(x - gx * anda, y - gy * anda, z - gz * anda);
    }
    onde[q] = pos.length / 3;
    pos.push(p.x, p.y, p.z);
    const m = b.normal(p, e, f);
    nor.push(m.x, m.y, m.z);
  }
  const passos = [1, nx, nx * ny];
  for (const { i: i0, j: j0, k: k0 } of daVez) for (let k = Math.max(1, k0); k < Math.min(k0 + BLOCO, nz - 1); k++) for (let j = Math.max(1, j0); j < Math.min(j0 + BLOCO, ny - 1); j++) for (let i = Math.max(1, i0); i < Math.min(i0 + BLOCO, nx - 1); i++) {
    const q = i + nx * (j + ny * k), a = (campo[q] ?? 1) < 0;
    for (let eixo = 0; eixo < 3; eixo++) {
      const s = passos[eixo] ?? 1;
      if (a === (campo[q + s] ?? 1) < 0) continue;
      const u = passos[(eixo + 1) % 3] ?? 1, w = passos[(eixo + 2) % 3] ?? 1;
      const A = onde[q - u - w] ?? -1, B = onde[q - w] ?? -1, C = onde[q] ?? -1, D = onde[q - u] ?? -1;
      if (A < 0 || B < 0 || C < 0 || D < 0) continue;
      if (a) idx.push(A, B, C, A, C, D);
      else idx.push(A, C, B, A, D, C);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// ---------- o acabamento ----------
/** A cor de cada vértice (linear), pelo lugar e pela normal. */
export function pintar(g: THREE.BufferGeometry, cor: (p: THREE.Vector3, n: THREE.Vector3, saida: THREE.Color) => void): THREE.BufferGeometry {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), lista = new Float32Array(P.count * 3);
  const p = V(), n = V(), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    cor(p.set(P.getX(i), P.getY(i), P.getZ(i)), n.set(N.getX(i), N.getY(i), N.getZ(i)), c);
    c.toArray(lista, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(lista, 3));
  return g;
}

/** A trama pelo lado para onde cada triângulo olha: `escala` voltas por unidade. Os vértices da divisa se repetem. */
export function uvDeCaixa(g: THREE.BufferGeometry, escala: number): THREE.BufferGeometry {
  const idx = g.index;
  if (!idx) return g;
  const nomes = Object.keys(g.attributes), P = g.getAttribute('position'), N = g.getAttribute('normal'), total = P.count;
  const novo = new Map<number, number>(), origem: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const tri = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    const soma = (f: (i: number) => number) => Math.abs(tri.reduce((s, i) => s + f(i), 0));
    const x = soma((i) => N.getX(i)), y = soma((i) => N.getY(i)), z = soma((i) => N.getZ(i));
    const eixo = y > x * 1.4 && y > z * 1.4 ? 1 : x > z ? 0 : 2;
    for (const i of tri) {
      const chave = i + eixo * total;
      let q = novo.get(chave);
      if (q === undefined) {
        q = origem.push(i) - 1;
        novo.set(chave, q);
        uv.push((eixo === 0 ? P.getZ(i) : P.getX(i)) * escala, (eixo === 1 ? P.getZ(i) : P.getY(i)) * escala);
      }
      indices.push(q);
    }
  }
  const s = new THREE.BufferGeometry();
  for (const nome of nomes) {
    if (nome === 'uv') continue;
    const a = g.getAttribute(nome), k = a.itemSize, lista = new Float32Array(origem.length * k);
    origem.forEach((i, q) => { for (let c = 0; c < k; c++) lista[q * k + c] = a.array[i * k + c] ?? 0; });
    s.setAttribute(nome, new THREE.BufferAttribute(lista, k));
  }
  s.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  s.setIndex(indices);
  return s;
}

/** A malha pronta para o palco: os ossos de cada vértice (`sa`, `sb`, `sw`) e o quanto ele voa (`solto`). */
export function comOssos(g: THREE.BufferGeometry, m: THREE.Material, pesos: PesosEm, solto?: (p: THREE.Vector3) => number): THREE.Mesh {
  const P = g.getAttribute('position'), n = P.count, sa = new Float32Array(n), sb = new Float32Array(n), sw = new Float32Array(n), so = new Float32Array(n);
  const tabela: string[] = [], p = V();
  const lugar = (nome: string) => { const q = tabela.indexOf(nome); return q < 0 ? tabela.push(nome) - 1 : q; };
  for (let i = 0; i < n; i++) {
    p.set(P.getX(i), P.getY(i), P.getZ(i));
    const [a, b, w] = pesos(p);
    sa[i] = lugar(a);
    sb[i] = lugar(b);
    sw[i] = w;
    so[i] = solto?.(p) ?? 0;
  }
  for (const [nome, lista] of [['sa', sa], ['sb', sb], ['sw', sw], ['solto', so]] as const) g.setAttribute(nome, new THREE.BufferAttribute(lista, 1));
  if (!g.hasAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const malha = new THREE.Mesh(g, m);
  malha.userData.tabela = tabela;
  return malha;
}

/** O perfil de um galão: a fração da altura em cada ponto de lado a lado. */
export const GALAO = [0, 0.72, 0.95, 1, 0.95, 0.72, 0] as const;
/** O de um couro: chapado, com a beira quase reta. */
export const COURO = [-0.4, 0.9, 1, 1, 1, 0.9, -0.4] as const;

export interface OpcoesDoCordao {
  largura: number;
  altura: number;
  perfil?: readonly number[];
  fechado?: boolean;
  passos?: number;
  /** A curva passa reto pelos pontos (0) ou os arredonda (0,5). */
  tensao?: number;
  /** A largura ao longo dela (0 a 1). */
  afina?: (t: number) => number;
  /** Quanto fica acima da pele (para um cinto passar por cima de outro). */
  sobre?: number;
}
/** Uma fita com relevo assentada na pele do barro, pelos pontos dados. */
export function cordao(b: Barro, pontos: readonly THREE.Vector3[], o: OpcoesDoCordao): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => b.assentar(p)), o.fechado, 'catmullrom', o.tensao ?? 0.5);
  const n = o.passos ?? Math.max(12, pontos.length * 14), perfil = o.perfil ?? GALAO, cols = perfil.length;
  const centros = Array.from({ length: n + 1 }, (_, i) => b.assentar(curva.getPoint(i / n)));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let anda = 0;
  centros.forEach((c, i) => {
    const antes = centros[i === 0 ? (o.fechado ? n - 1 : 0) : i - 1] ?? c, depois = centros[i === n ? (o.fechado ? 1 : n) : i + 1] ?? c;
    const rumo = depois.clone().sub(antes).normalize(), fora = b.normal(c, 2e-3), lado = fora.clone().cross(rumo).normalize();
    const larga = o.largura * (o.afina?.(i / n) ?? 1);
    if (i > 0) anda += c.distanceTo(centros[i - 1] ?? c);
    perfil.forEach((alto, j) => {
      const s = j / (cols - 1) - 0.5, q = b.assentar(c.clone().addScaledVector(lado, s * larga));
      q.addScaledVector(fora, (o.sobre ?? 0) + alto * o.altura);
      pos.push(q.x, q.y, q.z);
      uv.push(s + 0.5, anda / o.largura);
      if (i < n && j < cols - 1) { const k = i * cols + j; idx.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1); }
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
