// 27/12/2026 (D-256): a pele contínua dos dragões. O corpo antigo era uma fila de esferas presas a pivôs, e as emendas
// apareciam. Aqui cada volume é um tubo de seções ao longo de um caminho, e cada vértice segue os ossos da seção dele: o
// pescoço, a cauda e as pernas dobram sem emenda. Tudo o que é do mesmo material sai numa malha só, com pele.

import * as THREE from 'three';
import { seg, V } from '../../sombrio-base';

export type P3 = readonly [number, number, number];
/** Quanto cada osso puxa o vértice (os nomes sem o `f_`; a soma não precisa dar 1). */
export type Pesos = Readonly<Record<string, number>>;

/** Uma seção do tubo: o centro, a meia largura, a altura para o lado do dorso e a do ventre, e quem a puxa. */
export interface Secao { p: P3; rx: number; cima: number; baixo?: number; pesos: Pesos }

/** Um lugar na superfície do tubo: o ponto, para fora, para a frente (a cabeça) e os pesos dali. */
export interface Lugar { p: THREE.Vector3; fora: THREE.Vector3; frente: THREE.Vector3; pesos: Pesos; raio: number }

export interface OpcoesDoTubo {
  /** O lado do dorso (o meio da textura): para cima no tronco, para fora nas pernas. */
  dorso?: THREE.Vector3;
  /** Quantos anéis entre duas seções e quantos lados. */
  passos?: number;
  lados?: number;
  /** O músculo: multiplica o raio pelo ângulo (0 = ventre, meia volta = dorso) e pela fração do comprimento. */
  forma?: (a: number, t: number) => number;
  /** A sombra pintada no vértice. */
  tom?: (a: number, t: number) => number;
  /** As escamas apontam para o começo do tubo (o tronco, da cauda para a cabeça) ou para o fim (as pernas). */
  paraOFim?: boolean;
  /** Voltas da textura por circunferência andada (1 = a escama sai quadrada). */
  estica?: number;
}

interface Lote { pos: number[]; nor: number[]; uv: number[]; cor: number[]; osso: number[]; peso: number[]; idx: number[] }

const mistura = (a: Pesos, b: Pesos, t: number): Pesos => {
  const s: Record<string, number> = {};
  for (const [k, v] of Object.entries(a)) s[k] = v * (1 - t);
  for (const [k, v] of Object.entries(b)) s[k] = (s[k] ?? 0) + v * t;
  return s;
};
const macio = (t: number): number => t * t * (3 - 2 * t);
/** Catmull-Rom de um número (os raios passam pelas seções sem quina). */
const passa = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** O tubo já calculado: de onde saem os vértices e onde se prendem as peças do dorso. */
export class Tubo {
  constructor(private readonly s: readonly Secao[], private readonly dorso: THREE.Vector3, private readonly forma: ((a: number, t: number) => number) | undefined) {}

  private de(i: number): Secao {
    const x = this.s[Math.min(this.s.length - 1, Math.max(0, i))];
    if (!x) throw new Error('tubo sem seção');
    return x;
  }

  corte(t: number): { c: THREE.Vector3; rx: number; cima: number; baixo: number; pesos: Pesos } {
    const k = Math.min(0.99999, Math.max(0, t)) * (this.s.length - 1), i = Math.floor(k), f = k - i;
    const a = this.de(i - 1), b = this.de(i), c = this.de(i + 1), d = this.de(i + 2);
    const n = (x: (s: Secao) => number) => passa(x(a), x(b), x(c), x(d), f);
    return {
      c: V(n((s) => s.p[0]), n((s) => s.p[1]), n((s) => s.p[2])), rx: Math.max(0.002, n((s) => s.rx)), cima: Math.max(0.002, n((s) => s.cima)),
      baixo: Math.max(0.002, n((s) => s.baixo ?? s.cima)), pesos: mistura(b.pesos, c.pesos, macio(f)),
    };
  }

  eixos(t: number): { frente: THREE.Vector3; cima: THREE.Vector3; lado: THREE.Vector3 } {
    const e = 0.004, frente = this.corte(Math.min(1, t + e)).c.sub(this.corte(Math.max(0, t - e)).c).normalize();
    const cima = this.dorso.clone().addScaledVector(frente, -this.dorso.dot(frente)).normalize();
    return { frente, cima, lado: cima.clone().cross(frente) };
  }

  ponto(t: number, a: number, cheio = 1): THREE.Vector3 {
    const x = this.corte(t), { cima, lado } = this.eixos(t), m = (this.forma?.(a, t) ?? 1) * cheio, co = -Math.cos(a);
    return x.c.addScaledVector(lado, Math.sin(a) * x.rx * m).addScaledVector(cima, co * (co > 0 ? x.cima : x.baixo) * m);
  }

  /** O lugar da superfície no comprimento `t` e no ângulo `a`, contado do alto do dorso (positivo = à esquerda dele). */
  lugar(t: number, a = 0): Lugar {
    const x = this.corte(t), { frente } = this.eixos(t), th = Math.PI + a, p = this.ponto(t, th);
    const du = this.ponto(t, th + 0.02).sub(this.ponto(t, th - 0.02)), dv = this.ponto(Math.min(1, t + 0.01), th).sub(this.ponto(Math.max(0, t - 0.01), th));
    return { p, fora: du.cross(dv).normalize(), frente, pesos: x.pesos, raio: (x.rx + x.cima) / 2 };
  }
}

export class Pele {
  private readonly lotes = new Map<THREE.Material, Lote>();
  /** `indice` é a posição de cada osso no esqueleto. */
  constructor(private readonly indice: ReadonlyMap<string, number>) {}

  private lote(m: THREE.Material): Lote {
    let l = this.lotes.get(m);
    if (!l) this.lotes.set(m, l = { pos: [], nor: [], uv: [], cor: [], osso: [], peso: [], idx: [] });
    return l;
  }

  private puxar(l: Lote, pesos: Pesos): void {
    const p = Object.entries(pesos).filter(([, v]) => v > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), soma = p.reduce((s, [, v]) => s + v, 0) || 1;
    for (let i = 0; i < 4; i++) {
      const [nome, v] = p[i] ?? ['', 0];
      const k = nome ? this.indice.get(nome) : 0;
      if (k === undefined) throw new Error(`dragão sem o osso ${nome}`);
      l.osso.push(k);
      l.peso.push(v / soma);
    }
  }

  tubo(m: THREE.Material, secoes: readonly Secao[], o: OpcoesDoTubo = {}): Tubo {
    const t = new Tubo(secoes, (o.dorso ?? V(0, 1, 0)).clone().normalize(), o.forma), l = this.lote(m);
    const lados = seg(o.lados ?? 22, 8), n = Math.max(2, (secoes.length - 1) * seg(o.passos ?? 5, 2)), base = l.pos.length / 3;
    let v = 0, antes: THREE.Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const f = i / n, x = t.corte(f);
      if (antes) v += x.c.distanceTo(antes) / (Math.PI * (x.rx + (x.cima + x.baixo) / 2) + 0.06) * (o.estica ?? 1);
      antes = x.c;
      for (let j = 0; j <= lados; j++) {
        const a = (j / lados) * Math.PI * 2, p = t.ponto(f, a);
        const k = Math.max(0, o.tom?.(a, f) ?? 0.8 - 0.2 * Math.cos(a));
        l.pos.push(p.x, p.y, p.z);
        l.uv.push(j / lados, o.paraOFim ? -v : v);
        l.cor.push(k, k, k);
        this.puxar(l, x.pesos);
        if (i < n && j < lados) {
          const q = base + i * (lados + 1) + j, w = q + lados + 1;
          l.idx.push(q, q + 1, w, q + 1, w + 1, w);
        }
      }
    }
    this.normais(l, base, n + 1, lados + 1);
    return t;
  }

  /** As normais de uma grade de `linhas` × `colunas` que se fecha na coluna: a emenda usa a média dos dois lados. */
  private normais(l: Lote, base: number, linhas: number, colunas: number): void {
    const p = (i: number, j: number) => { const k = (base + i * colunas + j) * 3; return V(l.pos[k], l.pos[k + 1], l.pos[k + 2]); };
    for (let i = 0; i < linhas; i++) for (let j = 0; j < colunas; j++) {
      const du = p(i, (j + 1) % (colunas - 1)).sub(p(i, (j + colunas - 2) % (colunas - 1)));
      const nrm = du.cross(p(Math.min(linhas - 1, i + 1), j).sub(p(Math.max(0, i - 1), j)));
      if (nrm.lengthSq() < 1e-14) nrm.set(0, 0, i ? 1 : -1);
      nrm.normalize();
      l.nor.push(nrm.x, nrm.y, nrm.z);
    }
  }

  /** Uma folha (a membrana): `ponto` dá o lugar, a coordenada da textura e os pesos de cada nó da grade. */
  folha(m: THREE.Material, colunas: number, linhas: number, ponto: (u: number, v: number) => { p: THREE.Vector3; uv: readonly [number, number]; pesos: Pesos; tom?: number }): void {
    const l = this.lote(m), base = l.pos.length / 3, nc = seg(colunas, 3), nl = seg(linhas, 3);
    const pontos: THREE.Vector3[] = [];
    for (let i = 0; i <= nl; i++) for (let j = 0; j <= nc; j++) {
      const x = ponto(j / nc, i / nl), k = x.tom ?? 1;
      pontos.push(x.p);
      l.pos.push(x.p.x, x.p.y, x.p.z);
      l.uv.push(...x.uv);
      l.cor.push(k, k, k);
      this.puxar(l, x.pesos);
      if (i < nl && j < nc) {
        const q = base + i * (nc + 1) + j, w = q + nc + 1;
        l.idx.push(q, q + 1, w, q + 1, w + 1, w);
      }
    }
    const no = (i: number, j: number) => (pontos[Math.min(nl, Math.max(0, i)) * (nc + 1) + Math.min(nc, Math.max(0, j))] ?? V()).clone();
    for (let i = 0; i <= nl; i++) for (let j = 0; j <= nc; j++) {
      const nrm = no(i, j + 1).sub(no(i, j - 1)).cross(no(i + 1, j).sub(no(i - 1, j)));
      if (nrm.lengthSq() < 1e-14) nrm.set(0, 1, 0);
      nrm.normalize();
      l.nor.push(nrm.x, nrm.y, nrm.z);
    }
  }

  /** Uma peça dura (chifre, placa, engrenagem) no lugar em que já está, presa aos ossos de `pesos`. */
  peca(o: THREE.Object3D, pesos: Pesos, tom = 1): void {
    o.updateMatrixWorld(true);
    o.traverse((x) => {
      if (!(x instanceof THREE.Mesh) || Array.isArray(x.material)) return;
      const malha = x as THREE.Mesh<THREE.BufferGeometry, THREE.Material>, l = this.lote(malha.material), base = l.pos.length / 3;
      const g = malha.geometry.clone().applyMatrix4(malha.matrixWorld);
      const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.hasAttribute('uv') ? g.getAttribute('uv') : null;
      const vira = malha.matrixWorld.determinant() < 0;
      for (let i = 0; i < pos.count; i++) {
        l.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        l.nor.push(nor.getX(i), nor.getY(i), nor.getZ(i));
        l.uv.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
        l.cor.push(tom, tom, tom);
        this.puxar(l, pesos);
      }
      const n = g.index?.count ?? pos.count, no = (i: number) => base + (g.index?.getX(i) ?? i);
      for (let i = 0; i < n; i += 3) l.idx.push(no(i), no(vira ? i + 2 : i + 1), no(vira ? i + 1 : i + 2));
      g.dispose();
    });
  }

  /** Crava a peça (de pé em +y, a frente em +z) na superfície: `afunda` em unidades, `deita` para trás, `gira` em volta de si. */
  cravar(o: THREE.Object3D, em: Lugar, k: { afunda?: number; deita?: number; tomba?: number; gira?: number } = {}): void {
    const y = em.fora.clone(), z = em.frente.clone().addScaledVector(y, -em.frente.dot(y)).normalize(), x = y.clone().cross(z);
    const base = new THREE.Group();
    base.setRotationFromMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    base.position.copy(em.p).addScaledVector(y, -(k.afunda ?? 0));
    const dentro = new THREE.Group();
    dentro.rotation.set(-(k.deita ?? 0), k.gira ?? 0, k.tomba ?? 0);
    dentro.add(o);
    base.add(dentro);
    this.peca(base, em.pesos);
  }

  montar(pai: THREE.Object3D, ossos: THREE.Bone[]): void {
    // as inversas saem das posições do molde, que o three só calcula aqui
    pai.updateMatrixWorld(true);
    const esqueleto = new THREE.Skeleton(ossos);
    for (const [m, l] of this.lotes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(l.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(l.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(l.uv, 2));
      if (m instanceof THREE.MeshStandardMaterial && m.vertexColors) g.setAttribute('color', new THREE.Float32BufferAttribute(l.cor, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(l.osso, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(l.peso, 4));
      g.setIndex(l.idx);
      const malha = new THREE.SkinnedMesh(g, m);
      malha.frustumCulled = false;
      pai.add(malha);
      malha.bind(esqueleto, new THREE.Matrix4());
    }
  }
}
