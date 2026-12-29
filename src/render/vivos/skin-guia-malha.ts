// Superfícies em milímetros no repouso do mago. Cada grade mantém suas próprias costuras,
// UV e pesos até a fusão por material do palco.
import * as T from 'three';
import { Corpo, V } from './sombrio-base';

export const pi = Math.PI;
export const ang = (u: number) => (u - .5) * 2 * pi;
export const curva = (a: number, b: number, t: number) => {
  const x = T.MathUtils.clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
export const girar = (p: T.Vector3, a: number) => p.applyAxisAngle(vertical, a);
const vertical = V(0, 1, 0);
export type Peso = string | [string, string, number];
export type Amostra = [T.Vector3, Peso, number?];
type Linha = [number, number, number, number?]; // posição longitudinal, dois raios e avanço

/** Interpola o corte da peça. Pares de seções bem próximas formam os vincos e debruns. */
export function corte(t: number, linhas: Linha[]): [number, number, number] {
  let a = linhas[0] as Linha;
  for (let i = 1; i < linhas.length; i++) {
    const b = linhas[i] as Linha;
    if (t <= b[0] || i === linhas.length - 1) {
      const f = T.MathUtils.clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
      const ler = (x: number, y: number) => x + (y - x) * f;
      return [ler(a[1], b[1]), ler(a[2], b[2]), ler(a[3] ?? 0, b[3] ?? 0)];
    }
    a = b;
  }
  return [a[1], a[2], a[3] ?? 0];
}

export class Alfaiate extends Corpo {
  readonly extras: T.Mesh[] = [];
  ponto(osso: string) { return this.p(osso).multiplyScalar(1000 / this.u); }

  grade(nome: string, mat: T.Material, nx: number, ny: number,
    ponto: (u: number, v: number) => Amostra, circular = true) {
    const geo = new T.BufferGeometry();
    const pos: number[] = [], uv: number[] = [], faces: number[] = [];
    const sa: number[] = [], sb: number[] = [], sw: number[] = [], vento: number[] = [];
    const tabela: string[] = [];
    const id = (osso: string) => {
      if (!tabela.includes(osso)) tabela.push(osso);
      return tabela.indexOf(osso);
    };
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx, v = j / ny;
        const [p, peso, solto = 0] = ponto(u, v);
        pos.push(p.x, p.y, p.z);
        uv.push(u, 1 - v);
        const [a, b, f] = typeof peso === 'string' ? [peso, peso, 1] : peso;
        sa.push(id(a)); sb.push(id(b)); sw.push(f); vento.push(solto);
        if (!i || !j) continue;
        const k = j * (nx + 1) + i;
        faces.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
      }
    }
    geo.setIndex(faces);
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    for (const [chave, dados] of Object.entries({ sa, sb, sw, solto: vento })) {
      geo.setAttribute(chave, new T.Float32BufferAttribute(dados, 1));
    }
    geo.computeVertexNormals();
    if (circular) {
      const n = geo.getAttribute('normal');
      for (let a = 0; a < n.count; a += nx + 1) {
        const b = a + nx;
        const m = V().fromBufferAttribute(n, a).add(V().fromBufferAttribute(n, b)).normalize();
        for (const k of [a, b]) n.setXYZ(k, m.x, m.y, m.z);
      }
    }
    const malha = new T.Mesh(geo, mat);
    malha.userData.tabela = tabela;
    malha.name = nome;
    malha.scale.setScalar(this.u / 1000);
    this.extras.push(malha);
    return malha;
  }
}
