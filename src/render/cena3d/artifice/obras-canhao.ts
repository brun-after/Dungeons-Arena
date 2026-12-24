// As máquinas do Canhão e da Barreira (marco 63, 23/12/2026, D-239): nove corpos de vestir. O golpe sai em k = 0,5.

import * as THREE from 'three';
import { chave, type Quadro } from './braco';
import { arreios, batendo, casa, faixa, golpe, haste, Maquina, monte, Patas, prato, Voa, type ModeloDeMaquina } from './maquina';
import { aro, aroDaLente, caixa, cil, claro, coneDeLuz, coracao, cupula, curvo, disco, em, engrenagem, esticar, facho, facho2, forquilha, junto, luz, luz2, M, malha, parede, placa, pedra, Q, raioDeLuz, runaNa, sanfona, segunda, TAU, tubo, V, cone, fio, fio2, onda } from './materiais';

/** Fortaleza Andante: oito muralhas armadas em volta de quem veste. */
export function fortalezaAndante(): ModeloDeMaquina {
  const m = new Maquina({ base: 0, mola: 0, lugar: [0, 0, 0], coracao: [0, 1.5, 0], aPe: true, reto: true, selo: [0, 2.05, 0, 0.58] }), R = 1.1, roda = m.grupo(0, 0, 0, m.T);
  const muros = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + 0.2, cano = tubo([[0.05, 0], [0.13, 0.02], [0.13, 0.2], [0.1, 0.24], [0.1, 0.36], [0.15, 0.44], [0.15, 0.48], [0.1, 0.48], [0.08, 0.3]], M.escuro);
    const g = m.parte(Math.sin(a) * R, 0.62, Math.cos(a) * R, 0.9 + i * 0.06, roda, placa(0.74, 1.2, 0.08), em(cano, 0, 0, 0.05), em(aro(0.15, 0.016, M.latao), 0, 0, 0.52), em(cil(0.075, 0.075, 0.04, luz, 8), 0, 0, 0.42, Q));
    g.rotation.y = a;
    return { g, a, i };
  });
  const onda1 = m.brilho(onda(fio2, 0.12));
  return m.fim(V(0, 0.7, 1.6), (p) => {
    // A primeira tecla dispara as oito em salvas; a segunda joga as muralhas para fora e as traz de volta.
    const sai = monte(golpe(p, 2) < 1 ? p.k : 0, 0.42, 0.56, 0.66, 0.92), salva = golpe(p, 1);
    roda.rotation.y = p.t * 0.8;
    for (const q of muros) {
      const passo = salva >= 0.5 && salva < 1 ? ((salva - 0.5) * 2 * 3 + (q.i % 4) * 0.25) % 1 : 1, basico = golpe(p, 0) < 1 && q.i === 0 ? p.tranco : 0, coice = Math.max(basico, passo < 1 ? Math.max(0, 1 - passo * 2.5) : 0);
      const r = R - coice * 0.13 + sai * 2.2;
      q.g.position.set(Math.sin(q.a) * r, 0.62 + Math.sin(p.t * 3 + q.a) * 0.015 + Math.sin(sai * Math.PI) * 0.35 + p.vel * 0.05 * Math.abs(Math.sin(p.t * 9 + q.a * 2)), Math.cos(q.a) * r);
      q.g.rotation.x = sai * TAU;
    }
    onda1.visible = batendo(p, 2);
    onda1.position.y = 0.06;
    onda1.scale.setScalar(1 + 2.6 * faixa(p.k, 0.5, 0.75));
  });
}

/** Grande Silêncio: um morteiro de três pernas, com quem veste pendurado embaixo. */
export function grandeSilencio(): ModeloDeMaquina {
  const m = new Maquina({ base: 1.5, mola: 0.32, lugar: [0, -1.27, 0.04], coracao: [0, -0.2, 0.3], selo: [0, 3.05, 0, 0.62] }), T = m.T;
  m.chapa(0.95, em(cil(0.42, 0.5, 0.2, M.bruto, 16), 0, 0, 0), em(engrenagem(0.6, 24, 0.08, M.latao, 0.7), 0, 0.03, 0, Q), em(aro(0.44, 0.02, luz), 0, -0.1, 0, Q), ...[1, -1].map((s) => curvo([[s * 0.3, -0.05, -0.1], [s * 0.3, -0.35, -0.16], [s * 0.2, -0.72, -0.12], [0, -0.82, -0.16]], 0.03, M.latao)), caixa(0.3, 0.34, 0.07, M.escuro, 0, -0.55, -0.17));
  const pernas = new Patas(m, [{ q: [0, -0.02, 0.44], pe: [0, 1.1] }, { q: [-0.4, -0.02, -0.26], pe: [-0.92, -0.62] }, { q: [0.4, -0.02, -0.26], pe: [0.92, -0.62] }], { l1: 0.86, l2: 0.98, e: 1.5, nasce: 1.05, passo: 0.8 });
  const mor = m.grupo(0, 0.26, -0.02, T);
  const cano = m.parte(0, 0, -0.42, 1.3, mor, tubo([[0.12, 0], [0.34, 0.05], [0.36, 0.45], [0.27, 0.62], [0.27, 1], [0.42, 1.28], [0.42, 1.34], [0.3, 1.34], [0.2, 0.9]], M.bruto), em(aro(0.41, 0.03, M.latao), 0, 0, 1.32), em(cil(0.24, 0.24, 0.03, luz, 14), 0, 0, 1.02, Q), em(runaNa(0.44), 0, 0.375, 0.26, -Q), em(runaNa(0.44), -0.375, 0, 0.26, 0, -Q));
  m.parte(0, 0, -0.42, 1.5, mor, ...[0, 1, 2, 3].map((i) => em(aro(0.32 + (i % 2) * 0.03, 0.032, i % 2 ? luz2 : M.cobre), 0, 0, 0.7 + i * 0.1)));
  m.parte(0, 0, -0.1, 1.55, mor, ...[1, -1].flatMap((s) => [em(engrenagem(0.34, 16, 0.07, M.latao, 0.7), s * 0.46, 0, 0, 0, Q), em(aro(0.13, 0.03, luz), s * 0.5, 0, 0, 0, Q)]));
  for (const s of [1, -1]) m.parte(s * 0.34, 0.06, -0.42, 1.65, T, em(segunda(forquilha(1.15)), 0, 0, 0, -0.35, 0, -s * 0.45));
  const sopro = m.brilho(coneDeLuz(1.5, 4.6, facho2), mor), engole = m.brilho(aro(1, 0.03, fio2), mor);
  const alto: readonly Quadro[] = [[0, [0.35]], [0.42, [1.2]], [0.6, [1.2]], [1, [0.35]]], baixo: readonly Quadro[] = [[0, [0.35]], [0.4, [0.02], 'solta'], [0.85, [0.02]], [1, [0.35]]];
  return m.fim(V(0, 1.9, 1.2), (p) => {
    pernas.passo(p);
    mor.rotation.x = -(p.golpe === 1 ? chave(p.k, alto)[0] as number : p.golpe === 2 ? chave(p.k, baixo)[0] as number : 0.35 + 0.2 * monte(p.k < 1 ? p.k : 0, 0.1, 0.4, 0.7, 1));
    cano.position.z = -0.42 - 0.22 * p.tranco;
    // Antes do estouro, o som corre para dentro da boca; depois, volta de uma vez.
    const puxa = golpe(p, 2) < 0.5, q = (p.t * 2.2) % 1;
    engole.visible = puxa;
    if (puxa) { engole.position.z = 1.9 - q * 0.9; engole.scale.setScalar(Math.max(0.01, 1.3 * (1 - q) + 0.25)); }
    sopro.visible = batendo(p, 2);
    if (sopro.visible) { const f = faixa(p.k, 0.5, 0.56) * (1 - faixa(p.k, 0.72, 0.95)); sopro.position.z = 0.9; sopro.scale.set(Math.max(0.01, f), Math.max(0.01, f), 1); }
  });
}

/** Fornalha-Mãe: uma fornalha de quatro patas, montada como bicho. */
export function fornalhaMae(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.92, mola: 0.22, lugar: [0, 0.5, -0.1], coracao: [0, 0.88, 0.46], montado: true, selo: [0, 2.75, -0.1, 0.6] }), T = m.T, f = m.grupo(0, -0.64, 0, T);
  f.scale.setScalar(0.64);
  m.parte(0, 1, 0, 1.15, f, tubo([[0.15, -1.05], [0.7, -0.98], [0.92, -0.55], [0.95, 0.3], [0.86, 0.52], [0.7, 0.58], [0.62, 0.52], [0.6, 0.2], [0.1, 0.1]], M.bruto), em(aro(0.76, 0.075, M.latao), 0, 0, 0.55), em(aro(0.96, 0.05, M.cobre), 0, 0, -0.6), em(aro(0.97, 0.05, M.cobre), 0, 0, 0.05), em(runaNa(0.7), -0.975, 0, -0.27, 0, -Q), em(runaNa(0.7), 0.975, 0, -0.27, 0, Q));
  const brasa = m.parte(0, 1, 0.24, 1.4, f, em(cil(0.6, 0.6, 0.03, luz, 20), 0, 0, 0, Q)), mand = m.parte(0, 1, 0.55, 1.45, f, ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return em(cone(0.09, 0.32, M.aco, 4), Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0, 0, 0, a + Q); }));
  for (const s of [1, -1]) m.parte(s * 0.42, 1.9, -0.98, 1.5, f, cil(0.12, 0.15, 0.9, M.escuro, 10), em(aro(0.13, 0.03, M.latao), 0, 0.44, 0, Q), em(cil(0.1, 0.1, 0.02, luz, 10), 0, 0.45, 0));
  const foles = [1, -1].map((s) => {
    const saco = sanfona(0.36, 0.75, 6);
    m.parte(s * 1.12, 0.62, -0.3, 1.45, f, saco, cil(0.4, 0.4, 0.06, M.latao, 14));
    const tampa = m.parte(s * 1.12, 1.4, -0.3, 1.5, f, cil(0.4, 0.4, 0.07, M.latao, 14), em(engrenagem(0.22, 12, 0.05, M.cobre, 0.6), 0, 0.06, 0, Q));
    m.parte(0, 0, 0, 1.55, f, segunda(curvo([[s * 1.12, 0.6, -0.3], [s, 0.42, 0], [s * 0.85, 0.55, 0.3]], 0.06, M.cobre)));
    return { saco, tampa };
  });
  m.chapa(1.6, caixa(0.46, 0.07, 0.5, M.madeira, 0, 0.6, -0.1), caixa(0.5, 0.04, 0.54, M.latao, 0, 0.57, -0.1), curvo([[-0.24, 0.62, 0.18], [-0.26, 1.05, 0.26], [0, 1.12, 0.3], [0.26, 1.05, 0.26], [0.24, 0.62, 0.18]], 0.028, M.latao), caixa(0.4, 0.4, 0.05, M.escuro, 0, 0.82, -0.36));
  const patas = new Patas(m, ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([x, z]) => ({ q: [x * 0.44, -0.3, z * 0.4 - 0.05] as const, pe: [x * 0.8, z * 0.58 - 0.05] as const })), { l1: 0.46, l2: 0.52, e: 1.35, nasce: 1.2, passo: 0.6 });
  const cones = [coneDeLuz(1.45, 4.4, facho), coneDeLuz(1, 4.5, facho2), coneDeLuz(0.6, 4, facho)].map((q) => m.brilho(q, T)), traga = m.brilho(aro(1, 0.03, fio2), T);
  return m.fim(V(0, 1, 0.9), (p) => {
    const a = golpe(p, 1), b = golpe(p, 2), sopra = a >= 0.5 && a < 1, puxa = b < 1 && b > 0.2;
    m.inclina = a < 1 ? -0.16 * monte(a, 0.1, 0.42, 0.46, 0.54) + 0.2 * monte(a, 0.46, 0.54, 0.8, 1) : 0;
    patas.passo(p);
    const cheio = a < 1 ? 0.75 + 0.3 * faixa(a, 0, 0.45) - 0.72 * faixa(a, 0.5, 0.66) + 0.42 * faixa(a, 0.8, 1) : b < 1 ? 0.75 - 0.3 * faixa(b, 0, 0.4) + 0.55 * faixa(b, 0.45, 0.8) - 0.25 * faixa(b, 0.85, 1) : 0.75, h = Math.max(0.28, cheio + 0.05 * Math.sin(p.t * 5)) * 1.05;
    for (const { saco, tampa } of foles) { saco.scale.y = h; tampa.position.y = 0.62 + 0.76 * h; }
    mand.rotation.z = p.t * 0.6 + (b < 1 ? b * 7 : 0);
    mand.scale.setScalar(1 + 0.08 * Math.sin(p.t * 7) + p.tranco * 0.15);
    brasa.scale.setScalar(1 + 0.04 * Math.sin(p.t * 23));
    const f1 = sopra ? faixa(a, 0.5, 0.56) * (1 - faixa(a, 0.84, 1)) : 0;
    cones.forEach((q, i) => { q.visible = f1 > 0.01; if (!q.visible) return; q.position.set(0, 0, 0.42); q.scale.set(f1 * (1 + 0.07 * Math.sin(p.t * 47 + i * 2)), f1 * (1 + 0.07 * Math.sin(p.t * 53 + i)), f1); });
    traga.visible = puxa;
    if (puxa) { const q = (p.t * 2.4) % 1; traga.position.set(0, 0, 0.5 + 3 * (1 - q)); traga.scale.setScalar(0.35 + 1.1 * (1 - q)); }
  });
}

/** Cerco Dentado: uma aranha de seis pernas que rolam sobre serras. */
export function cercoDentado(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.84, mola: 0.24, lugar: [0, 0.2, -0.02], coracao: [0, 0.34, 0.46], reto: true, selo: [0, 2.4, 0, 0.6] });
  m.chapa(1.15, cil(0.4, 0.46, 0.22, M.bruto, 16), em(engrenagem(0.54, 24, 0.08, M.latao, 0.7), 0, 0.06, 0, Q), em(cil(0.36, 0.36, 0.06, M.madeira, 16), 0, 0.15, 0), em(aro(0.42, 0.02, luz), 0, -0.09, 0, Q), em(cil(0.2, 0.1, 0.2, M.escuro, 10), 0, -0.18, 0), curvo([[-0.32, 0.1, 0.1], [-0.3, 0.62, 0.26], [0, 0.74, 0.34], [0.3, 0.62, 0.26], [0.32, 0.1, 0.1]], 0.03, M.latao));
  m.chapa(1.4, ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU, q = em(tubo([[0.05, 0], [0.09, 0.02], [0.09, 0.26], [0.12, 0.3], [0.12, 0.34], [0.07, 0.34]], M.escuro), Math.sin(a) * 0.3, 0.02, Math.cos(a) * 0.3); q.rotation.set(-0.35, a, 0, 'YXZ'); return q; }));
  const RS = 0.32, patas = new Patas(m, Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * TAU; return { q: [Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38] as const, pe: [Math.sin(a) * 1.02, Math.cos(a) * 1.02] as const }; }), { l1: 0.46, l2: 0.52, e: 1.05, nasce: 1.25, roda: RS });
  const rodas = patas.l.map((_, i) => m.parte(0, 0, 0, 1.55 + i * 0.05, m.raiz, segunda(disco(RS, 14))));
  return m.fim(V(0, 0.9, 0.5), (p) => {
    // No cerco, as seis serras saem das pernas, cercam o alvo e se fecham; no giro, a aranha roda inteira.
    const a = golpe(p, 1), g = golpe(p, 2), fora = a < 1 ? monte(a, 0.12, 0.5, 0.82, 1) : 0, fecha = a < 1 ? monte(a, 0.56, 0.72, 0.8, 0.84) : 0, longe = Math.max(1.6, p.longe);
    m.baixa = 0.24 * fora;
    m.gira = g < 1 ? faixa(g, 0.4, 0.96) * TAU * 3 : 0;
    m.T.rotation.y = m.gira;
    m.T.updateMatrix();
    patas.passo(p);
    if (g < 1) for (const l of patas.l) for (const o of [l.coxa, l.canela, l.pe]) { o.position.applyAxisAngle(V(0, 1, 0), m.gira); o.rotateOnWorldAxis(V(0, 1, 0), m.gira); }
    rodas.forEach((d, i) => {
      const l = patas.l[i] as (typeof patas.l)[number], ang = (i / 6) * TAU + p.t * (2 + 6 * fora), R1 = 1.55 * (1 - fecha) + 0.15;
      d.position.copy(l.pe.position).lerp(V(Math.sin(ang) * R1, 0.42, longe + Math.cos(ang) * R1), fora);
      d.position.y += Math.sin(fora * Math.PI) * 1.2;
      d.rotation.set(0, Q + (fora > 0.5 ? ang + Q : m.gira), 0);
      d.scale.setScalar(1 + 0.6 * fora);
      d.rotateZ(-p.anda / RS - p.t * (1.5 + 14 * fora + (g < 1 ? 14 : 0)));
    });
  });
}

/** Risco do Céu: uma lupa enorme que flutua sobre quem veste. */
export function riscoDoCeu(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.26, flutua: 0.05, mola: 0.05, lugar: [0, 0, 0], coracao: [0, 1.62, 0.02], selo: [0, 2.95, 0.1, 0.56] }), T = m.T, lente = m.grupo(0, 2.02, 0.16, T);
  lente.rotation.x = Q;
  m.parte(0, 0, 0, 1.3, lente, segunda(aroDaLente(0.8)));
  const dentes = m.parte(0, 0, 0, 1.4, lente, engrenagem(1.04, 34, 0.08, M.latao, 0.84, 0.1), ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU + 0.4; return em(coracao(0.09).g, Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0); }));
  haste(m);
  // nas costas, o canhão virado para cima; nos pés, o prato em que ele flutua
  const cano = m.parte(0, 0.42, -0.36, 1.15, T, tubo([[0.07, -0.12], [0.16, -0.08], [0.17, 0.2], [0.12, 0.25], [0.12, 0.62], [0.17, 0.68], [0.17, 0.8], [0.12, 0.8], [0.09, 0.55]], M.bruto), em(aro(0.17, 0.022, M.latao), 0, 0, 0.76), em(aro(0.175, 0.02, M.cobre), 0, 0, 0.1), em(cil(0.08, 0.08, 0.03, luz, 10), 0, 0, 0.7, Q), em(runaNa(0.26), 0, -0.185, 0.06, Q));
  cano.rotation.x = -Q + 0.2;
  m.chapa(1.25, caixa(0.3, 0.44, 0.07, M.escuro, 0, 0.72, -0.21), ...arreios());
  prato(m, 0.36, luz2);
  const hastes = m.parte(0, 0, 0, 1.45, T, ...[1, -1].flatMap((s) => [curvo([[s * 0.16, 0.86, -0.28], [s * 0.6, 1.1, -0.42], [s * 0.95, 1.6, -0.2], [s * 0.96, 2, 0.12]], 0.035, M.bruto), pedra(0.08, M.latao, s * 0.96, 2, 0.12)]));
  const sobe = m.brilho(raioDeLuz(facho)), desce = m.brilho(raioDeLuz(facho2)), mira = m.brilho(em(junto(malha(() => new THREE.RingGeometry(0.2, 0.24, 24), fio2), malha(() => new THREE.RingGeometry(0.02, 0.06, 12), claro)), 0, 0.05, 2, -Q));
  return m.fim(V(0, 2.2, 0.4), (p) => {
    // A luz sobe do canhão, atravessa a lente e desce no chão; o raio fino do básico sai com a lente de frente.
    const a = golpe(p, 1), frente = a < 1 ? 0 : p.k < 1 ? monte(p.k, 0.08, 0.4, 0.75, 1) : 0, liga = a < 1 ? faixa(a, 0.3, 0.4) * (1 - faixa(a, 0.92, 1)) : 0, raio = p.golpe !== 1 && p.k >= 0.5 && p.k < 1 ? 1 - faixa(p.k, 0.56, 0.75) : 0;
    lente.position.set(0, 2.02 - 1.02 * frente, 0.16 + 0.85 * frente);
    lente.rotation.x = Q * (1 - frente) - 0.12 * liga;
    lente.updateMatrix();
    hastes.visible = frente < 0.06;
    dentes.rotation.z = p.t * 0.9 + frente * 4;
    const L = lente.position.clone().applyMatrix4(T.matrix), b = V(0, 0, 0.82).applyMatrix4(cano.matrix.compose(cano.position, cano.quaternion, cano.scale)).applyMatrix4(T.matrix), alvo = V(Math.sin(p.t * 5) * 0.12, 0.04, a < 1 ? 1.2 + (Math.max(3, p.longe) - 1.2) * faixa(a, 0.4, 0.9) : p.longe);
    esticar(sobe, b, L, 0.06 * liga * (1 + 0.15 * Math.sin(p.t * 50)));
    esticar(desce, L, raio > 0 ? alvo.setY(0.5) : alvo, (0.09 * liga + 0.12 * raio) * (1 + 0.15 * Math.sin(p.t * 43)));
    mira.visible = liga > 0.1;
    mira.position.set(alvo.x, 0.05, alvo.z);
    mira.rotation.z = p.t * 2;
  });
}

/** Cofre Selado: um cofre de pernas curtas que joga as paredes em cima do alvo. */
export function cofreSelado(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.46, mola: 0.14, lugar: [0, 0.07, 0], coracao: [0, 0.62, 0.42], selo: [0, 2.6, 0, 0.6] }), T = m.T, L = 1.9, A = 1.6, S = 0.64, cofre = m.grupo(0, 0, 3);
  m.chapa(1.15, caixa(1.16, 0.13, 1.16, M.bruto), caixa(1.24, 0.06, 1.24, M.latao, 0, -0.05, 0), ...[1, -1].flatMap((x) => [1, -1].map((z) => caixa(0.07, 1.42, 0.07, M.latao, x * 0.54, 0.7, z * 0.54))), ...[1, -1].flatMap((s) => [caixa(1.14, 0.06, 0.06, M.escuro, 0, 1.4, s * 0.54), caixa(0.06, 0.06, 1.14, M.escuro, s * 0.54, 1.4, 0)]), em(aro(0.42, 0.022, luz), 0, 0.07, 0, Q));
  const patas = new Patas(m, ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([x, z]) => ({ q: [x * 0.5, -0.06, z * 0.5] as const, pe: [x * 0.8, z * 0.8] as const })), { l1: 0.33, l2: 0.38, e: 1.25, nasce: 1.25, passo: 0.45 });
  // Em casa, a parede da frente fica baixada, para quem está dentro ver e ser visto.
  const paredes = [0, 1, 2, 3].map((i) => {
    const a = (i * TAU) / 4, w = m.parte(0, 0, 0, 1.2 + i * 0.07, m.raiz, parede(L - 0.06, A));
    return { w, a, i, voa: new Voa(w, casa(T, Math.sin(a) * 0.62, 0.02, Math.cos(a) * 0.62, [0.95, 0.1, 0.06, 0.1][i] ?? 0, a, 0, S), casa(cofre, Math.sin(a) * (L / 2), 0.07, Math.cos(a) * (L / 2), 0, a, 0)) };
  });
  const vol = em(junto(aro(0.27, 0.035, M.cobre), ...[0, 1, 2, 3].map((i) => em(cil(0.022, 0.022, 0.62, M.aco, 5), 0, 0, 0, 0, 0, (i * Math.PI) / 4)), pedra(0.1, luz2)), 0, A * 0.52, 0.17);
  (paredes[0] as (typeof paredes)[number]).w.add(vol);
  const teto = m.parte(0, 0, 0, 1.6, m.raiz, caixa(L + 0.16, 0.13, L + 0.16, M.fosco), caixa(L + 0.26, 0.07, L + 0.26, M.latao, 0, -0.05, 0), em(runaNa(1.1), 0, 0.075, 0, -Q), em(cil(0.2, 0.26, 0.12, M.escuro, 12), 0, 0.12, 0), ...[0, 1, 2, 3].map((i) => em(aro(0.2 - i * 0.025, 0.028, M.cobre), 0, 0.22 + i * 0.09, 0, Q)), em(cil(0.05, 0.05, 0.5, luz2, 8), 0, 0.38, 0), em(segunda(forquilha(1.2)), 0, 0.6, 0)), tetoVoa = new Voa(teto, casa(T, 0, 1.5, 0, 0, 0, 0, S), casa(cofre, 0, A + 0.13, 0));
  return m.fim(V(0, 1, 0.9), (p) => {
    patas.passo(p);
    const a = golpe(p, 1), b = golpe(p, 2), treme = a >= 0.55 && a < 0.92 ? 1 : 0;
    cofre.position.set(treme * Math.cos(p.t * 63) * 0.022, treme * Math.abs(Math.sin(p.t * 33)) * 0.025, Math.max(1.9, p.longe) + treme * Math.sin(p.t * 71) * 0.022);
    T.updateMatrixWorld(true);
    // A segunda tecla bate as paredes no lugar: o ruído ressoa.
    const ressoa = batendo(p, 2) ? Math.sin(p.t * 60) * 0.03 * (1 - faixa(p.k, 0.7, 1)) : 0;
    for (const q of paredes) { q.voa.por(a < 1 ? monte(a, 0.14 + q.i * 0.03, 0.44 + q.i * 0.02, 0.84 + q.i * 0.02, 0.94 + q.i * 0.02) : 0, 0.9); q.w.position.addScaledVector(V(Math.sin(q.a), 0, Math.cos(q.a)), ressoa + (q.i === 0 ? monte(golpe(p, 0) < 1 ? p.k : 0, 0.38, 0.5, 0.56, 0.9) * 0.55 : 0)); }
    tetoVoa.por(a < 1 ? monte(a, 0.26, 0.5, 0.82, 0.96) : 0, 1.2);
    vol.rotation.z = -8 * (a < 1 ? monte(a, 0.5, 0.62, 0.8, 0.9) : 0) - 5 * (b < 1 ? monte(b, 0.2, 0.5, 0.7, 1) : 0);
  });
}

/** Pulmão de Ferro: costelas que andam com o grupo dentro. */
export function pulmaoDeFerro(): ModeloDeMaquina {
  const m = new Maquina({ base: 0, mola: 0, lugar: [0, 0, 0.16], coracao: [0, 1.32, 0], aPe: true, selo: [0, 2.7, 0, 0.6] }), cx = m.grupo(0, 0, 0, m.T), raio = (z: number) => 1.6 * Math.sqrt(Math.max(0.05, 1 - (z / 1.95) ** 2));
  cx.scale.setScalar(0.84);
  const costelas = Array.from({ length: 7 }, (_, i) => {
    const z = (i - 3) * 0.5, r = raio(z), os: THREE.Object3D[] = [aro(r, 0.06, M.bruto, Math.PI), aro(r + 0.035, 0.022, M.latao, Math.PI), aro(r - 0.06, 0.016, luz2, Math.PI)];
    if (i % 2) for (const a of [0.55, Math.PI - 0.55]) { const q = placa(0.44, 0.6, 0.05); q.position.set(Math.cos(a) * (r + 0.09), Math.sin(a) * (r + 0.09), 0); q.lookAt(q.position.clone().multiplyScalar(2)); os.push(q); }
    for (const s of [1, -1]) os.push(em(cone(0.07, 0.24, M.latao, 5), s * r, 0.1, 0, Math.PI));
    return { g: m.parte(0, 0, z, 1.1 + Math.abs(i - 3) * 0.08, cx, ...os), z, i };
  });
  const espinha = m.parte(0, 0, 0, 1.45, cx, curvo([-1.75, -1.1, 0, 1.1, 1.75].map((z) => [0, raio(z) + 0.05, z] as const), 0.075, M.latao, 16));
  const saco = sanfona(0.3, 0.5, 5), topo = junto(cil(0.33, 0.33, 0.05, M.latao, 14), em(engrenagem(0.2, 12, 0.05, M.cobre, 0.5), 0, 0.05, 0, Q)), folego = m.parte(0, raio(0) + 0.04, 0, 1.5, cx, saco, topo);
  const pele = m.brilho(malha(() => new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Q), cupula), cx);
  return m.fim(V(0, 1, 1.4), (p) => {
    // Fechar as costelas segura tudo; os três fôlegos incham e empurram.
    const a = golpe(p, 1), b = golpe(p, 2), fecha = a < 1 ? monte(a, 0, 0.4, 0.88, 1) : 0, f = b < 1 ? Math.max(0, (b - 0.35) / 0.65) * 3 % 1 : p.golpe === 0 && p.k < 1 ? p.k : 1, s = f < 1 ? (f < 0.45 ? -faixa(f, 0, 0.4) : -1 + 2.1 * faixa(f, 0.45, 0.6) - 1.1 * faixa(f, 0.65, 1)) : 0.18 * Math.sin(p.t * 1.9), e = (1 + 0.075 * s) * (1 - 0.17 * fecha);
    for (const q of costelas) { q.g.scale.setScalar(e); q.g.position.set(0, Math.max(0, Math.sin(p.anda * 7 + q.i * 1.7)) * 0.1 * p.vel, q.z * (1 - 0.16 * fecha)); q.g.rotation.x = Math.sin(p.anda * 7 + q.i * 1.7) * 0.07 * p.vel + (q.i - 3) * 0.05 * fecha; }
    espinha.scale.setScalar(e);
    const h = 1 - 0.35 * s;
    saco.scale.y = h;
    topo.position.y = 0.52 * h;
    folego.position.y = raio(0) * e + 0.04;
    pele.scale.set(1.62 * e, 1.62 * e, 1.98 * e * (1 - 0.1 * fecha));
    pele.position.y = 0.01;
  });
}

/** A pétala dentada: nasce em y = 0 e termina em ponta. */
function petala(l: number, a: number): THREE.Group {
  const lado: [number, number][] = [], larg = (k: number) => (l / 2) * (0.42 + 0.58 * Math.sin(Math.min(1, k * 1.45) * Q)) * (k > 0.55 ? Math.sqrt(Math.max(0, 1 - ((k - 0.55) / 0.45) ** 2)) : 1);
  for (let i = 0; i <= 8; i++) { const k = i / 9; lado.push([larg(k), k * a]); if (k > 0.12) lado.push([larg(k + 0.06) + 0.075, (k + 0.09) * a]); }
  const s = new THREE.Shape(), t = new THREE.Shape(), pri = lado[0] as [number, number];
  s.moveTo(-pri[0], 0);
  for (const [x, y] of lado) s.lineTo(x, y);
  s.lineTo(0, a);
  for (const [x, y] of [...lado].reverse()) s.lineTo(-x, y);
  t.moveTo(-larg(0) * 0.7, 0.06);
  for (let i = 0; i <= 8; i++) t.lineTo(larg(i / 8) * 0.74, 0.06 + (i / 8) * a * 0.86);
  for (let i = 8; i >= 0; i--) t.lineTo(-larg(i / 8) * 0.74, 0.06 + (i / 8) * a * 0.86);
  const chapa = (q: THREE.Shape, esp: number, mt: THREE.Material) => { const g = new THREE.ExtrudeGeometry(q, { depth: esp, bevelEnabled: false }); g.translate(0, 0, -esp / 2); return malha(g, mt); };
  const g = junto(chapa(s, 0.05, M.aco), chapa(t, 0.09, M.latao));
  for (const f of [1, -1]) { const m = runaNa(l * 0.62, 0, a * 0.5, f * 0.055); if (f < 0) m.rotation.y = Math.PI; g.add(m, caixa(0.02, a * 0.26, 0.012, luz, 0, a * 0.16, f * 0.05)); }
  return g;
}
/** Flor de Ferro: uma saia de oito pétalas dentadas. */
export function florDeFerro(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.52, mola: 0.1, lugar: [0, -0.4, 0], coracao: [0, 0.62, 0.34], reto: true, selo: [0, 2.1, 0, 0.58] }), flor = m.grupo(0, 0, 0, m.T), R = 0.44;
  m.chapa(1.1, em(engrenagem(0.42, 20, 0.07, M.latao, 0.7), 0, -0.44, 0, Q), em(cil(0.32, 0.24, 0.07, M.bruto, 14), 0, -0.44, 0), em(aro(0.28, 0.02, luz), 0, -0.4, 0, Q));
  m.parte(0, 0, 0, 1.2, flor, em(aro(R, 0.05, M.latao), 0, 0, 0, Q), em(engrenagem(R + 0.08, 22, 0.06, M.bruto, 0.86), 0, -0.03, 0, Q), ...[0, 1, 2, 3].map((i) => pedra(0.07, luz2, Math.sin(i * Q + 0.4) * R, 0.02, Math.cos(i * Q + 0.4) * R)));
  const petalas = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, g = m.grupo(Math.sin(a) * R, (i % 2) * 0.03, Math.cos(a) * R, flor); g.rotation.y = a; return { p: m.parte(0, 0, 0, 1.25 + i * 0.05, g, petala(0.68, 1.32)), par: i % 2 }; });
  const trilho = m.brilho(onda(fio2, 0.06));
  return m.fim(V(0, 0.8, 0.8), (p) => {
    // Fechada em botão ela gira e atravessa; aberta, as pétalas cortam rente ao chão. No salto, viram hélice.
    const a = golpe(p, 1), b = golpe(p, 2), c = golpe(p, 0), botao = a < 1 ? monte(a, 0.1, 0.45, 0.9, 1) : 0, aberta = b < 1 ? monte(b, 0.3, 0.5, 0.82, 1) : 0, corta = c < 1 ? monte(c, 0.25, 0.5, 0.7, 1) : 0, ar = Math.min(1, p.ar / 0.3);
    const abre = 2 - 2.17 * botao - 0.42 * aberta - 0.3 * corta - 0.5 * ar * (1 - botao);
    flor.rotation.y = p.t * 0.7 + (a < 1 ? faixa(a, 0.2, 1) * TAU * 5 : 0) + (b < 1 ? faixa(b, 0.36, 1) * TAU * 3 : 0) + (c < 1 ? faixa(c, 0.3, 1) * TAU : 0) + ar * p.t * 9;
    for (const q of petalas) q.p.rotation.x = abre - botao * q.par * 0.05;
    trilho.visible = batendo(p, 2);
    trilho.position.y = 0.5;
    trilho.scale.setScalar(1.3 + faixa(p.k, 0.5, 0.8) * 0.9);
  });
}

/** Mil Reflexos: asas de espelho. */
export function milReflexos(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.28, flutua: 0.06, mola: 0.05, lugar: [0, 0, 0], coracao: [0, 0.88, -0.34], selo: [0, 2.35, -0.1, 0.56] }), T = m.T, R = 1.65, C = m.grupo(0, 0, 3);
  haste(m);
  m.chapa(1.15, em(engrenagem(0.25, 16, 0.06, M.latao, 0.5), 0, 0.86, -0.25), caixa(0.24, 0.34, 0.07, M.escuro, 0, 0.76, -0.19), ...[1, -1].map((s) => curvo([[s * 0.1, 0.88, -0.26], [s * 0.5, 1.12, -0.4], [s * 1.2, 1.3, -0.42]], 0.032, M.bruto)), ...arreios());
  prato(m, 0.34, luz2);
  const asas = [1, -1].map((s) => m.grupo(s * 0.14, 0.9, -0.3, T));
  const paineis = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + 0.2, s = i % 2 ? -1 : 1, n = Math.floor(i / 2), v = runaNa(0.5, 0, 0.18, -0.055);
    v.rotation.y = Math.PI;
    const g = m.parte(0, 0, 0, 1.25 + n * 0.08, m.raiz, caixa(0.86, 1.62, 0.07, M.latao), caixa(0.74, 1.5, 0.09, M.espelho), runaNa(0.5, 0, 0.18, 0.055), v, caixa(0.8, 0.022, 0.1, luz2, 0, 0.76, 0), caixa(0.8, 0.022, 0.1, luz2, 0, -0.76, 0), em(engrenagem(0.16, 12, 0.05, M.cobre, 0.5), 0, 0.9, 0));
    return { i, voa: new Voa(g, casa(asas[i % 2] as THREE.Object3D, s * (0.34 + n * 0.27), 0.12 + n * 0.17, -0.1 - n * 0.1, 0.1, s * 0.25, -s * (0.2 + n * 0.27), 0.58), casa(C, Math.sin(a) * R, 0.86, Math.cos(a) * R, 0, a + Math.PI, 0)) };
  });
  // Os raios que pulam de espelho em espelho.
  const raios = [facho, facho2, facho].map((f) => m.brilho(raioDeLuz(f)));
  const face = (n: number): THREE.Vector3 => { const a = ((n % 8) / 8) * TAU + 0.2; return V(Math.sin(a) * (R - 0.08), 0.8 + (n % 3) * 0.12, C.position.z + Math.cos(a) * (R - 0.08)); };
  return m.fim(V(0, 1.1, 0.5), (p) => {
    const a = golpe(p, 1), b = golpe(p, 2), bate = Math.sin(p.t * (p.ar > 0 ? 13 : 3.2)) * (p.ar > 0 ? 0.5 : 0.12), roda = a < 1 ? monte(a, 0.1, 0.46, 0.88, 1) : 0, soltas = a < 1 && a > 0.5 || batendo(p, 2);
    asas.forEach((g, i) => { g.rotation.set(0, (i ? -1 : 1) * bate * 0.7, (i ? -1 : 1) * bate); });
    C.position.z = Math.max(2.2, p.longe);
    C.rotation.y = 0;
    C.updateMatrixWorld(true);
    T.updateMatrixWorld(true);
    for (const q of paineis) q.voa.por(roda, 0.8, 5);
    const n = Math.floor(p.t * 9);
    raios.forEach((r, i) => { const q = n + i * 3; esticar(r, face(q * 3), face(q * 3 + 3), soltas && (a < 1 || b < 0.9) ? 0.07 : 0); });
  });
}
