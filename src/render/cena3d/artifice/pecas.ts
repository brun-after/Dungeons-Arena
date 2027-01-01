// Os sete construtos e os quatro encaixes com peça própria (marco 63, 23/12/2026, D-239). Cada um é um conjunto de peças
// que não se tocam: a luz da runa segura as placas no ar. Quando ela apaga, as peças caem e viram destroços.

import * as THREE from 'three';
import type { Peca } from '../../../combat/artifice/dados';
import { chave, dispor, fazerBraco, type Braco, type Quadro } from './braco';
import { aro, aroDaLente, bola, caixa, cil, coracao, cupula, curvo, disco, em, engrenagem, fio, forquilha, garra, junto, luz, M, malha, pedra, placa, Q, sanfona, segunda, TAU, tubo, V, veu, vidro } from './materiais';
import { couracaDoCano, cristal, luneta } from './kingmachina';
import { deitar, Montador, type Modelo } from './pose';

export type Modo = 'vestido' | 'plantado';

// ---------- os canos ----------
function cano(m: Montador, s: number, y: number, z0: number, king = false): { roda: THREE.Mesh; meio: THREE.Group; boca: THREE.Group } {
  const roda = engrenagem(0.17 * s, 14, 0.035 * s, M.latao, 0.7);
  roda.position.z = 0.02 * s;
  const culatra = m.peca(0, y, z0, tubo([[0.05, -0.16], [0.12, -0.13], [0.135, 0], [0.12, 0.1], [0.095, 0.12]], M.escuro, s), roda);
  for (const l of [1, -1]) culatra.add(caixa(0.02 * s, 0.13 * s, 0.24 * s, M.chapa, l * 0.155 * s, 0, 0.03 * s), caixa(0.012 * s, 0.035 * s, 0.17 * s, luz, l * 0.168 * s, 0, 0.03 * s));
  const meio = m.peca(0, y, z0 + 0.24 * s, tubo([[0.075, -0.08], [0.1, -0.07], [0.1, 0.07], [0.075, 0.08]], M.chapa, s), aro(0.103 * s, 0.014 * s, M.latao));
  const boca = m.peca(0, y, z0 + 0.45 * s, tubo([[0.07, -0.09], [0.085, -0.08], [0.085, 0.03], [0.125, 0.1], [0.13, 0.13], [0.095, 0.13], [0.06, 0.02]], M.escuro, s), em(aro(0.128 * s, 0.015 * s, M.latao), 0, 0, 0.125 * s));
  m.brilho(deitar(cil(0.048 * s, 0.048 * s, 0.62 * s, luz, 8)), 0, y, z0 + 0.22 * s);
  if (king) {
    culatra.add(couracaDoCano(s));
    boca.add(em(aro(.133*s,.016*s,M.aco),0,0,.106*s),em(aro(.094*s,.008*s,luz),0,0,.13*s));
  }
  return { roda, meio, boca };
}
function canhao(modo: Modo, king = false): Modelo {
  const m = new Montador();
  if (modo === 'vestido') {
    const c = cano(m, 0.82, 0, 0.06, king);
    return m.fim('braco', V(0, 0, 0.62), m.selo(0, king ? 0.59 : 0.4, 0, 0.34), ({ t, tranco: a }) => { c.roda.rotation.z = t * 1.5 + a * 6; c.boca.position.z = 0.43 - a * 0.1; c.meio.position.z = 0.257 - a * 0.05; });
  }
  const s = 1.35, y = 0.62, c = cano(m, s, y, -0.16, king), nuc = coracao(0.1);
  m.peca(0, 0.4, 0, cil(0.17, 0.2, 0.07, M.escuro), caixa(0.06, 0.26, 0.1, M.latao, 0.24, 0.17, 0), caixa(0.06, 0.26, 0.1, M.latao, -0.24, 0.17, 0), caixa(0.5, 0.05, 0.1, M.latao, 0, 0.05, 0));
  m.peca(0, 0.26, 0, nuc.g);
  for (let i = 0; i < 3; i++) m.peca(0, 0, 0, garra(0.44, 0.24, M.escuro, 0.05)).rotation.y = (i * TAU) / 3 + Math.PI;
  return m.fim('chao', V(0, y, 0.68), m.selo(0, 1.22, 0, 0.58), ({ t, tranco: a }) => { nuc.girar(t); c.roda.rotation.z = t * 1.5 + a * 6; c.boca.position.z = -0.16 + (0.45 - a * 0.13) * s; c.meio.position.z = -0.16 + (0.24 - a * 0.06) * s; });
}

// ---------- a barreira ----------
function barreira(modo: Modo): Modelo {
  const m = new Montador(), lista: [THREE.Group, number][] = [];
  if (modo === 'vestido') {
    for (const [i, a] of [-0.62, 0, 0.62].entries()) {
      const p = m.peca(Math.sin(a) * 0.56, i === 1 ? 0.6 : 0.55, Math.cos(a) * 0.56, placa(0.34, i === 1 ? 0.78 : 0.62));
      p.rotation.y = a;
      lista.push([p, p.position.y]);
    }
    m.brilho(malha(() => new THREE.CylinderGeometry(0.58, 0.58, 0.5, 14, 1, true, -0.85, 1.7), veu), 0, 0.56, 0);
    return m.fim('corpo', V(0, 0.6, 0.6), m.selo(0, 1.34, 0.4, 0.32), ({ t, tranco: a }) => { lista.forEach(([p, y], i) => { p.position.y = y + Math.sin(t * 1.8 + i) * 0.018; p.scale.setScalar(1 + a * 0.07); }); });
  }
  for (let i = -2; i <= 2; i++) {
    const alto = 1.16 - Math.abs(i) * 0.1, p = m.peca(i * 0.58, alto * 0.47, i % 2 ? 0.07 : 0, placa(0.52, alto, 0.07));
    p.rotation.set(-0.05, -i * 0.05, 0);
    lista.push([p, p.position.y]);
  }
  m.brilho(malha(() => new THREE.PlaneGeometry(2.9, 0.82), veu), 0, 0.5, 0.03);
  return m.fim('chao', V(0, 0.6, 0.1), m.selo(0, 1.5, 0, 0.58), ({ t, tranco: a }) => { lista.forEach(([p, y], i) => { p.position.y = y + Math.sin(t * 1.4 + i * 0.9) * 0.012; p.position.z = (i % 2 ? 0.07 : 0) - a * 0.05; }); });
}

// ---------- a bobina ----------
function corpoDaBobina(m: Montador): (t: number, a: number) => void {
  const roda = deitar(engrenagem(0.36, 20, 0.05, M.latao, 0.78));
  m.peca(0, 0.07, 0, cil(0.3, 0.24, 0.1, M.escuro), roda);
  m.brilho(cil(0.055, 0.045, 0.72, luz, 8), 0, 0.46, 0);
  const aneis = [0, 1, 2, 3, 4].map((i) => m.peca(0, 0.2 + i * 0.13, 0, ...[0, 0.036].map((d) => em(aro(0.2 - i * 0.024, 0.02, d ? M.latao : M.cobre), 0, d, 0, Q))));
  const topo = m.peca(0, 0.86, 0, forquilha(1.05));
  m.brilho(pedra(0.06, luz), 0, 1.17, 0);
  return (t, a) => {
    aneis.forEach((g, i) => { g.position.y = 0.2 + i * 0.13 + Math.sin(t * 3 - i * 0.8) * 0.018 * (1 + a * 3); });
    topo.rotation.y = t * 0.8;
    topo.position.x = Math.sin(t * 60) * 0.006 * (0.4 + a * 2);
    roda.rotation.z = -t * 0.4;
  };
}
function bobina(modo: Modo): Modelo {
  const m = new Montador();
  if (modo === 'plantado') {
    const mover = corpoDaBobina(m);
    return m.fim('chao', V(0, 1.17, 0), m.selo(0, 1.56, 0, 0.58), ({ t, tranco }) => { mover(t, tranco); });
  }
  m.peca(0, 0, -0.02, caixa(0.2, 0.2, 0.07, M.escuro), caixa(0.12, 0.016, 0.075, luz, 0, 0.04, 0), caixa(0.12, 0.016, 0.075, luz, 0, -0.03, 0));
  const lados = [1, -1].map((l) => {
    const g = m.peca(l * 0.14, 0.08, -0.05, ...[0, 1, 2, 3].map((i) => em(aro(0.052 - i * 0.006, 0.013, M.cobre), 0, i * 0.05, 0, Q)), em(cil(0.02, 0.016, 0.22, M.escuro, 6), 0, 0.08, 0), em(forquilha(0.62), 0, 0.2, 0));
    g.rotation.z = -l * 0.42;
    return g;
  });
  const arco = m.brilho(curvo([[-0.3, 0.44, -0.05], [0, 0.51, -0.05], [0.3, 0.44, -0.05]], 0.011, fio));
  return m.fim('costas', V(0, 0.45, 0), m.selo(0, 0.42, -0.02, 0.36), ({ t, tranco: a }) => { arco.visible = Math.sin(t * 23) > -0.4; for (const g of lados) g.scale.setScalar(1 + a * 0.12); });
}

// ---------- o fole ----------
function fole(modo: Modo): Modelo {
  const m = new Montador(), v = modo === 'vestido', s = v ? 0.66 : 1, y0 = v ? -0.24 : 0.26;
  const saco = sanfona(0.24 * s, 0.4 * s, 5), aros = [0, 1, 2].map(() => deitar(aro(0.245 * s, 0.014 * s, M.latao)));
  m.peca(0, y0, 0, saco, ...aros);
  m.peca(0, y0 - 0.03 * s, 0, cil(0.28 * s, 0.26 * s, 0.06 * s, M.escuro), caixa(0.05 * s, 0.05 * s, 0.6 * s, M.latao, 0, -0.01, 0));
  const tampa = m.peca(0, y0 + 0.42 * s, 0, cil(0.25 * s, 0.2 * s, 0.06 * s, M.escuro), deitar(aro(0.1 * s, 0.018 * s, M.latao)), em(cil(0.07 * s, 0.045 * s, 0.16 * s, M.cobre), 0, 0.1 * s, 0));
  const gas = bola(0.075 * s, luz), frasco = m.peca(0, y0 + 0.62 * s, 0, bola(0.12 * s, vidro), gas, aro(0.125 * s, 0.012 * s, M.latao));
  const bomba = (t: number, a: number) => {
    const k = 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(t * 2.6)) - a * 0.1;
    saco.scale.y = k;
    aros.forEach((r, i) => { r.position.y = 0.4 * s * k * ((i + 1) / 4); });
    tampa.position.y = y0 + (0.4 * k + 0.02) * s;
    frasco.position.y = y0 + (0.4 * k + 0.26) * s;
    gas.scale.setScalar(1.35 - k * 0.45);
  };
  if (v) {
    for (const l of [1, -1]) m.peca(0, 0, 0, curvo([[l * 0.12, -0.12, -0.02], [l * 0.17, 0.06, 0.02], [l * 0.13, 0.12, 0.16], [l * 0.075, 0, 0.27], [l * 0.07, -0.1, 0.285]], 0.017, M.cobre, 14), pedra(0.032, luz, l * 0.07, -0.11, 0.287));
    return m.fim('costas', V(0, 0.2, 0), m.selo(0, 0.5, -0.12, 0.36), ({ t, tranco }) => { bomba(t, tranco); });
  }
  for (let i = 0; i < 4; i++) m.peca(0, 0, 0, garra(0.4, 0.22, M.escuro, 0.04)).rotation.y = (i * TAU) / 4 + TAU / 8;
  return m.fim('chao', V(0, 0.95, 0), m.selo(0, 1.42, 0, 0.58), ({ t, tranco }) => { bomba(t, tranco); });
}

// ---------- a serra ----------
function lamina(r: number, dentes: number, king: boolean) {
  const g = disco(r, dentes);
  if (king) g.add(em(cristal(r*.27),0,0,r*.16),em(cristal(r*.27),0,0,-r*.16));
  return g;
}
function serraOrbital(modo: Modo, king = false): Modelo {
  const m = new Montador();
  if (modo === 'vestido') {
    const l = [0, 1, 2].map(() => m.peca(0, 0.52, 0, lamina(0.24, 12, king)));
    m.brilho(deitar(aro(0.72, 0.009, fio)), 0, 0.52, 0);
    return m.fim('corpo', V(0, 0.52, 0.72), m.selo(0, 1.42, 0, 0.4), ({ t, tranco: a }) => { l.forEach((p, i) => {
      const g = t * 3 + (i * TAU) / 3, r = 0.72 + a * 0.12;
      p.position.set(Math.cos(g) * r, 0.52 + Math.sin(g * 2) * 0.04, Math.sin(g) * r);
      p.rotation.set(0, -g, 0);
      p.rotateX(0.95);
      p.rotateZ(t * 16);
    }); });
  }
  const nuc = coracao(0.09);
  m.peca(0, 0.09, 0, cil(0.22, 0.16, 0.14, M.escuro), deitar(engrenagem(0.25, 14, 0.05, M.latao, 0.7)));
  m.peca(0, 0.36, 0, nuc.g);
  for (let i = 0; i < 3; i++) m.peca(0, 0, 0, em(caixa(0.035, 0.34, 0.05, M.latao), 0, 0.32, 0.15, 0.25)).rotation.y = (i * TAU) / 3;
  const s = m.peca(0, 0.46, 0.6, lamina(0.44, 18, king));
  return m.fim('chao', V(0, 0.36, 0), m.selo(0, 0.92, 0, 0.58), ({ t }) => {
    nuc.girar(t);
    // A serra plantada corre em volta do Núcleo dela, de pé, com a runa no meio da roda.
    const g = t * 2.1;
    s.position.set(Math.cos(g) * 1.15, 0.46, Math.sin(g) * 1.15);
    s.rotation.set(0, -g, 0);
    s.rotateZ(-t * 14);
  });
}

// ---------- a lente ----------
function lente(modo: Modo, king = false): Modelo {
  if (king && modo === 'vestido') return luneta();
  const m = new Montador(), v = modo === 'vestido', roda = engrenagem(v ? 0.2 : 0.56, v ? 18 : 26, v ? 0.018 : 0.045, M.aco, 0.88);
  if (v) {
    const a = m.peca(-0.2, 0.88, 0.5, aroDaLente(0.15)), b = m.peca(-0.2, 0.88, 0.5, roda), c = m.peca(-0.12, 0.93, 0.32, aroDaLente(0.08));
    return m.fim('corpo', V(-0.2, 0.88, 0.55), m.selo(-0.2, 0.88, 0.53, 0.25), ({ t, tranco: k }) => { a.position.y = b.position.y = 0.88 + Math.sin(t * 1.7) * 0.015; roda.rotation.z = t * 0.9 + k * 2; c.position.z = 0.3 - k * 0.06; });
  }
  const l = m.peca(0, 0.78, 0, aroDaLente(0.44)), g = m.peca(0, 0.78, 0, roda);
  m.peca(0, 0.12, 0, cil(0.2, 0.09, 0.22, M.escuro), deitar(aro(0.13, 0.02, M.latao)));
  for (let i = 0; i < 3; i++) m.peca(0, 0, 0, garra(0.42, 0.2, M.escuro, 0.045)).rotation.y = (i * TAU) / 3 + Q;
  return m.fim('chao', V(0, 0.78, 0), m.selo(0, 0.78, 0.07, 0.66), ({ t, tranco: k }) => { roda.rotation.z = t * 0.6 + k * 2.5; l.position.y = g.position.y = 0.78 + Math.sin(t * 1.5) * 0.012; });
}

// ---------- o braço ----------
/** O soco: o punho recua, dispara para a frente e volta para baixo. A segunda tecla é o golpe de cima. */
const BAIXO = [-0.5, 0.3, 0.2] as const;
const SOCO: readonly Quadro[] = [[0, BAIXO], [0.3, [-0.62, 0.95, -0.42], 'solta'], [0.4, [-0.62, 0.95, -0.42]], [0.5, [-0.06, 0.58, 1.02], 'bate'], [0.66, [-0.06, 0.58, 1.02]], [1, BAIXO]];
const MARTELO: readonly Quadro[] = [[0, BAIXO], [0.32, [-0.3, 1.85, 0.02], 'solta'], [0.42, [-0.3, 1.88, -0.05]], [0.5, [-0.14, 0.17, 0.98], 'bate'], [0.7, [-0.14, 0.17, 0.98]], [1, BAIXO]];
/** O que o Artífice carrega nas costas para aguentar o peso. */
const arreio = (): THREE.Object3D[] => [caixa(0.24, 0.2, 0.06, M.escuro), caixa(0.26, 0.03, 0.07, M.latao, 0, 0.09, 0), em(engrenagem(0.1, 12, 0.03, M.latao, 0.5), 0.02, 0.02, -0.055), em(aro(0.05, 0.011, luz), 0.02, 0.02, -0.078), em(cil(0.05, 0.05, 0.16, M.cobre, 8), 0.1, -0.04, -0.02)];
function bracoVestido(m: Montador, b: Braco, solta: number, selo: THREE.Mesh): Modelo {
  const [ombro, alto, cotovelo, ante, mao] = [b.ombro, b.alto, b.cotovelo, b.ante, b.mao].map((p) => m.peca(0, 0, 0, p)) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  const costas = m.peca(0, 0.8, -0.2, ...arreio());
  return m.fim('corpo', V(-0.3, 0.7, 0.6), selo, ({ t, k, golpe, ombro: o, costas: c }) => {
    const a = o ? o.clone() : V(-0.17, 0.9, 0), [x = 0, y = 0, z = 0] = chave(k, golpe === 2 ? MARTELO : SOCO);
    a.x -= 0.09;
    a.y += 0.015;
    b.dedos(k > 0.12 && k < 0.85 ? 1 : 0.8);
    // No Bate-Estaca, o punho é cuspido pelo cano no fim do golpe.
    const fora = solta * Math.max(0, Math.min(1, (k - 0.48) / 0.05)) * Math.max(0, 1 - Math.max(0, k - 0.62) / 0.2);
    dispor({ ombro, alto, cotovelo, ante, mao }, b, a, V(x, y + Math.sin(t * 1.8) * 0.012, z), V(-1, 0.1, -0.7), 1, k < 1 ? fora : 0);
    if (c) costas.position.set(c.x, c.y + 0.03, c.z - 0.17); else costas.position.set(0, 0.8, -0.2);
  });
}
function braco(modo: Modo, king = false): Modelo {
  const m = new Montador();
  const montar = (s: number) => {
    const b = fazerBraco(s);
    if (king) {
      b.ombro.add(em(cristal(.112*s),-.305*s,0,0,0,-Q));
      b.ante.add(em(aro(.204*s,.026*s,M.latao),0,0,.48*s));
    }
    return b;
  };
  if (modo === 'vestido') return bracoVestido(m, montar(0.68), 0, m.selo(-0.28, 1.46, 0, 0.42));
  const b = montar(1.02), nuc = coracao(0.11);
  const base = m.peca(0, 0.12, 0, cil(0.3, 0.22, 0.16, M.escuro), deitar(engrenagem(0.34, 18, 0.06, M.fosco, 0.7)), nuc.g);
  nuc.g.position.y = 0.2;
  const [alto, cotovelo, ante, mao] = [b.alto, b.cotovelo, b.ante, b.mao].map((p) => m.peca(0, 0, 0, p)) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  for (let i = 0; i < 4; i++) base.add(em(garra(0.46, 0.2, M.escuro, 0.055), 0, -0.12, 0, 0, (i * TAU) / 4 + TAU / 8));
  const sobra = new THREE.Object3D();
  const BATE: readonly Quadro[] = [[0, [0, 1.45, 0.3]], [0.38, [0, 1.6, -0.35], 'solta'], [0.5, [0, 0.24, 1.05], 'bate'], [0.72, [0, 0.24, 1.05]], [1, [0, 1.45, 0.3]]];
  return m.fim('chao', V(0, 1.3, 0.3), m.selo(0, 1.98, 0, 0.6), ({ t, k }) => {
    nuc.girar(t);
    b.dedos(k > 0.15 && k < 0.85 ? 1 : 0.3);
    const [x = 0, y = 0, z = 0] = chave(k, BATE);
    dispor({ ombro: sobra, alto, cotovelo, ante, mao }, b, V(0, 0.32, 0), V(x + Math.sin(t * 1.3) * 0.04, y + Math.sin(t * 1.9) * 0.03, z), V(-0.35, 0.5, -1));
  });
}

// ---------- os encaixes ----------
function bastiao(modo: Modo, king = false): Modelo {
  const m = new Montador(0.04), v = modo === 'vestido', s = v ? 0.86 : 1.4, y = v ? 0 : 0.66, z0 = v ? 0.08 : -0.1, c = cano(m, s, y, z0, king), n = v ? 3 : 4;
  const petalas = Array.from({ length: n }, (_, i) => {
    const a = v ? (i * TAU) / 3 + Q : [0.62, Math.PI - 0.62, Math.PI + 0.42, -0.42][i] ?? 0, r = v ? 0.23 : 0.52;
    const p = m.peca(Math.cos(a) * r, y + Math.sin(a) * r * (v ? 1 : 0.86), z0 + (v ? 0.2 : 0.34), segunda(placa(v ? 0.24 : 0.5, v ? 0.4 : 0.86, v ? 0.035 : 0.06)));
    p.rotation.z = a - Q;
    return p;
  });
  const tiro = (t: number, a: number) => { c.roda.rotation.z = t * 1.2 + a * 6; c.boca.position.z = z0 + (0.45 - a * 0.14) * s; for (const p of petalas) p.position.z = z0 + (v ? 0.2 : 0.34) - a * (v ? 0.05 : 0.08); };
  if (v) return m.fim('braco', V(0, 0, 0.66), m.selo(0, 0.62, 0, 0.4), ({ t, tranco }) => { tiro(t, tranco); });
  const nuc = coracao(0.12);
  m.peca(0, 0.28, -0.05, nuc.g);
  m.peca(0, 0.42, 0, cil(0.2, 0.24, 0.08, M.escuro), caixa(0.6, 0.06, 0.12, M.latao, 0, 0.04, 0));
  for (let i = 0; i < 4; i++) m.peca(0, 0, 0, garra(0.52, 0.3, M.escuro, 0.06)).rotation.y = (i * TAU) / 4 + TAU / 8;
  m.brilho(malha(() => new THREE.RingGeometry(0.2, 0.86, 28), veu), 0, y, z0 + 0.34);
  return m.fim('chao', V(0, y, 0.78), m.selo(0, 1.62, 0.2, 0.68), ({ t, tranco }) => { nuc.girar(t); tiro(t, tranco); });
}
function domo(modo: Modo): Modelo {
  const m = new Montador(0.04), v = modo === 'vestido', R = v ? 0.78 : 1.3, cy = v ? 0.38 : 0.05, el = v ? 0.62 : 0.5;
  const pet = Array.from({ length: 6 }, (_, i) => {
    const a = (i * TAU) / 6 + 0.3, p = m.peca(Math.sin(a) * Math.cos(el) * R, cy + Math.sin(el) * R, Math.cos(a) * Math.cos(el) * R, placa(v ? 0.26 : 0.46, v ? 0.5 : 0.92, v ? 0.035 : 0.055));
    p.rotation.order = 'YXZ';
    p.rotation.set(-el, a, 0);
    return p;
  });
  m.brilho(malha(() => new THREE.SphereGeometry(R * 0.985, 28, 14, 0, TAU, 0, v ? Math.PI * 0.62 : Q), cupula), 0, cy, 0);
  const abrir = (t: number, a: number) => { pet.forEach((p, i) => { p.scale.setScalar(1 + a * 0.08 + Math.sin(t * 2 + i) * 0.01); }); };
  if (v) {
    const f = m.peca(0, 1.2, 0, segunda(junto(forquilha(0.62), deitar(aro(0.085, 0.016, M.cobre)), em(aro(0.11, 0.016, M.latao), 0, 0.04, 0, Q))));
    return m.fim('corpo', V(0, 1.4, 0), m.selo(0, 1.72, 0, 0.44), ({ t, tranco }) => { f.rotation.y = t; abrir(t, tranco); });
  }
  const antes = new Set(m.raiz.children), mover = corpoDaBobina(m);
  segunda(...m.raiz.children.filter((o) => !antes.has(o)));
  return m.fim('chao', V(0, 1.17, 0), m.selo(0, 1.72, 0, 0.68), ({ t, tranco }) => { mover(t, tranco); abrir(t, tranco); });
}
function caleidoscopio(modo: Modo, king = false): Modelo {
  const m = new Montador(0.04), v = modo === 'vestido', cy = v ? 0.6 : 0.92, R = v ? 0.7 : 0.72;
  const giros = ([[0.25, 0], [1.25, 0.9], [1.25, -0.9]] as const).map(([a, b]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, b)));
  const discos = giros.map((q) => {
    m.peca(0, cy, 0, deitar(aro(R, 0.012, M.latao)), deitar(aro(R * 0.985, 0.007, fio))).quaternion.copy(q);
    return m.peca(0, cy, 0, lamina(v ? 0.17 : 0.22, 12, king));
  });
  if (v) m.peca(-0.18, 0.95, 0.42, segunda(aroDaLente(0.12)));
  else {
    m.peca(0, cy, 0, segunda(aroDaLente(0.3)));
    m.peca(0, 0.12, 0, cil(0.2, 0.08, 0.24, M.escuro));
    for (let i = 0; i < 3; i++) m.peca(0, 0, 0, garra(0.46, 0.2, M.escuro, 0.05)).rotation.y = (i * TAU) / 3 + Q;
  }
  return m.fim(v ? 'corpo' : 'chao', V(0, cy, 0), v ? m.selo(0, 1.52, 0, 0.44) : m.selo(0, 0.92, 0.05, 0.46), ({ t, tranco: a }) => { discos.forEach((d, i) => {
    const q = giros[i] as THREE.Quaternion, g = t * 2.4 * (i === 1 ? -1 : 1) + i * 2 + a * 0.4;
    d.position.set(Math.cos(g) * R, 0, Math.sin(g) * R).applyQuaternion(q);
    d.position.y += cy;
    d.quaternion.copy(q);
    d.rotateX(Q);
    d.rotateZ(t * 16);
  }); });
}
/** Canhão e Braço: o cano dentro do antebraço dispara o próprio punho. */
function bateEstaca(modo: Modo): Modelo {
  const m = new Montador(0.04);
  if (modo === 'vestido') {
    const b = fazerBraco(0.74, -1, true);
    segunda(b.ombro, b.alto, b.cotovelo, b.mao); // o cano guarda a luz do Canhão; o resto é do Braço
    return bracoVestido(m, b, 0.42, m.selo(-0.28, 1.5, 0, 0.44));
  }
  const b = fazerBraco(1.25, -1, true), Y = 1.18, nuc = coracao(0.13), coroa = deitar(engrenagem(0.3, 18, 0.06, M.latao, 0.6));
  segunda(b.mao);
  const mao = m.peca(0, 0.7, 0, b.mao), cano1 = m.peca(0, Y + 0.72, 0, b.ante);
  mao.rotation.x = cano1.rotation.x = Q;
  m.peca(0, Y + 0.84, 0, em(tubo([[0.05, -0.12], [0.2, -0.1], [0.24, 0.05], [0.16, 0.16]], M.escuro), 0, 0, 0, -Q), coroa);
  m.peca(0, Y + 1.06, 0, nuc.g);
  for (let i = 0; i < 3; i++) {
    const g = m.peca(0, 0, 0, em(caixa(0.09, 1.5, 0.12, M.chapa), 0, 0.72, 0.52, -0.32), em(caixa(0.024, 1.1, 0.13, luz), 0, 0.72, 0.52, -0.32), em(cil(0.05, 0.05, 0.7, M.cobre, 8), 0, 0.62, 0.4, -0.32), caixa(0.3, 0.08, 0.3, M.escuro, 0, 0.04, 0.78), caixa(0.32, 0.03, 0.32, M.fosco, 0, 0.08, 0.78));
    g.rotation.y = (i * TAU) / 3 + Math.PI;
    if (i) segunda(g);
  }
  b.dedos(1);
  return m.fim('chao', V(0, 0.2, 0), m.selo(0, 2.62, 0, 0.62), ({ t, k }) => {
    const sobe = k < 0.5 ? k * 2 : 0, bate = k >= 0.5 && k < 1 ? Math.min(1, (k - 0.5) / 0.08) * (1 - Math.max(0, (k - 0.75) / 0.25)) : 0;
    nuc.girar(t * (1 + sobe * 4));
    coroa.rotation.z = t * 0.8;
    mao.position.set(0, 0.42 + (1 - bate) * 0.62 + sobe * 0.08, 0);
    cano1.position.y = Y + 0.72 + sobe * 0.06;
  });
}

type Fabrica = (modo: Modo, king?: boolean) => Modelo;
const MODELOS: Record<Peca, Fabrica> = { canhao, barreira, bobina, fole, braco, serra: serraOrbital, lente };
const ENCAIXES: Readonly<Record<string, Fabrica>> = { 'canhao+barreira': bastiao, 'canhao+braco': bateEstaca, 'barreira+bobina': domo, 'serra+lente': caleidoscopio };
export const fazerPeca = (id: Peca, modo: Modo, king = false): Modelo => MODELOS[id](modo, king);
/** A peça fundida de um par, se ele tem uma. */
export const temFundida = (a: Peca, b: Peca): boolean => `${a}+${b}` in ENCAIXES;
export const fazerFundida = (a: Peca, b: Peca, modo: Modo, king = false): Modelo | null => ENCAIXES[`${a}+${b}`]?.(modo, king) ?? null;
