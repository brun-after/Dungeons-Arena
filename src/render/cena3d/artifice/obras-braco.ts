// As seis máquinas do Braço (marco 63, 23/12/2026, D-239): em cada uma o par decide que corpo o braço tem.

import * as THREE from 'three';
import { emDois, Exo, SOCO, type Gesto } from './exo';
import { batendo, faixa, golpe, monte, type ModeloDeMaquina } from './maquina';
import { aro, aroDaLente, bola, caixa, cil, cone, curvo, em, engrenagem, fio, forquilha, gravada, junto, luz, luz2, M, malha, parede, pedra, placa, Q, raioDeLuz, runaNa, segunda, solida, TAU, tubo, V, facho, facho2, coneDeLuz } from './materiais';
import { fazerBraco, type Quadro } from './braco';

const D0 = [-0.95, 0.75, 0.3] as const, E0 = [0.85, 0.8, 0.3] as const, T0 = [0, 0, 0] as const;
/** O punho erguido que desce no chão. */
const MARTELO: Gesto = {
  D: [[0, D0], [0.32, [-0.55, 2.5, 0.1], 'solta'], [0.42, [-0.55, 2.6, 0]], [0.5, [-0.35, 0.3, 1.3], 'bate'], [0.75, [-0.35, 0.3, 1.3]], [1, D0]],
  E: [[0, E0], [0.42, [0.8, 1.2, 0.5]], [1, E0]],
  T: [[0, T0], [0.32, [-0.15, -0.2, 0], 'solta'], [0.42, [-0.15, -0.26, 0]], [0.5, [0.2, 0.62, 0.3], 'bate'], [0.75, [0.2, 0.6, 0.3]], [1, T0]],
};

/** Punho de Cerco: dois canhões nos ombros e um punho que voa. */
export function punhoDeCerco(): ModeloDeMaquina {
  const E = new Exo({ quadril: 0.95, ombro: 0.86, larg: 0.6, grossa: 1.1, esq: 0.88, segunda: true, selo: [0, 2.75, 0, 0.62] });
  const canos = [1, -1].map((l, i) => { const g = E.parte(l * 0.44, 1.13, -0.02, 1.72 + i * 0.08, E.T, tubo([[0.06, -0.42], [0.14, -0.38], [0.155, -0.06], [0.11, 0], [0.11, 0.46], [0.15, 0.5], [0.16, 0.62], [0.115, 0.62], [0.08, 0.4]], M.escuro), em(aro(0.158, 0.02, M.latao), 0, 0, 0.58), em(engrenagem(0.19, 14, 0.05, M.latao, 0.7), 0, 0, -0.2), em(cil(0.055, 0.055, 0.9, luz, 8), 0, 0, 0.08, Q), caixa(0.16, 0.14, 0.24, M.bruto, 0, -0.15, -0.1), caixa(0.02, 0.05, 0.26, luz, l * 0.15, 0, -0.2)); return g; });
  E.chapa(1.78, em(cil(0.24, 0.24, 0.46, M.bruto, 14), 0, 0.5, -0.48, 0, 0, Q), ...[-0.16, 0, 0.16].map((x) => em(aro(0.245, 0.02, M.latao), x, 0.5, -0.48, 0, Q)), ...[1, -1].map((s) => em(aro(0.12, 0.02, luz), s * 0.24, 0.5, -0.48, 0, Q)));
  const laco = E.brilho(raioDeLuz(facho2)), TIROS: Gesto = { D: [[0, D0], [0.4, [-0.95, 0.9, 0.2]], [1, D0]], E: [[0, E0], [0.4, [0.85, 0.95, 0.25]], [1, E0]], T: [[0, T0], [0.4, [0, 0.14, 0.1]], [0.5, [0, 0.02, 0.12], 'bate'], [0.9, [0, 0.08, 0.08]], [1, T0]] };
  const VOA: Gesto = { D: [[0, D0], [0.36, [-0.85, 1.55, -0.55], 'solta'], [0.44, [-0.85, 1.55, -0.6]], [0.5, [-0.42, 1.25, 1.35], 'bate'], [0.86, [-0.42, 1.25, 1.3]], [1, D0]], E: SOCO.E, T: [[0, T0], [0.36, [-0.55, -0.05, 0.05], 'solta'], [0.44, [-0.6, -0.08, 0.08]], [0.5, [0.45, 0.22, 0.12], 'bate'], [0.86, [0.4, 0.18, 0.1]], [1, T0]] };
  return E.lutar(V(0.44, 2.1, 0.7), [SOCO, TIROS, VOA], (p) => {
    const k = golpe(p, 1);
    canos.forEach((g, i) => { const tiro = k >= 0.5 && k < 1 ? Math.max(0, 1 - (((k - 0.5) * 2 * 3 + i * 0.5) % 1) * 2.4) : 0; g.position.z = -0.02 - tiro * 0.2; });
    // O punho sai do pulso preso por um laço de luz e volta.
    const v = golpe(p, 2), fora = v < 1 ? monte(v, 0.5, 0.62, 0.72, 0.86) * Math.max(1, p.longe - 1.2) : 0;
    laco.visible = fora > 0.05;
    if (laco.visible) { laco.position.set(-0.42, 1.25, 1.2); laco.rotation.set(0, 0, 0); laco.scale.set(0.12, 0.12, fora + 0.3); }
    return { fora };
  });
}

/** Muralha Viva: o escudo de torre e a parede que sobe do chão. */
export function muralhaViva(): ModeloDeMaquina {
  const E = new Exo({ quadril: 0.86, ombro: 0.84, larg: 0.72, grossa: 1.4, esq: 1, segunda: true, selo: [0, 2.6, 0, 0.62] });
  for (const l of [1, -1]) for (let i = 0; i < 2; i++) E.parte(l * (0.98 + i * 0.05), 1.06 - i * 0.24, 0, 1.7 + i * 0.08, E.T, em(placa(0.56 - i * 0.1, 0.8 - i * 0.16, 0.08), 0, 0, 0, -0.55 - i * 0.25, l * Q, 0));
  E.chapa(1.82, caixa(0.44, 0.16, 0.08, M.bruto, 0, 1.24, 0.14), caixa(0.5, 0.05, 0.1, M.latao, 0, 1.32, 0.14), caixa(0.3, 0.025, 0.09, luz, 0, 1.22, 0.15));
  const S = E.grupo(0, 0, 0);
  E.parte(0, 0, 0, 1.68, S, em(parede(1.2, 1.75, 0.14), 0, -0.86, 0), ...[-0.45, 0, 0.45].map((x) => em(cone(0.07, 0.2, M.latao, 4), x, 1, 0)), caixa(0.3, 0.1, 0.16, M.escuro, 0, 0, -0.14));
  const E1 = [0.4, 1, 0.8] as const, D1 = [-1.12, 0.62, 0.2] as const;
  const soco: Gesto = { D: [[0, D1], ...SOCO.D.slice(1, -1), [1, D1]], E: [[0, E1], [0.5, [0.6, 1, 0.55]], [1, E1]], T: SOCO.T };
  const investe: Gesto = { D: [[0, D1], [1, D1]], E: [[0, E1], [0.4, [0.45, 1.02, 0.45]], [0.5, [0.12, 1.02, 1.3], 'bate'], [0.75, [0.12, 1.02, 1.2]], [1, E1]], T: [[0, T0], [0.4, [0.35, -0.02, 0.1]], [0.5, [-0.35, 0.3, 0.12], 'bate'], [0.75, [-0.3, 0.2, 0.08]], [1, T0]] };
  const ergue: Gesto = { ...MARTELO, D: [[0, D1], ...MARTELO.D.slice(1, -1), [1, D1]], E: [[0, E1], [0.4, [0.55, 1, 0.7]], [1, E1]] };
  return E.lutar(V(0, 1.2, 1.3), [soco, investe, ergue], (p) => { S.position.copy(E.punhoE).add(V(-0.06, 0.02, 0.22)); S.rotation.set(E.T.rotation.x * 0.25, E.T.rotation.y * 0.35 + Math.min(1, p.ar) * 0.2, 0); });
}

/** Mãos de Trovão: a palma que cala e as bobinas que descarregam. */
export function maosDeTrovao(): ModeloDeMaquina {
  const E = new Exo({ quadril: 1, ombro: 0.9, larg: 0.62, grossa: 1.05, esq: 1.2, segunda: true, selo: [0, 2.95, 0, 0.62] });
  for (const l of [1, -1]) {
    const g = E.parte(l * 0.42, 1, -0.36, 1.72 + (l > 0 ? 0.08 : 0), E.T, ...[0, 1, 2, 3, 4].map((i) => em(aro(0.17 - i * 0.016, 0.026, i % 2 ? M.latao : M.cobre), 0, i * 0.115, 0, Q)), em(cil(0.05, 0.035, 0.62, luz, 8), 0, 0.26, 0), em(cil(0.17, 0.12, 0.14, M.escuro, 12), 0, -0.09, 0), em(forquilha(1.1), 0, 0.52, 0));
    g.rotation.set(-0.22, 0, -l * 0.42);
  }
  const arco = E.brilho(curvo([[-0.92, 1.86, -0.6], [-0.4, 2.02, -0.6], [0.3, 1.94, -0.6], [0.92, 1.86, -0.6]], 0.016, fio, 12), E.T);
  const palma: Quadro[] = [[0, [-1, 0.75, 0.3]], [0.34, [-1.5, 1.85, 0.05], 'solta'], [0.42, [-1.55, 1.9, -0.05]], [0.5, [-0.17, 1.28, 1.25], 'bate'], [0.75, [-0.17, 1.28, 1.25]], [1, [-1, 0.75, 0.3]]];
  const chao: Quadro[] = [[0, [-1, 0.75, 0.3]], [0.32, [-0.55, 2.5, 0.1]], [0.42, [-0.55, 2.66, 0]], [0.5, [-0.46, 0.3, 1.25], 'bate'], [0.88, [-0.46, 0.3, 1.25]], [1, [-1, 0.75, 0.3]]];
  const abre: Quadro[] = [[0, [0.9]], [0.25, [0.05]], [0.75, [0.05]], [1, [0.9]]];
  return E.lutar(V(0, 1.3, 1.4), [
    { ...SOCO, D: [[0, [-1, 0.75, 0.3]], ...SOCO.D.slice(1, -1), [1, [-1, 0.75, 0.3]]], E: [[0, [1, 0.75, 0.3]], ...SOCO.E.slice(1, -1), [1, [1, 0.75, 0.3]]] },
    { D: palma, E: emDois(palma), T: [[0, T0], [0.34, [0, -0.2, 0], 'solta'], [0.42, [0, -0.24, 0]], [0.5, [0, 0.24, 0.12], 'bate'], [0.75, [0, 0.2, 0.1]], [1, T0]], dD: abre, dE: abre },
    { D: chao, E: emDois(chao), T: [[0, T0], [0.32, [0, -0.2, 0.05]], [0.42, [0, -0.26, 0]], [0.5, [0, 0.66, 0.3], 'bate'], [0.88, [0, 0.62, 0.3]], [1, T0]] },
  ], (p) => { arco.visible = Math.sin(p.t * 21) > (batendo(p, 2) ? -0.8 : 0.35); arco.rotation.z = Math.sin(p.t * 47) * 0.03; });
}

/** Coração de Caldeira: quanto mais soca, mais cura. */
export function coracaoDeCaldeira(): ModeloDeMaquina {
  const E = new Exo({ quadril: 0.8, ombro: 0.92, larg: 0.72, grossa: 1.3, esq: 0.98, segunda: true, semCostelas: true, lugar: [0, 0.16, -0.3], coracao: [0, 0.4, 0.62], selo: [0, 2.7, 0, 0.62] });
  const bojo = bola(0.54, M.bruto);
  bojo.scale.x = 1.12;
  const caldeira = E.parte(0, 0.4, 0.12, 1.24, E.T, bojo, em(aro(0.545, 0.034, M.latao), 0, 0, 0, Q), ...[0.55, -0.55].map((a) => { const q = em(aro(0.55, 0.026, M.latao), 0, 0, 0, 0, a); q.scale.x = 1.04; return q; }), em(aro(0.235, 0.05, M.latao), 0, 0, 0.5), em(cil(0.21, 0.21, 0.04, luz, 16), 0, 0, 0.5, Q), ...[-0.1, 0, 0.1].map((x) => caixa(0.022, 0.42, 0.03, M.escuro, x, 0, 0.545)), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return pedra(0.03, M.cobre, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.46); }), em(cil(0.3, 0.36, 0.1, M.latao, 16), 0, 0.5, -0.02));
  for (const [i, l] of [1, -1].entries()) E.parte(l * 0.46, 0.98, -0.34, 1.7 + i * 0.08, E.T, em(cil(0.11, 0.09, 0.95, M.escuro, 10), 0, 0.3, 0), em(cil(0.13, 0.15, 0.12, M.latao, 10), 0, 0.8, 0), em(aro(0.12, 0.02, M.cobre), 0, 0.2, 0, Q), em(cil(0.09, 0.09, 0.02, luz, 10), 0, 0.865, 0), curvo([[0, -0.12, 0.02], [0, -0.32, 0.12], [-l * 0.12, -0.42, 0.24]], 0.07, M.cobre, 6));
  const vapor = [1, -1].map((l) => E.brilho(em(coneDeLuz(0.22, 0.9, facho), l * 0.46, 1.86, -0.34, -Q), E.T));
  const D1 = [-0.85, 0.95, 0.35] as const, E1 = [0.85, 0.95, 0.35] as const;
  // Oito socos alternados, cada vez mais rápidos.
  const horas = Array.from({ length: 8 }, (_, i) => 0.42 + 0.5 * (1 - 0.88 ** i) / (1 - 0.88 ** 7));
  const jabs = (l: number, resto: number): Quadro[] => [[0, l < 0 ? D1 : E1], ...horas.filter((_, i) => i % 2 === resto).flatMap((h): Quadro[] => [[h - 0.05, [l * 0.95, 1.1, -0.15], 'solta'], [h, [l * 0.08, 0.72, 1.36], 'bate'], [h + 0.025, [l * 0.8, 1, 0.4], 'solta']]), [1, l < 0 ? D1 : E1]];
  const abre = (l: number): Quadro[] => [[0, l < 0 ? D1 : E1], [0.42, [l * 1.15, 0.8, 0]], [0.5, [l * 1.45, 1.75, 0.1], 'bate'], [0.8, [l * 1.4, 1.7, 0.1]], [1, l < 0 ? D1 : E1]];
  return E.lutar(V(0, 1.2, 0.8), [
    { ...SOCO, D: [[0, D1], ...SOCO.D.slice(1, -1), [1, D1]], E: [[0, E1], ...SOCO.E.slice(1, -1), [1, E1]] },
    { D: abre(-1), E: abre(1), T: [[0, T0], [0.42, [0, 0.14, 0.2]], [0.5, [0, -0.22, -0.04], 'bate'], [0.8, [0, -0.15, 0]], [1, T0]] },
    { D: jabs(-1, 0), E: jabs(1, 1), T: [[0, T0], ...horas.map((h, i): Quadro => [h, [i % 2 ? -0.42 : 0.42, 0.2, 0.08], 'bate']), [1, T0]] },
  ], (p) => {
    const k = golpe(p, 1), ferve = k < 0.5 ? faixa(k, 0, 0.45) : 0, solta = batendo(p, 1) ? 1 - faixa(p.k, 0.8, 1) : 0;
    caldeira.scale.setScalar(1 + ferve * 0.06 * (0.6 + 0.4 * Math.sin(p.t * 40)) + 0.012 * Math.sin(p.t * 5));
    caldeira.position.x = Math.sin(p.t * 70) * 0.012 * ferve;
    vapor.forEach((g, i) => { const f = 0.35 + 0.15 * Math.sin(p.t * 9 + i * 2) + solta * 1.6 + (batendo(p, 2) ? 0.7 : 0); g.scale.set(0.6 + f * 0.4, 0.6 + f * 0.4, f); });
  });
}

/** Dente de Colosso: uma mão segura, a serra corta. */
export function denteDeColosso(): ModeloDeMaquina {
  const E = new Exo({ quadril: 0.95, ombro: 0.86, larg: 0.6, grossa: 1.15, esq: 0.95, semMaoE: true, selo: [0, 2.75, 0, 0.62] }), S = E.mE, r = 0.2, z0 = 0.42, reta = 1.35, ida = Math.PI * r, total = 2 * reta + 2 * ida;
  E.chapa(1.74, em(cil(0.26, 0.26, 0.2, M.escuro, 14), 0, 0.55, -0.5, Q), em(engrenagem(0.36, 18, 0.07, M.latao, 0.55), 0, 0.55, -0.6), em(aro(0.19, 0.026, luz2), 0, 0.55, -0.64), ...[1, -1].map((l) => em(cil(0.05, 0.05, 0.6, M.cobre, 8), l * 0.3, 0.87, -0.5, 0, 0, -l * 0.3)));
  // o motor e a lâmina, no lugar da mão
  E.parte(0, 0, 0, 1.7, S, caixa(0.3, 0.36, 0.42, M.bruto, 0, 0, 0.16), caixa(0.33, 0.06, 0.45, M.latao, 0, 0.19, 0.16), em(cil(0.14, 0.14, 0.4, M.escuro, 12), 0, 0, 0.18, 0, 0, Q), em(engrenagem(0.17, 12, 0.05, M.latao, 0.5), 0.2, 0, 0.18, 0, Q), em(aro(0.1, 0.022, luz2), 0.235, 0, 0.18, 0, Q));
  E.parte(0, 0, 0, 1.78, S, caixa(0.06, r * 1.7, reta, M.fosco, 0, 0, z0 + reta / 2), ...[1, -1].map((s) => caixa(0.08, 0.04, reta, M.latao, 0, s * r * 0.88, z0 + reta / 2)), em(cil(r * 0.94, r * 0.94, 0.07, M.fosco, 14), 0, 0, z0 + reta, 0, 0, Q), ...[1, -1].map((s) => caixa(0.014, 0.035, reta * 0.8, luz2, s * 0.036, 0, z0 + reta * 0.5)), ...[1, -1].flatMap((s) => [0.35, 0.95].map((z) => em(runaNa(0.24), s * 0.046, 0, z0 + z, 0, s * Q, 0))));
  const N = 20, dentes = Array.from({ length: N }, (_, i) => E.parte(0, 0, z0, 1.82 + (i / N) * 0.12, S, em(cone(0.08, 0.17, i % 4 ? M.aco : luz2, 4), 0, 0.07, 0), caixa(0.05, 0.05, 0.12, M.cobre)));
  const corre = (s0: number, q: THREE.Object3D): void => {
    let s = ((s0 % total) + total) % total;
    if (s < reta) { q.position.set(0, r, z0 + s); q.rotation.set(0, 0, 0); return; }
    s -= reta;
    if (s < ida) { const a = s / r; q.position.set(0, Math.cos(a) * r, z0 + reta + Math.sin(a) * r); q.rotation.set(a, 0, 0); return; }
    s -= ida;
    if (s < reta) { q.position.set(0, -r, z0 + reta - s); q.rotation.set(Math.PI, 0, 0); return; }
    const a = Math.PI + (s - reta) / r;
    q.position.set(0, Math.cos(a) * r, z0 + Math.sin(a) * r);
    q.rotation.set(a, 0, 0);
  };
  const E1 = [0.95, 0.85, 0.3] as const;
  return E.lutar(V(0.6, 1.1, 1.6), [
    { D: [[0, D0], [0.4, [-1, 0.9, 0]], [1, D0]], E: [[0, E1], [0.36, [0.95, 1.7, -0.1], 'solta'], [0.5, [0.4, 0.9, 0.95], 'bate'], [0.66, [0.35, 0.8, 0.95]], [1, E1]], T: [[0, T0], [0.36, [0.4, -0.05, 0.02], 'solta'], [0.5, [-0.4, 0.2, 0.1], 'bate'], [0.66, [-0.4, 0.2, 0.1]], [1, T0]] },
    { D: [[0, D0], [0.36, [-0.9, 1.05, -0.1]], [0.5, [-0.3, 0.6, 1.25], 'bate'], [0.58, [-0.42, 1.6, 1.15]], [0.76, [-0.42, 1.75, 1.15]], [0.82, [-0.95, 2.1, -0.4]], [0.88, [-0.15, 1.5, 1.4], 'bate'], [1, D0]], E: [[0, E1], [0.5, [0.95, 1, 0.25]], [0.6, [0.52, 1.5, 0.45], 'bate'], [0.76, [0.36, 1.42, 0.55]], [0.84, [0.95, 1.35, 0.2]], [1, E1]], T: [[0, T0], [0.36, [-0.45, 0.05, 0.06]], [0.5, [0.45, 0.42, 0.22], 'bate'], [0.6, [-0.12, 0, 0.02]], [0.76, [-0.2, 0, 0.02]], [0.82, [-0.6, -0.1, 0]], [0.88, [0.55, 0.2, 0.06], 'bate'], [1, T0]], dD: [[0, [0.9]], [0.3, [0.05]], [0.5, [0.1]], [0.56, [0.72]], [0.87, [0.72]], [0.89, [0]], [1, [0.85]]] },
    { D: [[0, D0], [0.5, [-1, 0.95, 0.1]], [1, D0]], E: [[0, E1], [0.4, [0.85, 1.05, 0.75]], [0.5, [0.45, 0.95, 1.05]], [0.8, [0.6, 0.95, 0.9]], [1, E1]], T: [[0, T0], [0.36, [1.25, 0.22, 0.12]], [0.42, [1.3, 0.24, 0.14]], [0.56, [-1.05, 0.26, 0.14], 'solta'], [0.8, [-1.05, 0.2, 0.1]], [1, T0]] },
  ], (p) => { const s = p.t * 2.4 + (p.k < 1 ? p.k * 9 : 0); dentes.forEach((q, i) => { corre((i / N) * total + s, q); }); const g = golpe(p, 1); return { rolaE: Q * 0.4 * monte(g < 1 ? g : 0, 0.42, 0.56, 0.78, 0.9) }; });
}

/** Miragem de Ferro: três corpos, um soco. */
export function miragemDeFerro(): ModeloDeMaquina {
  const E = new Exo({ quadril: 1.2, ombro: 0.84, larg: 0.46, grossa: 0.78, esq: 0.86, selo: [0, 2.95, 0, 0.6] });
  E.chapa(1.8, em(engrenagem(0.27, 18, 0.05, M.latao, 0.78), 0, 1.3, 0.17), em(aro(0.2, 0.03, M.aco), 0, 1.3, 0.22), em(aro(0.165, 0.018, luz2), 0, 1.3, 0.24), caixa(0.05, 0.3, 0.05, M.latao, 0, 1.06, 0.14));
  const L = E.grupo(0, 0, 0), coroa = em(engrenagem(0.62, 26, 0.05, M.aco, 0.87), 0, 0, -0.05);
  E.parte(0, 0, 0, 1.7, L, segunda(aroDaLente(0.5)), em(cil(0.04, 0.05, 0.4, M.latao, 8), 0.42, -0.32, -0.04, 0, 0, 0.9), coroa);
  // As duas cópias: o corpo resumido em luz. O punho de luz do soco gigante é o braço visto do outro lado da lente.
  const deLuz = (): THREE.Group => junto(em(cil(0.34, 0.2, 0.75, solida, 10), 0, 1.65, 0), bola(0.17, solida, 0, 2.25, 0.02), ...[1, -1].flatMap((l) => [em(cil(0.13, 0.08, 1.15, solida, 8), l * 0.24, 0.6, 0), bola(0.24, solida, l * 0.58, 1.98, 0), em(cil(0.1, 0.15, 0.8, solida, 8), l * 0.66, 1.6, 0.25, -0.75), caixa(0.3, 0.26, 0.32, solida, l * 0.66, 1.3, 0.6)]));
  const copias = [1, -1].map((l) => { const g = E.brilho(deLuz()); return { g, l }; });
  const grande = fazerBraco(2.6, -1), G = E.brilho(new THREE.Group());
  for (const [q, z] of [[grande.ante, -grande.L2], [grande.mao, 0]] as const) { q.position.z = z; G.add(q); }
  grande.dedos(1);
  const fora: THREE.Object3D[] = [];
  G.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; if (o.material === gravada) fora.push(o); else o.material = solida; });
  for (const o of fora) o.removeFromParent();
  const clarao = E.brilho(malha(() => new THREE.RingGeometry(0.4, 0.5, 24), fio));
  const D1 = [-0.75, 0.95, 0.3] as const, E1 = [0.7, 1.15, 0.4] as const;
  const tres: Gesto = { D: [[0, D1], [0.36, [-0.85, 1.45, -0.55], 'solta'], [0.5, [-0.12, 0.78, 1.45], 'bate'], [0.62, [-0.12, 0.78, 1.45]], [0.72, [-0.7, 0.5, -0.15]], [0.8, [-0.12, 2.3, 1.05], 'bate'], [0.88, [-0.14, 2.35, 1]], [1, D1]], E: [[0, E1], [0.5, [0.8, 1.2, 0], 'bate'], [1, E1]], T: [[0, T0], [0.36, [-0.6, -0.05, 0.05], 'solta'], [0.5, [0.5, 0.42, 0.3], 'bate'], [0.62, [0.5, 0.42, 0.3]], [0.72, [-0.45, 0.32, 0.34]], [0.8, [0.4, -0.2, 0], 'bate'], [1, T0]] };
  return E.lutar(V(0, 1.2, 1.3), [
    { D: [[0, D1], ...SOCO.D.slice(1, -1), [1, D1]], E: [[0, E1], [1, E1]], T: SOCO.T }, tres,
    { D: [[0, D1], [0.36, [-0.8, 1.35, -0.6], 'solta'], [0.44, [-0.8, 1.35, -0.7]], [0.5, [-0.16, 1.1, 1.42], 'bate'], [0.8, [-0.16, 1.1, 1.42]], [1, D1]], E: [[0, E1], [0.36, [0.35, 1.1, 0.85]], [0.8, [0.35, 1.1, 0.85]], [1, E1]], T: [[0, T0], [0.36, [-0.55, 0, 0.08], 'solta'], [0.44, [-0.62, 0, 0.1]], [0.5, [0.4, 0.2, 0.15], 'bate'], [0.8, [0.36, 0.18, 0.12]], [1, T0]] },
  ], (p) => {
    L.position.copy(E.punhoE).add(V(-0.5, 0.05, 0.2));
    coroa.rotation.z = p.t * 0.6 + (p.golpe === 2 && p.k < 1 ? p.k * 9 : 0);
    const ataque = p.golpe < 2 && p.k < 1, abre = ataque ? monte(p.k, 0.05, 0.3, 0.86, 1) : 0.55 * (1 - monte(golpe(p, 2) < 1 ? p.k : 0, 0.05, 0.3, 0.86, 1)), avanca = ataque ? monte(p.k, 0.38, 0.5, 0.7, 0.9) * 0.7 : 0;
    for (const { g, l } of copias) { g.position.set(l * (0.35 + 1.15 * abre), 0.02 * Math.sin(p.t * 3 + l), -0.35 * (1 - avanca) + avanca * 0.6); g.rotation.y = l * -0.2 * avanca; g.visible = abre > 0.04; }
    const k = golpe(p, 2), solta = k >= 0.5 && k < 1 ? faixa(k, 0.5, 0.62) : 0, some = 1 - faixa(k, 0.8, 0.95);
    G.visible = solta > 0 && some > 0.01;
    if (G.visible) { G.position.set(0, 1.05 - 0.15 * solta, 1.5 + (Math.max(2, p.longe) - 1) * solta); G.scale.setScalar(Math.max(0.01, (0.3 + 0.7 * solta) * some)); }
    clarao.visible = solta > 0 && solta < 1;
    if (clarao.visible) { clarao.position.set(0, 1.1, 1.5 + solta * 1.4); clarao.scale.setScalar(0.6 + solta * 2.4); }
  });
}
