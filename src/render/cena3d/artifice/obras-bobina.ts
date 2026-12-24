// As máquinas da Bobina, do Fole, da Serra e da Lente (marco 63, 23/12/2026, D-239): seis corpos de vestir. O golpe sai
// em k = 0,5.

import * as THREE from 'three';
import { arreios, batendo, faixa, golpe, haste, Maquina, monte, Patas, prato, type ModeloDeMaquina } from './maquina';
import { aro, aroDaLente, bola, caixa, cil, claro, cone, coneDeLuz, coracao, curvo, disco, em, engrenagem, esticar, facho, facho2, fio, fio2, forquilha, junto, lerp, luz, luz2, M, malha, onda, pedra, Q, raioDeLuz, runaNa, sanfona, segunda, serra, solida, suave, TAU, tubo, V, vidro, vidro2 } from './materiais';
import { chave, type Quadro } from './braco';

/** Grande Órgão: um órgão de tubos nas costas, sobre dois pés de fole. */
export function grandeOrgao(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.86, mola: 0.32, lugar: [0, 0.07, 0.12], coracao: [0, 0.98, 0.46], selo: [0, 3.15, -0.3, 0.62] }), T = m.T;
  m.chapa(1.05, em(cil(0.62, 0.56, 0.12, M.madeira, 20), 0, 0, -0.08), em(aro(0.6, 0.03, M.latao), 0, 0.05, -0.08, Q), em(aro(0.63, 0.018, luz), 0, -0.03, -0.08, Q), em(engrenagem(0.5, 22, 0.07, M.bruto, 0.6), 0, -0.08, -0.08, Q));
  // o console de teclas, na frente de quem toca
  m.chapa(1.5, curvo([[-0.44, 0.52, 0.12], [-0.34, 0.6, 0.4], [0, 0.63, 0.5], [0.34, 0.6, 0.4], [0.44, 0.52, 0.12]], 0.045, M.madeira), curvo([[-0.46, 0.57, 0.12], [-0.36, 0.65, 0.42], [0, 0.68, 0.53], [0.36, 0.65, 0.42], [0.46, 0.57, 0.12]], 0.02, luz2), ...[1, -1].map((s) => curvo([[s * 0.46, 0.05, -0.05], [s * 0.5, 0.3, 0.06], [s * 0.44, 0.52, 0.12]], 0.03, M.latao, 6)));
  m.chapa(1.15, caixa(0.5, 0.62, 0.16, M.chapa, 0, 0.42, -0.4), caixa(0.56, 0.05, 0.2, M.latao, 0, 0.74, -0.4), em(runaNa(0.36), 0, 0.42, -0.49, 0, Math.PI));
  // os tubos em leque: o mais alto no meio
  const tubos = Array.from({ length: 11 }, (_, i) => {
    const d = Math.abs(i - 5), a = (i - 5) * 0.29, h = 1.8 - d * 0.19, r = 0.115 - d * 0.008, mt = i % 2 ? M.cobre : M.latao;
    const nota = em(coneDeLuz(0.24, 1.1, d % 2 ? facho : facho2), 0, h, 0, -Q);
    const g = m.parte(Math.sin(a) * 0.62, 0.08, -Math.cos(a) * 0.62, 1.2 + d * 0.05, T, em(cil(0.03, r, 0.24, mt, 9), 0, 0.12, 0), em(cil(r, r, h - 0.24, mt, 9), 0, 0.24 + (h - 0.24) / 2, 0), em(aro(r, 0.017, M.aco), 0, h, 0, Q), em(cil(r * 0.88, r * 0.88, 0.02, luz, 9), 0, h - 0.02, 0), ...[0, 2].map((k) => em(caixa(r * 1.1, 0.07, 0.02, luz2), Math.sin(k * Q) * r * 0.97, 0.36, Math.cos(k * Q) * r * 0.97, 0, k * Q)), nota);
    g.rotation.set(-0.16, -a, 0, 'YXZ');
    return { g, d, nota, x: g.position.x };
  });
  for (const s of [1, -1]) m.parte(s * 0.6, 0.72, -0.22, 1.6, T, em(segunda(forquilha(1.1)), 0, 0, 0, 0, 0, -s * 0.4));
  // os pés: dois foles que ele aperta a cada passo
  const pes = [1, -1].map((s, i) => { const g = m.grupo(s * 0.36, 0, 0), saco = sanfona(0.2, 0.5, 7); m.parte(0, 0.1, 0, 1.1 + i * 0.08, g, saco); m.parte(0, 0.06, 0, 1.15 + i * 0.08, g, cil(0.27, 0.23, 0.1, M.bruto, 14), em(engrenagem(0.3, 16, 0.05, M.latao, 0.7), 0, -0.02, 0, Q)); return { g, saco, f: i / 2 }; });
  const ondas = [fio, fio2, fio].map((f) => m.brilho(onda(f, 0.05)));
  return m.fim(V(0, 2.4, -0.4), (p) => {
    const ar = Math.min(1, p.ar / 0.2);
    for (const q of pes) {
      const u = p.anda / 0.9 + q.f, f = u - Math.floor(u), solto = f > 0.5 ? (f - 0.5) * 2 : 0, y = Math.max(ar * 0.12, Math.sin(solto * Math.PI) * 0.15 * p.vel);
      q.g.position.y = y;
      q.g.position.z = (0.25 - f + suave(solto)) * 0.9 * p.vel * (1 - ar);
      q.saco.scale.y = Math.max(0.2, (T.position.y - 0.22 - y) / 0.5 + 0.03 * Math.sin(p.t * 6 + q.f * 6.28));
    }
    // O básico toca um tubo da ponta; o acorde grave, os do meio; o que cura, os de dentro.
    const forca = p.k >= 0.46 && p.k < 1 ? 1 - faixa(p.k, 0.6, 1) : 0, vez = p.golpe === 0 ? 5 : -1;
    tubos.forEach((q, i) => {
      const som = forca * (p.golpe === 1 ? (q.d < 3 ? 1 : 0) : p.golpe === 2 ? (q.d > 1 && q.d < 5 ? 1 : 0) : q.d === vez ? 1 : 0), respira = 0.12 + 0.08 * Math.sin(p.t * 3 + i);
      q.g.position.set(q.x + som * 0.012 * Math.sin(p.t * 90 + i * 2), 0.08 + som * 0.09 * Math.abs(Math.sin(p.t * 40 + i)), q.g.position.z);
      q.nota.scale.set(0.4 + som * 0.6, 0.4 + som * 0.6, respira + som);
    });
    ondas.forEach((o, i) => { const k = (p.k - 0.5 - i * 0.07) / 0.36, viva = p.golpe !== 0 && p.k < 1 && k > 0 && k < 1; o.visible = viva; if (viva) { o.position.y = 0.06 + i * 0.25; o.scale.setScalar(0.6 + 3.8 * suave(k)); } });
  });
}

/** Uma lâmina de ponteiro: reta de um lado, dentada do outro, deitada no chão e apontando para -Z. */
function ponteiro(L: number, l: number): THREE.Group {
  const s = new THREE.Shape(), n = Math.round(L / 0.16);
  s.moveTo(-l * 0.5, -0.25);
  s.lineTo(-l * 0.5, L * 0.86);
  s.lineTo(0, L);
  for (let i = 0; i < n; i++) { const y = L * 0.9 - (i / n) * (L * 0.9 - 0.05); s.lineTo(l * 0.5, y); s.lineTo(l * 0.5 + 0.09, y - 0.03); }
  s.lineTo(l * 0.5, -0.25);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
  g.translate(0, 0, -0.025);
  return junto(em(junto(malha(g, M.aco), caixa(l * 0.3, L * 0.72, 0.075, M.latao, 0, L * 0.42, 0), caixa(0.026, L * 0.66, 0.085, luz2, 0, L * 0.42, 0)), 0, 0, 0, -Q));
}
/** Meia-Noite: um relógio que desliza, com ponteiros de serra e um sino em cima. */
export function meiaNoite(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.08, mola: 0.05, lugar: [0, 0.33, 0], coracao: [0, 1.18, 0.32], selo: [0, 3.05, 0, 0.56] }), T = m.T, R = 1.05;
  m.chapa(0.9, em(cil(R, R, 0.07, M.fosco, 32), 0, 0.02, 0), em(engrenagem(R + 0.16, 40, 0.1, M.latao, 0.88, 0.07), 0, 0.03, 0, Q), em(aro(R * 0.76, 0.016, luz2), 0, 0.06, 0, Q));
  const horas = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, g = m.parte(Math.sin(a) * R * 0.88, 0.075, -Math.cos(a) * R * 0.88, 0.95 + i * 0.035, T, caixa(i % 3 ? 0.045 : 0.08, 0.03, i % 3 ? 0.14 : 0.22, i % 2 ? luz : luz2)); g.rotation.y = -a; return g; });
  m.chapa(1.05, em(cil(0.24, 0.3, 0.26, M.escuro, 14), 0, 0.17, 0), em(engrenagem(0.36, 18, 0.06, M.cobre, 0.45), 0, 0.29, 0, Q), em(cil(0.27, 0.27, 0.03, M.madeira, 14), 0, 0.31, 0));
  const min = m.parte(0, 0.21, 0, 1.3, T, ponteiro(1.66, 0.19)), hor = m.parte(0, 0.14, 0, 1.25, T, ponteiro(1.02, 0.25));
  // o arco e o sino, por cima da cabeça
  m.chapa(1.4, ...[1, -1].map((s) => curvo([[s * 0.3, 0.28, -0.1], [s * 0.52, 0.9, -0.14], [s * 0.5, 1.75, -0.06], [s * 0.28, 2.34, 0], [0, 2.46, 0]], 0.04, M.escuro)), em(engrenagem(0.19, 12, 0.07, M.latao, 0.5), 0, 2.46, 0), ...[1, -1].map((s) => em(runaNa(0.24), s * 0.54, 1.3, -0.1, 0, s * Q)), em(aro(0.25, 0.016, luz2), 0, 2.46, 0));
  const sino = malha(() => new THREE.LatheGeometry([[0.06, 0.62], [0.2, 0.58], [0.28, 0.4], [0.32, 0.18], [0.44, 0.02], [0.45, -0.03], [0.4, -0.03], [0.27, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 20), M.latao);
  const pivo = m.parte(0, 2.4, 0, 1.6, T, em(junto(sino, em(aro(0.445, 0.022, M.cobre), 0, 0, 0, Q), em(aro(0.31, 0.016, luz), 0, 0.24, 0, Q), em(aro(0.09, 0.025, M.aco), 0, 0.69, 0), em(cil(0.018, 0.018, 0.45, M.aco, 5), 0, 0.15, 0), pedra(0.1, luz2, 0, -0.08, 0)), 0, -0.74, 0));
  pivo.scale.setScalar(0.92);
  const ondas = [fio2, fio, fio2].map((f) => m.brilho(onda(f, 0.05)));
  return m.fim(V(0, 1.6, 0), (p) => {
    const a = golpe(p, 1), b = golpe(p, 2), c = golpe(p, 0);
    // A volta completa anda de hora em hora; no básico, os ponteiros giram soltos, como uma serra de mesa.
    let passo = 0;
    if (b < 1) for (let n = 0; n < 12; n++) passo += faixa(b, 0.36 + n * 0.05, 0.38 + n * 0.05);
    const solto = c < 1 ? faixa(c, 0.3, 1) * TAU * 2 : 0, corre = (p.anda * 0.8) % TAU;
    min.rotation.y = -(passo / 12) * TAU - solto - corre - p.t * 0.4;
    hor.rotation.y = -(11 / 12) * TAU - (passo / 144) * TAU - solto * 0.6 - corre * 0.6 - p.t * 0.05;
    horas.forEach((h, i) => { h.position.y = 0.075 + (b < 1 ? 0.12 * Math.max(0, 1 - Math.abs(passo - i) * 2) : 0); });
    pivo.rotation.x = a < 1 ? Math.sin(Math.max(0, a - 0.38) * 22) * 0.5 * (1 - faixa(a, 0.6, 1)) - 0.35 * monte(a, 0.1, 0.36, 0.38, 0.46) : 0.06 * Math.sin(p.t * 4);
    ondas.forEach((o, i) => { const k = (a - 0.5 - i * 0.08) / 0.34, viva = a < 1 && k > 0 && k < 1; o.visible = viva; if (viva) { o.position.y = 0.1 + i * 0.5; o.scale.setScalar(0.8 + 2.4 * suave(k)); } });
  });
}

/** Lanterna Mágica: uma cabine de lanterna que flutua e projeta uma mão. */
export function lanternaMagica(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.55, flutua: 0.05, mola: 0.18, lugar: [0, 0.02, -0.08], coracao: [0, 0.42, 0.36], selo: [0, 2.95, 0, 0.56] }), T = m.T;
  m.chapa(1.05, caixa(0.98, 0.09, 1.02, M.bruto, 0, -0.04, 0), caixa(1.04, 0.045, 1.08, M.latao, 0, -0.07, 0), em(cil(0.4, 0.16, 0.18, M.escuro, 14), 0, -0.18, 0), em(engrenagem(0.46, 20, 0.06, M.latao, 0.72), 0, -0.13, 0, Q), em(aro(0.22, 0.024, luz2), 0, -0.28, 0, Q));
  m.chapa(1.2, ...[1, -1].flatMap((x) => [1, -1].map((z) => em(cil(0.03, 0.03, 1.32, M.latao, 6), x * 0.45, 0.66, z * 0.47))), caixa(0.9, 0.5, 0.06, M.chapa, 0, 0.26, 0.48), caixa(0.94, 0.05, 0.08, M.latao, 0, 0.52, 0.48), caixa(0.9, 1.25, 0.05, M.chapa, 0, 0.64, -0.48), em(runaNa(0.6), 0, 0.7, -0.515, 0, Math.PI), ...[1, -1].flatMap((s) => [caixa(0.04, 0.04, 0.94, M.latao, s * 0.45, 0.34, 0), caixa(0.02, 0.2, 0.9, M.escuro, s * 0.45, 0.1, 0), em(runaNa(0.17), s * 0.47, 0.105, 0, 0, s * Q)]));
  m.chapa(1.45, caixa(1.06, 0.06, 1.1, M.latao, 0, 1.33, 0), em(cone(0.72, 0.36, M.bruto, 4), 0, 1.53, 0, 0, Math.PI / 4), em(cil(0.12, 0.14, 0.2, M.escuro, 10), 0, 1.76, 0), em(cil(0.2, 0.1, 0.1, M.latao, 10), 0, 1.9, 0), em(aro(0.13, 0.02, luz), 0, 1.68, 0, Q));
  m.parte(0, 0.3, 0.5, 1.6, T, tubo([[0.17, 0], [0.21, 0.03], [0.21, 0.2], [0.26, 0.23], [0.26, 0.38], [0.21, 0.38]], M.escuro), em(segunda(aroDaLente(0.24)), 0, 0, 0.38));
  const dente = m.parte(0, 0.3, 0.6, 1.65, T, engrenagem(0.31, 18, 0.05, M.cobre, 0.78));
  for (const s of [1, -1]) m.parte(s * 0.34, 1.42, -0.32, 1.7, T, ...[0, 1, 2].map((i) => em(aro(0.13 - i * 0.02, 0.024, M.cobre), 0, i * 0.07, 0, Q)), em(forquilha(0.8), 0, 0.2, 0));
  // A mão de luz: palma, quatro dedos de três partes e o polegar. Aponta para +Z, com a palma para baixo.
  const mao = m.brilho(new THREE.Group()), juntas: { o: THREE.Object3D; q: number }[] = [], parte = (L: number, r: number) => em(cil(r * 0.86, r, L, solida, 7), 0, 0, L / 2, Q);
  mao.add(em(bola(0.42, solida), 0, 0, 0.1));
  (mao.children[0] as THREE.Object3D).scale.set(1.05, 0.34, 1);
  for (const [i, x] of [-0.36, -0.12, 0.12, 0.35].entries()) {
    let pai: THREE.Object3D = mao;
    const L = [0.3, 0.37, 0.36, 0.27][i] as number;
    for (let j = 0; j < 3; j++) { const n = junto(parte(L * (1 - j * 0.16), 0.115 - j * 0.013)); n.position.set(j ? 0 : x, 0, j ? L * (1.18 - j * 0.12) : 0.4); if (!j) n.rotation.y = x * 0.35; pai.add(n); juntas.push({ o: n, q: [0.85, 1.15, 0.8][j] as number }); pai = n; }
  }
  let pai: THREE.Object3D = mao;
  for (let j = 0; j < 2; j++) { const n = junto(parte(0.3, 0.125 - j * 0.015)); n.position.set(j ? 0 : -0.42, j ? 0 : -0.05, j ? 0.36 : -0.05); if (!j) n.rotation.y = -0.85; pai.add(n); juntas.push({ o: n, q: 0.75 }); pai = n; }
  const raios = [facho, facho2].map((f) => m.brilho(raioDeLuz(f)));
  // Altura, distância (fração do alvo), quanto fecha e quanto inclina.
  const AGARRA: readonly Quadro[] = [[0, [1.5, 0.45, 0.1, 0]], [0.4, [2.1, 0.95, 0, 0]], [0.5, [0.85, 1, 0.2, 0], 'bate'], [0.56, [0.85, 1, 1.05, 0]], [0.7, [2, 1, 1.05, 0]], [0.82, [2, 1, 1.05, 0]], [0.9, [0.8, 1.05, 0.2, 0.2], 'bate'], [1, [1.5, 0.45, 0.1, 0]]];
  const PALMA: readonly Quadro[] = [[0, [1.5, 0.45, 0.1, 0]], [0.34, [2.9, 1, -0.05, -0.12], 'solta'], [0.44, [2.9, 1, -0.05, -0.12]], [0.5, [0.35, 1, -0.06, 0.02], 'bate'], [0.75, [0.35, 1, -0.06, 0.02]], [1, [1.5, 0.45, 0.1, 0]]];
  const PETELECO: readonly Quadro[] = [[0, [1.5, 0.45, 0.1, 0]], [0.4, [0.95, 0.85, 0.9, 0]], [0.5, [0.85, 0.95, -0.05, 0], 'bate'], [0.7, [0.95, 0.95, 0, 0]], [1, [1.5, 0.45, 0.1, 0]]];
  return m.fim(V(0, 0.9, 0.9), (p) => {
    const [y = 0, z = 0, fecha = 0, inc = 0] = chave(p.k, [PETELECO, AGARRA, PALMA][p.golpe] as readonly Quadro[]), F = V(0, 0.3, 0.9).applyMatrix4(T.matrix), sacode = p.golpe === 1 && p.k > 0.58 && p.k < 0.84 ? 1 : 0, solta = p.k < 1 ? 0 : 1;
    dente.rotation.z = p.t * 2;
    const d = lerp(1.7, Math.max(1.8, p.longe), z);
    mao.position.set(solta * Math.sin(p.t * 1.3) * 0.25 + sacode * Math.cos(p.t * 53) * 0.06, y + solta * Math.sin(p.t * 1.7) * 0.08, d - 0.35 + sacode * Math.sin(p.t * 46) * 0.07);
    mao.rotation.set(inc, 0, sacode * Math.sin(p.t * 31) * 0.12);
    for (const j of juntas) j.o.rotation.x = j.q * fecha;
    raios.forEach((r, i) => esticar(r, F, mao.position.clone().add(V(0, 0, -0.2)), (i ? 0.2 : 0.34) * (1 + 0.05 * Math.sin(p.t * 37 + i))));
  });
}

/** Desmanche: um rolo compressor com dois rolos de serra. */
export function desmanche(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.46, mola: 0.1, lugar: [0, 0.16, -0.72], coracao: [0, 0.68, 0.02], selo: [0, 2.3, -0.3, 0.6] }), T = m.T;
  for (const s of [1, -1]) m.chapa(1.05, caixa(0.07, 0.5, 1.7, M.chapa, s * 0.66, 0.06, 0.22), caixa(0.1, 0.06, 1.8, M.latao, s * 0.66, 0.33, 0.22), caixa(0.1, 0.05, 1.8, M.latao, s * 0.66, -0.2, 0.22), em(runaNa(0.42), s * 0.705, 0.07, 0.3, 0, s * Q), ...[0.62, -0.1].map((z) => em(engrenagem(0.17, 12, 0.06, M.cobre, 0.45), s * 0.71, 0, z, 0, Q)));
  m.chapa(1.2, caixa(1.2, 0.09, 0.62, M.madeira, 0, 0.12, -0.78), caixa(1.26, 0.05, 0.68, M.latao, 0, 0.08, -0.78), em(cil(0.24, 0.24, 1, M.escuro, 12), 0, -0.22, -0.8, 0, 0, Q), ...[1, -1].map((s) => em(engrenagem(0.27, 16, 0.1, M.bruto, 0.5), s * 0.5, -0.2, -0.8, 0, Q)), curvo([[-0.4, 0.14, -0.5], [-0.36, 0.72, -0.42], [0, 0.8, -0.38], [0.36, 0.72, -0.42], [0.4, 0.14, -0.5]], 0.03, M.latao));
  // o funil, por onde a sucata entra e sai
  m.chapa(1.5, ...[0, 1, 2, 3].map((i) => { const w = junto(em(caixa(0.86, 0.46, 0.05, M.chapa), 0, 0.2, 0.42, 0.55), em(caixa(1.05, 0.05, 0.08, M.latao), 0, 0.4, 0.55, 0.55)); w.position.set(0, 0.36, 0.26); w.rotation.y = i * Q; return w; }), em(aro(0.36, 0.018, luz), 0, 0.42, 0.26, Q));
  const rolos = [0.68, -0.14].map((z, k) => {
    const g = junto(em(cil(0.24, 0.24, 1.18, M.escuro, 12), 0, 0, 0, Q));
    for (let i = 0; i < 5; i++) { const d = serra(0.44, 11, 0.07, M.aco); d.position.z = (i - 2) * 0.25 + (k ? 0.07 : -0.05); d.rotation.z = i * 0.35; g.add(d, em(aro(0.252, 0.016, luz2), 0, 0, (i - 1.5) * 0.25)); }
    g.rotation.y = Q;
    return m.parte(0, 0, z, 1.3 + k * 0.1, T, g);
  });
  const fol = [1, -1].map((s) => { const saco = sanfona(0.2, 0.5, 5), topo = cil(0.22, 0.22, 0.05, M.latao, 12); m.parte(s * 0.36, 0.12, -1.28, 1.6, T, saco, topo); return { saco, topo }; });
  // a sucata que gira no funil: entra na primeira tecla, sai pela segunda
  const cacos = Array.from({ length: 12 }, (_, i) => m.grupo(0, 0, 0)).map((g, i) => { const r = 0.09 + (i % 4) * 0.03; g.add(i % 4 === 1 ? caixa(r * 2.2, 0.03, r * 1.5, M.chapa) : i % 4 === 2 ? cil(0.03, 0.03, r * 2.4, M.aco, 6) : engrenagem(r, 9, 0.04, i % 8 ? M.latao : M.cobre, 0.5)); return { g, i, a: i * 2.399 }; });
  return m.fim(V(0, 1.4, 0.3), (p) => {
    const a = golpe(p, 1), b = golpe(p, 2), puxa = a < 1 ? monte(a, 0.2, 0.45, 0.85, 1) : 0;
    m.baixa = -Math.abs(Math.sin(p.t * 37)) * (puxa > 0.1 || p.k < 1 ? 0.02 : 0.006);
    m.inclina = b < 1 ? -0.12 * monte(b, 0.2, 0.44, 0.55, 0.8) : 0;
    for (const r of rolos) r.rotation.x = p.anda / 0.44 + p.t * 0.9 + (p.k < 1 ? p.k * (p.golpe === 0 ? 14 : 9) : 0);
    fol.forEach((g, i) => { const k = 0.8 + (puxa > 0.1 ? 0.35 : 0.12) * Math.sin(p.t * (puxa > 0.1 ? 14 : 5) + i * Math.PI); g.saco.scale.y = k; g.topo.position.y = 0.5 * k; });
    const B = V(0, 0.55, 0.26).applyMatrix4(T.matrix), longe = Math.max(2, p.longe);
    for (const { g, i, a: ang } of cacos) {
      const r = 1.2 + (i % 5) * 0.36, chao = V(Math.sin(ang) * r, 0.06, Math.cos(ang) * r);
      g.visible = (a < 1 && a > 0.25) || (b < 1 && b > 0.46);
      if (!g.visible) continue;
      if (a < 1) { const k = Math.min(1, Math.max(0, (a - 0.28 - (i / 12) * 0.4) / 0.2)); g.visible = k < 1; g.position.copy(chao).lerp(B, k * k); g.position.y += Math.sin(k * Math.PI) * 0.85; } else { const k = Math.min(1, Math.max(0, (b - 0.46 - (i / 12) * 0.06) / 0.36)); g.position.set(lerp(B.x, chao.x, k), B.y + 3.6 * 4 * k * (1 - k) * 0.8 - B.y * k + 0.06, lerp(B.z, longe + chao.z * 0.7, k)); g.visible = k > 0 && b < 0.96; }
      g.rotation.set(p.t * 9 + i, p.t * 7, i);
    }
  });
}

/** Vidro Soprado: uma bola de vidro que rola com quem veste dentro. */
export function vidroSoprado(): ModeloDeMaquina {
  const m = new Maquina({ base: 1, mola: 0.08, lugar: [0, 0.1, 0], coracao: [0, 0.42, 0.12], aPe: true, reto: true, selo: [0, 2.45, 0, 0.58] }), T = m.T, R = 0.94, bolaG = m.grupo(0, 0, 0, T);
  m.parte(0, 0, 0, 1.15, bolaG, em(engrenagem(R + 0.12, 36, 0.13, M.latao, 0.9, 0.08), 0, 0, 0, 0, Q), ...[0.075, -0.075].map((x) => em(aro(R + 0.03, 0.024, luz), x, 0, 0, 0, Q)));
  for (const [i, a] of [Math.PI / 4, -Math.PI / 4].entries()) m.parte(0, 0, 0, 1.3 + i * 0.1, bolaG, em(aro(R + 0.015, 0.026, M.cobre), 0, 0, 0, a));
  for (const s of [1, -1]) m.parte(s * (R + 0.02), 0, 0, 1.45, T, em(engrenagem(0.17, 12, 0.06, M.latao, 0.55), 0, 0, 0, 0, Q), em(aro(0.11, 0.022, luz2), s * 0.03, 0, 0, 0, Q));
  // o fole nas costas de quem sopra, com o bico por cima do ombro
  const fole = m.grupo(0, -0.18, -0.24, T), saco = sanfona(0.17, 0.3, 5), topo = cil(0.19, 0.19, 0.045, M.latao, 12);
  fole.rotation.x = -Q;
  m.parte(0, 0, 0, 1.55, fole, saco, topo);
  m.chapa(1.6, curvo([[0.12, -0.02, -0.26], [0.2, 0.2, -0.1], [0.17, 0.2, 0.2], [0.1, 0.12, 0.4]], 0.035, M.cobre), em(segunda(aroDaLente(0.1)), 0.1, 0.11, 0.44));
  const casca = m.brilho(junto(malha(() => new THREE.SphereGeometry(1, 26, 16), vidro), malha(() => new THREE.SphereGeometry(1.012, 26, 16), vidro2), em(aro(0.76, 0.03, claro, 0.9), -0.42, 0.3, 0.1, 0, -Q, 0.9)), T);
  const cacos = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, y = 1 - (i / 22) * 1.8, h = Math.sqrt(Math.max(0, 1 - y * y)), g = m.brilho(malha(() => new THREE.CircleGeometry(0.17, 3), i % 2 ? fio2 : fio)); return { g, i, d: V(Math.cos(a) * h, y, Math.sin(a) * h) }; });
  const bolhas = Array.from({ length: 6 }, (_, i) => m.brilho(malha(() => new THREE.SphereGeometry(1, 12, 8), i % 2 ? vidro : vidro2)));
  return m.fim(V(0.1, 1.15, 0.5), (p) => {
    const a = golpe(p, 1), b = golpe(p, 2), quebra = b < 1 ? faixa(b, 0.48, 0.5) * (1 - faixa(b, 0.9, 1)) : 0, inteira = 1 - quebra;
    bolaG.rotation.x = p.anda / R + (p.golpe === 0 && p.k < 1 ? faixa(p.k, 0.3, 0.9) * TAU : 0);
    casca.visible = inteira > 0.02;
    const w = 0.03 * Math.sin(p.t * 5) + 0.09 * p.agacha;
    casca.scale.set(R * inteira * (1 + w), R * inteira * (1 - w), R * inteira * (1 + w));
    const s = 0.75 + 0.3 * Math.sin(p.t * (a < 1 ? 13 : 4));
    saco.scale.y = s;
    topo.position.y = 0.31 * s;
    // A casca estilhaça, corta em volta e se refaz.
    const meio = T.position;
    for (const { g, i, d } of cacos) { g.visible = quebra > 0.02; if (!g.visible) continue; const fora = Math.sin(Math.min(1, (b - 0.5) / 0.46) * Math.PI); g.position.copy(meio).addScaledVector(d, R + fora * 1.5); g.position.y = Math.max(0.08, g.position.y - fora * 0.4); g.rotation.set(b * 22 + i, b * 28, i); g.scale.set(1, 1 + (i % 4) * 0.35, 1); }
    bolhas.forEach((g, i) => { const k = (a - 0.42 - i * 0.04) / 0.5, viva = a < 1 && k > 0 && k < 1; g.visible = viva; if (!viva) return; const q = (i / 6) * TAU; g.position.set(0.1 + Math.sin(q) * 2.4 * k, 1.1 + Math.sin(k * 5 + i) * 0.15 + k * 0.3, 0.5 + Math.cos(q) * 2.4 * k); g.scale.setScalar(0.12 + 0.34 * suave(k * 3) * (1 - faixa(k, 0.85, 1))); });
  });
}

/** Rosácea: um vitral com borda de serra nas costas. */
export function rosacea(): ModeloDeMaquina {
  const m = new Maquina({ base: 0.28, flutua: 0.06, mola: 0.05, lugar: [0, 0, 0], coracao: [0, 1.5, 0.05], selo: [0, 2.75, -0.3, 0.54] }), T = m.T, R = 0.98, g = m.grupo(0, 1.02, -0.36, T), roda = m.grupo(0, 0, 0, g);
  haste(m);
  m.parte(0, 0, 0, 1.1, roda, engrenagem(R + 0.2, 38, 0.1, M.aco, 0.88, 0.09), aro(R + 0.03, 0.04, M.latao), aro(R * 0.68, 0.022, M.escuro), aro(R * 0.34, 0.022, M.escuro), em(aro(R + 0.03, 0.018, luz), 0, 0, 0.04), em(aro(R + 0.03, 0.018, luz), 0, 0, -0.04));
  m.parte(0, 0, 0, 1.3, roda, ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return em(caixa(0.024, R * 0.67, 0.04, M.escuro), Math.cos(a) * R * 0.67, Math.sin(a) * R * 0.67, 0, 0, 0, a - Q); }), coracao(0.12).g);
  m.chapa(1.2, caixa(0.24, 0.36, 0.07, M.escuro, 0, 0.74, -0.19), em(cil(0.05, 0.05, 0.2, M.latao, 8), 0, 0.9, -0.26, Q), ...arreios());
  prato(m, 0.34, luz2);
  // os cacos: três voltas de vidro, alternando os dois elementos
  const cacos: { o: THREE.Mesh; casa: THREE.Vector3; longe: THREE.Vector3; i: number }[] = [];
  for (const [r0, r1, n] of [[0.13, 0.33, 6], [0.36, 0.665, 10], [0.7, 0.99, 12]] as const) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, meio = ((r0 + r1) / 2) * R, abre = (TAU / n) * 0.9, geo = new THREE.RingGeometry(r0 * R, r1 * R, 4, 1, a - abre / 2, abre), k = cacos.length;
    geo.translate(-Math.cos(a) * meio, -Math.sin(a) * meio, 0);
    const o = malha(geo, i % 3 === 2 && r0 > 0.3 ? claro : i % 2 ? fio2 : fio);
    roda.add(o);
    cacos.push({ o, i: k, casa: V(Math.cos(a) * meio, Math.sin(a) * meio, 0), longe: V(((((k * 7) % 28) / 28) - 0.5) * 2.4, ((k * 11) % 10) * 0.09, 1.4 + (((k * 13) % 28) / 28) * 2.6) });
  }
  const cones = [coneDeLuz(1.35, 3.9, facho), coneDeLuz(0.9, 3.9, facho2), coneDeLuz(0.45, 3.6, facho)].map((q) => m.brilho(q, T));
  const inverso = new THREE.Matrix4(), alvo = V();
  return m.fim(V(0, 1.3, 0.8), (p) => {
    const a = golpe(p, 1), b = golpe(p, 2), c = golpe(p, 0), frente = b < 1 ? monte(b, 0.08, 0.42, 0.86, 1) : 0, giro = p.t * 0.35 + (a < 1 ? faixa(a, 0.05, 0.95) * TAU * 2 : 0) + (b < 1 ? faixa(b, 0.2, 0.95) * TAU * 1.5 : 0) + (c < 1 ? faixa(c, 0.1, 0.8) * 2 : 0);
    g.position.set(0, lerp(1.02, 0.92, frente) + Math.sin(frente * Math.PI) * 0.75, lerp(-0.36, 1, frente));
    g.rotation.x = -0.1 * (1 - frente);
    roda.rotation.z = giro;
    g.updateMatrix();
    roda.updateMatrix();
    inverso.multiplyMatrices(g.matrix, roda.matrix).invert();
    for (const q of cacos) {
      const atraso = (q.i % 10) * 0.012, fora = a < 1 ? monte(a, 0.46 + atraso, 0.62 + atraso, 0.74 + atraso, 0.92 + atraso * 0.6) : c < 1 && q.i === 3 ? monte(c, 0.42, 0.55, 0.62, 0.95) : 0;
      q.o.position.copy(q.casa);
      if (fora > 0.001) q.o.position.lerp(alvo.copy(q.longe).applyMatrix4(inverso), fora);
      q.o.scale.setScalar(1 + 0.35 * fora);
      q.o.rotation.set(fora * (4 + q.i), fora * (3 + (q.i % 5)), 0);
    }
    const f = batendo(p, 2) ? faixa(b, 0.5, 0.56) * (1 - faixa(b, 0.78, 0.92)) : 0;
    cones.forEach((q, i) => { q.visible = f > 0.01; if (!q.visible) return; q.position.set(0, 0.92, 1); q.rotation.x = 0.1; q.scale.set(f * (1 + 0.06 * Math.sin(p.t * 47 + i * 2)), f * (1 + 0.06 * Math.sin(p.t * 53 + i)), f); });
  });
}
