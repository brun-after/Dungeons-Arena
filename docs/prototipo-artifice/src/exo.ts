// O exoesqueleto (23/12/2026): o corpo a que o Braço de Colosso pertence. Ele se monta a partir do braço, com o Artífice
// dentro, e é ele quem pilota. Tudo é posto no espaço do próprio exoesqueleto: frente em +Z, lado direito em -X.
import * as THREE from 'three';
import { chave, dispor, dobrar, fazerBraco, fundir, rumo, type Braco, type Juntas, type Quadro } from './braco';
import { aro, caixa, cil, corDaRuna, engrenagem, luz, M, malha, placa, segunda, semMiolo, solida, tubo } from './materiais';
import { cairMaquina, porPiloto, pulo, sentirSaltos, type Salto } from './maquina';
import { acaso, suave, V, type Obra } from './obras';
import { curvo, em, junto } from './obras-pecas';

const Q = Math.PI / 2;
export interface Medidas {
  /** Altura do quadril e do ombro (acima do quadril), meia largura do ombro e grossura das pernas. */
  quadril: number; ombro: number; larg: number; grossa: number;
  /** O tamanho do braço esquerdo; 0 deixa o lugar para outra coisa. */
  esq: number;
  /** Onde ele vai, no tronco. */
  piloto?: readonly [number, number, number];
  /** Onde o Núcleo fica, no tronco. */
  coracao?: readonly [number, number, number];
  /** Sem as costelas e o arco, para a caldeira. */
  semCostelas?: boolean;
  /** Sem a mão esquerda: a serra entra no lugar. */
  semMaoE?: boolean;
  /** O corpo na luz da segunda peça, quando o Braço é o segundo do par. */
  segunda?: boolean;
}
export interface Pose {
  D: readonly Quadro[]; E: readonly Quadro[];
  /** Giro, inclinação e quanto agacha. */
  tronco: readonly Quadro[];
  dedosD?: readonly Quadro[]; dedosE?: readonly Quadro[];
  /** Quanto já andou, em células. Múltiplos de 0,45 terminam com os dois pés no chão. */
  anda: readonly Quadro[];
  /** Os saltos, à parte da caminhada. */
  saltos?: readonly Salto[];
}
export const PASSO = 0.9;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export class Exo {
  readonly g: THREE.Group;
  /** O tronco: gira e se inclina sobre o quadril. */
  readonly T: THREE.Group;
  private P: THREE.Group;
  readonly jD: Juntas;
  readonly jE: Juntas | null;
  readonly bD: Braco;
  readonly bE: Braco | null;
  /** O que fica no punho esquerdo quando não há mão (a serra, o escudo, a lente). */
  readonly mE: THREE.Group;
  private pernas: { l: number; coxa: THREE.Object3D; joelho: THREE.Object3D; canela: THREE.Object3D; pe: THREE.Object3D; f: number }[] = [];
  readonly punhoD = V();
  readonly punhoE = V();
  andou = 0;
  aoPisar: ((em: THREE.Vector3) => void) | null = null;
  constructor(readonly o: Obra, readonly x0: number, readonly z0: number, readonly m: Medidas, readonly fantasma = false) {
    this.g = o.grupo(x0, 0, z0);
    this.g.rotation.y = Q;
    this.T = o.grupo(0, m.quadril, 0, this.g);
    this.T.rotation.order = 'YXZ';
    this.P = o.grupo(0, m.quadril, 0, this.g);
    this.mE = o.grupo(0, 0, 0, this.g);
    const braco = (b: Braco, n: number, sem = false): Juntas => {
      const j = {} as Juntas;
      for (const [i, k] of (['mao', 'ante', 'cotovelo', 'alto', 'ombro'] as const).entries()) { const q = o.grupo(0, 0, 0, this.g); if (!(sem && k === 'mao')) this.peca(b[k], 0, 0, 0, n + i * 0.05, 'fora', q); j[k] = q; }
      return j;
    };
    // O braço vem primeiro: é ele que chama o resto.
    this.bD = fazerBraco(1.2, -1);
    this.jD = braco(this.bD, 0.1);
    this.bE = m.esq ? fazerBraco(m.esq, 1) : null;
    this.jE = this.bE ? braco(this.bE, 1.5, m.semMaoE) : null;
    this.corpo();
    for (const l of [-1, 1]) this.perna(l);
    if (m.segunda) segunda(this.g);
  }
  peca(q: THREE.Object3D, x: number, y: number, z: number, nasce: number, de: 'baixo' | 'fora' | 'alto' = 'fora', pai: THREE.Object3D = this.T): THREE.Object3D {
    return this.fantasma ? this.o.add(q, x, y, z, pai) : this.o.peca(q, x, y, z, nasce, de, pai);
  }
  /** Uma peça parada: junta tudo por material antes de entrar. */
  chapa(x: number, y: number, z: number, nasce: number, ...os: THREE.Object3D[]): THREE.Object3D { return this.peca(fundir(junto(...os)), x, y, z, nasce); }
  private corpo(): void {
    const { larg: L, ombro: H, grossa: e } = this.m;
    // o quadril
    this.peca(fundir(junto(caixa(0.44 + 0.1 * e, 0.2, 0.36, M.bruto), caixa(0.5 + 0.1 * e, 0.06, 0.4, M.latao, 0, 0.1, 0), em(cil(0.12, 0.12, 0.66 * e + 0.06, M.escuro, 20), 0, -0.05, 0, 0, 0, Q), em(aro(0.1, 0.018, luz), 0, 0, 0.185), caixa(0.16, 0.26, 0.1, M.escuro, 0, -0.12, 0.12))), 0, 0, 0, 1.42, 'fora', this.P);
    // a espinha, atrás dele
    for (let i = 0; i < 4; i++) this.chapa(0, 0.16 + i * H * 0.22, -0.3 - 0.03 * Math.sin(i), 1.16 + i * 0.05, caixa(0.2, 0.13, 0.14, M.escuro), caixa(0.24, 0.04, 0.17, M.latao, 0, 0.05, 0), caixa(0.04, 0.1, 0.02, luz, 0, 0, -0.08));
    // a trave dos ombros
    this.chapa(0, H, -0.17, 1.2, caixa(L * 2 - 0.1, 0.17, 0.26, M.bruto), caixa(L * 2 - 0.04, 0.05, 0.3, M.latao, 0, 0.09, 0), ...[1, -1].map((l) => em(engrenagem(0.15, 14, 0.06, M.latao, 0.5), l * L * 0.55, 0, -0.16)), em(cil(0.1, 0.1, L * 2, M.escuro, 18), 0, 0, 0.02, 0, 0, Q));
    // as costelas, abertas na frente para ele ver e ser visto
    if (!this.m.semCostelas) for (let i = 0; i < 3; i++) for (const l of [1, -1]) {
      const y = 0.2 + i * 0.2, r = 0.36 + i * 0.055;
      this.chapa(0, y, 0, 1.28 + i * 0.06 + (l > 0 ? 0.03 : 0), curvo([[0, 0.02, -0.3], [l * r * 0.8, 0.05, -0.24], [l * r * 1.05, 0.03, 0.02], [l * r * 0.8, -0.02, 0.24], [l * r * 0.42, -0.06, 0.32]], 0.03, M.latao), malha(new THREE.SphereGeometry(0.045, 10, 8), M.cobre, l * r * 0.42, -0.06, 0.32));
    }
    // o arco por cima da cabeça
    if (!this.m.semCostelas) this.chapa(0, H + 0.02, -0.08, 1.75, curvo([[-0.26, 0.05, 0], [-0.25, 0.34, 0.02], [0, 0.46, 0.04], [0.25, 0.34, 0.02], [0.26, 0.05, 0]], 0.036, M.bruto), curvo([[0, 0.46, 0.04], [0, 0.42, -0.14], [0, 0.1, -0.2]], 0.03, M.latao));
  }
  private perna(l: number): void {
    const e = this.m.grossa, lc = this.m.quadril * 0.55, lp = this.m.quadril * 0.56, n = 1.36 + (l > 0 ? 0.06 : 0);
    const j = [0, 1, 2, 3].map(() => this.o.grupo(0, 0, 0, this.g)) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
    const dz = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number) => em(cil(r0, r1, h, m, 16), x, y, z, Q);
    this.peca(fundir(junto(dz(0.085 * e, 0.11 * e, lc * 0.8, M.escuro, 0, 0, lc * 0.5), caixa(0.24 * e, 0.05, lc * 0.66, M.bruto, 0, 0.1 * e, lc * 0.5), caixa(0.26 * e, 0.035, 0.05, M.latao, 0, 0.125 * e, lc * 0.25), caixa(0.26 * e, 0.035, 0.05, M.latao, 0, 0.125 * e, lc * 0.75), ...[1, -1].map((s) => dz(0.022, 0.022, lc * 0.7, s * l > 0 ? luz : M.cobre, s * 0.12 * e, 0, lc * 0.5)))), 0, 0, 0, n + 0.06, 'fora', j[0]);
    this.peca(fundir(junto(em(engrenagem(0.14 * e, 14, 0.08, M.latao, 0.5), l * 0.1 * e, 0, 0, 0, Q), em(cil(0.1 * e, 0.1 * e, 0.26 * e, M.escuro, 18), 0, 0, 0, 0, 0, Q), caixa(0.2 * e, 0.09, 0.2 * e, M.bruto, 0, 0.13 * e, 0), em(aro(0.06 * e, 0.012, luz), l * 0.145 * e, 0, 0, 0, Q))), 0, 0, 0, n + 0.1, 'fora', j[1]);
    this.peca(fundir(junto(tubo([[0.07 * e, 0.04], [0.14 * e, 0.12], [0.13 * e, lp * 0.6], [0.08 * e, lp * 0.96]], M.escuro), em(placa(0.25 * e, lp * 0.82, 0.05), 0, 0.14 * e, lp * 0.5, -Q), dz(0.03, 0.03, lp * 0.6, M.cobre, 0, -0.13 * e, lp * 0.5))), 0, 0, 0, n + 0.14, 'fora', j[2]);
    this.peca(fundir(junto(caixa(0.3 * e, 0.11, 0.42, M.bruto, 0, 0, 0.06), caixa(0.33 * e, 0.05, 0.46, M.fosco, 0, -0.05, 0.06), em(cil(0.09 * e, 0.11 * e, 0.12, M.escuro, 16), 0, 0.09, 0), ...[-0.1, 0.1].map((x) => caixa(0.12 * e, 0.09, 0.16, M.cobre, x * e, -0.02, 0.32)), caixa(0.2 * e, 0.012, 0.03, luz, 0, 0.06, 0.2))), 0, 0, 0, n + 0.18, 'fora', j[3]);
    this.pernas.push({ l, coxa: j[0], joelho: j[1], canela: j[2], pe: j[3], f: 0 });
  }
  /** Vira uma cópia de luz: mesmo corpo, sem matéria. */
  virarLuz(): void {
    this.g.traverse((x) => { const m = x as THREE.Mesh; if (!m.isMesh) return; if ((m.material as THREE.Material).transparent) m.visible = false; else m.material = solida; m.castShadow = m.receiveShadow = false; });
    semMiolo(this.g);
  }
  mundo(x: number, y: number, z: number): THREE.Vector3 { return this.g.localToWorld(V(x, y, z)); }
  local(p: THREE.Vector3): THREE.Vector3 { return this.g.worldToLocal(p.clone()); }
  passo(c: number, dt: number, pose: Pose, o: { fora?: number; dz?: number; rolaE?: number } = {}): void {
    const { m, g, T } = this, ob = this.o, sobe = this.fantasma ? 1 : suave((c - 1.15) / 0.6);
    const [anda = 0] = chave(c, pose.anda), antes = this.andou, j = pulo(c, pose.saltos ?? []);
    this.andou = anda;
    if (!this.fantasma) this.o.noAr = j.y;
    g.position.set(this.x0 + anda + j.dx, j.y, this.z0 + (o.dz ?? 0));
    const [torce = 0, inclina = 0, baixa = 0] = chave(c, pose.tronco), fase = anda / PASSO, balanco = Math.abs(Math.sin(fase * Math.PI * 2)) * 0.035;
    const y = m.quadril - baixa - j.agacha * 0.2 + balanco + Math.sin(c * 2.1) * 0.008;
    this.P.position.y = T.position.y = y;
    this.P.rotation.y = torce * 0.25;
    T.rotation.set(inclina, torce, 0);
    g.updateMatrixWorld(true);
    // as pernas: o pé que está no chão não escorrega
    for (const q of this.pernas) {
      const u = fase + (q.l > 0 ? 0.5 : 0), f = u - Math.floor(u), solto = f > 0.5 ? (f - 0.5) * 2 : 0;
      if (q.f > 0.6 && f < 0.4 && anda !== antes) this.aoPisar?.(this.mundo(q.l * 0.3 * m.grossa, 0.03, 0.2));
      q.f = f;
      // no ar, os pés recolhem para debaixo dele
      const pe = j.ar ? V(q.l * (0.17 + 0.09 * m.grossa), 0.2, q.l * 0.12 - 0.05) : V(q.l * (0.2 + 0.1 * m.grossa), 0.13 + Math.sin(solto * Math.PI) * 0.2, (0.25 - f + suave(solto)) * PASSO), qd = V(q.l * (0.14 + 0.08 * m.grossa), y - 0.04, 0);
      const d = dobrar(qd, pe.clone().setY(pe.y + 0.06), m.quadril * 0.55, m.quadril * 0.56, V(q.l * 0.25, 0.1, 1));
      rumo(q.coxa, qd, d.d1, d.costas); rumo(q.joelho, d.meio, d.d2, d.costas); rumo(q.canela, d.meio, d.d2, d.costas);
      q.pe.position.copy(pe).setY(pe.y - 0.05); q.pe.rotation.set(Math.sin(solto * Math.PI) * 0.35, q.l * 0.16, 0);
    }
    // os braços: o direito sai do ombro dele e cresce até o ombro do exoesqueleto
    const noT = (x: number, yy: number, z: number) => g.worldToLocal(T.localToWorld(V(x, yy, z)));
    const [dx = 0, dy = 0, dz = 0] = chave(c, pose.D), [ex = 0, ey = 0, ez = 0] = chave(c, pose.E);
    this.punhoD.set(dx, dy, dz); this.punhoE.set(ex, ey, ez);
    const omb = V(-0.26, 0.92, 0).lerp(noT(-m.larg - 0.1, m.ombro, 0), sobe);
    this.bD.dedos(pose.dedosD ? (chave(c, pose.dedosD)[0] as number) : 0.9);
    dispor(this.jD, this.bD, omb, this.punhoD, V(-1, 0.05, -0.75), lerp(0.57, 1, sobe), o.fora ?? 0);
    const omE = noT(m.larg + 0.08, m.ombro, 0);
    if (this.bE && this.jE) { this.bE.dedos(pose.dedosE ? (chave(c, pose.dedosE)[0] as number) : 0.85); dispor(this.jE, this.bE, omE, this.punhoE, V(1, 0.05, -0.75), 1, 0, o.rolaE ?? 0); this.mE.position.copy(this.jE.mao.position); this.mE.quaternion.copy(this.jE.mao.quaternion); }
    if (this.fantasma) return;
    // ele, dentro; o braço de verdade dele guia o braço grande
    const p = ob.p;
    porPiloto(ob, { g, T, lugar: V(...(m.piloto ?? [0, -0.06, -0.02])), coracao: V(...(m.coracao ?? [0, 0.1, 0.36])) }, c, dt);
    p.mira = c > 0.2 && p.quem !== 'ninguem' ? g.localToWorld(this.jD.cotovelo.position.clone()) : null;
    ob.centro = g.position.x;
    sentirSaltos(ob, g.position, pose.saltos ?? []);
  }
  cair(impulso?: THREE.Vector3): void { cairMaquina(this.o, this.T, impulso); }
  /** Poeira e fagulha saindo do escapamento. */
  fumaca(x: number, y: number, z: number, n = 1): void { for (let i = 0; i < n; i++) this.o.p.soltar(this.T.localToWorld(V(x, y, z)), V(acaso(-0.5, 0.1), acaso(0.7, 1.5), acaso(-0.2, 0.2)), 0.7, 0, corDaRuna); }
}
