// As ultimates da Bobina, do Fole, da Serra e da Lente, como máquinas de vestir (23/12/2026).
import * as THREE from 'three';
import { aroDaLente, coracao, forquilha, sanfona } from './construtos';
import { aro, caixa, cil, corDaRuna, corDaRuna2, engrenagem, extrudar, facho, fio, fio2, luz, luz2, M, malha, opaco, segunda, semMiolo, serra, solida, tubo, vidro, vidro2 } from './materiais';
import { acaso, saida, suave, TAU, V, type Cena, type Fera } from './obras';
import { chave, type Quadro } from './braco';
import { casa, haste, maquina, soproDeChao } from './maquina';
import { coneDeLuz, curvo, em, junto, marca, sucata } from './obras-pecas';

const HOSTIL = new THREE.Color(0x8d6bd6);
const BRASA = new THREE.Color(0xffc070);
const Q = Math.PI / 2;
const alvo = (f: Fera, y = 0.45) => f.casa.clone().add(V(0, y, 0));
const de2 = <T extends THREE.Object3D>(o: T): T => { segunda(o); return o; };

/** Uma lâmina de ponteiro: reta de um lado, dentada do outro, deitada no chão e apontando para -Z. */
function ponteiro(L: number, l: number): THREE.Group {
  const s = new THREE.Shape(), n = Math.round(L / 0.13);
  s.moveTo(-l * 0.5, -0.25);
  s.lineTo(-l * 0.5, L * 0.86); s.lineTo(0, L);
  for (let i = 0; i < n; i++) { const y = L * 0.9 - (i / n) * (L * 0.9 - 0.05); s.lineTo(l * 0.5, y); s.lineTo(l * 0.5 + 0.09, y - 0.03); }
  s.lineTo(l * 0.5, -0.25); s.closePath();
  const g = junto(malha(extrudar(s, 0.045, 0.01), M.aco), caixa(l * 0.3, L * 0.72, 0.075, M.latao, 0, L * 0.42, 0), caixa(0.02, L * 0.66, 0.085, luz2, 0, L * 0.42, 0));
  g.rotation.x = -Math.PI / 2;
  return junto(g);
}
/** A mão de luz: palma, quatro dedos de três partes e o polegar. Aponta para +X, com a palma para baixo. */
function maoDeLuz(): { g: THREE.Group; fechar: (k: number) => void; ligar: (de: THREE.Vector3) => void } {
  const g = new THREE.Group(), parte = (L: number, r: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, L, 8, 18), solida); m.rotation.z = Math.PI / 2; m.position.x = L / 2; return m; };
  const palma = new THREE.Mesh(new THREE.SphereGeometry(0.5, 30, 20), solida);
  palma.scale.set(1.02, 0.42, 0.98);
  const pulso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 1.7, 30, 1, true), facho({ segunda: true, some: 0.95, turb: 0.35, forca: 0.9, miolo: 0.4 }));
  pulso.rotation.z = Math.PI / 2; pulso.position.x = -0.85;
  const punho = new THREE.Group(); punho.position.x = -0.25; punho.add(pulso);
  g.add(palma, punho);
  const juntas: { o: THREE.Object3D; q: number }[] = [];
  [-0.36, -0.12, 0.12, 0.35].forEach((z, i) => {
    let pai: THREE.Object3D = g;
    const L = [0.3, 0.37, 0.36, 0.27][i] as number;
    for (let j = 0; j < 3; j++) { const n = new THREE.Group(); n.position.set(j ? L * (1.18 - j * 0.12) : 0.4, 0, j ? 0 : z); if (!j) n.rotation.y = -z * 0.35; n.add(parte(L * (1 - j * 0.16), 0.115 - j * 0.013)); pai.add(n); juntas.push({ o: n, q: [0.85, 1.15, 0.8][j] as number }); pai = n; }
  });
  let pai: THREE.Object3D = g;
  for (let j = 0; j < 2; j++) { const n = new THREE.Group(); n.position.set(j ? 0.36 : -0.05, j ? 0 : -0.05, j ? 0 : 0.42); if (!j) n.rotation.y = -0.85; n.add(parte(0.3, 0.125 - j * 0.015)); pai.add(n); juntas.push({ o: n, q: 0.75 }); pai = n; }
  semMiolo(g);
  const ligar = (de: THREE.Vector3): void => { g.updateWorldMatrix(true, false); const d = g.worldToLocal(de.clone()).sub(punho.position), L = d.length(); punho.quaternion.setFromUnitVectors(V(-1, 0, 0), d.normalize()); punho.scale.set(L / 1.7, 1, 1); };
  return { g, ligar, fechar: (k) => juntas.forEach((x) => { x.o.rotation.z = -x.q * k; }) };
}

export const CENAS_2: Readonly<Record<string, Cena>> = {
  // ---------- Grande Órgão: um órgão de tubos nas costas, sobre dois pés de fole ----------
  ob_bobina_fole: maquina({ gestos: [2.35, 3.55, 5.95, 7.15], x0: -1.6, largo: 8.4, olhar: [1.35, 1.35], base: 0.86, mola: 0.32, lugar: [0, 0.07, 0.12], coracao: [0, 0.98, 0.46], par: [-1.5, 1], sempre: true, anda: [[2.1, [0]], [3, [0.9]]], saltos: [{ t: 5, d: 0.56, dx: 1.1, h: 0.75 }] }, (o, m) => {
    const { p } = o, T = m.T;
    p.lugares([[1.4, -0.85], [2.2, 0.1], [1.6, 1.05], [2.9, -0.55]]);
    m.chapa(1.05, 'baixo', em(cil(0.62, 0.56, 0.12, M.madeira, 36), 0, 0, -0.08), em(aro(0.6, 0.03, M.latao), 0, 0.05, -0.08, Q), em(aro(0.63, 0.014, luz), 0, -0.03, -0.08, Q), em(engrenagem(0.5, 26, 0.07, M.bruto, 0.6), 0, -0.08, -0.08, Q));
    // o console de teclas, na frente de quem toca
    m.chapa(1.5, 'fora', curvo([[-0.44, 0.52, 0.12], [-0.34, 0.6, 0.4], [0, 0.63, 0.5], [0.34, 0.6, 0.4], [0.44, 0.52, 0.12]], 0.045, M.madeira), curvo([[-0.46, 0.57, 0.12], [-0.36, 0.65, 0.42], [0, 0.68, 0.53], [0.36, 0.65, 0.42], [0.46, 0.57, 0.12]], 0.016, luz2), ...[1, -1].map((s) => curvo([[s * 0.46, 0.05, -0.05], [s * 0.5, 0.3, 0.06], [s * 0.44, 0.52, 0.12]], 0.03, M.latao)));
    m.chapa(1.15, 'alto', caixa(0.5, 0.62, 0.16, M.chapa, 0, 0.42, -0.4), caixa(0.56, 0.05, 0.2, M.latao, 0, 0.74, -0.4), em(marca(0.36), 0, 0.42, -0.485, 0, Math.PI));
    // os tubos em leque: o mais alto no meio
    const tubos = Array.from({ length: 11 }, (_, i) => {
      const d = Math.abs(i - 5), a = (i - 5) * 0.29, h = 1.8 - d * 0.19, r = 0.115 - d * 0.008, mt = i % 2 ? M.cobre : M.latao;
      const g = m.parte(Math.sin(a) * 0.62, 0.08, -Math.cos(a) * 0.62, 1.2 + d * 0.05, 'baixo', T, em(cil(0.03, r, 0.24, mt, 18), 0, 0.12, 0), em(cil(r, r, h - 0.24, mt, 20), 0, 0.24 + (h - 0.24) / 2, 0), em(aro(r, 0.017, M.aco), 0, h, 0, Q), em(cil(r * 0.88, r * 0.88, 0.02, luz, 18), 0, h - 0.02, 0), ...[0, 1, 2, 3].map((k) => em(caixa(r * 1.1, 0.07, 0.02, luz2), Math.sin(k * Q) * r * 0.97, 0.36, Math.cos(k * Q) * r * 0.97, 0, k * Q)));
      g.rotation.set(-0.16, -a, 0, 'YXZ');
      return { g, d, h, som: 0, x: g.position.x };
    });
    for (const s of [1, -1]) m.parte(s * 0.6, 0.72, -0.22, 1.6, 'alto', T, em(de2(forquilha(1.1)), 0, 0, 0, 0, 0, -s * 0.4));
    // os pés: dois foles que ele aperta a cada passo
    const pes = [1, -1].map((s, i) => { const g = o.grupo(s * 0.36, 0, 0, m.g); return { g, f: i / 2, s: o.peca(junto(sanfona(0.2, 0.5, 7)), 0, 0.1, 0, 1.1 + i * 0.08, 'baixo', g), b: m.parte(0, 0.06, 0, 1.15 + i * 0.08, 'baixo', g, cil(0.27, 0.23, 0.1, M.bruto, 24), em(engrenagem(0.3, 18, 0.05, M.latao, 0.7), 0, -0.02, 0, Q)), antes: false }; });
    const colunas = tubos.map((q) => { const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.13, 1.4, 20, 1, true), facho({ segunda: q.d % 2 === 0, some: 0.85, turb: 0.8 })); c1.visible = false; return o.add(c1, 0, 0, 0, T); });
    const onda = (n: number, cor: THREE.Color, raio: number) => { for (let i = 0; i < n; i++) p.em(i * 0.1, () => { const X = m.g.position.x; p.anel(V(X, 0.05, 0), raio, 0.8, true, cor); const q = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 8, 64, Math.PI), fio.clone()); q.material.color.copy(cor); q.rotation.y = Q; p.objeto(q); p.tween(0.75, (k) => { q.position.x = X + 0.3 + (raio + 0.4) * saida(k); q.scale.setScalar(0.5 + 1.7 * saida(k)); q.material.opacity = 0.7 * (1 - k); }, () => p.tirar(q)); }); };
    return (c, dt) => {
      const viva = c < o.caiu;
      if (viva) for (const q of pes) {
        const f = ((m.andou / 0.9 + q.f) % 1 + 1) % 1, solto = Math.abs(m.vel) > 0.05 && !m.ar && f > 0.5 ? (f - 0.5) * 2 : 0, y = m.ar ? 0.16 : Math.sin(solto * Math.PI) * 0.15;
        q.g.position.set(q.g.position.x, y, m.ar ? 0 : f < 0.5 || solto === 0 ? (Math.abs(m.vel) > 0.05 ? (0.25 - f) * 0.9 : 0) : (-0.25 + 0.5 * suave(solto)) * 0.9);
        (q.s.children[0] as THREE.Object3D).scale.y = Math.max(0.2, (T.position.y - 0.12 - y - 0.1) / 0.5 + 0.03 * Math.sin(c * 6 + q.f * 6.28));
        if (q.antes && solto === 0) { const e = q.g.getWorldPosition(V()).setY(0.04); p.estouro(e, 8, 1.4); p.anel(e, 0.45, 0.3, true, corDaRuna2); p.tremer(0.2); }
        q.antes = solto > 0;
      }
      const topo = (q: typeof tubos[number]) => q.g.localToWorld(V(0, q.h, 0));
      const toca = (t: number, quais: (d: number) => boolean) => { if (!o.vez(t)) return false; for (const q of tubos) if (quais(q.d)) q.som = 1; return true; };
      const centro = m.noCorpo(0, 1.6, -0.3);
      // a nota aguda, no golpe básico
      for (const [i, t] of [2.35, 2.75, 7.15, 7.45, 7.75, 8.05].entries()) if (toca(t, (d) => d === 5 - (i % 2))) { const f = o.vivas()[i % 4], de = topo(tubos[i % 2 ? 9 : 0]!); if (f) p.tiro(de, alvo(f), { d: 0.28, r: 0.06, arco: 0.3, cor: i % 2 ? corDaRuna2 : corDaRuna, durante: (_, e) => { if (Math.random() < 0.35) p.anel(e, 0.22, 0.3, false); }, fim: () => { p.golpe(f, 14); p.anel(alvo(f), 0.5, 0.3, false); } }); }
      // o acorde grave
      if (toca(3.6, (d) => d < 3)) { onda(6, corDaRuna, 4.4); p.tremer(1.6); p.clarear(centro, 1.8); o.vivas().forEach((f, i) => { for (let j = 0; j < 3; j++) p.em(0.15 + j * 0.08, () => p.arco(topo(tubos[4 + (i % 3)]!), alvo(f), 0.2, j % 2 ? corDaRuna2 : corDaRuna)); p.em(0.28 + i * 0.05, () => { p.golpe(f, 24); o.levar(f, f.casa.x + 0.45, f.casa.z, 0.4, 0.35, 0.5); }); }); }
      p.ritmoDasFeras = c > 3.8 && c < 5.9 ? 0 : 1;
      if (o.vez(5.9)) p.feras.forEach((f) => o.levar(f, f.casa.x, f.casa.z, 0.3));
      // o acorde do meio cura quem está perto
      for (const t of [6, 6.4]) if (toca(t, (d) => d > 1 && d < 5)) { onda(3, corDaRuna2, 2.6); p.clarear(centro, 0.9); o.curar(p.aliado.position, 18); if (p.quem !== 'ninguem') o.curar(p.art.position, 18); }
      tubos.forEach((q, i) => {
        q.som = Math.max(0, q.som - dt * 1.7);
        if (viva && c > 1.9) { q.g.position.y = 0.08 + q.som * 0.09 * Math.abs(Math.sin(c * 40 + i)); q.g.position.x = q.x + q.som * 0.012 * Math.sin(c * 90 + i * 2); }
        const m1 = colunas[i]!;
        m1.visible = q.som > 0.02 && viva;
        if (!m1.visible) return;
        m1.rotation.copy(q.g.rotation); m1.position.copy(V(0, q.h + 0.65 * saida(1.3 - q.som), 0).applyEuler(q.g.rotation).add(q.g.position));
        m1.scale.set(1, 0.5 + 0.9 * (1 - q.som), 1); opaco(m1, 1.1 * q.som);
        if (q.som > 0.3) p.soltar(topo(q), V(acaso(-0.4, 0.4), acaso(1.4, 3), acaso(-0.4, 0.4)), 0.6, 0, i % 2 ? corDaRuna2 : corDaRuna);
      });
    };
  }),

  // ---------- Meia-Noite: um relógio que desliza, com ponteiros de serra e um sino em cima ----------
  ob_bobina_serra: maquina({ gestos: [3.1, 6.2], x0: -1.5, largo: 7.8, olhar: [1.2, 1.15], base: 0.08, mola: 0.05, lugar: [0, 0.33, 0], coracao: [0, 1.18, 0.32], raio: 1.75, par: [-1.75, 0.9], anda: [[2.1, [0]], [3, [1.75], 'solta'], [6.95, [1.75]], [7.6, [2.95]]], saltos: [{ t: 5.35, d: 0.58, dx: -1.3, h: 0.9 }] }, (o, m) => {
    const { p } = o, T = m.T, R = 1.05;
    p.lugares([[1.2, -0.7], [1.3, 0.65], [-0.5, 1.2], [-0.3, -1.15]]);
    m.chapa(0.85, 'baixo', em(cil(R, R, 0.07, M.fosco, 64), 0, 0.02, 0), em(engrenagem(R + 0.16, 48, 0.1, M.latao, 0.88, 0.07), 0, 0.03, 0, Q), em(aro(R * 0.76, 0.012, luz2), 0, 0.06, 0, Q));
    const horas = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, g = o.peca(junto(caixa(i % 3 ? 0.045 : 0.08, 0.03, i % 3 ? 0.14 : 0.22, i % 2 ? luz : luz2)), Math.sin(a) * R * 0.88, 0.075, -Math.cos(a) * R * 0.88, 0.95 + i * 0.035, 'fora', T); g.rotation.y = -a; return { g, pulo: -9 }; });
    m.chapa(1.05, 'baixo', em(cil(0.24, 0.3, 0.26, M.escuro, 24), 0, 0.17, 0), em(engrenagem(0.36, 20, 0.06, M.cobre, 0.45), 0, 0.29, 0, Q), em(cil(0.27, 0.27, 0.03, M.madeira, 24), 0, 0.31, 0));
    const min = m.parte(0, 0.21, 0, 1.3, 'alto', T, ponteiro(1.66, 0.19)), hor = m.parte(0, 0.14, 0, 1.25, 'alto', T, ponteiro(1.02, 0.25));
    // o arco e o sino, por cima da cabeça
    m.chapa(1.4, 'baixo', ...[1, -1].map((s) => curvo([[s * 0.3, 0.28, -0.1], [s * 0.52, 0.9, -0.14], [s * 0.5, 1.75, -0.06], [s * 0.28, 2.34, 0], [0, 2.46, 0]], 0.04, M.escuro)), em(engrenagem(0.19, 14, 0.07, M.latao, 0.5), 0, 2.46, 0), ...[1, -1].map((s) => em(marca(0.24), s * 0.53, 1.3, -0.1, 0, s * Q)), em(aro(0.25, 0.012, luz2), 0, 2.46, 0));
    const corpo = junto(malha(new THREE.LatheGeometry([[0.06, 0.62], [0.2, 0.58], [0.28, 0.4], [0.32, 0.18], [0.44, 0.02], [0.45, -0.03], [0.4, -0.03], [0.27, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 36), (() => { const q = (M.latao as THREE.MeshStandardMaterial).clone(); q.side = THREE.DoubleSide; return q; })()), em(aro(0.445, 0.022, M.cobre), 0, 0, 0, Q), em(aro(0.31, 0.012, luz), 0, 0.24, 0, Q), em(aro(0.09, 0.025, M.aco), 0, 0.69, 0), em(cil(0.018, 0.018, 0.45, M.aco, 8), 0, 0.15, 0), malha(new THREE.SphereGeometry(0.085, 14, 10), luz2, 0, -0.08, 0));
    corpo.position.y = -0.74;
    const pivo = o.peca(junto(corpo), 0, 2.4, 0, 1.6, 'alto', T);
    pivo.scale.setScalar(0.92);
    const toque = (n: number) => 3.2 + 1.7 * (n / 12) ** 0.86, bate = 6.45;
    let anda = 0;
    return (c, dt) => {
      const viva = c < o.caiu;
      let v = 0;
      for (let n = 1; n <= 12; n++) {
        const t = toque(n);
        v += saida((c - t) / 0.08);
        if (!o.vez(t)) continue;
        horas[n % 12]!.pulo = c;
        p.tremer(0.2); p.anel(m.mundo(0, 0.12, 0), 1.75, 0.35, true, n % 2 ? corDaRuna2 : corDaRuna);
        const d = min.localToWorld(V(0, 0, -1)).sub(m.g.position).setY(0).normalize().applyAxisAngle(V(0, 1, 0), -TAU / 12);
        for (let i = 0; i < 12; i++) { const r = acaso(0.4, 1.7); p.soltar(m.g.position.clone().setY(0.32).addScaledVector(d, r), V(-d.z * acaso(1, 3), acaso(0.4, 1.8), d.x * acaso(1, 3)), 0.35, 6, i % 2 ? BRASA : corDaRuna2); }
        for (const f of o.vivas()) { const q = f.casa.clone().sub(m.g.position).setY(0), l = q.length(); if (l < 1.85 && q.normalize().dot(d) > 0.93) { p.golpe(f, 26); o.levar(f, f.casa.x + q.x * 0.08, f.casa.z + q.z * 0.08, 0.2, 0.25); } }
      }
      // no golpe básico, os ponteiros giram soltos, como uma serra de mesa
      anda += dt * (c > 7.1 && c < 8.3 ? 15 : c > 2.05 && c < 3 ? 5 : 0);
      if (viva) { min.rotation.y = -(v / 12) * TAU - anda; hor.rotation.y = -(11 / 12) * TAU - (v / 12) * (TAU / 12) - anda * 0.6; for (const h of horas) h.g.position.y = 0.075 + (c > h.pulo ? 0.12 * Math.max(0, 1 - (c - h.pulo) * 4) : 0); }
      p.ritmoDasFeras = c > 3 && c < 5 ? 0.22 : c > bate && c < 8 ? 0 : 1;
      if (c > 3 && c < 5 && Math.random() < 0.5) { const a = acaso(0, TAU), r = acaso(0.3, 1.7); p.soltar(m.mundo(Math.cos(a) * r, 1.5, Math.sin(a) * r), V(0, -0.35, 0), 1.6, 0, corDaRuna); }
      if (viva) pivo.rotation.x = c > bate - 0.25 ? Math.sin((c - bate + 0.25) * 11) * 0.5 * Math.max(0, 1 - (c - bate) * 0.7) : 0.06 * Math.sin(c * 4);
      if (o.vez(bate)) {
        const b = m.noCorpo(0, 1.8, 0), X = m.g.position.x;
        p.clarear(b, 2); p.tremer(1.7); p.estouro(b, 90, 5);
        for (let i = 0; i < 6; i++) p.em(i * 0.1, () => { p.anel(V(X, 0.1, 0), 3 + i * 0.3, 0.8, true, i % 2 ? corDaRuna2 : corDaRuna); p.anel(V(X, 1.8 - i * 0.28, 0), 1.1 + i * 0.5, 0.6, true, i % 2 ? corDaRuna : corDaRuna2); });
        o.vivas().forEach((f, i) => { p.em(0.12 + i * 0.05, () => { p.arco(b, alvo(f), 0.25, corDaRuna2); p.golpe(f, 16); f.tomba = 0.45; }); });
      }
      if (c > 7.3 && c < 8.3) {
        for (let i = 0; i < 7; i++) { const a = acaso(0, TAU), r = 1.6; p.soltar(m.mundo(Math.cos(a) * r, 0.28, Math.sin(a) * r), V(-Math.sin(a) * 4, acaso(0, 1.3), Math.cos(a) * 4), 0.3, 5, i % 3 ? corDaRuna2 : BRASA); }
        const n = o.entre(7.35, 8.2, 0.16); if (n >= 0) { const perto = o.vivas().filter((f) => f.casa.distanceTo(m.g.position) < 1.9), f = perto[n % Math.max(1, perto.length)]; if (f) { p.golpe(f, 16); if (n === 4) perto.forEach((q) => o.afastar(q, m.g.position.x, 0, 0.6, 0.6, 1.4)); } }
      }
    };
  }),

  // ---------- Lanterna Mágica: uma cabine de lanterna que flutua e projeta uma mão ----------
  ob_bobina_lente: maquina({ x0: -1.7, largo: 7.8, olhar: [1.55, 1.2], base: 0.55, flutua: 0.05, mola: 0.18, lugar: [0, 0.02, -0.08], coracao: [0, 0.42, 0.36], anda: [[2.1, [0]], [2.9, [0.5]]], saltos: [{ t: 5.42, d: 0.62, dx: 1, h: 1 }] }, (o, m) => {
    const { p } = o, T = m.T;
    p.lugares([[1.35, -0.7], [2, 0.05], [1.35, 0.75]]);
    m.chapa(1.05, 'baixo', caixa(0.98, 0.09, 1.02, M.bruto, 0, -0.04, 0), caixa(1.04, 0.045, 1.08, M.latao, 0, -0.07, 0), em(cil(0.4, 0.16, 0.18, M.escuro, 24), 0, -0.18, 0), em(engrenagem(0.46, 22, 0.06, M.latao, 0.72), 0, -0.13, 0, Q), em(aro(0.22, 0.02, luz2), 0, -0.28, 0, Q));
    m.chapa(1.2, 'baixo', ...[1, -1].flatMap((x) => [1, -1].map((z) => em(cil(0.03, 0.03, 1.32, M.latao, 10), x * 0.45, 0.66, z * 0.47))), caixa(0.9, 0.5, 0.06, M.chapa, 0, 0.26, 0.48), caixa(0.94, 0.05, 0.08, M.latao, 0, 0.52, 0.48), caixa(0.9, 1.25, 0.05, M.chapa, 0, 0.64, -0.48), em(marca(0.6), 0, 0.7, -0.51, 0, Math.PI), ...[1, -1].flatMap((s) => [caixa(0.04, 0.04, 0.94, M.latao, s * 0.45, 0.34, 0), caixa(0.02, 0.2, 0.9, M.escuro, s * 0.45, 0.1, 0), em(marca(0.17), s * 0.465, 0.105, 0, 0, s * Q)]));
    m.chapa(1.45, 'alto', caixa(1.06, 0.06, 1.1, M.latao, 0, 1.33, 0), em(malha(new THREE.ConeGeometry(0.72, 0.36, 4), M.bruto), 0, 1.53, 0, 0, Math.PI / 4), em(cil(0.12, 0.14, 0.2, M.escuro), 0, 1.76, 0), em(cil(0.2, 0.1, 0.1, M.latao), 0, 1.9, 0), em(aro(0.13, 0.016, luz), 0, 1.68, 0, Q));
    // a lente na frente, e as bobinas nos cantos do teto
    m.parte(0, 0.3, 0.5, 1.6, 'fora', T, tubo([[0.17, 0], [0.21, 0.03], [0.21, 0.2], [0.26, 0.23], [0.26, 0.38], [0.21, 0.38]], M.escuro), em(de2(aroDaLente(0.24)), 0, 0, 0.38));
    const dente = m.parte(0, 0.3, 0.6, 1.65, 'fora', T, engrenagem(0.31, 20, 0.05, M.cobre, 0.78));
    for (const s of [1, -1]) m.parte(s * 0.34, 1.42, -0.32, 1.7, 'alto', T, ...[0, 1, 2].map((i) => em(aro(0.13 - i * 0.02, 0.024, M.cobre), 0, i * 0.07, 0, Q)), em(forquilha(0.8), 0, 0.2, 0));
    const cone = [coneDeLuz(1, 1, { turb: 0.5, forca: 0.5 }), coneDeLuz(0.55, 1, { segunda: true, turb: 0.5, forca: 0.5 })], mao = maoDeLuz();
    for (const q of cone) o.add(q);
    o.add(mao.g);
    // onde a mão está (x, altura), quanto fecha e quanto inclina
    const mov: readonly Quadro[] = [[2.5, [-0.1, 0.9, 0.1, 0]], [3, [1.1, 2.05, 0.1, 0]], [3.2, [1.1, 2.15, 0.05, 0]], [3.45, [1.12, 1.1, 0.12, -0.1], 'bate'], [3.62, [1.12, 1.08, 1.05, -0.1]], [3.75, [1.12, 1.08, 1.05, -0.1]], [4.15, [1.2, 2.35, 1.05, 0.1]], [4.8, [1.2, 2.35, 1.05, 0.1]], [4.95, [1.5, 1.35, 0.1, -0.2], 'bate'], [5.12, [0.9, 1.3, 0, 0]], [5.38, [-0.25, 0.42, 0, 0.06], 'bate'], [5.62, [-0.25, 0.42, 0, 0.06]], [6.1, [1.3, 1.9, 0.1, 0]], [6.55, [1.75, 2.95, -0.05, 0.12], 'solta'], [6.72, [1.75, 2.95, -0.05, 0.12]], [6.85, [1.8, 0.42, -0.06, -0.02], 'bate'], [7.1, [1.8, 0.42, -0.06, -0.02]], [7.45, [1.75, 2.6, -0.05, 0.12], 'solta'], [7.6, [1.75, 2.6, -0.05, 0.12]], [7.72, [1.8, 0.42, -0.06, -0.02], 'bate'], [8.4, [1.8, 0.6, 0.1, 0]]];
    const PALMADAS = [6.85, 7.72];
    return (c) => {
      const viva = c < o.caiu, [mx = 0, my = 0, mf = 0, mi = 0] = chave(c, mov), nasce = o.s(2.5, 3), acesa = c > 2.45 && viva, F = m.noCorpo(0, 0.3, 0.9), treme = c > 4.2 && c < 4.8 ? 1 : 0;
      soproDeChao(o, m.g.position, 0.6);
      if (viva) dente.rotation.z = c * 2;
      mao.g.visible = acesa; mao.fechar(mf);
      mao.g.position.set(mx + treme * Math.sin(c * 46) * 0.07, my + treme * Math.cos(c * 53) * 0.06, 0.02);
      mao.g.rotation.set(0, treme * Math.sin(c * 31) * 0.12, mi); mao.g.scale.setScalar(Math.max(0.01, 1.05 * nasce));
      mao.ligar(F);
      const d = mao.g.position.clone().sub(F), L = Math.max(0.3, d.length() - 0.2);
      for (const [i, q] of cone.entries()) { q.visible = acesa; q.position.copy(F); q.quaternion.setFromUnitVectors(V(1, 0, 0), d.clone().normalize()); const r = 0.62 * nasce * (1 + 0.05 * Math.sin(c * 37 + i)); q.scale.set(L, r, r); }
      p.mira = acesa && p.quem !== 'ninguem' ? m.noCorpo(-0.1, 0.35 + 0.28 * my, 0.6) : null;
      if (o.vez(2.5)) { p.clarear(F, 1.1); p.tremer(0.4); p.anel(F, 0.8, 0.4, false); }
      // agarra, ergue e sacode
      if (o.vez(3.3)) o.vivas().forEach((f, i) => o.levar(f, 1.45 + (i - 1) * 0.06, (i - 1) * 0.34, 0.28));
      if (o.vez(3.6)) { p.tremer(0.8); p.anel(V(1.45, 0.05, 0), 1.3, 0.4, true, corDaRuna2); }
      if (c > 3.62 && c < 4.9) p.feras.forEach((f, i) => { f.alto = Math.max(0, my - 1.1); f.casa.x = mao.g.position.x + 0.4 + (i - 1) * 0.06; f.tomba = 0.5 * Math.sin(c * 20 + i * 2); });
      const n = o.entre(4.2, 4.8, 0.08); if (n >= 0) { const f = p.feras[n % 3]!; p.arco(mao.g.position.clone().add(V(0.2, -0.1, 0)), f.casa.clone().setY(f.alto + 0.4), 0.14, corDaRuna); p.golpe(f, 5); }
      if (o.vez(4.92)) { p.tremer(0.9); p.estouro(V(2, 0.3, 0), 50, 3.5); p.anel(V(2, 0.05, 0), 1.5, 0.45); p.feras.forEach((f, i) => { f.alto = 0; p.golpe(f, 14); o.levar(f, 2.35 + (i - 1) * 0.3, (i - 1) * 0.75, 0.35, 0.25, 0); }); }
      // no salto, é a mão que empurra o chão
      if (o.vez(5.4)) { p.anel(V(-0.2, 0.05, 0), 1.2, 0.4, true, corDaRuna2); p.estouro(V(-0.2, 0.1, 0), 26, 2.6); }
      // a palma aberta esmaga
      for (const [i, t] of PALMADAS.entries()) if (o.vez(t)) { const b = V(2.2, 0.15, 0); p.clarear(b, 1.9); p.tremer(1.7); p.estouro(b, 130, 6); for (let j = 0; j < 3; j++) p.anel(V(2.2, 0.05 + j * 0.12, 0), 1.9 + j * 0.5, 0.55, true, j % 2 ? corDaRuna : corDaRuna2); o.vivas().forEach((f, j) => { p.golpe(f, 14); o.levar(f, 2.2 + (j - 1) * 0.35, (j - 1) * 0.72, 0.25, 0.15, i ? 1.45 : 0.4); }); }
      if (acesa && c > 2.7) for (let i = 0; i < 2; i++) { const k = Math.random(), a = acaso(0, TAU), r = k * 0.55; p.soltar(F.clone().addScaledVector(d, k).add(V(0, Math.sin(a) * r, Math.cos(a) * r)), d.clone().normalize().multiplyScalar(1.6), 0.4, 0, i ? corDaRuna2 : corDaRuna); }
    };
  }),

  // ---------- Desmanche: um rolo compressor com dois rolos de serra ----------
  ob_fole_serra: maquina({ gestos: [2.95, 5.85], x0: -1.7, largo: 7.8, olhar: [1.55, 0.95], base: 0.46, mola: 0.1, lugar: [0, 0.16, -0.72], coracao: [0, 0.68, 0.02], par: [-2.15, 0.95], anda: [[2.1, [0]], [2.8, [0.5]], [7.25, [0.5]], [8.2, [1.9]]], saltos: [{ t: 4.85, d: 0.55, dx: 0.9, h: 0.7 }] }, (o, m) => {
    const { p } = o, T = m.T;
    p.lugares([[1.9, -0.8], [2.3, 0.15], [1.8, 0.95], [3.1, -0.4]]);
    for (const s of [1, -1]) m.chapa(1.05, 'baixo', caixa(0.07, 0.5, 1.7, M.chapa, s * 0.66, 0.06, 0.22), caixa(0.1, 0.06, 1.8, M.latao, s * 0.66, 0.33, 0.22), caixa(0.1, 0.05, 1.8, M.latao, s * 0.66, -0.2, 0.22), em(marca(0.42), s * 0.7, 0.07, 0.3, 0, s * Q), ...[0.62, -0.1].map((z) => em(engrenagem(0.17, 14, 0.06, M.cobre, 0.45), s * 0.71, 0, z, 0, Q)));
    m.chapa(1.2, 'baixo', caixa(1.2, 0.09, 0.62, M.madeira, 0, 0.12, -0.78), caixa(1.26, 0.05, 0.68, M.latao, 0, 0.08, -0.78), em(cil(0.24, 0.24, 1, M.escuro, 22), 0, -0.22, -0.8, 0, 0, Q), ...[1, -1].map((s) => em(engrenagem(0.27, 18, 0.1, M.bruto, 0.5), s * 0.5, -0.2, -0.8, 0, Q)), curvo([[-0.4, 0.14, -0.5], [-0.36, 0.72, -0.42], [0, 0.8, -0.38], [0.36, 0.72, -0.42], [0.4, 0.14, -0.5]], 0.03, M.latao));
    // o funil, por onde a sucata entra e sai
    m.chapa(1.5, 'alto', ...[0, 1, 2, 3].map((i) => { const w = junto(em(caixa(0.86, 0.46, 0.05, M.chapa), 0, 0.2, 0.42, 0.55), em(caixa(1.05, 0.05, 0.08, M.latao), 0, 0.4, 0.55, 0.55)); w.position.set(0, 0.36, 0.26); w.rotation.y = i * Q; return w; }), em(aro(0.36, 0.014, luz), 0, 0.42, 0.26, Q));
    const rolos = [0.68, -0.14].map((z, k) => {
      const g = junto(em(cil(0.24, 0.24, 1.18, M.escuro, 20), 0, 0, 0, Q));
      for (let i = 0; i < 5; i++) { const d = serra(0.44, 11, 0.07, M.aco); d.position.z = (i - 2) * 0.25 + (k ? 0.07 : -0.05); d.rotation.z = i * 0.35; g.add(d, em(aro(0.252, 0.012, luz2), 0, 0, (i - 1.5) * 0.25)); }
      g.rotation.y = Q;
      return m.parte(0, 0, z, 1.3 + k * 0.1, 'baixo', T, g);
    });
    const fol = [1, -1].map((s) => o.peca(junto(sanfona(0.2, 0.5, 5), em(cil(0.22, 0.22, 0.05, M.latao), 0, 0.5, 0)), s * 0.36, 0.12, -1.28, 1.6, 'baixo', T));
    const passou = new Set<Fera>(), boca = () => m.noCorpo(0, 0.75, 0.26);
    const X0 = -1.2, X1 = -0.3;
    const pecas = Array.from({ length: 26 }, (_, i) => { const a = i * 2.399, r = 1.5 + (i % 5) * 0.42, g = o.add(junto(sucata(i))), chao = V(X0 + 1.4 + Math.cos(a) * r * 1.15, 0.06, Math.sin(a) * r * 0.85); g.position.copy(chao); g.rotation.set(Q, i, 0); return { g, a, chao, t0: 2.95 + (i / 26) * 1.05, cai: V(X1 + 2.45 + acaso(-1.3, 1.3), 0.06, acaso(-1.3, 1.3)), t1: 6.2 + (i / 26) * 0.75, bateu: false }; });
    return (c, dt) => {
      const viva = c < o.caiu, X = m.g.position.x, puxa = c > 2.9 && c < 4.5, B = boca();
      if (viva) { const gira = m.andou / 0.44 + 9 * Math.max(0, Math.min(c, 4.6) - 2.8) + (c > 6.9 ? (c - 6.9) * 11 : 0) + (c - 1.5) * 0.6; for (const r of rolos) r.rotation.x = gira; fol.forEach((g, i) => { const k = 0.8 + (puxa ? 0.35 : 0.12) * Math.sin(c * (puxa ? 14 : 5) + i * Math.PI); (g.children[0] as THREE.Object3D).scale.y = k; (g.children[1] as THREE.Object3D).position.y = 0.5 * k; }); m.baixa = -Math.abs(Math.sin(c * 37)) * (puxa || c > 7 ? 0.02 : 0.006); m.inclina = -0.12 * (o.k(5.6, 5.9) - o.k(6.1, 6.3)); }
      for (const [i, q] of pecas.entries()) {
        const k = Math.min(1, Math.max(0, (c - q.t0) / 0.6));
        if (c < 5.9) {
          q.g.visible = k < 1 && c > 0.3;
          if (k > 0 && k < 1) { q.g.position.copy(q.chao).lerp(B, k * k); q.g.position.y += Math.sin(k * Math.PI) * 0.85; q.g.position.z += Math.sin(k * Math.PI) * 0.5 * (i % 2 ? 1 : -1); q.g.rotation.x += dt * 9; q.g.rotation.y += dt * 7; if (i % 2) p.soltar(q.g.position.clone(), V(), 0.3, 0, corDaRuna); }
          if (o.vez(q.t0 + 0.6)) { p.estouro(B, 9, 2.6); if (i % 4 === 0) p.tremer(0.35); }
        } else {
          const u = c - 5.98 - (i % 10) * 0.012, h = Math.min(1, u / 0.3), d = (c - q.t1) / 0.36;
          q.g.visible = u > 0;
          if (d < 0) q.g.position.set(B.x + (q.cai.x - B.x) * 0.3 * h, B.y + 3.4 * saida(h), B.z + (q.cai.z - B.z) * 0.3 * h);
          else if (d < 1) q.g.position.set(B.x + (q.cai.x - B.x) * (0.3 + 0.7 * d), (B.y + 3.4) * (1 - d * d) + 0.06, B.z + (q.cai.z - B.z) * (0.3 + 0.7 * d));
          else if (!q.bateu) { q.bateu = true; q.g.position.copy(q.cai); q.g.rotation.set(Q + 0.2, i, 0); p.estouro(q.cai.clone().setY(0.1), 13, 2.8); p.anel(q.cai.clone().setY(0.05), 0.5, 0.3, true, i % 2 ? corDaRuna2 : corDaRuna); p.tremer(0.35); for (const f of o.vivas()) if (f.casa.distanceTo(q.cai) < 0.7) p.golpe(f, 10); }
          if (d < 1) { q.g.rotation.x += dt * 12; q.g.rotation.z += dt * 8; }
        }
      }
      if (puxa) {
        for (let i = 0; i < 6; i++) { const e = V(X + acaso(1, 3.4), acaso(0.05, 0.9), acaso(-1.2, 1.2)); p.soltar(e, B.clone().sub(e).multiplyScalar(1.9), 0.5, 0, i % 2 ? corDaRuna2 : corDaRuna); }
        for (let i = 0; i < 3; i++) p.soltar(m.noCorpo(acaso(-0.5, 0.5), 0.1, 0.27), V(acaso(-0.6, 0.6), acaso(1.5, 3.6), acaso(-0.6, 0.6)), 0.45, 7, BRASA);
        p.tremer(0.14);
      }
      if (o.vez(3)) o.vivas().forEach((f, i) => o.levar(f, [0.75, 0.95, 0.75, 1.4][i]!, f.casa.z * 0.62, 1.4));
      // cada peça moída vira conserto
      if (o.entre(3.6, 4.4, 0.25) >= 0) { o.vivas().slice(0, 3).forEach((f) => p.golpe(f, 6)); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; p.soltar(m.noCorpo(Math.cos(a) * 0.7, 0.1, 0.25 + Math.sin(a) * 0.9), V(0, 1, 0), 0.6, 0, corDaRuna2); } }
      // salta e cai em cima
      if (o.vez(5.42)) { p.tremer(1.1); o.vivas().slice(0, 3).forEach((f, i) => { p.golpe(f, 24); o.levar(f, 1.55 + i * 0.35, [-0.85, 0.05, 0.9][i]!, 0.45, 0.5); }); }
      if (o.vez(5.95)) { p.clarear(B, 2); p.tremer(1.3); p.anel(B, 1.3, 0.4); p.feixe(B, B.clone().add(V(0.6, 4, 0)), 0.24, 0.5); }
      if (c > 5.95 && c < 6.4) for (let i = 0; i < 14; i++) p.soltar(B.clone(), V(acaso(0, 1.6), acaso(5, 9), acaso(-0.9, 0.9)), 0.7, 5, i % 3 ? (i % 2 ? corDaRuna2 : corDaRuna) : BRASA);
      if (o.vez(6.95)) o.vivas().forEach((f) => { f.tomba = 0.3; });
      // e passa por cima
      if (c > 7.3 && viva) { for (let i = 0; i < 4; i++) p.soltar(m.noCorpo(acaso(-0.5, 0.5), -0.36, 0.95), V(acaso(-2.5, 0.5), acaso(0.5, 2.4), acaso(-1, 1)), 0.4, 7, i % 2 ? BRASA : corDaRuna2); for (const f of o.vivas()) if (!passou.has(f) && Math.abs(f.casa.z) < 1.1 && f.casa.x - X < 1.4) { passou.add(f); o.afastar(f, X, 0, 1, 0.8, 1.45); p.tremer(0.6); } }
    };
  }),

  // ---------- Vidro Soprado: uma bola de vidro que rola com quem veste dentro ----------
  ob_fole_lente: maquina({ gestos: [3.4, 4.65], x0: -1.5, largo: 7.4, olhar: [1.2, 0.95], base: 1, mola: 0.08, lugar: [0, 0.1, 0], coracao: [0, 0.42, 0.12], aPe: true, par: [-1.75, 0.55], sempre: true, anda: [[2.1, [0]], [3.4, [1.3]]], saltos: [{ t: 5.95, d: 0.6, dx: 1.25, h: 0.95 }] }, (o, m) => {
    const { p } = o, T = m.T, R = 0.94;
    p.lugares([[1.7, -0.75], [2.2, 0.15], [1.65, 0.95]]);
    const bola = o.grupo(0, 0, 0, T);
    m.parte(0, 0, 0, 1.15, 'fora', bola, em(engrenagem(R + 0.12, 40, 0.13, M.latao, 0.9, 0.08), 0, 0, 0, 0, Q), em(aro(R + 0.03, 0.02, luz), 0.075, 0, 0, 0, Q), em(aro(R + 0.03, 0.02, luz), -0.075, 0, 0, 0, Q));
    for (const [i, a] of [Math.PI / 4, -Math.PI / 4].entries()) m.parte(0, 0, 0, 1.3 + i * 0.1, 'fora', bola, em(aro(R + 0.015, 0.026, M.cobre), 0, 0, 0, a));
    for (const s of [1, -1]) m.parte(s * (R + 0.02), 0, 0, 1.45, 'fora', T, em(engrenagem(0.17, 14, 0.06, M.latao, 0.55), 0, 0, 0, 0, Q), em(aro(0.11, 0.018, luz2), s * 0.03, 0, 0, 0, Q));
    // o fole nas costas de quem sopra, com o bico por cima do ombro
    const fole = o.grupo(0, -0.18, -0.24, T); fole.rotation.x = -Q;
    const san = o.peca(junto(sanfona(0.17, 0.3, 5), em(cil(0.19, 0.19, 0.045, M.latao), 0, 0.31, 0)), 0, 0, 0, 1.55, 'fora', fole);
    m.parte(0, 0, 0, 1.6, 'fora', T, curvo([[0.12, -0.02, -0.26], [0.2, 0.2, -0.1], [0.17, 0.2, 0.2], [0.1, 0.12, 0.4]], 0.035, M.cobre), em(de2(aroDaLente(0.1)), 0.1, 0.11, 0.44));
    const casca = o.add(junto(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), vidro), new THREE.Mesh(new THREE.SphereGeometry(1.012, 48, 32), vidro2)), 0, 0, 0, T);
    const brilho = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.028, 8, 30, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
    brilho.position.set(-0.42, 0.3, 0.1); brilho.rotation.set(0, -Q, 0.9); casca.add(brilho);
    const QUEBRA = [4.75, 6.57];
    // as bolhas que ele sopra: uma fica no aliado, as outras se espalham
    const escudo = o.add(junto(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), vidro2), new THREE.Mesh(new THREE.SphereGeometry(1.012, 40, 28), vidro2)));
    let bate = 0;
    const miudas = Array.from({ length: 14 }, (_, i) => ({ m: o.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), i % 2 ? vidro : vidro2)), t: 3.45 + i * 0.07, v: V(acaso(0.2, 1.5), acaso(0.2, 0.7), acaso(-0.9, 0.9)), r: acaso(0.06, 0.18), de: V() }));
    const caco = new THREE.CircleGeometry(0.14, 3);
    const quebrar = (b: THREE.Vector3, volta: number) => {
      p.clarear(b, 1.8); p.tremer(1.2); p.anel(b.clone().setY(0.05), 2, 0.5, true, corDaRuna2); p.anel(b.clone().setY(0.05), 1.3, 0.4); p.estouro(b, 70, 4.4, false);
      const alvos = o.vivas();
      for (let i = 0; i < 34; i++) {
        const q = new THREE.Mesh(caco, (i % 2 ? fio2 : fio).clone()); q.material.opacity = 0.95;
        const a = i * 2.4, y = 1 - (i / 34) * 1.8, h = Math.sqrt(Math.max(0, 1 - y * y)), dir = V(Math.cos(a) * h, y, Math.sin(a) * h), de = b.clone().addScaledVector(dir, R), f1 = alvos[i % alvos.length] as Fera, para = i % 3 ? alvo(f1, acaso(0.2, 0.7)).add(V(acaso(-0.2, 0.4), 0, acaso(-0.2, 0.2))) : de.clone().addScaledVector(dir, 1.5).setY(0.05), fora = de.clone().addScaledVector(dir, 0.7);
        q.scale.set(1, acaso(1, 2.3), 1); p.objeto(q);
        // corta e volta para a casca
        p.tween(1.05, (k) => { if (k < 0.16) q.position.copy(de).lerp(fora, saida(k / 0.16)); else if (k < 0.5) q.position.copy(fora).lerp(para, ((k - 0.16) / 0.34) ** 2); else q.position.copy(para).lerp(m.noCorpo(0, 0, 0).add(dir.clone().multiplyScalar(R)), suave((k - 0.5) / 0.5)); q.position.y = Math.max(0.05, q.position.y); q.rotation.set(k * 9 + i, k * 12, i); }, () => p.tirar(q));
        if (i % 3 && i % 4 === 0) p.em(0.52, () => p.golpe(f1, 12));
      }
      p.em(0.53, () => o.vivas().forEach((f1) => { if (volta) o.afastar(f1, b.x, 0, 0.8, 0.6, 1.4); else o.levar(f1, f1.casa.x + 0.3, f1.casa.z, 0.35, 0.3); }));
    };
    const inteira = (c: number) => { let k = o.s(1.3, 1.95); for (const t of QUEBRA) if (c > t) k = c < t + 0.75 ? 0 : saida((c - t - 0.75) / 0.35); return k; };
    return (c, dt) => {
      const viva = c < o.caiu, k = inteira(c), X = m.g.position;
      casca.visible = viva && k > 0.01;
      if (viva) {
        bola.rotation.x = m.andou / R + Math.max(0, m.g.position.x - m.m.x0 - m.andou) * 2.6;
        const w = 0.03 * Math.sin(c * 11) * o.k(1.3, 2) * (1 - o.k(2.2, 3)) + 0.09 * m.agacha;
        casca.scale.set(R * k * (1 + w), R * k * (1 - w), R * k * (1 + w));
        const s = 0.75 + 0.3 * Math.sin(c * (c > 3.3 && c < 4.5 ? 13 : 4)); (san.children[0] as THREE.Object3D).scale.y = s; (san.children[1] as THREE.Object3D).position.y = 0.31 * s;
      }
      // sopra: a bolha do aliado e as miúdas
      const bico = m.noCorpo(0.1, 0.11, 0.5), infla = saida((c - 3.45) / 0.45), vai = suave((c - 3.8) / 0.6), casaDela = p.aliado.position.clone().add(V(0, 0.62, 0)), r = 0.76 * (0.12 + 0.88 * infla) * (0.7 + 0.3 * vai);
      bate = Math.max(0, bate - dt * 3);
      escudo.visible = c > 3.45 && c < 8.1;
      escudo.scale.setScalar(r * (1 + 0.05 * bate * Math.sin(c * 45)));
      escudo.position.copy(bico).add(V(r, 0, 0)).lerp(casaDela, vai); escudo.position.y += Math.sin(vai * Math.PI) * 0.7;
      if (o.vez(4.4)) { p.anel(casaDela.clone().setY(0.05), 0.95, 0.5, true, corDaRuna2); p.clarear(casaDela, 0.6); o.curar(p.aliado.position, 14); }
      if (o.vez(8.1)) p.estouro(casaDela, 24, 2, false);
      for (const q of miudas) { const t = c - q.t; if (o.vez(q.t)) q.de.copy(bico); q.m.visible = t > 0 && t < 2; q.m.position.copy(q.de).addScaledVector(q.v, Math.max(0, t)); q.m.position.y += Math.sin(t * 3 + q.r * 30) * 0.05; q.m.scale.setScalar(q.r * saida(t / 0.3)); if (o.vez(q.t + 2)) p.estouro(q.m.position.clone(), 6, 1, false); }
      // a casca estilhaça, corta e se refaz
      for (const [i, t] of QUEBRA.entries()) { if (o.vez(t)) quebrar(m.noCorpo(0, 0, 0), i); if (o.vez(t + 1.05)) { p.clarear(m.noCorpo(0, 0, 0), 0.6); p.anel(X.clone().setY(0.05), 1.1, 0.4, true, corDaRuna2); } }
      // no golpe básico, ela rola por cima de quem estiver na frente; e os tiros param no vidro
      const n = o.entre(2.4, 8.2, 0.42);
      if (n >= 0 && k > 0.9) { const f = o.vivas()[n % 3], noAliado = c > 4.5 && c < 8 && n % 2 === 0; if (f) { const meio = noAliado ? casaDela : m.noCorpo(0, 0, 0), de = alvo(f, 0.6), para = meio.clone().add(de.clone().sub(meio).normalize().multiplyScalar(noAliado ? 0.76 : R)); p.tiro(de, para, { d: 0.24, r: 0.06, cor: HOSTIL, fim: () => { if (noAliado) bate = 1; p.anel(para, 0.35, 0.3, false); p.estouro(para, 7, 1.4, false); } }); } }
    };
  }),

  // ---------- Rosácea: um vitral com borda de serra nas costas ----------
  ob_serra_lente: maquina({ gestos: [3.1, 6.1, 7.25], x0: -1.75, largo: 8, olhar: [1.6, 1.15], base: 0.28, flutua: 0.06, mola: 0.05, lugar: [0, 0, 0], coracao: [0, 1.5, 0.05], anda: [[2.1, [0]], [2.9, [0.5]], [6.5, [0.5]], [7.4, [0.9]]], saltos: [{ t: 5.2, d: 0.62, dx: -0.6, h: 1 }] }, (o, m) => {
    const { p } = o, T = m.T, R = 0.98;
    p.lugares([[1.5, -0.85], [2.2, -0.1], [1.7, 0.8], [2.9, 0.5]]);
    const atras = casa(T, 0, 1.02, -0.36, -0.1), frente = casa(T, 0, 0.92, 1.0), g = o.grupo(0, 0, 0, T), roda = o.grupo(0, 0, 0, g);
    haste(m);
    m.parte(0, 0, 0, 1.1, 'fora', roda, engrenagem(R + 0.2, 44, 0.1, M.aco, 0.88, 0.09), aro(R + 0.03, 0.04, M.latao), aro(R * 0.68, 0.022, M.escuro), aro(R * 0.34, 0.022, M.escuro), em(aro(R + 0.03, 0.014, luz), 0, 0, 0.035), em(aro(R + 0.03, 0.014, luz), 0, 0, -0.035));
    m.parte(0, 0, 0, 1.3, 'fora', roda, ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return em(caixa(0.024, R * 0.67, 0.04, M.escuro), Math.cos(a) * R * 0.67, Math.sin(a) * R * 0.67, 0, 0, 0, a - Q); }));
    o.peca(junto(coracao(0.12).g, malha(new THREE.IcosahedronGeometry(0.09, 0), luz)), 0, 0, 0, 1.4, 'fora', roda);
    m.chapa(1.2, 'fora', caixa(0.24, 0.36, 0.07, M.escuro, 0, 0.74, -0.19), em(cil(0.05, 0.05, 0.2, M.latao, 12), 0, 0.9, -0.26, Q), ...[1, -1].map((s) => curvo([[s * 0.12, 0.94, -0.18], [s * 0.19, 1.0, 0.02], [s * 0.14, 0.76, 0.15], [s * 0.1, 0.6, 0.12]], 0.022, M.latao)));
    m.parte(0, -0.06, 0, 1.2, 'baixo', T, em(engrenagem(0.34, 20, 0.06, M.latao, 0.72), 0, 0, 0, Q), em(cil(0.26, 0.2, 0.07, M.bruto, 24), 0, 0, 0), em(marca(0.2), 0, 0.045, 0, -Q), em(aro(0.23, 0.018, luz2), 0, -0.05, 0, Q));
    // os cacos: três voltas de vidro, alternando os dois elementos
    const vidros = [fio, fio2].map((q) => { const n = q.clone(); n.opacity = 0.62; return n; }), claro = new THREE.MeshBasicMaterial({ color: 0xfff1d6, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    interface Caco { g: THREE.Group; casa: THREE.Vector3; longe: THREE.Vector3 }
    const cacos: Caco[] = [];
    for (const [r0, r1, n] of [[0.13, 0.33, 6], [0.36, 0.665, 12], [0.7, 0.99, 12]] as const) for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU, meio = ((r0 + r1) / 2) * R, abre = (TAU / n) * 0.9, geo = new THREE.RingGeometry(r0 * R, r1 * R, 6, 1, a - abre / 2, abre);
      geo.translate(-Math.cos(a) * meio, -Math.sin(a) * meio, 0);
      const h = new THREE.Group(), k = cacos.length; h.add(new THREE.Mesh(geo, i % 3 === 2 && r0 > 0.3 ? claro : (vidros[i % 2] as THREE.Material)));
      o.add(h, 0, 0, 0, roda);
      const dist = 1.9 + (((k * 13) % 30) / 30) * 2.2, lado = (((k * 7) % 30) / 30 - 0.5) * 1.5;
      cacos.push({ g: h, casa: V(Math.cos(a) * meio, Math.sin(a) * meio, 0), longe: V(-1.25 + dist, 0.3 + ((k * 11) % 10) * 0.09, lado * dist * 0.55) });
    }
    const cone = [coneDeLuz(1.35, 3.9, { turb: 0.7, forca: 0.7 }), coneDeLuz(0.9, 3.9, { segunda: true, turb: 0.7, forca: 0.8 }), coneDeLuz(0.45, 3.6, { turb: 0.5, miolo: 1, forca: 0.9 })];
    for (const q of cone) { o.add(q); q.visible = false; }
    // a luz do vitral no chão
    const sombra = o.add(new THREE.Group()); sombra.rotation.x = -Q;
    for (const q of cacos) { const f = q.g.children[0] as THREE.Mesh, s = new THREE.Mesh(f.geometry, (f.material as THREE.Material).clone()); (s.material as THREE.MeshBasicMaterial).opacity = 0.2; s.position.copy(q.casa); sombra.add(s); }
    const IDAS = [3.2, 7.35];
    let giro = 0;
    return (c, dt) => {
      const viva = c < o.caiu, vai2 = o.k(5.75, 6.2) - o.k(6.95, 7.25), queima = c > 6.2 && c < 7;
      soproDeChao(o, m.g.position, 0.5);
      giro += dt * (0.35 + 9 * (o.k(2.7, 3.2) - o.k(3.3, 4)) + (queima ? 7 : 0) + 8 * (o.k(7, 7.35) - o.k(7.5, 8)));
      if (viva) { g.position.lerpVectors(atras.position, frente.position, vai2); g.position.y += Math.sin(vai2 * Math.PI) * 0.75; g.quaternion.slerpQuaternions(atras.quaternion, frente.quaternion, vai2); roda.rotation.z = giro; }
      roda.updateWorldMatrix(true, false);
      cacos.forEach((q, i) => {
        const nasce = saida((c - 1.35 - (i / 30) * 0.5) / 0.3);
        let fora = 0;
        for (const t of IDAS) { const vai = saida((c - t - (i % 10) * 0.022) / 0.36), volta = suave((c - t - 0.72 - (i % 10) * 0.015) / 0.32); fora = Math.max(fora, vai * (1 - volta)); }
        q.g.visible = nasce > 0.01 && viva;
        q.g.position.copy(q.casa).multiplyScalar(1 + (1 - nasce) * 0.8);
        if (fora > 0.001) q.g.position.lerp(roda.worldToLocal(q.longe.clone().setX(q.longe.x + (c > 5 ? -0.2 : 0))), fora);
        q.g.scale.setScalar(Math.max(0.01, nasce) * (1 + 0.35 * fora));
        q.g.rotation.set(fora * (4 + i), fora * (3 + (i % 5)), 0);
        if (fora > 0.05 && fora < 0.96 && Math.random() < 0.6) p.soltar(q.g.getWorldPosition(V()), V(), 0.35, 0, i % 2 ? corDaRuna2 : corDaRuna);
      });
      const G = g.getWorldPosition(V());
      sombra.visible = viva && c > 1.5; sombra.position.set(G.x + 0.9 + vai2 * 0.9, 0.035, 0); sombra.rotation.z = -giro; { const k = o.s(1.5, 2); sombra.scale.set(1.15 * k, 0.8 * k, 1); }
      for (const [i, t] of IDAS.entries()) {
        if (o.vez(t)) { p.clarear(G, 1.8); p.tremer(1.2); p.anel(G, 1.6, 0.4, false, corDaRuna2); p.estouro(G, 60, 5, false); }
        if (o.vez(t + 0.24)) o.vivas().forEach((f, j) => p.em(j * 0.04, () => { p.golpe(f, 26); o.levar(f, f.casa.x + 0.35, f.casa.z, 0.35, 0.35); }));
        if (o.vez(t + 0.82)) o.vivas().forEach((f, j) => p.em(j * 0.03, () => { p.golpe(f, 30); o.levar(f, f.casa.x - 0.4, f.casa.z, 0.4, 0.5, i ? 1.4 : 0); }));
      }
      // o vitral vai para a frente e queima
      cone.forEach((q, i) => { q.visible = queima && viva; q.position.copy(G); const k = saida((c - 6.2) / 0.16) * (1 - suave((c - 6.8) / 0.2)); q.scale.set(Math.max(0.01, k), Math.max(0.01, k) * (1 + 0.06 * Math.sin(c * 47 + i * 2)), Math.max(0.01, k) * (1 + 0.06 * Math.sin(c * 53 + i))); q.rotation.z = -0.1; });
      if (o.vez(6.2)) { p.clarear(G.clone().add(V(0.8, 0, 0)), 2.1); p.tremer(1.3); p.anel(G, 1.7, 0.4, false); }
      if (queima) { for (let i = 0; i < 12; i++) { const a = acaso(0, TAU), r = acaso(0.1, 0.9), v = acaso(4, 7); p.soltar(G.clone().add(V(0.05, Math.sin(a) * r, Math.cos(a) * r)), V(v, Math.sin(a) * r * 1.2 - 0.6, Math.cos(a) * r * 1.4), 0.5, 0, i % 3 ? corDaRuna2 : BRASA); } p.tremer(0.25); const n = o.entre(6.3, 6.9, 0.12); if (n >= 0) { const f = o.vivas()[n % 4]; if (f) { p.golpe(f, 14); p.anel(f.casa.clone().setY(0.05), 0.5, 0.5, true, corDaRuna2); } } }
    };
  }),
};
