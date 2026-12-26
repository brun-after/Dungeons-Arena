// A máquina de vestir (23/12/2026): o que as 21 ultimates têm em comum. Ela se monta, leva quem veste, salta, luta e desaba.
// Quem veste é o Artífice ou um aliado; sem ninguém, o Núcleo assume o assento, e ela segue o Artífice e luta sozinha.
// Tudo é posto no espaço da máquina: frente em +Z, lado direito em -X.
import * as THREE from 'three';
import { chave, dobrar, fundir, rumo, type Quadro } from './braco';
import { aro, caixa, cil, corDaRuna, engrenagem, luz, M, malha } from './materiais';
import { acaso, suave, V, type Cena, type Obra } from './obras';
import { curvo, em, junto } from './obras-pecas';

const Q = Math.PI / 2;
/** Quando a máquina desaba e quando a cena recomeça. */
export const CAI = 8.4, FIM = 9.9;

// ---------- os saltos ----------
/** Um dos três saltos: para a frente (dx > 0), para trás (dx < 0) ou parado, que empurra na queda. */
export interface Salto { t: number; d: number; dx: number; h: number; empurra?: boolean }
export function pulo(c: number, ss: readonly Salto[]): { dx: number; y: number; agacha: number; ar: boolean } {
  let dx = 0, y = 0, agacha = 0, ar = false;
  for (const s of ss) {
    const k = (c - s.t) / s.d, antes = (c - s.t + 0.22) / 0.22, depois = (c - s.t - s.d) / 0.32;
    if (k > 0) dx += s.dx * Math.min(1, k);
    if (k > 0 && k < 1) { y += s.h * 4 * k * (1 - k); ar = true; }
    if (antes > 0 && antes < 1) agacha = Math.max(agacha, suave(antes));
    if (depois >= 0 && depois < 1) agacha = Math.max(agacha, 1 - suave(depois));
  }
  return { dx, y, agacha, ar };
}
/** A poeira da saída, a pancada da chegada e, no salto parado, o empurrão. */
export function sentirSaltos(o: Obra, em1: THREE.Vector3, ss: readonly Salto[]): void {
  const { p } = o, chao = em1.clone().setY(0.05);
  for (const s of ss) {
    if (o.vez(s.t)) { p.estouro(chao, 18, 2.4); p.anel(chao, 0.8, 0.3); p.tremer(0.3); }
    if (!o.vez(s.t + s.d)) continue;
    p.estouro(chao, s.empurra ? 60 : 30, s.empurra ? 4.4 : 3); p.anel(chao, s.empurra ? 2.9 : 1.5, 0.5); p.tremer(s.empurra ? 1.3 : 0.8);
    if (!s.empurra) continue;
    p.anel(chao, 1.8, 0.4); p.clarear(chao, 0.9);
    for (const f of o.vivas()) if (f.casa.distanceTo(chao) < 2.7) o.afastar(f, chao.x, chao.z, 1.35, 0.6, f.tomba);
  }
}

// ---------- quem veste ----------
export interface Assento { g: THREE.Object3D; T: THREE.Object3D; lugar: THREE.Vector3; coracao: THREE.Vector3; aPe?: boolean | undefined; reto?: boolean | undefined; vel?: number; gestos?: readonly number[] | undefined; pose?: string | undefined }
/** Põe quem veste no assento, o Núcleo no coração da máquina e o companheiro logo atrás. */
export function porPiloto(o: Obra, a: Assento, c: number, dt: number): void {
  const p = o.p, sobe = suave((c - 1.15) / 0.6), chao = a.g.localToWorld(V());
  const reto = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Q);
  chao.y = 0;
  if (p.quem === 'ninguem') {
    p.art.visible = false;
    // sem ninguém, o Núcleo ocupa o lugar da cabeça de quem vestiria
    if (c > 1.25) {
      const cab = a.T.localToWorld(a.lugar.clone().add(V(0, 0.78, 0)));
      p.nucleoEm = cab.clone().lerp(p.orbitaDe(), 1 - suave((c - 1.25) / 0.5));
      if (c > 2) p.luzForte(cab.clone().add(V(0.3, 0, 0.3)));
    }
  } else {
    const alvo = a.T.localToWorld(a.lugar.clone());
    if (a.aPe) alvo.y = Math.max(0, a.g.position.y) + a.lugar.y;
    p.art.position.copy(chao).lerp(alvo, sobe);
    p.art.quaternion.copy(reto);
    if (!a.reto) p.art.quaternion.slerp(a.T.getWorldQuaternion(new THREE.Quaternion()), sobe);
    if (c > 1.75) p.posar(a.gestos?.some((t) => c >= t && c < t + 0.75) ? 'Spell_Simple_Shoot' : a.aPe && Math.abs(a.vel ?? 0) > 0.25 ? 'Walk_Loop' : a.pose ?? 'Idle_Loop', 0.16);
    if (c > 1.25) p.nucleoEm = a.T.localToWorld(a.coracao.clone()).lerp(p.orbitaDe(), 1 - suave((c - 1.25) / 0.5));
  }
  o.acompanhar(a.g.position.x, dt);
}
/** A runa se parte: a máquina desaba e quem estava dentro desce de pé. */
export function cairMaquina(o: Obra, T: THREE.Object3D, impulso?: THREE.Vector3): void {
  if (o.caiu < Infinity) return;
  const p = o.p, de = p.art.position.clone(), q = p.art.quaternion.clone(), reto = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Q);
  o.desabar(impulso, T.getWorldPosition(V()).setY(0.95));
  p.mira = null; p.nucleoEm = null;
  p.posar('Idle_Loop', 0.2);
  if (p.quem === 'ninguem') return;
  p.tween(0.42, (k) => { p.art.position.set(de.x, de.y * (1 - k * k), de.z); p.art.quaternion.copy(q).slerp(reto, k); }, () => { p.art.rotation.set(0, Q, 0); p.estouro(p.art.position.clone().setY(0.1), 14, 1.6); });
}

// ---------- a máquina ----------
export interface Medida {
  x0: number;
  /** Quanto cabe na tela, e onde a câmera olha em relação à máquina. */
  largo: number; olhar?: readonly [number, number];
  /** A altura do corpo e quanto ela afunda ao saltar. */
  base: number; mola?: number;
  /** Ela flutua em vez de pisar. */
  flutua?: number;
  /** Os pés de quem veste e o lugar do Núcleo, a partir do corpo. */
  lugar: readonly [number, number, number]; coracao: readonly [number, number, number];
  /** Quem veste anda com os próprios pés. */
  aPe?: boolean;
  /** O corpo gira e quem veste não. */
  reto?: boolean;
  /** A pose de quem veste, e os instantes em que ele aponta. */
  pose?: string; gestos?: readonly number[];
  anda: readonly Quadro[]; saltos: readonly Salto[];
  /** Onde o companheiro fica; `sempre` quando a cena precisa dele mesmo com o Artífice dentro. */
  par?: readonly [number, number]; sempre?: boolean;
  raio?: number;
}
export class Maquina {
  readonly g: THREE.Group;
  readonly T: THREE.Group;
  andou = 0; vel = 0; ar = false; agacha = 0;
  /** O corpo inclina e gira por cima do passo. */
  inclina = 0; gira = 0; baixa = 0;
  private antes: number;
  constructor(readonly o: Obra, readonly m: Medida) {
    this.g = o.grupo(m.x0, 0, 0);
    this.g.rotation.y = Q;
    this.T = o.grupo(0, m.base, 0, this.g);
    this.T.rotation.order = 'YXZ';
    this.antes = m.x0;
    this.g.updateMatrixWorld(true);
  }
  /** Uma peça parada do corpo: junta tudo por material antes de entrar. */
  chapa(nasce: number, de: 'baixo' | 'fora' | 'alto', ...os: THREE.Object3D[]): THREE.Object3D { return this.o.peca(fundir(junto(...os)), 0, 0, 0, nasce, de, this.T); }
  /** O mesmo, com lugar próprio (para o que se move). */
  parte(x: number, y: number, z: number, nasce: number, de: 'baixo' | 'fora' | 'alto', pai: THREE.Object3D, ...os: THREE.Object3D[]): THREE.Object3D { return this.o.peca(fundir(junto(...os)), x, y, z, nasce, de, pai); }
  mundo(x: number, y: number, z: number): THREE.Vector3 { return this.g.localToWorld(V(x, y, z)); }
  noCorpo(x: number, y: number, z: number): THREE.Vector3 { return this.T.localToWorld(V(x, y, z)); }
  passo(c: number, dt: number): void {
    const { m, g, T, o } = this, j = pulo(c, m.saltos), [a = 0] = chave(c, m.anda), x = m.x0 + a + j.dx;
    this.vel = dt > 0 ? (x - this.antes) / dt : 0;
    this.antes = x; this.andou = a; this.ar = j.ar; this.agacha = j.agacha; o.noAr = j.y;
    g.position.set(x, j.y, 0);
    g.rotation.y = Q + this.gira;
    T.position.y = m.base - this.baixa - j.agacha * (m.mola ?? 0.16) + (m.flutua ? Math.sin(c * 2.3) * m.flutua : Math.sin(c * 2.1) * 0.008);
    T.rotation.set(this.inclina + Math.max(-0.16, Math.min(0.16, this.vel * 0.05)) * (m.flutua ? 1 : 0.4), 0, 0);
    g.updateMatrixWorld(true);
    sentirSaltos(o, g.position, m.saltos);
  }
  piloto(c: number, dt: number): void { porPiloto(this.o, { g: this.g, T: this.T, lugar: V(...this.m.lugar), coracao: V(...this.m.coracao), aPe: this.m.aPe, reto: this.m.reto, vel: this.vel, gestos: this.m.gestos, pose: this.m.pose }, c, dt); }
}
/** A cena inteira: o círculo, a montagem, a luta que cada máquina escreve e o desmonte. */
export function maquina(m: Medida, montar: (o: Obra, q: Maquina) => (c: number, dt: number) => void): Cena {
  return { dur: FIM, foco: (o) => [o.centro + (m.olhar?.[0] ?? 1.15), (m.olhar?.[1] ?? 1) + o.noAr * 0.6, 0, m.largo + o.noAr * 0.7], montar: (o) => {
    const { p } = o;
    p.art.position.set(m.x0, 0, 0);
    o.companheiro(m.x0, m.par?.[0] ?? -1.45, m.par?.[1] ?? 0.95, !!m.sempre);
    o.circulo(m.x0, 0, 0, m.raio ?? 1.6);
    const q = new Maquina(o, m), tick = montar(o, q);
    o.refixar();
    return (c, dt) => {
      o.brilho = 0.62 * (1 - o.k(2.2, 3.4));
      if (c > 1.8 && c < o.caiu) p.penumbra = 1 - 0.4 * o.k(1.8, 2.6);
      if (c < CAI) { q.passo(c, dt); q.piloto(c, dt); o.centro = q.g.position.x; } else o.acompanhar(o.centro, dt);
      if (o.vez(1.95)) { const e = q.mundo(0, 0.04, 0); p.anel(e, 1.8, 0.5); p.estouro(e, 34, 3); p.tremer(0.8); p.clarear(q.mundo(0, 1.4, 0.3), 0.9); }
      tick(c, dt);
      if (o.vez(CAI)) cairMaquina(o, q.T);
    };
  } };
}

// ---------- as pernas ----------
export interface Pata { q: readonly [number, number, number]; pe: readonly [number, number] }
/** Pernas que pisam: o pé fica preso no chão até a máquina se afastar dele. Com `roda`, ele acompanha sem pisar. */
export class Patas {
  readonly l: { d: Pata; coxa: THREE.Group; canela: THREE.Group; pe: THREE.Group; no: THREE.Vector3; de: THREE.Vector3; k: number; solto: boolean }[];
  aoPisar: ((em: THREE.Vector3) => void) | null = null;
  constructor(readonly q: Maquina, defs: readonly Pata[], readonly f: { l1: number; l2: number; e: number; nasce: number; roda?: number; passo?: number; polo?: number }) {
    const o = q.o;
    this.l = defs.map((d, i) => {
      const [coxa, canela, pe] = [0, 1, 2].map(() => o.grupo(0, 0, 0, q.g)) as [THREE.Group, THREE.Group, THREE.Group], n = f.nasce + i * 0.05, { l1, l2, e } = f;
      const dz = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number) => em(cil(r0, r1, h, m, 14), x, y, z, Q);
      q.parte(0, 0, 0, n, 'fora', coxa, dz(0.07 * e, 0.085 * e, l1 * 0.9, M.escuro, 0, 0, l1 * 0.5), caixa(0.17 * e, 0.04, l1 * 0.66, M.bruto, 0, 0.085 * e, l1 * 0.5), caixa(0.19 * e, 0.03, 0.045, M.latao, 0, 0.1 * e, l1 * 0.22), caixa(0.19 * e, 0.03, 0.045, M.latao, 0, 0.1 * e, l1 * 0.78), dz(0.018, 0.018, l1 * 0.72, luz, 0, -0.09 * e, l1 * 0.5), malha(new THREE.SphereGeometry(0.1 * e, 14, 10), M.latao));
      q.parte(0, 0, 0, n + 0.05, 'fora', canela, em(engrenagem(0.12 * e, 12, 0.06, M.latao, 0.5), 0, 0, 0, 0, Q), em(cil(0.075 * e, 0.075 * e, 0.17 * e, M.escuro, 14), 0, 0, 0, 0, 0, Q), dz(0.1 * e, 0.04 * e, l2 * 0.92, M.escuro, 0, 0, l2 * 0.5), caixa(0.14 * e, 0.035, l2 * 0.5, M.bruto, 0, 0.085 * e, l2 * 0.42), dz(0.016, 0.016, l2 * 0.5, M.cobre, 0.05 * e, -0.08 * e, l2 * 0.4));
      if (!f.roda) q.parte(0, 0, 0, n + 0.1, 'fora', pe, em(cil(0.115 * e, 0.05 * e, 0.09, M.fosco, 12), 0, 0.045, 0), ...[0, 2.1, 4.2].map((a) => { const u = junto(em(malha(new THREE.ConeGeometry(0.035 * e, 0.17 * e, 5), M.latao), 0, 0.03, 0.1 * e, Q + 0.25)); u.rotation.y = a; return u; }));
      return { d, coxa, canela, pe, no: q.mundo(d.pe[0], 0, d.pe[1]).setY(0), de: V(), k: 1, solto: false };
    });
  }
  passo(dt: number): void {
    const { q, f } = this, R = f.roda ?? 0, g = q.g;
    this.l.forEach((l, i) => {
      const [x, z] = l.d.pe, alvo = q.mundo(x, 0, z).setY(0);
      if (R) l.no.copy(q.mundo(x * (q.ar ? 0.85 : 1), q.ar ? 0 : -g.position.y, z * (q.ar ? 0.85 : 1)));
      else if (q.ar) { l.no.copy(q.mundo(x * 0.78, 0.06, z * 0.78)); l.solto = true; l.k = 1; }
      else {
        if (l.solto) { l.no.copy(alvo); l.solto = false; }
        alvo.x += Math.max(-0.3, Math.min(0.3, q.vel * 0.15));
        const n = this.l.length, longe = l.no.distanceTo(alvo), viz = ((this.l[(i + 1) % n] as typeof l).k < 1) || ((this.l[(i + n - 1) % n] as typeof l).k < 1);
        if (l.k >= 1 && longe > (f.passo ?? 0.22) && (!viz || longe > 0.62)) { l.de.copy(l.no); l.k = 0; }
        if (l.k < 1) { l.k = Math.min(1, l.k + dt / 0.17); l.no.copy(l.de).lerp(alvo, suave(l.k)).setY(Math.sin(l.k * Math.PI) * 0.17); if (l.k >= 1) this.aoPisar?.(l.no.clone().setY(0.03)); }
      }
      const h = g.worldToLocal(q.T.localToWorld(V(...l.d.q))), pe = g.worldToLocal(l.no.clone()), topo = pe.clone().add(V(0, R ? R : 0.09, 0));
      const d = dobrar(h, topo, f.l1, f.l2, V(x * 0.7, f.polo ?? 1.4, z * 0.7).normalize());
      rumo(l.coxa, h, d.d1, d.costas); rumo(l.canela, d.meio, d.d2, d.costas);
      l.pe.position.copy(R ? topo : pe); l.pe.rotation.set(0, R ? 0 : Math.atan2(x, z), 0);
    });
  }
}

// ---------- as peças que trocam de lugar ----------
/** Uma peça com duas casas: o lugar dela na máquina e o lugar no golpe. `k` leva de uma à outra pelo ar. */
export class Voa {
  private p1 = V(); private p2 = V(); private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private s1 = V(); private s2 = V();
  constructor(readonly o: THREE.Object3D, readonly nasce: number, readonly casa: THREE.Object3D, readonly fora: THREE.Object3D) {}
  por(c: number, k: number, arco = 0.7, giro = 0): void {
    this.casa.updateWorldMatrix(true, false); this.fora.updateWorldMatrix(true, false);
    this.casa.matrixWorld.decompose(this.p1, this.q1, this.s1); this.fora.matrixWorld.decompose(this.p2, this.q2, this.s2);
    const e = suave(k), n = Math.max(0.001, suave((c - this.nasce) / 0.4));
    this.o.position.lerpVectors(this.p1, this.p2, e); this.o.position.y += Math.sin(e * Math.PI) * arco + (1 - n) * 0.8;
    this.o.quaternion.slerpQuaternions(this.q1, this.q2, e);
    if (giro) this.o.rotateY(Math.sin(e * Math.PI) * giro);
    this.o.scale.copy(this.s1).lerp(this.s2, e).multiplyScalar(n);
  }
}
/** Uma casa: um ponto preso à máquina ou ao chão, com giro e tamanho. */
export const casa = (pai: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, esc = 1): THREE.Object3D => { const c = new THREE.Object3D(); c.position.set(x, y, z); c.rotation.set(rx, ry, rz, 'YXZ'); c.scale.setScalar(esc); pai.add(c); return c; };
/** Sem ninguém dentro, uma espinha liga o prato dos pés ao arreio das costas. */
export function haste(m: Maquina): void {
  if (m.o.p.quem !== 'ninguem') return;
  m.chapa(1.25, 'baixo', curvo([[0, -0.03, 0], [0, 0.25, -0.1], [0, 0.55, -0.13], [0, 0.86, -0.18]], 0.045, M.escuro), ...[0.14, 0.32, 0.5, 0.68].map((y) => em(aro(0.07, 0.018, y > 0.4 ? M.latao : M.cobre), 0, y, -0.06 - y * 0.12, Q)), curvo([[-0.13, 0.94, -0.18], [-0.1, 1.08, 0.02], [0, 1.1, 0.08], [0.1, 1.08, 0.02], [0.13, 0.94, -0.18]], 0.02, luz));
}
/** Um sopro de luz em volta dos pés de quem flutua. */
export const soproDeChao = (o: Obra, em1: THREE.Vector3, r: number): void => { if (Math.random() > 0.6) return; const a = acaso(0, 6.28); o.p.soltar(em1.clone().setY(0.06).add(V(Math.cos(a) * r * 0.4, 0, Math.sin(a) * r * 0.4)), V(Math.cos(a) * r * 1.6, 0.15, Math.sin(a) * r * 1.6), 0.45, 0, corDaRuna); };
