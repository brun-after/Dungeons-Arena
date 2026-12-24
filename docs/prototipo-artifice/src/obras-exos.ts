// As seis ultimates do Braço (23/12/2026): em cada uma o par decide que corpo o braço tem. Ele luta de dentro por 10 a 16 s;
// aqui a luta é um resumo, com os dois golpes de cada um.
import * as THREE from 'three';
import { fazerBraco, fundir, type Quadro } from './braco';
import { aroDaLente, forquilha } from './construtos';
import { Exo, type Medidas, type Pose } from './exo';
import { CAI, FIM, type Salto } from './maquina';
import { aro, caixa, cil, corDaRuna, corDaRuna2, engrenagem, luz, luz2, M, malha, placa, segunda, semMiolo, solida, tubo } from './materiais';
import { acaso, saida, suave, V, type Cena, type Fera, type Obra } from './obras';
import { curvo, em, junto, marca, parede } from './obras-pecas';

const HOSTIL = new THREE.Color(0x8d6bd6);
const BRASA = new THREE.Color(0xffc070);
const Q = Math.PI / 2;
const alvo = (f: Fera, y = 0.45) => f.casa.clone().add(V(0, y, 0));
type Tick = (c: number, dt: number) => void;

/** O que as seis têm em comum: o braço chama o corpo, ele sobe, luta e desaba. */
function cena(x0: number, largo: number, m: Medidas, montar: (o: Obra, E: Exo) => { pose: Pose; tick: Tick; o?: (c: number) => { fora?: number; rolaE?: number } }, par: readonly [number, number] = [-1.5, 0.95], sempre = false, dur = FIM, foco?: number): Cena {
  return { dur, foco: (o) => [foco ?? o.centro + 1.15, 1.05 + o.noAr * 0.6, 0, largo + o.noAr * 0.7], montar: (o) => {
    const { p } = o;
    p.art.position.set(x0, 0, 0);
    o.companheiro(x0, par[0], par[1], sempre);
    if (o.c < 1) o.circulo(x0, 0, 0, 1.6);
    const E = new Exo(o, x0, 0, m), r = montar(o, E);
    return (c, dt) => {
      o.brilho = 0.62 * (1 - o.k(2.2, 3.4));
      if (c > 1.8 && c < o.caiu) p.penumbra = 1 - 0.4 * o.k(1.8, 2.6);
      if (c < CAI) E.passo(c, dt, r.pose, r.o?.(c)); else o.acompanhar(o.centro, dt);
      if (o.vez(1.95)) { const e = E.mundo(0, 0.04, 0); p.anel(e, 1.8, 0.5); p.estouro(e, 34, 3); p.tremer(0.8); p.clarear(E.mundo(0, 1.4, 0.3), 0.9); }
      r.tick(c, dt);
      if (o.vez(CAI)) E.cair();
    };
  } };
}
const cenaComPar = (x0: number, largo: number, par: readonly [number, number], m: Medidas, montar: Parameters<typeof cena>[3]): Cena => cena(x0, largo, m, montar, par, true);
/** O punho bate no chão: anel, pedra e clarão. */
function pancada(o: Obra, em1: THREE.Vector3, raio: number, forca = 1, segundaCor = false): void {
  const e = em1.clone().setY(0.05), { p } = o;
  p.anel(e, raio, 0.55, true, segundaCor ? corDaRuna2 : corDaRuna); p.anel(e, raio * 0.6, 0.4);
  p.estouro(e, 50, 4.2); p.tremer(1.3 * forca); p.clarear(e, 1.2 * forca);
}
/** O que o Punho de Cerco leva por cima do corpo: os dois canhões e a caldeira das costas. */
function cerco(E: Exo): { g: THREE.Object3D; l: number; r: number }[] {
    const canos = [1, -1].map((l, i) => { const g = E.chapa(l * 0.44, 1.13, -0.02, 1.72 + i * 0.08, tubo([[0.06, -0.42], [0.14, -0.38], [0.155, -0.06], [0.11, 0], [0.11, 0.46], [0.15, 0.5], [0.16, 0.62], [0.115, 0.62], [0.08, 0.4]], M.escuro), em(aro(0.158, 0.02, M.latao), 0, 0, 0.58), em(engrenagem(0.19, 16, 0.05, M.latao, 0.7), 0, 0, -0.2), em(cil(0.055, 0.055, 0.9, luz, 12), 0, 0, 0.08, Q), caixa(0.16, 0.14, 0.24, M.bruto, 0, -0.15, -0.1), caixa(0.02, 0.05, 0.26, luz, l * 0.15, 0, -0.2)); return { g, l, r: 0 }; });
    E.chapa(0, 0.5, -0.48, 1.78, em(cil(0.24, 0.24, 0.46, M.bruto, 26), 0, 0, 0, 0, 0, Q), ...[-0.16, 0, 0.16].map((x) => em(aro(0.245, 0.02, M.latao), x, 0, 0, 0, Q)), em(aro(0.12, 0.016, luz), 0.24, 0, 0, 0, Q), em(aro(0.12, 0.016, luz), -0.24, 0, 0, 0, Q));
  return canos;
}
const emDois = (q: readonly Quadro[]): Quadro[] => q.map(([t, v, e]) => (e ? [t, [-(v[0] ?? 0), v[1] ?? 0, v[2] ?? 0], e] : [t, [-(v[0] ?? 0), v[1] ?? 0, v[2] ?? 0]]));
/** Enquanto o corpo se monta, o punho fica erguido, chamando as peças. */
const CHAMA: readonly Quadro[] = [[0, [-0.62, 0.35, 0.25]], [0.55, [-0.42, 1.85, 0.15], 'solta'], [1.25, [-0.42, 1.85, 0.15]]];

export const CENAS_EXO: Readonly<Record<string, Cena>> = {
  // ---------- Punho de Cerco: dois canhões nos ombros e um punho que voa ----------
  ob_canhao_braco: cena(-1.3, 8, { quadril: 0.95, ombro: 0.86, larg: 0.6, grossa: 1.1, esq: 0.88, segunda: true }, (o, E) => {
    const { p } = o;
    p.lugares([[1.75, 0.1], [2.6, -0.15], [2.3, 1.15], [2.8, -1.15]]);
    const canos = cerco(E);
    const laco = o.fio(true), pegas = new Set<Fera>();
    const pose: Pose = {
      anda: [[2.3, [0]], [3.5, [0.9]]],
      saltos: [{ t: 6.16, d: 0.52, dx: 0.9, h: 0.95 }],
      D: [...CHAMA, [2, [-0.95, 0.75, 0.3]], [3.5, [-0.95, 0.8, 0.25]], [3.95, [-0.85, 1.55, -0.55], 'solta'], [4.25, [-0.85, 1.55, -0.6]], [4.36, [-0.42, 1.25, 1.35], 'bate'], [5.6, [-0.42, 1.25, 1.3]], [5.72, [-0.62, 1.2, 0.85], 'solta'], [6.3, [-0.55, 2.55, 0.1]], [6.55, [-0.55, 2.6, 0]], [6.68, [-0.35, 0.3, 1.3], 'bate'], [7.1, [-0.35, 0.3, 1.3]], [7.7, [-0.95, 0.75, 0.3]]],
      E: [[1.6, [0.85, 0.75, 0.3]], [3.5, [0.85, 0.85, 0.3]], [3.95, [0.75, 1.15, 0.7]], [4.36, [0.95, 1, -0.2], 'bate'], [5.6, [0.95, 1, -0.1]], [6.5, [0.8, 1.2, 0.5]], [7.7, [0.85, 0.75, 0.3]]],
      tronco: [[3.5, [0, 0.05, 0]], [3.95, [-0.55, -0.05, 0.05], 'solta'], [4.25, [-0.6, -0.08, 0.08]], [4.36, [0.45, 0.22, 0.12], 'bate'], [5.55, [0.4, 0.18, 0.1]], [5.65, [0.05, -0.12, 0.02], 'solta'], [6.3, [-0.15, -0.22, 0]], [6.55, [-0.15, -0.26, 0]], [6.68, [0.2, 0.62, 0.3], 'bate'], [7.1, [0.2, 0.62, 0.3]], [7.7, [0, 0, 0]]],
    };
    return { pose, tick: (c, dt) => {
      for (const q of canos) { q.r = Math.max(0, q.r - dt * 4); if (c < o.caiu && c > 2.2) q.g.position.z = -0.02 - q.r * 0.2; }
      const n = o.entre(2.4, 3.4, 0.27);
      if (n >= 0 && n < 4) { const q = canos[n % 2]!, f = p.feras[n % 2 ? 2 : 3]!, b = E.T.localToWorld(V(q.l * 0.44, 1.13, 0.65)); q.r = 1; p.estouro(b, 14, 2, false); p.anel(b, 0.4, 0.25, false); p.clarear(b, 0.5); p.tiro(b, alvo(f), { d: 0.2, r: 0.12, fim: () => { p.golpe(f, 26); p.anel(alvo(f), 0.7, 0.3, false); } }); }
      // o punho sai do pulso
      const pulso = E.mundo(-0.42, 1.25, 1.1), vai = suave((c - 4.36) / 0.5), volta = suave((c - 5.12) / 0.48), voa = c > 4.36 && c < 5.6;
      if (voa) {
        const x = pulso.x + 3.75 * (vai - volta), q = V(x, 1.25 - 0.65 * (vai - volta), pulso.z * (1 - vai + volta) + 0.02);
        E.jD.mao.position.copy(E.local(q)); E.jD.mao.rotateZ((c - 4.36) * 20 * (1 - volta));
        laco(pulso, q, 0.05, 0.75);
        for (let i = 0; i < 5; i++) p.soltar(q.clone().add(V(-0.1, acaso(-0.2, 0.2), acaso(-0.2, 0.2))), V(acaso(-3, -1) * (c < 5 ? 1 : -1), acaso(-0.4, 0.6), acaso(-0.5, 0.5)), 0.4, 0, i % 2 ? BRASA : corDaRuna);
        if (c < 4.9) for (const f of p.feras.slice(0, 2)) { if (!pegas.has(f) && x > f.casa.x - 0.35) { pegas.add(f); p.golpe(f, 26); p.tremer(0.5); } if (pegas.has(f)) { f.casa.x = Math.max(f.casa.x, x + 0.35); f.alto = 0.12; f.susto = 1; } }
      } else laco(pulso, pulso, 0, 0);
      if (o.vez(4.36)) { const b = E.mundo(-0.42, 1.25, 1.2); p.clarear(b, 1.6); p.estouro(b, 46, 4, false); p.anel(b, 1, 0.35, false); p.tremer(0.9); }
      if (o.vez(4.9)) { const b = V(pulso.x + 3.9, 0.5, 0); p.clarear(b, 2.4); p.tremer(1.7); p.estouro(b, 110, 6); for (let i = 0; i < 3; i++) p.em(i * 0.06, () => p.anel(b.clone().setY(0.05), 1.3 + i * 0.7, 0.5, true, i % 2 ? corDaRuna2 : corDaRuna)); p.feras.slice(0, 2).forEach((f, i) => o.afastar(f, b.x - 0.6, i ? 0.4 : -0.4, 0.9, 1, 1.4)); }
      if (o.vez(5.6)) { const b = E.mundo(-0.42, 1.25, 1.1); p.estouro(b, 26, 2.6); p.anel(b, 0.55, 0.25, false); p.tremer(0.6); }
      if (o.vez(5.75)) p.feras.slice(2, 4).forEach((f, i) => o.levar(f, 2.05 + i * 0.1, i ? -0.35 : 0.65, 0.75, 0.3));
      if (o.vez(6.68)) { pancada(o, E.mundo(-0.3, 0, 1.45), 2.4); p.feras.slice(2, 4).forEach((f, i) => o.afastar(f, 1.5, i ? 0.2 : 0, 1.2, 0.9, 1.4)); }
    } };
  }),

  // ---------- Muralha Viva: o escudo de torre e a parede que sobe do chão ----------
  ob_barreira_braco: cenaComPar(-1.35, 8, [-1.25, -0.5], { quadril: 0.86, ombro: 0.84, larg: 0.72, grossa: 1.4, esq: 1, segunda: true }, (o, E) => {
    const { p } = o;
    p.lugares([[1.7, -0.75], [2.1, 0.35], [1.7, 1.25], [2.9, -0.2]]);
    for (const l of [1, -1]) for (let i = 0; i < 2; i++) { const q = placa(0.56 - i * 0.1, 0.8 - i * 0.16, 0.08); E.peca(fundir(junto(em(q, 0, 0, 0, -0.55 - i * 0.25, l * Q, 0))), l * (0.98 + i * 0.05), 1.06 - i * 0.24, 0, 1.7 + i * 0.08); }
    E.chapa(0, 1.24, 0.14, 1.82, caixa(0.44, 0.16, 0.08, M.bruto), caixa(0.5, 0.05, 0.1, M.latao, 0, 0.08, 0), caixa(0.3, 0.02, 0.09, luz, 0, -0.02, 0.01));
    const jS = o.grupo(0, 0, 0, E.g), escudo = E.peca(fundir(junto(em(parede(1.2, 1.75, 0.14), 0, -0.86, 0), ...[-0.45, 0, 0.45].map((x) => em(malha(new THREE.ConeGeometry(0.07, 0.2, 4), M.latao), x, 1, 0)), caixa(0.3, 0.1, 0.16, M.escuro, 0, 0, -0.14))), 0, 0, 0, 1.68, 'baixo', jS);
    void escudo;
    // a muralha: três placas que só nascem com o soco
    const muro = [-1.05, 0, 1.05].map((z, i) => o.peca(fundir(junto(em(placa(0.98, 1.9, 0.14), 0, 0, 0, 0, Q), caixa(0.3, 0.16, 0.9, M.escuro, 0, -0.86, 0))), 2.65 + Math.abs(z) * -0.12, 0.92, z, 6 + i * 0.07, 'baixo'));
    void muro;
    let bate = 0;
    const pose: Pose = {
      anda: [[2.25, [0]], [4.05, [1.35]], [4.5, [1.35]], [4.75, [2.25], 'bate']],
      saltos: [{ t: 7.15, d: 0.5, dx: -1.1, h: 0.55 }],
      D: [...CHAMA, [2, [-1.12, 0.62, 0.2]], [4.9, [-1.12, 0.62, 0.15]], [5.5, [-0.72, 2.4, 0.1]], [5.82, [-0.72, 2.46, 0]], [5.95, [-0.5, 0.3, 1.25], 'bate'], [6.5, [-0.5, 0.3, 1.25]], [7.2, [-1.12, 0.62, 0.2]]],
      E: [[1.6, [0.35, 1, 0.8]], [4.05, [0.3, 1.02, 0.85]], [4.45, [0.45, 1.02, 0.45]], [4.68, [0.12, 1.02, 1.3], 'bate'], [5, [0.12, 1.02, 1.2]], [5.5, [0.55, 1, 0.75]], [7.8, [0.4, 1, 0.8]]],
      tronco: [[2.1, [0, 0.06, 0.02]], [4.05, [0.1, 0.12, 0.05]], [4.45, [0.35, -0.02, 0.1]], [4.68, [-0.35, 0.3, 0.12], 'bate'], [5, [-0.3, 0.2, 0.08]], [5.5, [-0.15, -0.18, 0]], [5.82, [-0.15, -0.22, 0]], [5.95, [0.2, 0.62, 0.22], 'bate'], [6.5, [0.2, 0.6, 0.22]], [7.2, [0, 0.05, 0]]],
    };
    return { pose, tick: (c, dt) => {
      if (c < o.caiu) { jS.position.copy(E.punhoE).add(V(-0.06, 0.02 + (E.m.quadril > 0 ? 0 : 0), 0.22 - bate * 0.06)); jS.rotation.set(E.T.rotation.x * 0.25, E.T.rotation.y * 0.35, 0); }
      bate = Math.max(0, bate - dt * 6);
      E.aoPisar = (e) => { p.tremer(0.35); p.estouro(e, 8, 1.4); };
      const n = o.entre(2.3, 4.2, 0.2);
      if (n >= 0) { const f = p.feras[n % 4]!, b = jS.localToWorld(V(acaso(-0.45, 0.45), acaso(-0.5, 0.6), 0.1)); p.tiro(alvo(f, 0.6), b, { d: 0.28, r: 0.065, cor: HOSTIL, fim: () => { bate = 1; p.anel(b, 0.42, 0.3, false); p.estouro(b, 10, 1.7, false); } }); }
      if (o.vez(4.68)) { const b = jS.getWorldPosition(V()); p.tremer(1.2); p.clarear(b, 1.3); p.estouro(b, 44, 3.6); p.anel(b, 1.4, 0.4, false); p.feras.forEach((f, i) => o.levar(f, 3.35 + i * 0.28, f.casa.z * 1.05, 0.45, 0.55, i === 1 ? 1.4 : 0)); p.feras.forEach((f) => p.golpe(f, 18)); }
      if (o.vez(5.95)) pancada(o, E.mundo(-0.45, 0, 1.4), 2.2, 1.1);
      if (o.vez(6.1)) p.feras.forEach((f, i) => { o.levar(f, f.casa.x + 0.35, f.casa.z, 0.4, 0.5, i === 1 ? 1.4 : 0); p.golpe(f, 14); });
      const k = o.entre(6.5, 7.8, 0.17);
      if (k >= 0) { const f = p.feras[[0, 2, 3][k % 3]!]!, b = V(2.78, acaso(0.5, 1.5), acaso(-1.3, 1.3)); p.tiro(alvo(f, 0.6), b, { d: 0.2, r: 0.065, cor: HOSTIL, fim: () => { p.anel(b, 0.4, 0.3, false); p.estouro(b, 9, 1.6, false); } }); }
    } };
  }),

  // ---------- Mãos de Trovão: a palma que cala e as bobinas que descarregam ----------
  ob_bobina_braco: cena(-1.35, 8, { quadril: 1, ombro: 0.9, larg: 0.62, grossa: 1.05, esq: 1.2, segunda: true }, (o, E) => {
    const { p } = o;
    p.lugares([[1.55, -0.95], [2, 0.1], [1.6, 1.2], [2.9, -0.35]]);
    const pontas = [1, -1].map((l) => {
      const g = E.chapa(l * 0.42, 1, -0.36, 1.72 + (l > 0 ? 0.08 : 0), ...[0, 1, 2, 3, 4].map((i) => em(aro(0.17 - i * 0.016, 0.026, i % 2 ? M.latao : M.cobre), 0, i * 0.115, 0, Q)), em(cil(0.05, 0.035, 0.62, luz, 12), 0, 0.26, 0), em(cil(0.17, 0.12, 0.14, M.escuro, 20), 0, -0.09, 0), em(forquilha(1.1), 0, 0.52, 0));
      g.rotation.set(-0.22, 0, -l * 0.42);
      return () => g.localToWorld(V(0, 0.98, 0));
    });
    o.refixar();
    const D: Quadro[] = [...CHAMA, [2, [-1, 0.75, 0.3]], [3.35, [-1, 0.8, 0.3]], [3.85, [-1.5, 1.85, 0.05], 'solta'], [4.1, [-1.55, 1.9, -0.05]], [4.21, [-0.17, 1.28, 1.25], 'bate'], [4.75, [-0.17, 1.28, 1.25]], [5.2, [-0.55, 2.5, 0.1]], [5.55, [-0.55, 2.66, 0]], [5.72, [-0.46, 0.3, 1.25], 'bate'], [7, [-0.46, 0.3, 1.25]], [7.6, [-1, 0.75, 0.3]]];
    const pose: Pose = {
      anda: [[2.2, [0]], [3.35, [0.9]]], saltos: [{ t: 5.14, d: 0.58, dx: 0, h: 0.85, empurra: true }], D, E: [[1.6, [1, 0.75, 0.3]], ...emDois(D.slice(3))],
      tronco: [[3.35, [0, 0.05, 0]], [3.85, [0, -0.2, 0], 'solta'], [4.1, [0, -0.24, 0]], [4.21, [0, 0.24, 0.12], 'bate'], [4.75, [0, 0.2, 0.1]], [5.2, [0, -0.2, 0.05]], [5.55, [0, -0.26, 0]], [5.72, [0, 0.66, 0.3], 'bate'], [7, [0, 0.62, 0.3]], [7.6, [0, 0, 0]]],
      dedosD: [[1.8, [0.9]], [3.6, [0.05]], [4.75, [0.05]], [5.2, [0.95]]], dedosE: [[1.8, [0.9]], [3.6, [0.05]], [4.75, [0.05]], [5.2, [0.95]]],
    };
    E.aoPisar = (e) => { p.tremer(0.45); p.anel(e, 1.7, 0.6); p.anel(e, 1.1, 0.45, true, corDaRuna2); for (const f of o.vivas().slice(0, 3)) p.arco(e.clone().setY(0.1), alvo(f, 0.1), 0.25); };
    return { pose, tick: (c) => {
      if (c > 2 && c < o.caiu && Math.random() < 0.12) p.arco(pontas[0]!(), pontas[1]!(), 0.16);
      if (o.vez(4.21)) {
        const b = E.mundo(0, 1.28, 1.35);
        p.clarear(b, 2.4); p.tremer(1.9); p.estouro(b, 80, 5.5, false);
        for (let i = 0; i < 7; i++) p.em(i * 0.055, () => { const q = b.clone().add(V(i * 0.6, -0.08 * i, 0)); p.anel(q, 0.55 + i * 0.3, 0.42, false, i % 2 ? corDaRuna2 : corDaRuna); });
        o.vivas().forEach((f, i) => p.em(0.06 + f.casa.x * 0.05, () => { o.afastar(f, -1, 0, 1.05, 0.7, i === 1 ? 1.4 : 0); }));
      }
      if (o.vez(5.72)) { pancada(o, E.mundo(0, 0, 1.45), 3.4, 1.3); o.vivas().forEach((f) => p.golpe(f, 14)); }
      const n = o.entre(5.76, 6.95, 0.09);
      if (n >= 0) { const f = o.vivas()[n % 4], s = pontas[n % 2]!(); if (f) { p.arco(s, alvo(f), 0.2); p.arco(s, alvo(f), 0.16, corDaRuna2); f.susto = 1; if (n % 2) p.estouro(alvo(f), 9, 2.2, false); } p.arco(E.mundo(acaso(-0.5, 0.5), 0.1, 1.4), V(acaso(0.8, 3.8), 0.05, acaso(-1.4, 1.4)), 0.2); if (n % 4 === 0) p.clarear(s, 0.6); }
      if (o.vez(6.98)) o.vivas().forEach((f) => { f.tomba = f.tomba || 1.4; p.golpe(f, 16); });
    } };
  }),

  // ---------- Coração de Caldeira: quanto mais soca, mais cura ----------
  ob_fole_braco: cenaComPar(-1, 7.6, [-1.2, 0.85], { quadril: 0.8, ombro: 0.92, larg: 0.72, grossa: 1.3, esq: 0.98, segunda: true, semCostelas: true, piloto: [0, 0.16, -0.3], coracao: [0, 0.4, 0.62] }, (o, E) => {
    const { p } = o, A = p.aliado.position;
    p.lugares([[0.62, 0.05], [1.5, -0.95], [1.5, 1.1], [2.35, 0.15]]);
    const bojo = malha(new THREE.SphereGeometry(0.54, 36, 24), M.bruto);
    bojo.scale.set(1.12, 1, 1);
    const caldeira = E.chapa(0, 0.4, 0.12, 1.24, bojo, em(aro(0.545, 0.034, M.latao), 0, 0, 0, Q), ...[0.55, -0.55].map((a) => { const q = em(aro(0.55, 0.026, M.latao), 0, 0, 0, 0, a); q.scale.x = 1.04; return q; }), em(aro(0.235, 0.05, M.latao), 0, 0, 0.5), em(cil(0.21, 0.21, 0.04, luz, 28), 0, 0, 0.5, Q), ...[-0.1, 0, 0.1].map((x) => caixa(0.022, 0.42, 0.03, M.escuro, x, 0, 0.545)), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return malha(new THREE.SphereGeometry(0.026, 8, 6), M.cobre, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.46); }), em(cil(0.3, 0.36, 0.1, M.latao, 28), 0, 0.5, -0.02));
    const chamines = [1, -1].map((l, i) => E.chapa(l * 0.46, 0.98, -0.34, 1.7 + i * 0.08, em(cil(0.11, 0.09, 0.95, M.escuro, 20), 0, 0.3, 0), em(cil(0.13, 0.15, 0.12, M.latao, 20), 0, 0.8, 0), em(aro(0.12, 0.02, M.cobre), 0, 0.2, 0, Q), em(cil(0.09, 0.09, 0.02, luz, 18), 0, 0.865, 0), curvo([[0, -0.12, 0.02], [0, -0.32, 0.12], [-l * 0.12, -0.42, 0.24]], 0.07, M.cobre)));
    void chamines;
    const bateD = [2.6, 3.5, 4.12, 4.58], bateE = [3.08, 3.84, 4.36, 4.78];
    const jabs = (l: number, hs: readonly number[]): Quadro[] => hs.flatMap((h): Quadro[] => [[h - 0.13, [l * 0.95, 1.1, -0.15], 'solta'], [h, [l * 0.08, 0.72, 1.36], 'bate'], [h + 0.1, [l * 0.8, 1, 0.4], 'solta']]);
    const pose: Pose = {
      anda: [[2, [0]]],
      saltos: [{ t: 7.1, d: 0.52, dx: -0.9, h: 0.6 }],
      D: [...CHAMA, [2, [-0.85, 0.95, 0.35]], ...jabs(-1, bateD), [5.2, [-1.15, 0.85, 0.1]], [5.95, [-1.15, 0.8, 0]], [6.08, [-1.45, 1.75, 0.1], 'bate'], [7, [-1.4, 1.7, 0.1]], [7.7, [-0.95, 0.8, 0.3]]],
      E: [[1.6, [0.85, 0.95, 0.35]], ...jabs(1, bateE), [5.2, [1.15, 0.85, 0.1]], [5.95, [1.15, 0.8, 0]], [6.08, [1.45, 1.75, 0.1], 'bate'], [7, [1.4, 1.7, 0.1]], [7.7, [0.95, 0.8, 0.3]]],
      tronco: [[2, [0, 0.12, 0.05]], ...[...bateD.map((h) => [h, 0.42] as const), ...bateE.map((h) => [h, -0.42] as const)].sort((a, b) => a[0] - b[0]).map(([h, g]): Quadro => [h, [g, 0.2, 0.08], 'bate']), [5.2, [0, 0.1, 0.16]], [5.95, [0, 0.14, 0.2]], [6.08, [0, -0.22, -0.04], 'bate'], [7, [0, -0.15, 0]], [7.7, [0, 0.04, 0]]],
    };
    let calor = 0;
    return { pose, tick: (c, dt) => {
      const f = p.feras[0]!;
      [...bateD, ...bateE].forEach((h) => { if (o.vez(h)) { calor = Math.min(1, calor + 0.14); const b = alvo(f, 0.5); p.golpe(f, 22); p.anel(b, 0.75, 0.28, false, corDaRuna2); p.tremer(0.35 + calor * 0.5); p.clarear(E.T.localToWorld(V(0, 0.4, 0.9)), 0.4 + calor * 0.6); f.casa.x += 0.035; for (const s of [1, -1]) E.fumaca(s * 0.46, 1.85, -0.34, 5); for (const q of [A, p.art.position]) for (let i = 0; i < 6; i++) p.soltar(V(q.x + acaso(-0.3, 0.3), 0.1 + acaso(0, 0.5), q.z + acaso(-0.3, 0.3)), V(0, 0.9, 0), 0.8, 0, corDaRuna); if (h === 4.78) o.levar(f, f.casa.x + 0.9, 0.15, 0.4, 0.5, 1.4); } });
      const ferve = c > 4.9 && c < 6.08 ? (c - 4.9) / 1.18 : 0;
      if (c < o.caiu && c > 1.8) { const q = 1 + calor * 0.03 + ferve * 0.06 * (0.6 + 0.4 * Math.sin(c * 40)); caldeira.scale.setScalar(q); caldeira.position.x = Math.sin(c * 70) * 0.012 * ferve; }
      if (ferve) { p.luzForte(E.T.localToWorld(V(0, 0.4, 1))); for (const s of [1, -1]) E.fumaca(s * 0.46, 1.85, -0.34, 2); }
      if (c > 2) for (const s of [1, -1]) if (Math.random() < 0.3) E.fumaca(s * 0.46, 1.85, -0.34);
      if (o.vez(6.08) || o.vez(6.5)) {
        const e = E.mundo(0, 0.05, 0); p.tremer(1.3); p.clarear(E.mundo(0, 1.2, 0.8), 1.8); p.anel(e, 3.2, 0.8); p.anel(e, 2.2, 0.6, true, corDaRuna2);
        for (let i = 0; i < 130; i++) { const a = acaso(0, 6.28), v = acaso(1.5, 4); p.soltar(E.mundo(0, 0.9, 0), V(Math.cos(a) * v, acaso(-0.3, 1.2), Math.sin(a) * v), acaso(0.5, 1), 0, i % 3 ? corDaRuna : corDaRuna2); }
        for (const s of [1, -1]) E.fumaca(s * 0.46, 1.85, -0.34, 40);
        if (p.aliado.visible) o.curar(A, 20);
        o.curar(p.art.position.clone().setY(0), 20);
        if (c < 6.3) o.vivas().forEach((q) => { if (!q.tomba) o.afastar(q, E.g.position.x, 0, 0.95, 0.6, 0); });
        calor = 0;
      }
      void dt;
    } };
  }),

  // ---------- Dente de Colosso: uma mão segura, a serra corta ----------
  ob_braco_serra: cena(-1.35, 8, { quadril: 0.95, ombro: 0.86, larg: 0.6, grossa: 1.15, esq: 0.95, semMaoE: true }, (o, E) => {
    const { p } = o, S = E.mE, r = 0.2, z0 = 0.42, reta = 1.35, ida = Math.PI * r, total = 2 * reta + 2 * ida;
    p.lugares([[0.95, 0.28], [2.7, -0.35], [1.75, 1.15], [1.85, -1.2]]);
    E.chapa(0, 0.55, -0.5, 1.74, em(cil(0.26, 0.26, 0.2, M.escuro, 26), 0, 0, 0, Q), em(engrenagem(0.36, 22, 0.07, M.latao, 0.55), 0, 0, -0.1), em(aro(0.19, 0.022, luz2), 0, 0, -0.14), ...[1, -1].map((l) => em(cil(0.05, 0.05, 0.6, M.cobre, 14), l * 0.3, 0.32, 0, 0, 0, -l * 0.3)));
    // o motor e a lâmina, no lugar da mão
    E.peca(fundir(junto(caixa(0.3, 0.36, 0.42, M.bruto, 0, 0, 0.16), caixa(0.33, 0.06, 0.45, M.latao, 0, 0.19, 0.16), em(cil(0.14, 0.14, 0.4, M.escuro, 22), 0, 0, 0.18, 0, 0, Q), em(engrenagem(0.17, 14, 0.05, M.latao, 0.5), 0.2, 0, 0.18, 0, Q), em(aro(0.1, 0.018, luz2), 0.235, 0, 0.18, 0, Q))), 0, 0, 0, 1.7, 'fora', S);
    for (const s of [1, -1]) void s;
    E.peca(fundir(junto(caixa(0.06, r * 1.7, reta, M.fosco, 0, 0, z0 + reta / 2), ...[1, -1].map((s) => caixa(0.08, 0.04, reta, M.latao, 0, s * r * 0.88, z0 + reta / 2)), em(cil(r * 0.94, r * 0.94, 0.07, M.fosco, 26), 0, 0, z0 + reta, 0, 0, Q), ...[1, -1].map((s) => caixa(0.012, 0.03, reta * 0.8, luz2, s * 0.036, 0, z0 + reta * 0.5)), ...[1, -1].flatMap((s) => [0.35, 0.95].map((z) => em(marca(0.24), s * 0.044, 0, z0 + z, 0, s * Q, 0))))), 0, 0, 0, 1.78, 'fora', S);
    const cone = new THREE.ConeGeometry(0.07, 0.16, 4), N = 26;
    const dentes = Array.from({ length: N }, (_, i) => { const q = junto(em(malha(cone, i % 4 ? M.aco : luz2), 0, 0.07, 0), caixa(0.05, 0.05, 0.11, M.cobre)); return o.peca(q, 0, 0, z0, 1.82 + (i / N) * 0.12, 'fora', S); });
    const corre = (s0: number, q: THREE.Object3D) => {
      let s = ((s0 % total) + total) % total;
      if (s < reta) { q.position.set(0, r, z0 + s); q.rotation.set(0, 0, 0); return; }
      s -= reta;
      if (s < ida) { const a = s / r; q.position.set(0, Math.cos(a) * r, z0 + reta + Math.sin(a) * r); q.rotation.set(a, 0, 0); return; }
      s -= ida;
      if (s < reta) { q.position.set(0, -r, z0 + reta - s); q.rotation.set(Math.PI, 0, 0); return; }
      s -= reta;
      const a = Math.PI + s / r; q.position.set(0, Math.cos(a) * r, z0 + Math.sin(a) * r); q.rotation.set(a, 0, 0);
    };
    const pose: Pose = {
      anda: [[2.2, [0]]],
      saltos: [{ t: 2.42, d: 0.56, dx: 0.9, h: 0.7 }],
      D: [...CHAMA, [2, [-0.95, 0.75, 0.3]], [2.7, [-0.9, 1.05, -0.1]], [2.92, [-0.9, 1.05, -0.1]], [3.06, [-0.3, 0.6, 1.25], 'bate'], [3.3, [-0.3, 0.6, 1.25]], [3.8, [-0.42, 1.85, 1.15]], [4.95, [-0.42, 1.85, 1.15]], [5.25, [-0.95, 2.1, -0.4]], [5.38, [-0.15, 1.5, 1.4], 'bate'], [5.7, [-0.2, 1.3, 1.2]], [6.1, [-1, 0.95, 0.1]], [7.7, [-0.95, 0.75, 0.3]]],
      E: [[1.6, [0.95, 0.85, 0.3]], [3.4, [0.95, 1, 0.25]], [3.95, [0.95, 1.5, 0.2]], [4.12, [0.52, 1.5, 0.45], 'bate'], [4.85, [0.36, 1.42, 0.55]], [5.1, [0.95, 1.35, 0.2]], [5.75, [0.85, 1.05, 0.75]], [6.5, [0.45, 0.95, 1.05]], [7.1, [0.6, 0.95, 0.9]], [7.7, [0.95, 0.85, 0.3]]],
      tronco: [[2, [0, 0.14, 0.05]], [2.7, [-0.4, 0.05, 0.05]], [2.92, [-0.45, 0.05, 0.06]], [3.06, [0.45, 0.42, 0.22], 'bate'], [3.3, [0.4, 0.42, 0.22]], [3.8, [0, -0.08, 0]], [4.12, [-0.12, 0, 0.02]], [4.95, [-0.2, 0, 0.02]], [5.25, [-0.6, -0.1, 0]], [5.38, [0.55, 0.2, 0.06], 'bate'], [5.85, [1.25, 0.22, 0.12]], [6.05, [1.3, 0.24, 0.14]], [6.42, [-1.05, 0.26, 0.14], 'solta'], [7, [-1.05, 0.2, 0.1]], [7.7, [0, 0.08, 0.03]]],
      dedosD: [[1.8, [0.9]], [2.7, [0.05]], [3.06, [0.1]], [3.2, [0.72]], [5.36, [0.72]], [5.42, [0]], [6, [0.85]]],
    };
    let s = 0;
    const presa = p.feras[0]!, feridas = new Set<Fera>();
    return { pose, o: (c) => ({ rolaE: Q * (o.k(3.4, 3.9) - o.k(5, 5.5)) * 0.4 }), tick: (c, dt) => {
      if (c > 2 && c < o.caiu) { s += dt * (2 + 9 * o.k(3.3, 3.9)); dentes.forEach((q, i) => corre((i / N) * total + s, q)); }
      const mao = E.mundo(E.punhoD.x, E.punhoD.y, E.punhoD.z), lamina = (z: number) => S.localToWorld(V(0, acaso(-r, r), z));
      if (o.vez(3.08)) { p.golpe(presa, 24); p.tremer(0.7); p.anel(mao, 0.6, 0.3, false); }
      if (c > 3.1 && c < 5.38) { const k = suave((c - 3.1) / 0.25); presa.casa.x += (mao.x + 0.12 - presa.casa.x) * k; presa.casa.z += (mao.z - presa.casa.z) * k; presa.alto = Math.max(0, mao.y - 0.72) * k; presa.tomba = 0.25 * Math.sin(c * 9) * k; }
      if (c > 4.12 && c < 4.95) {
        presa.susto = 0.6 + 0.4 * Math.random(); p.tremer(0.45);
        const q = V(presa.casa.x, presa.alto + 0.5, presa.casa.z);
        for (let i = 0; i < 12; i++) p.soltar(q.clone().add(V(acaso(-0.15, 0.15), acaso(-0.1, 0.1), acaso(-0.15, 0.15))), V(acaso(-3, 1.5), acaso(0, 4.5), acaso(-2, 3)), 0.55, 8, i % 3 ? BRASA : corDaRuna2);
        if (o.entre(4.12, 4.95, 0.2) >= 0) p.clarear(q, 0.8);
      }
      if (c > 2 && c < o.caiu) p.soltar(lamina(acaso(z0, z0 + reta)), V(acaso(-0.6, 0.6), acaso(0, 0.9), acaso(-0.6, 0.6)), 0.3, 2, corDaRuna2);
      if (o.vez(5.38)) { const f1 = p.feras[1]!; o.levar(presa, f1.casa.x - 0.35, f1.casa.z, 0.3, 1.1, 2.6); p.em(0.3, () => { const b = alvo(f1); p.clarear(b, 1.3); p.tremer(1); p.estouro(b, 40, 3.8); p.anel(b.clone().setY(0.05), 1.3, 0.45); o.afastar(f1, 0, 0, 0.8, 0.6, 1.4); o.levar(presa, presa.casa.x + 0.15, presa.casa.z - 0.5, 0.3, 0.3, 1.5); }); }
      if (c > 6.05 && c < 6.45) {
        const y = E.T.rotation.y - 0.3, X = E.g.position;
        for (let i = 0; i < 14; i++) { const q = lamina(acaso(z0, z0 + reta)); p.soltar(q, V(Math.sin(y) * -3 + acaso(-0.4, 0.4), acaso(-0.2, 0.5), acaso(0.5, 3)), 0.32, 1, i % 2 ? corDaRuna : corDaRuna2); }
        for (const f of p.feras.slice(2, 4)) { const d = f.casa.clone().sub(X), a = Math.atan2(-d.z, d.x); if (!feridas.has(f) && a > y - 0.15) { feridas.add(f); p.tremer(0.9); p.clarear(alvo(f), 0.8); p.estouro(alvo(f), 30, 3.6); o.afastar(f, X.x, 0, 0.7, 0.7, 1.4); } }
      }
    } };
  }),

  // ---------- Miragem de Ferro: três corpos, um soco ----------
  ob_braco_lente: cena(-1.35, 8.4, { quadril: 1.2, ombro: 0.84, larg: 0.46, grossa: 0.78, esq: 0.86 }, (o, E) => {
    const { p } = o, m = E.m, LADO = 1.6;
    p.lugares([[1.05, LADO], [1.05, 0], [1.05, -LADO], [2.4, 0.5]]);
    E.chapa(0, 1.3, 0.2, 1.8, em(engrenagem(0.27, 22, 0.05, M.latao, 0.78), 0, 0, -0.03), em(aro(0.2, 0.03, M.aco), 0, 0, 0.02), em(aro(0.165, 0.014, luz2), 0, 0, 0.04), caixa(0.05, 0.3, 0.05, M.latao, 0, -0.24, -0.06));
    const jL = o.grupo(0, 0, 0, E.g), vidro = aroDaLente(0.5);
    segunda(vidro);
    const lupa = E.peca(junto(vidro, em(cil(0.04, 0.05, 0.4, M.latao, 14), 0.42, -0.32, -0.04, 0, 0, 0.9), em(engrenagem(0.62, 30, 0.05, M.aco, 0.87), 0, 0, -0.05)), 0, 0, 0, 1.7, 'fora', jL);
    const copias = [1, -1].map((l) => { const x = new Exo(o, E.x0, 0, m, true); x.virarLuz(); x.g.visible = false; return { x, l }; });
    // o punho de luz do final: o mesmo braço, visto do outro lado da lente
    const grande = fazerBraco(2.9, -1), G = o.grupo();
    for (const [q, z] of [[grande.ante, -grande.L2], [grande.mao, 0]] as const) { q.position.z = z; G.add(q); }
    grande.dedos(1);
    G.traverse((x) => { const q = x as THREE.Mesh; if (!q.isMesh) return; if ((q.material as THREE.Material).transparent) q.visible = false; else q.material = solida; q.castShadow = q.receiveShadow = false; });
    semMiolo(G);
    G.rotation.set(0, Q, 0); G.visible = false;
    const pose: Pose = {
      anda: [[2.7, [0]], [3.4, [0.9]]],
      saltos: [{ t: 5.02, d: 0.6, dx: 0.9, h: 0.8 }],
      D: [...CHAMA, [2, [-0.75, 0.95, 0.3]], [2.9, [-0.8, 1, 0.2]], [3.35, [-0.85, 1.45, -0.55], 'solta'], [3.47, [-0.12, 0.78, 1.45], 'bate'], [3.65, [-0.12, 0.78, 1.45]], [4.25, [-0.7, 0.55, -0.1]], [4.42, [-0.7, 0.5, -0.15]], [4.56, [-0.12, 2.3, 1.05], 'bate'], [4.85, [-0.14, 2.35, 1]], [5.4, [-0.75, 1, 0.3]], [6.2, [-0.8, 1.35, -0.6], 'solta'], [6.55, [-0.8, 1.35, -0.7]], [6.68, [-0.16, 1.1, 1.42], 'bate'], [7.25, [-0.16, 1.1, 1.42]], [7.8, [-0.75, 0.95, 0.3]]],
      E: [[1.6, [0.7, 1.15, 0.4]], [3.35, [0.7, 1.2, 0.5]], [3.47, [0.8, 1.2, 0], 'bate'], [5.5, [0.7, 1.2, 0.4]], [6.1, [0.35, 1.1, 0.85]], [7.25, [0.35, 1.1, 0.85]], [7.8, [0.7, 1.15, 0.4]]],
      tronco: [[2.9, [0, 0.05, 0]], [3.35, [-0.6, -0.05, 0.05], 'solta'], [3.47, [0.5, 0.42, 0.3], 'bate'], [3.65, [0.5, 0.42, 0.3]], [4.25, [-0.4, 0.3, 0.3]], [4.42, [-0.45, 0.32, 0.34]], [4.56, [0.4, -0.2, 0], 'bate'], [4.85, [0.35, -0.2, 0]], [5.4, [0, 0.05, 0]], [6.2, [-0.55, 0, 0.08], 'solta'], [6.55, [-0.62, 0, 0.1]], [6.68, [0.4, 0.2, 0.15], 'bate'], [7.25, [0.36, 0.18, 0.12]], [7.8, [0, 0, 0]]],
    };
    return { pose, tick: (c, dt) => {
      if (c < o.caiu) { jL.position.copy(E.punhoE).add(V(-0.5, 0.05, 0.2)); jL.rotation.set(0, 0, 0); if (c > 2.2) (lupa.children[2] as THREE.Object3D).rotation.z = c * (0.6 + 6 * o.k(6, 6.6)); }
      const abre = o.k(2.2, 2.75) - o.k(5.75, 6.2);
      for (const q of copias) {
        q.x.g.visible = abre > 0.02;
        if (!q.x.g.visible) continue;
        q.x.passo(c - 0.05, dt, pose, { dz: q.l * LADO * abre });
        for (let i = 0; i < 2; i++) p.soltar(q.x.mundo(acaso(-0.5, 0.5), acaso(0.2, 2.1), acaso(-0.3, 0.3)), V(0, 0.4, 0), 0.5, 0, corDaRuna2);
      }
      if (o.vez(2.2) || o.vez(6.2)) { const b = E.mundo(0, 1.4, 0.3); p.clarear(b, 1.4); p.estouro(b, 40, 3, false); p.anel(b, 1.5, 0.4, false, corDaRuna2); }
      const trio = p.feras.slice(0, 3);
      if (o.vez(3.47)) { p.tremer(1); trio.forEach((f, i) => { const b = alvo(f, 0.6), eu = i === 1; p.golpe(f, 30); p.anel(b, eu ? 0.95 : 0.7, 0.3, false, eu ? corDaRuna : corDaRuna2); if (eu) p.clarear(b, 1); f.casa.x += 0.12; }); }
      if (o.vez(4.52)) { p.tremer(1.1); trio.forEach((f, i) => { const b = alvo(f, 0.7); p.golpe(f, 30); p.estouro(b, 24, 3.4, false); for (let j = 0; j < 14; j++) p.soltar(b.clone().add(V(acaso(-0.2, 0.2), 0, acaso(-0.2, 0.2))), V(0, acaso(1.5, 4.5), 0), 0.5, 0, i === 1 ? corDaRuna : corDaRuna2); o.levar(f, 2.35 + i * 0.32, [0.45, 0, -0.45][i]!, 0.95, 1.5, 0); }); }
      const solta = saida((c - 6.68) / 0.34), some = 1 - o.k(7.15, 7.45);
      G.visible = c > 6.68 && some > 0.01;
      if (G.visible) { const b = E.mundo(-0.1, 1.05, 1.5); G.position.set(b.x + 0.4 + 2.1 * solta, 1.05 - 0.15 * solta, b.z * (1 - solta)); G.scale.setScalar((0.3 + 0.7 * solta) * some); for (let i = 0; i < 6; i++) p.soltar(G.position.clone().add(V(acaso(-1.6, 0.6), acaso(-0.6, 0.6), acaso(-0.6, 0.6))), V(acaso(-1, 2), acaso(-0.3, 0.6), acaso(-0.5, 0.5)), 0.4, 0, i % 2 ? corDaRuna : corDaRuna2); p.luzForte(G.position); }
      if (o.vez(6.68)) { const b = E.mundo(-0.12, 1.1, 1.3); p.clarear(b, 2.6); p.tremer(1.8); p.estouro(b, 60, 5, false); for (let i = 0; i < 3; i++) p.em(i * 0.07, () => p.anel(b.clone().add(V(0.3 + i * 0.8, 0, 0)), 0.9 + i * 0.35, 0.4, false, i % 2 ? corDaRuna2 : corDaRuna)); }
      if (o.vez(6.86)) p.feras.forEach((f, i) => { o.afastar(f, 0.8, f.casa.z * 0.4, 1.1, 0.8, i % 2 ? 1.4 : 0); });
    } };
  }),
};

// ---------- os três saltos ----------
const PUNHO: Medidas = { quadril: 0.95, ombro: 0.86, larg: 0.6, grossa: 1.1, esq: 0.88, segunda: true };
interface Pulo { x0: number; foco: number; s: Salto; feras: [number, number][]; D: readonly Quadro[]; E: readonly Quadro[]; tronco: readonly Quadro[] }
const PARADO: readonly number[] = [-0.95, 0.75, 0.3], OUTRO: readonly number[] = [0.85, 0.8, 0.3];
/** Uma cena de salto: a máquina já está de pé, salta uma vez e respira. */
const pular = (q: Pulo): Cena => cena(q.x0, 8.6, PUNHO, (o, E) => {
  const { p } = o;
  p.lugares(q.feras);
  cerco(E);
  return { pose: { anda: [[0, [0]]], saltos: [q.s], D: q.D, E: q.E, tronco: q.tronco }, tick: () => {
    // o rastro de quem está no ar
    const no = o.c > q.s.t && o.c < q.s.t + q.s.d;
    if (no) for (const l of [1, -1]) p.soltar(E.mundo(l * 0.25, 0.25, -0.1), V(-q.s.dx * 0.25, -0.8, acaso(-0.3, 0.3)), 0.5, 0, l > 0 ? corDaRuna : corDaRuna2);
  } };
}, [-1.5, 0.95], false, 5.9, q.foco);
export const SALTOS: Readonly<Record<string, Cena>> = {
  salto_frente: pular({ x0: -2.2, foco: 0.35, s: { t: 3, d: 0.72, dx: 3.9, h: 1.55 }, feras: [[-0.55, -0.35], [0.05, 0.4], [3.4, -0.7], [3.3, 0.8]],
    D: [[2.6, PARADO], [2.95, [-0.8, 0.5, -0.5]], [3.3, [-0.75, 1.9, 0.5], 'solta'], [3.6, [-0.7, 1.7, 0.6]], [3.78, [-0.6, 0.45, 0.9], 'bate'], [4.3, PARADO]], E: [[2.6, OUTRO], [2.95, [0.8, 0.5, -0.4]], [3.3, [0.8, 1.7, 0.4], 'solta'], [3.78, [0.8, 0.6, 0.6]], [4.3, OUTRO]],
    tronco: [[2.6, [0, 0, 0]], [2.95, [0, 0.28, 0.14]], [3.3, [0, 0.16, 0]], [3.72, [0, 0.1, 0]], [3.85, [0, 0.4, 0.18]], [4.4, [0, 0, 0]]] }),
  salto_tras: pular({ x0: 1.1, foco: 0.35, s: { t: 3, d: 0.66, dx: -3.1, h: 1.05 }, feras: [[2.2, -0.35], [2.35, 0.55], [3.1, 0.05]],
    D: [[2.6, PARADO], [2.95, [-0.75, 0.6, 0.5]], [3.25, [-0.8, 1.2, 0.9], 'solta'], [3.68, [-0.9, 0.7, 0.4]], [4.3, PARADO]], E: [[2.6, OUTRO], [2.95, [0.8, 0.6, 0.5]], [3.25, [0.85, 1.25, 0.8], 'solta'], [3.68, [0.9, 0.7, 0.4]], [4.3, OUTRO]],
    tronco: [[2.6, [0, 0, 0]], [2.95, [0, 0.16, 0.14]], [3.25, [0, -0.22, 0]], [3.66, [0, 0.05, 0]], [3.8, [0, 0.26, 0.14]], [4.4, [0, 0, 0]]] }),
  salto_parado: pular({ x0: 0.35, foco: 0.35, s: { t: 3, d: 0.74, dx: 0, h: 1.35, empurra: true }, feras: [[1.35, -0.55], [1.3, 0.75], [-0.5, 1.1], [-0.75, -0.75], [0.55, -1.35]],
    D: [[2.6, PARADO], [2.95, [-0.8, 0.45, 0]], [3.3, [-0.6, 2.4, 0.1], 'solta'], [3.55, [-0.6, 2.45, 0]], [3.75, [-0.5, 0.3, 0.75], 'bate'], [4.15, [-0.5, 0.3, 0.75]], [4.7, PARADO]], E: [[2.6, OUTRO], [2.95, [0.8, 0.45, 0]], [3.3, [0.6, 2.3, 0.1], 'solta'], [3.55, [0.6, 2.35, 0]], [3.75, [0.5, 0.3, 0.75], 'bate'], [4.15, [0.5, 0.3, 0.75]], [4.7, OUTRO]],
    tronco: [[2.6, [0, 0, 0]], [2.95, [0, 0.26, 0.18]], [3.3, [0, -0.16, 0]], [3.55, [0, -0.2, 0]], [3.75, [0, 0.6, 0.3], 'bate'], [4.15, [0, 0.6, 0.3]], [4.7, [0, 0, 0]]] }),
};
