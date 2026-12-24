// O exoesqueleto (marco 63, 23/12/2026, D-239): o corpo a que o Braço de Colosso pertence. Quem veste fica no peito dele, à
// vista pelas costelas abertas, e o braço de verdade guia o braço grande. O par decide o que mais ele carrega.

import * as THREE from 'three';
import { chave, dispor, dobrar, fazerBraco, rumo, type Braco, type Juntas, type Quadro } from './braco';
import { Maquina, type Medida, type ModeloDeMaquina } from './maquina';
import { aro, caixa, cil, curvo, em, engrenagem, luz, M, pedra, placa, Q, segunda, suave, tubo, V } from './materiais';
import type { Pose } from './pose';

export interface Porte {
  /** Altura do quadril e do ombro (acima do quadril), meia largura do ombro e grossura das pernas. */
  quadril: number; ombro: number; larg: number; grossa: number;
  /** O tamanho do braço esquerdo. */
  esq: number;
  lugar?: Medida['lugar']; coracao?: Medida['coracao'];
  /** Sem as costelas e o arco, para a caldeira. */
  semCostelas?: boolean;
  /** Sem a mão esquerda: a serra entra no lugar. */
  semMaoE?: boolean;
  /** O corpo na luz da segunda peça, quando o Braço é o segundo do par. */
  segunda?: boolean;
  selo: Medida['selo'];
}
/** Um golpe em quadros-chave: o punho direito, o esquerdo e o tronco (giro, inclinação e quanto agacha). */
export interface Gesto { D: readonly Quadro[]; E: readonly Quadro[]; T: readonly Quadro[]; dD?: readonly Quadro[]; dE?: readonly Quadro[] }
const PASSO = 0.9;
const PARADO = [-0.95, 0.75, 0.3] as const, OUTRO = [0.85, 0.8, 0.3] as const;
/** O soco comum das seis. */
export const SOCO: Gesto = {
  D: [[0, PARADO], [0.36, [-0.85, 1.5, -0.55], 'solta'], [0.5, [-0.3, 0.95, 1.35], 'bate'], [0.66, [-0.3, 0.95, 1.3]], [1, PARADO]],
  E: [[0, OUTRO], [0.36, [0.75, 1.1, 0.65]], [0.5, [0.95, 1, -0.15], 'bate'], [0.66, [0.95, 1, -0.1]], [1, OUTRO]],
  T: [[0, [0, 0, 0]], [0.36, [-0.5, -0.05, 0.05], 'solta'], [0.5, [0.45, 0.22, 0.12], 'bate'], [0.66, [0.4, 0.2, 0.1]], [1, [0, 0, 0]]],
};
export const emDois = (q: readonly Quadro[]): Quadro[] => q.map(([t, v, e]) => (e ? [t, [-(v[0] ?? 0), v[1] ?? 0, v[2] ?? 0], e] : [t, [-(v[0] ?? 0), v[1] ?? 0, v[2] ?? 0]]));

interface Perna { l: number; coxa: THREE.Group; joelho: THREE.Group; canela: THREE.Group; pe: THREE.Group }
export class Exo extends Maquina {
  private readonly P: THREE.Group;
  readonly bD: Braco;
  readonly bE: Braco;
  readonly jD: Juntas;
  readonly jE: Juntas;
  /** O que fica no punho esquerdo quando não há mão. */
  readonly mE: THREE.Group;
  private readonly pernas: Perna[];
  readonly punhoE = V();
  readonly punhoD = V();
  constructor(readonly x: Porte) {
    super({ base: x.quadril, mola: 0.2, lugar: x.lugar ?? [0, -0.06, -0.02], coracao: x.coracao ?? [0, 0.1, 0.36], selo: x.selo });
    this.P = this.grupo(0, x.quadril, 0);
    this.mE = this.grupo(0, 0, 0);
    const braco = (b: Braco, n: number, sem = false): Juntas => {
      const j = {} as Juntas;
      for (const [i, k] of (['mao', 'ante', 'cotovelo', 'alto', 'ombro'] as const).entries()) { const q = this.grupo(0, 0, 0); if (!(sem && k === 'mao')) this.parte(0, 0, 0, n + i * 0.05, q, b[k]); j[k] = q; }
      return j;
    };
    // O braço vem primeiro: é ele que chama o resto.
    this.bD = fazerBraco(1.2, -1);
    this.jD = braco(this.bD, 0.9);
    this.bE = fazerBraco(x.esq, 1);
    this.jE = braco(this.bE, 1.5, x.semMaoE);
    this.corpo();
    this.pernas = [-1, 1].map((l) => this.perna(l));
    if (x.segunda) segunda(this.raiz);
  }
  private corpo(): void {
    const { larg: L, ombro: H, grossa: e } = this.x;
    this.parte(0, 0, 0, 1.42, this.P, caixa(0.44 + 0.1 * e, 0.2, 0.36, M.bruto), caixa(0.5 + 0.1 * e, 0.06, 0.4, M.latao, 0, 0.1, 0), em(cil(0.12, 0.12, 0.66 * e + 0.06, M.escuro, 10), 0, -0.05, 0, 0, 0, Q), em(aro(0.1, 0.022, luz), 0, 0, 0.185), caixa(0.16, 0.26, 0.1, M.escuro, 0, -0.12, 0.12));
    for (let i = 0; i < 4; i++) this.chapa(1.16 + i * 0.05, caixa(0.2, 0.13, 0.14, M.escuro, 0, 0.16 + i * H * 0.22, -0.3 - 0.03 * Math.sin(i)), caixa(0.24, 0.04, 0.17, M.latao, 0, 0.21 + i * H * 0.22, -0.3), caixa(0.05, 0.1, 0.02, luz, 0, 0.16 + i * H * 0.22, -0.38));
    this.chapa(1.2, caixa(L * 2 - 0.1, 0.17, 0.26, M.bruto, 0, H, -0.17), caixa(L * 2 - 0.04, 0.05, 0.3, M.latao, 0, H + 0.09, -0.17), ...[1, -1].map((l) => em(engrenagem(0.15, 12, 0.06, M.latao, 0.5), l * L * 0.55, H, -0.33)), em(cil(0.1, 0.1, L * 2, M.escuro, 8), 0, H, -0.15, 0, 0, Q));
    if (this.x.semCostelas) return;
    // as costelas, abertas na frente para ele ver e ser visto, e o arco por cima da cabeça
    for (let i = 0; i < 3; i++) for (const l of [1, -1]) {
      const y = 0.2 + i * 0.2, r = 0.36 + i * 0.055;
      this.chapa(1.28 + i * 0.06, curvo([[0, y + 0.02, -0.3], [l * r * 0.8, y + 0.05, -0.24], [l * r * 1.05, y + 0.03, 0.02], [l * r * 0.8, y - 0.02, 0.24], [l * r * 0.42, y - 0.06, 0.32]], 0.03, M.latao, 8), pedra(0.05, M.cobre, l * r * 0.42, y - 0.06, 0.32));
    }
    this.chapa(1.75, curvo([[-0.26, H + 0.07, -0.08], [-0.25, H + 0.36, -0.06], [0, H + 0.48, -0.04], [0.25, H + 0.36, -0.06], [0.26, H + 0.07, -0.08]], 0.036, M.bruto), curvo([[0, H + 0.48, -0.04], [0, H + 0.44, -0.22], [0, H + 0.12, -0.28]], 0.03, M.latao, 6));
  }
  private perna(l: number): Perna {
    const e = this.x.grossa, lc = this.x.quadril * 0.55, lp = this.x.quadril * 0.56, n = 1.36 + (l > 0 ? 0.06 : 0);
    const [coxa, joelho, canela, pe] = [0, 1, 2, 3].map(() => this.grupo(0, 0, 0)) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
    const dz = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number) => em(cil(r0, r1, h, m, 7), x, y, z, Q);
    this.parte(0, 0, 0, n + 0.06, coxa, dz(0.085 * e, 0.11 * e, lc * 0.8, M.escuro, 0, 0, lc * 0.5), caixa(0.24 * e, 0.05, lc * 0.66, M.bruto, 0, 0.1 * e, lc * 0.5), caixa(0.26 * e, 0.035, 0.05, M.latao, 0, 0.125 * e, lc * 0.25), caixa(0.26 * e, 0.035, 0.05, M.latao, 0, 0.125 * e, lc * 0.75), ...[1, -1].map((s) => dz(0.024, 0.024, lc * 0.7, s * l > 0 ? luz : M.cobre, s * 0.12 * e, 0, lc * 0.5)));
    this.parte(0, 0, 0, n + 0.1, joelho, em(engrenagem(0.14 * e, 12, 0.08, M.latao, 0.5), l * 0.1 * e, 0, 0, 0, Q), em(cil(0.1 * e, 0.1 * e, 0.26 * e, M.escuro, 8), 0, 0, 0, 0, 0, Q), caixa(0.2 * e, 0.09, 0.2 * e, M.bruto, 0, 0.13 * e, 0), em(aro(0.06 * e, 0.015, luz), l * 0.145 * e, 0, 0, 0, Q));
    this.parte(0, 0, 0, n + 0.14, canela, tubo([[0.07 * e, 0.04], [0.14 * e, 0.12], [0.13 * e, lp * 0.6], [0.08 * e, lp * 0.96]], M.escuro), em(placa(0.25 * e, lp * 0.82, 0.05), 0, 0.14 * e, lp * 0.5, -Q), dz(0.03, 0.03, lp * 0.6, M.cobre, 0, -0.13 * e, lp * 0.5));
    this.parte(0, 0, 0, n + 0.18, pe, caixa(0.3 * e, 0.11, 0.42, M.bruto, 0, 0, 0.06), caixa(0.33 * e, 0.05, 0.46, M.fosco, 0, -0.05, 0.06), em(cil(0.09 * e, 0.11 * e, 0.12, M.escuro, 8), 0, 0.09, 0), ...[-0.1, 0.1].map((x) => caixa(0.12 * e, 0.09, 0.16, M.cobre, x * e, -0.02, 0.32)), caixa(0.2 * e, 0.015, 0.03, luz, 0, 0.06, 0.2));
    return { l, coxa, joelho, canela, pe };
  }
  /** `gestos`: o básico, a primeira tecla e a segunda. `depois` mexe no que só esta máquina tem. */
  lutar(boca: THREE.Vector3, gestos: readonly [Gesto, Gesto, Gesto], depois?: (p: Pose) => { fora?: number; rolaE?: number } | undefined): ModeloDeMaquina {
    const { x: m, T } = this;
    return this.fim(boca, (p) => {
      const q = gestos[p.golpe], k = p.k, ar = Math.min(1, p.ar / 0.35), fase = p.anda / PASSO, [torce = 0, inclina = 0, baixa = 0] = chave(k, q.T);
      const balanco = Math.abs(Math.sin(fase * Math.PI * 2)) * 0.035 * p.vel, y = m.quadril - baixa - p.agacha * 0.2 + balanco + Math.sin(p.t * 2.1) * 0.008;
      this.P.position.y = T.position.y = y;
      this.P.rotation.y = torce * 0.25;
      T.rotation.set(inclina + p.agacha * 0.3 + p.vel * 0.06, torce + Math.sin(fase * Math.PI * 2) * 0.07 * p.vel, 0);
      T.updateMatrix();
      for (const r of this.pernas) {
        const u = fase + (r.l > 0 ? 0.5 : 0), f = u - Math.floor(u), solto = f > 0.5 ? (f - 0.5) * 2 : 0;
        const chao = V(r.l * (0.2 + 0.1 * m.grossa), 0.13 + Math.sin(solto * Math.PI) * 0.2 * p.vel, (0.25 - f + suave(solto)) * PASSO * p.vel), pe = chao.lerp(V(r.l * (0.17 + 0.09 * m.grossa), 0.2, r.l * 0.12 - 0.05), ar), qd = V(r.l * (0.14 + 0.08 * m.grossa), y - 0.04, 0);
        const d = dobrar(qd, pe.clone().setY(pe.y + 0.06), m.quadril * 0.55, m.quadril * 0.56, V(r.l * 0.25, 0.1, 1));
        rumo(r.coxa, qd, d.d1, d.costas);
        rumo(r.joelho, d.meio, d.d2, d.costas);
        rumo(r.canela, d.meio, d.d2, d.costas);
        r.pe.position.copy(pe).setY(pe.y - 0.05);
        r.pe.rotation.set(Math.sin(solto * Math.PI) * 0.35 * p.vel, r.l * 0.16, 0);
      }
      const passo = Math.sin(fase * Math.PI * 2) * 0.16 * p.vel;
      const [dx = 0, dy = 0, dz = 0] = chave(k, q.D), [ex = 0, ey = 0, ez = 0] = chave(k, q.E);
      this.punhoD.set(dx, dy + Math.sin(p.t * 1.9) * 0.012, dz - passo).lerp(V(-0.8, 1.7, 0.45), ar);
      this.punhoE.set(ex, ey + Math.sin(p.t * 1.9 + 1) * 0.012, ez + passo).lerp(V(0.8, 1.6, 0.4), ar);
      const extra = depois?.(p) ?? {};
      this.bD.dedos(q.dD ? (chave(k, q.dD)[0] as number) : 0.9);
      this.bE.dedos(q.dE ? (chave(k, q.dE)[0] as number) : 0.85);
      dispor(this.jD, this.bD, V(-m.larg - 0.1, m.ombro, 0).applyMatrix4(T.matrix), this.punhoD, V(-1, 0.05, -0.75), 1, extra.fora ?? 0);
      dispor(this.jE, this.bE, V(m.larg + 0.08, m.ombro, 0).applyMatrix4(T.matrix), this.punhoE, V(1, 0.05, -0.75), 1, 0, extra.rolaE ?? 0);
      this.mE.position.copy(this.jE.mao.position);
      this.mE.quaternion.copy(this.jE.mao.quaternion);
    });
  }
}
