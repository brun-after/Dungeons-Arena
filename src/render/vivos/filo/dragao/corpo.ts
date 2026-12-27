// 27/12/2026 (D-256): o corpo comum dos dragões: um tubo só da ponta da cauda à nuca, as pernas com músculo, a cabeça com
// a mandíbula cheia de dentes e as asas de quatro dedos. Cada dimensão muda as medidas, a pele e o que cresce por cima
// (vestes.ts).

import * as THREE from 'three';
import { aceso, esfera, metal, seg, V } from '../../sombrio-base';
import { CAUDA, LADOS, NECK, nomeDoLado, type Esqueleto, type Lado, type Medidas } from './esqueleto';
import { Pele, type P3, type Pesos, type Secao, type Tubo } from './malha';

export interface Tecidos { couro: THREE.Material; membrana: THREE.Material; chifre: THREE.Material; garra: THREE.Material; dente: THREE.Material; olho: number }
export interface CorpoMontado {
  pele: Pele; espinha: Tubo; cranio: Tubo; queixo: Tubo; ossos: Esqueleto; medidas: Medidas;
  /** O comprimento, na espinha, do começo do osso (0 = a ponta da cauda, 1 = a nuca). */
  t: { cauda: (i: number) => number; quadril: number; cintura: number; peito: number; ombros: number; pescoco: (i: number) => number };
  /** Um ponto do crânio (as medidas da cabeça, com a origem na nuca) no espaço do corpo. */
  naCabeca: (x: number, y: number, z: number) => THREE.Vector3;
}

const quina = (forca: number) => (a: number): number => 1 + forca * (1 / Math.pow(Math.sin(a) ** 4 + Math.cos(a) ** 4, 0.25) - 1);
const mistura = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Uma ponta curva (garra, dente, chifre, espinho): um cone vergado de `a` a `c` por `b`. */
export function espora(de: THREE.Vector3, meio: THREE.Vector3, ate: THREE.Vector3, raio: number, m: THREE.Material, lados = 7, achata = 1, passos = 7): THREE.Mesh {
  const n = seg(passos, 3), k = seg(lados, 4), curva = new THREE.QuadraticBezierCurve3(de, meio, ate), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const plano = meio.clone().sub(de).cross(ate.clone().sub(de));
  if (plano.lengthSq() < 1e-10) plano.set(1, 0, 0);
  plano.normalize();
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = curva.getPoint(t), d = curva.getTangent(t), v = d.clone().cross(plano).normalize(), r = raio * Math.pow(1 - t, 0.8) + 0.0008;
    for (let j = 0; j <= k; j++) {
      const a = (j / k) * Math.PI * 2, p = c.clone().addScaledVector(plano, Math.cos(a) * r * achata).addScaledVector(v, Math.sin(a) * r);
      pos.push(p.x, p.y, p.z);
      uv.push(j / k, t);
      if (i < n && j < k) { const q = i * (k + 1) + j, w = q + k + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

function espinha(pele: Pele, e: Esqueleto, m: Medidas, couro: THREE.Material): Tubo {
  const p = e.pontos, s: Secao[] = [], q = m.cauda, g = m.grossura;
  const em = (v: THREE.Vector3, dy = 0): P3 => [v.x, v.y + dy, v.z];
  // a cauda, da ponta para a base
  const rc = [0.3, 0.235, 0.185, 0.145, 0.115, 0.09, 0.068, 0.05, 0.022];
  for (let i = CAUDA; i >= 1; i--) {
    const v = p.cauda[i] ?? V(), r = (rc[i] ?? 0.05) * mistura(1, q, 0.8), osso = `cauda${String(i - 1)}`;
    s.push({ p: em(v), rx: r, cima: r * 1.08, baixo: r * 0.92, pesos: i === CAUDA ? { [osso]: 1 } : { [osso]: 0.5, [`cauda${String(i)}`]: 0.5 } });
  }
  const b = m.ventre, k = m.peito;
  s.push({ p: em(p.cauda[0] ?? V(), 0.02), rx: 0.31 * mistura(1, q, 0.6), cima: 0.31, baixo: 0.29, pesos: { cauda0: 0.45, apoio: 0.55 } });
  s.push({ p: [0, 1.08, -0.46], rx: 0.37 * mistura(1, b, 0.5), cima: 0.34, baixo: 0.34 * mistura(1, b, 0.4), pesos: { apoio: 1 } });
  s.push({ p: [0, 1.1, -0.14], rx: 0.37 * b, cima: 0.34, baixo: 0.39 * b, pesos: { apoio: 0.55, peito: 0.2, folego: 0.25 } });
  s.push({ p: [0, 1.12, 0.14], rx: 0.44 * mistura(k, b, 0.4), cima: 0.38 * mistura(1, k, 0.5), baixo: 0.49 * mistura(k, b, 0.5), pesos: { peito: 0.5, folego: 0.5 } });
  s.push({ p: [0, 1.15, 0.42], rx: 0.46 * k, cima: 0.4 * mistura(1, k, 0.6), baixo: 0.5 * k, pesos: { peito: 0.8, folego: 0.2 } });
  const rn = [0.32, 0.255, 0.205, 0.178, 0.162, 0.156];
  for (let i = 0; i < NECK; i++) {
    const v = p.pescoco[i] ?? V(), r = (rn[i] ?? 0.16) * g;
    s.push({ p: em(v, i ? 0 : -0.03), rx: r, cima: r * 1.02, baixo: r * (i ? 1.12 : 1.3), pesos: { [`pescoco${String(i)}`]: 0.5, [i ? `pescoco${String(i - 1)}` : 'peito']: 0.5 } });
  }
  const h = m.cabeca;
  s.push({ p: em(p.cabeca, 0.01), rx: 0.15 * mistura(g, h, 0.5), cima: 0.15 * h, baixo: 0.15 * h, pesos: { cabeca: 0.6, [`pescoco${String(NECK - 1)}`]: 0.4 } });
  // o lombo faz quilha, e o tronco tem costelas que o couro deixa ver
  const n = s.length - 1, doTronco = (t: number) => Math.exp(-(((t * n - 10.2) / 1.6) ** 2));
  return pele.tubo(couro, s, {
    lados: 26, passos: 6,
    forma: (a, t) => 1 + 0.07 * Math.pow(Math.max(0, -Math.cos(a)), 10) + doTronco(t) * (0.022 * Math.sin(t * n * 21) * Math.max(0, Math.sin(a) ** 2 - 0.15) + 0.05 * Math.max(0, -Math.cos(a)) * Math.sin(a) ** 2),
    tom: (a, t) => 0.82 - 0.2 * Math.cos(a) - 0.1 * doTronco(t) * Math.max(0, Math.cos(a)),
  });
}

function pernas(pele: Pele, e: Esqueleto, m: Medidas, x: Tecidos): void {
  const k = m.pernas, ps = e.pontos;
  for (const l of LADOS) {
    const n = nomeDoLado(l), fora = V(l, 0.12, 0);
    const s = (v: THREE.Vector3, d: P3, rx: number, cima: number, pesos: Pesos, baixo = cima): Secao => ({ p: [v.x + l * d[0], v.y + d[1], v.z + d[2]], rx: rx * k, cima: cima * k, baixo: baixo * k, pesos });
    const tom = (a: number, t: number) => (0.76 - 0.16 * Math.cos(a)) * (0.8 + 0.2 * Math.min(1, t * 3));
    const f = ps.frente[l], B = `braco_${n}`, A = `ante_${n}`, M = `mao_${n}`;
    pele.tubo(x.couro, [
      s(f.raiz, [-0.2, 0.24, -0.04], 0.1, 0.08, { peito: 1 }), s(f.raiz, [-0.02, 0.1, 0], 0.29, 0.17, { peito: 0.65, [B]: 0.35 }), s(f.raiz, [0.05, -0.12, -0.05], 0.235, 0.15, { [B]: 0.9, peito: 0.1 }),
      s(f.meio, [0, 0.02, -0.02], 0.15, 0.13, { [B]: 0.5, [A]: 0.5 }), s(f.meio, [0.005, -0.13, 0.05], 0.155, 0.125, { [A]: 1 }), s(f.fim, [0, 0.06, -0.02], 0.098, 0.092, { [A]: 0.8, [M]: 0.2 }),
      s(f.fim, [0, -0.06, 0.02], 0.1, 0.105, { [M]: 0.9, [A]: 0.1 }), s(f.chao, [0, 0.085, -0.03], 0.1, 0.12, { [M]: 1 }), s(f.chao, [0, 0.055, 0.05], 0.04, 0.06, { [M]: 1 }),
    ], { dorso: fora, lados: 16, passos: 4, paraOFim: true, tom });
    const t = ps.tras[l], C = `coxa_${n}`, N = `canela_${n}`, P = `pe_${n}`;
    pele.tubo(x.couro, [
      s(t.raiz, [-0.2, 0.22, 0], 0.12, 0.08, { apoio: 1 }), s(t.raiz, [0, 0.07, 0.02], 0.34, 0.19, { apoio: 0.55, [C]: 0.45 }), s(t.raiz, [0.1, -0.13, 0.12], 0.29, 0.18, { [C]: 0.92, apoio: 0.08 }),
      s(t.meio, [0, 0.01, -0.02], 0.17, 0.14, { [C]: 0.5, [N]: 0.5 }), s(t.meio, [0, -0.12, -0.17], 0.145, 0.12, { [N]: 1 }), s(t.fim, [0, 0.03, 0.03], 0.085, 0.082, { [N]: 0.55, [P]: 0.45 }),
      s(t.fim, [0.01, -0.12, 0.05], 0.085, 0.085, { [P]: 1 }), s(t.chao, [0, 0.085, -0.05], 0.1, 0.12, { [P]: 1 }), s(t.chao, [0, 0.055, 0.04], 0.04, 0.06, { [P]: 1 }),
    ], { dorso: fora, lados: 16, passos: 4, paraOFim: true, tom });
    // os dedos, arqueados, com a garra cravada
    for (const [pt, osso, g] of [[f, M, 1], [t, P, 1.06]] as const) for (let i = 0; i < 4; i++) {
      const tras = i === 3, a = tras ? Math.PI + l * 0.35 : (i - 1) * 0.42 + l * 0.12, z = Math.cos(a), h = Math.sin(a), q = k * g * (tras ? 0.72 : i === 1 ? 1.1 : 1);
      const no = (d: number, y: number) => V(pt.chao.x + h * d * q, y * q, pt.chao.z + z * d * q);
      const sec = (d: number, y: number, r: number): Secao => { const v = no(d, y); return { p: [v.x, v.y, v.z], rx: r * q, cima: r * q, pesos: { [osso]: 1 } }; };
      pele.tubo(x.couro, [sec(0.0, 0.085, 0.05), sec(0.09, 0.105, 0.05), sec(0.18, 0.07, 0.045), sec(0.225, 0.05, 0.03)], { lados: 9, passos: 2, paraOFim: true, estica: 1.4 });
      pele.peca(espora(no(0.19, 0.068), no(0.3, 0.115), no(0.36, 0.0), 0.036 * q, x.garra), { [osso]: 1 });
    }
    // o esporão do cotovelo
    const c = f.meio;
    pele.peca(espora(V(c.x, c.y + 0.03, c.z - 0.08), V(c.x + l * 0.02, c.y + 0.1, c.z - 0.26), V(c.x + l * 0.04, c.y + 0.24, c.z - 0.36), 0.045 * k, x.chifre), { [B]: 0.5, [A]: 0.5 });
  }
}

function cabeca(pele: Pele, e: Esqueleto, m: Medidas, x: Tecidos): Pick<CorpoMontado, 'cranio' | 'queixo' | 'naCabeca'> {
  const h = m.cabeca, o = e.pontos.cabeca, C: Pesos = { cabeca: 1 }, J: Pesos = { mandibula: 1 };
  const no = (px: number, y: number, z: number) => V(o.x + px * h, o.y + y * h, o.z + z * h);
  const s = (z: number, y: number, rx: number, cima: number, baixo: number, pesos: Pesos): Secao => { const p = no(0, y, z); return { p: [p.x, p.y, p.z], rx: rx * h, cima: cima * h, baixo: baixo * h, pesos }; };
  const cranio = pele.tubo(x.couro, [
    s(-0.2, 0.04, 0.09, 0.09, 0.1, C), s(-0.1, 0.05, 0.19, 0.15, 0.15, C), s(0.04, 0.06, 0.215, 0.17, 0.13, C), s(0.17, 0.05, 0.185, 0.16, 0.1, C), s(0.3, 0.02, 0.14, 0.115, 0.075, C),
    s(0.44, -0.005, 0.12, 0.09, 0.062, C), s(0.56, -0.01, 0.118, 0.098, 0.06, C), s(0.65, -0.022, 0.085, 0.07, 0.05, C), s(0.685, -0.035, 0.02, 0.02, 0.02, C),
  ], { lados: 20, passos: 4, estica: 1.6, forma: quina(0.75), tom: (a, t) => 0.86 - 0.16 * Math.cos(a) - 0.42 * Math.exp(-(((t - 0.36) / 0.07) ** 2) - ((Math.abs(Math.sin(a)) - 0.95) / 0.2) ** 2) });
  const queixo = pele.tubo(x.couro, [
    s(-0.08, -0.07, 0.13, 0.05, 0.07, { cabeca: 0.6, mandibula: 0.4 }), s(0.04, -0.105, 0.17, 0.045, 0.075, J), s(0.2, -0.125, 0.135, 0.04, 0.07, J), s(0.38, -0.115, 0.1, 0.038, 0.058, J), s(0.54, -0.1, 0.088, 0.036, 0.06, J), s(0.615, -0.09, 0.03, 0.02, 0.03, J),
  ], { lados: 16, passos: 3, estica: 1.6, forma: quina(0.6) });
  const carne = metal('#7a1420', 951, 0.02, 0.42);
  // o céu da boca, a língua e o escuro da garganta
  const por = (m2: THREE.Material, r: number, d: P3, em: P3, pesos: Pesos) => { const b = new THREE.Mesh(esfera(r * h, 14, 10), m2); b.scale.set(...d); b.position.copy(no(...em)); pele.peca(b, pesos); };
  por(carne, 0.1, [1, 0.22, 2.7], [0, -0.055, 0.32], C);
  por(carne, 0.1, [0.95, 0.24, 2.6], [0, -0.09, 0.3], J);
  pele.peca(espora(no(0, -0.09, 0.08), no(0, -0.02, 0.32), no(0, -0.05, 0.56), 0.05 * h, carne, 8, 1.4), J);
  // os dentes: os de cima por fora, as presas na frente e atrás delas a fila miúda
  for (const l of LADOS) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8, z = mistura(0.12, 0.62, t), lar = z < 0.44 ? mistura(0.168, 0.112, (z - 0.12) / 0.32) : mistura(0.112, 0.068, ((z - 0.44) / 0.18) ** 2);
      const c = (i === 7 ? 0.135 : i === 4 ? 0.105 : 0.06 + 0.02 * (i % 2)), y = -0.045;
      pele.peca(espora(no(l * lar, y, z), no(l * (lar + 0.018), y - c * 0.6, z + 0.012), no(l * (lar - 0.004), y - c, z - 0.022), 0.017 * h * (c > 0.1 ? 1.4 : 1), x.dente, 6, 1, 4), C);
      if (i > 7) continue;
      const zb = mistura(0.16, 0.575, i / 7), lb = mistura(0.135, 0.062, (i / 7) ** 1.6), cb = i === 6 ? 0.115 : 0.05 + 0.018 * (i % 2);
      pele.peca(espora(no(l * lb, -0.098, zb), no(l * (lb + 0.014), -0.098 + cb * 0.6, zb + 0.01), no(l * lb, -0.098 + cb, zb - 0.015), 0.015 * h * (cb > 0.1 ? 1.4 : 1), x.dente, 6, 1, 4), J);
    }
    // a órbita funda, o olho aceso de pupila em fenda, a sobrancelha de osso e as narinas
    por(metal('#07060a', 952, 0, 0.9), 0.062, [0.55, 0.8, 1.15], [l * 0.172, 0.1, 0.165], C);
    por(aceso(x.olho, 1.25), 0.036, [0.6, 0.78, 1.1], [l * 0.19, 0.1, 0.172], C);
    por(metal('#07060a', 952, 0, 0.9), 0.028, [0.35, 1.05, 0.28], [l * 0.21, 0.1, 0.178], C);
    const cenho = (a: P3, b: P3, c: P3, r: number) => { pele.peca(espora(no(l * a[0], a[1], a[2]), no(l * b[0], b[1], b[2]), no(l * c[0], c[1], c[2]), r * h, x.chifre, 8, 1.2), C); };
    cenho([0.095, 0.115, 0.36], [0.23, 0.2, 0.16], [0.27, 0.23, -0.12], 0.042);
    cenho([0.17, -0.02, 0.1], [0.27, -0.03, -0.06], [0.33, 0.03, -0.24], 0.045);
    por(metal('#07060a', 952, 0, 0.9), 0.021, [0.8, 0.7, 1.5], [l * 0.066, 0.062, 0.6], C);
    // a narina tem uma aba, e o canto da mandíbula, um espinho
    cenho([0.04, 0.085, 0.53], [0.085, 0.115, 0.6], [0.06, 0.06, 0.665], 0.022);
    pele.peca(espora(no(l * 0.13, -0.13, 0.08), no(l * 0.2, -0.21, -0.02), no(l * 0.24, -0.21, -0.18), 0.036 * h, x.chifre), J);
  }
  // o fôlego que acende no fundo da boca
  const luz = new THREE.Mesh(esfera(0.085 * h, 12, 8), aceso(x.olho, 1.7));
  luz.position.copy(no(0, -0.065, 0.24));
  luz.scale.set(1, 0.8, 1.5);
  pele.peca(luz, { bafo: 1 });
  return { cranio, queixo, naCabeca: no };
}

function asas(pele: Pele, e: Esqueleto, m: Medidas, x: Tecidos): void {
  for (const l of LADOS) {
    const n = nomeDoLado(l), a = e.pontos.asa[l], k = m.asa, S = `asa_${n}`, A = `asaante_${n}`, D = (i: number) => `dedo${String(i)}_${n}`;
    const s = (v: THREE.Vector3, r: number, pesos: Pesos, d: P3 = [0, 0, 0]): Secao => ({ p: [v.x + l * d[0], v.y + d[1], v.z + d[2]], rx: r * k, cima: r * k, pesos });
    const meio = (p: THREE.Vector3, q: THREE.Vector3, t: number) => p.clone().lerp(q, t);
    // o braço com o músculo do ombro até o punho
    pele.tubo(x.couro, [s(a.ombro, 0.09, { peito: 1 }, [-0.12, -0.16, 0]), s(a.ombro, 0.15, { peito: 0.6, [S]: 0.4 }), s(meio(a.ombro, a.cotovelo, 0.4), 0.115, { [S]: 1 }), s(a.cotovelo, 0.082, { [S]: 0.5, [A]: 0.5 }), s(meio(a.cotovelo, a.punho, 0.3), 0.086, { [A]: 1 }), s(a.punho, 0.06, { [A]: 0.9, [D(1)]: 0.1 }), s(a.punho, 0.02, { [A]: 1 }, [0.05, 0.03, 0.02])],
      { dorso: V(0, 0, 1), lados: 12, passos: 4, paraOFim: true });
    pele.peca(espora(a.punho.clone(), a.punho.clone().add(V(l * 0.04, 0.16, 0.12).multiplyScalar(k)), a.punho.clone().add(V(-l * 0.02, 0.22, 0.3).multiplyScalar(k)), 0.05 * k, x.garra), { [A]: 1 });
    // os dedos vergam para baixo, como vara com peso
    const noDedo = (i: number, t: number): THREE.Vector3 => { const f = a.dedos[i] ?? a.punho; return a.punho.clone().lerp(f, t).add(V(0, 0.16 * k * Math.sin(t * Math.PI) * (i === 3 ? 0.4 : 1), 0)); };
    for (let i = 0; i < 4; i++) {
      const w: Pesos = { [D(i)]: 1 };
      pele.tubo(x.couro, [s(noDedo(i, 0), 0.05, { [A]: 0.6, [D(i)]: 0.4 }), s(noDedo(i, 0.28), 0.034, w), s(noDedo(i, 0.33), 0.044, w), s(noDedo(i, 0.65), 0.026, w), s(noDedo(i, 0.7), 0.032, w), s(noDedo(i, 0.98), 0.012, w)], { dorso: V(0, 1, 0.1), lados: 7, passos: 2, paraOFim: true });
      const fim = noDedo(i, 0.97), d = noDedo(i, 0.97).sub(noDedo(i, 0.85)).normalize();
      pele.peca(espora(fim, fim.clone().addScaledVector(d, 0.09 * k), fim.clone().addScaledVector(d, 0.17 * k).add(V(0, -0.05 * k, 0)), 0.02 * k, x.garra, 5), w);
    }
    // a pele entre os dedos, com a beira em arco e a barriga que o ar enche
    const painel = (de: (t: number) => THREE.Vector3, ate: (t: number) => THREE.Vector3, wa: (t: number) => Pesos, wb: (t: number) => Pesos, funda: number, bojo: number) => {
      pele.folha(x.membrana, 9, 9, (u0, v) => {
        const u = l > 0 ? u0 : 1 - u0, o = Math.sin(u * Math.PI), t = v * (1 - funda * Math.pow(o, 0.8));
        const p = de(t).lerp(ate(t), u), c = u * u * (3 - 2 * u);
        p.y -= bojo * k * o * v;
        const w: Record<string, number> = {};
        for (const [q, z] of Object.entries(wa(t))) w[q] = z * (1 - c);
        for (const [q, z] of Object.entries(wb(t))) w[q] = (w[q] ?? 0) + z * c;
        return { p, uv: [u, 1 - v], pesos: w, tom: 0.78 + 0.22 * o };
      });
    };
    for (let i = 0; i < 3; i++) painel((t) => noDedo(i, t * 0.97), (t) => noDedo(i + 1, t * 0.97), () => ({ [D(i)]: 1 }), () => ({ [D(i + 1)]: 1 }), 0.24, 0.1);
    // do último dedo ao flanco, e do cotovelo ao ombro
    const lar = e.pontos.asa[1].ombro.x, flanco = V(l * lar * 1.05, 1.2, -0.62), costas = V(l * lar * 0.72, 1.44, -0.34);
    painel((t) => noDedo(3, t * 0.97), (t) => a.cotovelo.clone().lerp(flanco, t), (t) => ({ [D(3)]: t, [A]: 1 - t }), (t) => ({ [S]: 0.5 * (1 - t), [A]: 0.5 * (1 - t), apoio: t }), 0.2, 0.08);
    painel((t) => a.cotovelo.clone().lerp(flanco, t), (t) => a.ombro.clone().lerp(costas, t), (t) => ({ [S]: 1 - t, apoio: t }), (t) => ({ [S]: 0.4 * (1 - t), peito: 1 - 0.4 * (1 - t) }), 0.1, 0.03);
    // a prega da frente, do ombro ao punho
    painel((t) => a.cotovelo.clone().lerp(meio(a.ombro, a.punho, 0.5).add(V(0, 0, 0.16 * k)), t), (t) => a.punho.clone().lerp(meio(a.ombro, a.punho, 0.72).add(V(0, 0, 0.14 * k)), t), () => ({ [S]: 0.5, [A]: 0.5 }), () => ({ [A]: 1 }), 0.05, 0);
  }
}

/** Monta a pele do corpo inteiro; quem veste acrescenta as peças antes de `pele.montar`. */
export function montarCorpo(e: Esqueleto, m: Medidas, x: Tecidos): CorpoMontado {
  const pele = new Pele(e.indice), tubo = espinha(pele, e, m, x.couro);
  pernas(pele, e, m, x);
  const c = cabeca(pele, e, m, x);
  asas(pele, e, m, x);
  const n = CAUDA + 4 + NECK + 1;
  return {
    pele, espinha: tubo, ossos: e, medidas: m, ...c,
    t: { cauda: (i) => (CAUDA - i) / n, quadril: (CAUDA + 1) / n, cintura: (CAUDA + 2) / n, peito: (CAUDA + 3) / n, ombros: (CAUDA + 4) / n, pescoco: (i) => (CAUDA + 5 + i) / n },
  };
}
export type { Lado };
