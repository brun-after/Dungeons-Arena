// As ultimates do Canhão e da Barreira, como máquinas de vestir (23/12/2026). Até 1,1 s o círculo se escreve; até 2 s a
// máquina se monta; depois ela luta, com um golpe por peça do par e um salto, e desaba em 8,4 s.
import * as THREE from 'three';
import { chave, fundir, type Quadro } from './braco';
import { aroDaLente, coracao, disco, forquilha, sanfona } from './construtos';
import { casa, haste, maquina, Patas, soproDeChao, Voa } from './maquina';
import { aro, caixa, cil, corDaRuna, corDaRuna2, cupula, engrenagem, fio, fio2, luz, luz2, M, malha, placa, segunda, tubo } from './materiais';
import { acaso, saida, suave, TAU, V, type Cena, type Fera } from './obras';
import { coneDeLuz, curvo, em, junto, marca, parede, petala } from './obras-pecas';
import { CENAS_2 } from './obras-cenas-2';
import { CENAS_EXO } from './obras-exos';

const HOSTIL = new THREE.Color(0x8d6bd6);
const BRASA = new THREE.Color(0xffc070);
const Q = Math.PI / 2;
const alvo = (f: Fera, y = 0.45) => f.casa.clone().add(V(0, y, 0));
const de2 = <T extends THREE.Object3D>(o: T): T => { segunda(o); return o; };

export const CENAS: Readonly<Record<string, Cena>> = {
  // ---------- Fortaleza Andante: oito muralhas armadas em volta de quem veste ----------
  ob_canhao_barreira: maquina({ gestos: [5.75], x0: -1.4, largo: 7.8, olhar: [0.9, 0.75], base: 0, mola: 0, lugar: [0, 0, 0], coracao: [0, 1.5, 0], aPe: true, raio: 1.75, anda: [[2.1, [0]], [4.2, [1.5]]], saltos: [{ t: 4.75, d: 0.55, dx: -1, h: 0.75 }] }, (o, m) => {
    const { p } = o, R = p.quem === 'ninguem' ? 0.84 : 1.1, roda = o.grupo(0, 0, 0, m.T);
    p.lugares([[2, -1.3], [2.7, 0.35], [1.6, 1.8], [-0.6, -2.2], [-1.3, 2.2]]);
    const muros = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU + 0.2, cano = tubo([[0.05, 0], [0.13, 0.02], [0.13, 0.2], [0.1, 0.24], [0.1, 0.36], [0.15, 0.44], [0.15, 0.48], [0.1, 0.48], [0.08, 0.3]], M.escuro);
      const g = m.parte(Math.sin(a) * R, 0.62, Math.cos(a) * R, 0.75 + i * 0.05, 'baixo', roda, placa(0.74, 1.2, 0.08), em(cano, 0, 0, 0.05), em(aro(0.15, 0.016, M.latao), 0, 0, 0.52), em(cil(0.075, 0.075, 0.04, luz, 14), 0, 0, 0.42, Q));
      g.rotation.y = a;
      return { g, a, coice: 0 };
    });
    const salva = (n: number) => {
      const q = muros[(n * 3) % 8]!, b = q.g.localToWorld(V(0, 0, 0.6)), d = b.clone().sub(m.g.position).setY(0).normalize();
      q.coice = 1;
      const perto = o.vivas().filter((f) => alvo(f).sub(b).setY(0).normalize().dot(d) > 0.8).sort((x, y) => x.casa.distanceTo(b) - y.casa.distanceTo(b))[0];
      p.estouro(b, 7, 1.6, false);
      p.tiro(b, perto ? alvo(perto) : b.clone().addScaledVector(d, 2.4).setY(0.2), { d: 0.16, r: 0.085, fim: () => { if (perto) p.golpe(perto, 10); } });
    };
    return (c, dt) => {
      if (c > o.caiu) return;
      const sai = o.k(5.8, 6.15) - o.k(6.45, 6.95);
      roda.rotation.y = 0.8 * Math.max(0, c - 1.2);
      if (c > 1.2) for (const q of muros) {
        q.coice = Math.max(0, q.coice - dt * 6);
        const r = R - q.coice * 0.13 + sai * 2.2;
        q.g.position.set(Math.sin(q.a) * r, 0.62 + Math.sin(c * 3 + q.a) * 0.015 + Math.sin(sai * Math.PI) * 0.35 + Math.abs(m.vel) * 0.03 * Math.abs(Math.sin(c * 9 + q.a * 2)), Math.cos(q.a) * r);
        g0(q.g, sai * TAU);
      }
      for (const [a, b] of [[2.15, 4.3], [7.15, 8.2]] as const) { const n = o.entre(a, b, 0.13); if (n >= 0) salva(n); }
      if (o.vez(5.85)) { const e = m.mundo(0, 0.05, 0); p.anel(e, 3.4, 0.55, true, corDaRuna2); p.anel(e, 2.2, 0.4); p.estouro(m.mundo(0, 0.8, 0), 60, 4.5); p.tremer(1); p.clarear(m.mundo(0, 0.8, 0), 1); o.vivas().forEach((f) => o.afastar(f, e.x, 0, 0.8, 0.55, 0.5)); }
      if (o.vez(6.9)) { p.tremer(0.6); p.estouro(m.mundo(0, 0.4, 0), 24, 2.4); }
    };
    function g0(g: THREE.Object3D, x: number): void { g.rotation.x = x; }
  }),

  // ---------- Grande Silêncio: um morteiro de três pernas, com quem veste pendurado embaixo ----------
  ob_canhao_bobina: maquina({ gestos: [3.05, 5.95], x0: -1.5, largo: 8, olhar: [1.35, 1.15], base: 1.5, mola: 0.32, lugar: [0, -1.27, 0.04], coracao: [0, -0.2, 0.3], anda: [[2.1, [0]], [2.8, [0.45]], [4.9, [0.45]], [5.6, [0.9]]], saltos: [{ t: 7, d: 0.6, dx: -1, h: 0.7 }] }, (o, m) => {
    const { p } = o, C = V(1.95, 0, 0), T = m.T;
    p.lugares([[1.45, -0.75], [2.5, -0.25], [1.75, 0.85]]);
    // o cubo e as três pernas
    m.chapa(0.95, 'alto', em(cil(0.42, 0.5, 0.2, M.bruto, 28), 0, 0, 0), em(engrenagem(0.6, 28, 0.08, M.latao, 0.7), 0, 0.03, 0, Q), em(aro(0.44, 0.016, luz), 0, -0.1, 0, Q), ...[1, -1].map((s) => curvo([[s * 0.3, -0.05, -0.1], [s * 0.3, -0.35, -0.16], [s * 0.2, -0.72, -0.12], [0, -0.82, -0.16]], 0.03, M.latao)), caixa(0.3, 0.34, 0.07, M.escuro, 0, -0.55, -0.17));
    const pernas = new Patas(m, [{ q: [0, -0.02, 0.44], pe: [0, 1.1] }, { q: [-0.4, -0.02, -0.26], pe: [-0.92, -0.62] }, { q: [0.4, -0.02, -0.26], pe: [0.92, -0.62] }], { l1: 0.86, l2: 0.98, e: 1.5, nasce: 1.05, passo: 0.26 });
    pernas.aoPisar = (e) => { p.estouro(e, 6, 1.2); p.tremer(0.15); };
    // o morteiro, com a bobina enrolada nele
    const mor = o.grupo(0, 0.26, -0.02, T);
    const boca = tubo([[0.12, 0], [0.34, 0.05], [0.36, 0.45], [0.27, 0.62], [0.27, 1.0], [0.42, 1.28], [0.42, 1.34], [0.3, 1.34], [0.2, 0.9]], M.bruto);
    const cano = m.parte(0, 0, -0.42, 1.3, 'alto', mor, boca, em(aro(0.41, 0.03, M.latao), 0, 0, 1.32), em(cil(0.24, 0.24, 0.03, luz, 24), 0, 0, 1.02, Q), em(marca(0.44), 0, 0.365, 0.26, -Q), em(marca(0.44), -0.365, 0, 0.26, 0, -Q));
    m.parte(0, 0, -0.42, 1.5, 'alto', mor, ...[0, 1, 2, 3].map((i) => de2(em(aro(0.32 + (i % 2) * 0.03, 0.032, i % 2 ? luz : M.cobre), 0, 0, 0.7 + i * 0.1))));
    m.parte(0, 0, -0.1, 1.55, 'fora', mor, ...[1, -1].flatMap((s) => [em(engrenagem(0.34, 18, 0.07, M.latao, 0.7), s * 0.46, 0, 0, 0, Q), em(aro(0.13, 0.03, luz), s * 0.5, 0, 0, 0, Q)]));
    for (const s of [1, -1]) m.parte(s * 0.34, 0.06, -0.42, 1.65, 'fora', T, em(de2(forquilha(1.15)), 0, 0, 0, -0.35, 0, -s * 0.45));
    // o silêncio
    const casca = o.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, TAU, 0, Q), cupula), C.x, 0.02, C.z), presos: THREE.Object3D[] = [];
    casca.visible = false;
    for (let i = 0; i < 6; i++) { const q = malha(new THREE.OctahedronGeometry(0.085, 0), M.escuro); q.add(malha(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: HOSTIL, toneMapped: false }))); q.visible = false; presos.push(o.add(q)); }
    const cone = o.add(coneDeLuz(1.5, 4.4, { segunda: true, turb: 0.9, forca: 0.9 }));
    cone.visible = false;
    const elev: readonly Quadro[] = [[1.9, [0.9]], [2.8, [0.95]], [3.1, [1.2]], [5.6, [0.95]], [6, [0.06], 'solta'], [6.7, [0.06]], [7.1, [0.9]]];
    return (c, dt) => {
      if (c < o.caiu) { pernas.passo(dt); mor.rotation.x = -(chave(c, elev)[0] as number); cano.position.z = -0.42 - 0.22 * Math.max(0, 1 - Math.max(0, c - 3.15) * 3) * (c > 3.15 ? 1 : 0) - 0.2 * Math.max(0, 1 - Math.max(0, c - 6.05) * 2) * (c > 6.05 ? 1 : 0); }
      if (o.vez(3.15)) { const b = mor.localToWorld(V(0, 0, 1)); p.estouro(b, 34, 3); p.tremer(0.7); p.clarear(b, 0.9); p.tiro(b, V(C.x, 2.3, 0), { d: 0.4, r: 0.17, arco: 0.4 }); }
      const abre = o.s(3.55, 3.9), some = o.k(5.8, 6), t = c - 1.8;
      casca.visible = c > 3.55 && c < 6;
      casca.scale.setScalar(1.75 * abre * (1 - some * 0.6) * (1 + 0.006 * Math.sin(c * 40) * o.k(4.8, 5.8)));
      if (o.vez(3.55)) { p.estouro(V(C.x, 2.2, 0), 50, 2.6, false); p.clarear(V(C.x, 2, 0), 0.8); }
      p.ritmoDasFeras = c > 3.7 && c < 5.95 ? 0 : 1;
      presos.forEach((q, i) => {
        const a = i * 1.05 + 0.3, r = 0.85 + (i % 3) * 0.28, y = 0.75 + (i % 2) * 0.4, k = saida((t - 1.75 - i * 0.05) / 0.5), f = Math.max(0, t - 2.9 - i * 0.1);
        q.visible = t > 1.75 && c < 5.95;
        q.position.set(C.x + Math.cos(a) * r + (1 - k) * 0.9, Math.max(0.06, y - f * f * 5), C.z + Math.sin(a) * r);
        q.rotation.set(k * 3, k * 2 + f * 4, 0);
      });
      // todo o som da área corre para dentro do morteiro
      const garganta = mor.localToWorld(V(0, 0, 0.95));
      if (c > 4 && c < 5.9) for (let i = 0; i < 4; i++) { const a = acaso(0, TAU), q = V(C.x + Math.cos(a) * 1.6, acaso(0.1, 1.1), C.z + Math.sin(a) * 1.6); p.soltar(q, garganta.clone().sub(q).multiplyScalar(1.5), 0.62, 0, i % 2 ? corDaRuna2 : corDaRuna); }
      const n = o.entre(4, 5.7, 0.18);
      if (n >= 0) { const h = 0.1 + (n % 4) * 0.3, q = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 72), (n % 2 ? fio : fio2).clone()); q.rotation.x = -Q; q.position.set(C.x, h, C.z); p.objeto(q); p.tween(0.55, (k) => { q.scale.setScalar(Math.max(0.02, 1.6 * (1 - k * k))); q.material.opacity = 0.2 + 0.6 * k; }, () => p.tirar(q)); }
      if (c > 4.6 && c < 6.05) p.luzForte(garganta);
      // e volta de uma vez, para a frente
      cone.visible = c > 6.05 && c < 6.75;
      if (cone.visible) { cone.position.copy(garganta); const k = saida((c - 6.05) / 0.12) * (1 - suave((c - 6.45) / 0.3)); cone.scale.set(1, Math.max(0.01, k), Math.max(0.01, k)); }
      if (o.vez(6.05)) {
        p.clarear(garganta, 2.2); p.tremer(1.8); p.estouro(garganta, 90, 6, false);
        for (let i = 0; i < 8; i++) p.em(i * 0.05, () => p.anel(garganta.clone().add(V(0.2 + i * 0.52, -0.08 * i, 0)), 0.5 + i * 0.2, 0.42, false, i % 2 ? corDaRuna2 : corDaRuna));
        o.vivas().forEach((f) => p.em(0.08 + f.casa.x * 0.05, () => { p.golpe(f, 24); o.afastar(f, m.g.position.x, 0, 1.2, 0.8, 1.35); }));
      }
    };
  }),

  // ---------- Fornalha-Mãe: uma fornalha de quatro patas, montada como bicho ----------
  ob_canhao_fole: maquina({ pose: 'Driving_Loop', x0: -1.25, largo: 8, olhar: [1.3, 1.05], base: 0.92, mola: 0.22, lugar: [0, 0.5, -0.1], coracao: [0, 0.88, 0.46], par: [-1.5, 0.9], sempre: true, anda: [[2.1, [0]], [2.9, [0.6]]], saltos: [{ t: 6.3, d: 0.56, dx: 1.25, h: 0.8 }] }, (o, m) => {
    const { p } = o, T = m.T, f = o.grupo(0, -0.64, 0, T);
    f.scale.setScalar(0.64);
    p.lugares([[1.75, -0.8], [2.35, 0.05], [1.85, 0.85]]);
    m.parte(0, 1, 0, 1.15, 'baixo', f, tubo([[0.15, -1.05], [0.7, -0.98], [0.92, -0.55], [0.95, 0.3], [0.86, 0.52], [0.7, 0.58], [0.62, 0.52], [0.6, 0.2], [0.1, 0.1]], M.bruto), em(aro(0.76, 0.075, M.latao), 0, 0, 0.55), em(aro(0.96, 0.05, M.cobre), 0, 0, -0.6), em(aro(0.97, 0.05, M.cobre), 0, 0, 0.05), em(marca(0.7), -0.955, 0, -0.27, 0, -Q));
    const brasa = m.parte(0, 1, 0.24, 1.4, 'fora', f, em(cil(0.6, 0.6, 0.03, luz, 36), 0, 0, 0, Q));
    // os dentes da boca
    const mand = m.parte(0, 1, 0.55, 1.45, 'fora', f, ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return em(malha(new THREE.ConeGeometry(0.09, 0.32, 5), M.aco), Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0, 0, 0, a + Q); }));
    for (const s of [1, -1]) m.parte(s * 0.42, 1.9, -0.98, 1.5, 'alto', f, cil(0.12, 0.15, 0.9, M.escuro), em(aro(0.13, 0.03, M.latao), 0, 0.44, 0, Q), em(cil(0.1, 0.1, 0.02, luz, 16), 0, 0.45, 0));
    const foles = [1, -1].map((s) => {
      const g = o.peca(junto(sanfona(0.36, 0.75, 6), em(cil(0.4, 0.4, 0.06, M.latao), 0, 0, 0)), s * 1.12, 0.62, -0.3, 1.45, 'fora', f), tampa = o.peca(fundir(junto(cil(0.4, 0.4, 0.07, M.latao), em(engrenagem(0.22, 14, 0.05, M.cobre, 0.6), 0, 0.06, 0, Q))), s * 1.12, 1.4, -0.3, 1.5, 'alto', f);
      o.peca(de2(curvo([[s * 1.12, 0.6, -0.3], [s * 1.0, 0.42, 0], [s * 0.85, 0.55, 0.3]], 0.06, M.cobre)), 0, 0, 0, 1.55, 'baixo', f);
      return { g, tampa };
    });
    // a sela
    m.chapa(1.6, 'alto', caixa(0.46, 0.07, 0.5, M.madeira, 0, 0.6, -0.1), caixa(0.5, 0.04, 0.54, M.latao, 0, 0.57, -0.1), curvo([[-0.24, 0.62, 0.18], [-0.26, 1.05, 0.26], [0, 1.12, 0.3], [0.26, 1.05, 0.26], [0.24, 0.62, 0.18]], 0.028, M.latao), caixa(0.4, 0.4, 0.05, M.escuro, 0, 0.82, -0.36));
    const patas = new Patas(m, ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([x, z]) => ({ q: [x * 0.44, -0.3, z * 0.4 - 0.05] as const, pe: [x * 0.8, z * 0.58 - 0.05] as const })), { l1: 0.46, l2: 0.52, e: 1.35, nasce: 1.2 });
    patas.aoPisar = (e) => { p.estouro(e, 7, 1.3); p.tremer(0.2); };
    const cone = [coneDeLuz(1.45, 4.4, { turb: 1, forca: 0.8 }), coneDeLuz(1, 4.5, { segunda: true, turb: 1, forca: 0.8 }), coneDeLuz(0.6, 4, { turb: 0.8, miolo: 1, forca: 1 })];
    for (const q of cone) { o.add(q); q.visible = false; }
    const cheio = (c: number) => 0.62 + 0.38 * suave((c - 3.1) / 1.1) - 0.72 * suave((c - 4.4) / 0.22) + 0.34 * suave((c - 5.4) / 0.5);
    return (c, dt) => {
      const B = m.noCorpo(0, 0, 0.42), viva = c < o.caiu;
      if (viva) {
        patas.passo(dt);
        const h = Math.max(0.28, cheio(c) + 0.05 * Math.sin(c * 5)) * 1.05;
        if (c > 1.95) for (const { g, tampa } of foles) { (g.children[0] as THREE.Object3D).scale.y = h; tampa.position.y = 0.62 + 0.76 * h; }
        mand.rotation.z = c * 0.6 + 6 * o.k(3.1, 4.3); mand.scale.setScalar(1 + 0.08 * Math.sin(c * 7));
        brasa.scale.setScalar(1 + 0.04 * Math.sin(c * 23));
        m.inclina = -0.16 * o.k(3.9, 4.35) + 0.24 * o.k(4.35, 4.5) - 0.08 * o.k(5.4, 5.8);
      }
      if (o.vez(3.15)) o.vivas().forEach((q, i) => o.levar(q, q.casa.x - 0.95, q.casa.z * 0.6 - 0.1 * i, 1.05, 0.05));
      if (c > 3.1 && c < 4.3) for (let i = 0; i < 9; i++) { const d = acaso(1, 4), e = acaso(-1, 1) * d * 0.36, y = B.y + acaso(-0.35, 0.35) * d * 0.7; p.soltar(V(B.x + d, Math.max(0.05, y), e), V(-d * 1.9, (B.y - y) * 1.9, -e * 1.9), 0.5, 0, i % 3 ? corDaRuna2 : corDaRuna); }
      const sopro = c > 4.4 && c < 5.6;
      cone.forEach((q, i) => { q.visible = sopro; q.position.copy(B); const k = saida((c - 4.4) / 0.16) * (1 - suave((c - 5.35) / 0.25)); q.scale.set(Math.max(0.01, k), Math.max(0.01, k) * (1 + 0.07 * Math.sin(c * 47 + i * 2)), Math.max(0.01, k) * (1 + 0.07 * Math.sin(c * 53 + i))); });
      if (o.vez(4.4)) { p.clarear(B.clone().add(V(1, 0, 0)), 1.7); p.tremer(1.2); p.anel(B.clone().add(V(0.3, 0, 0)), 1.3, 0.35, false); }
      if (sopro) { for (let i = 0; i < 24; i++) { const v = acaso(4.5, 8.5), a = acaso(0, TAU), q = Math.sqrt(Math.random()) * 0.36; p.soltar(V(B.x + 0.1, B.y + Math.sin(a) * 0.28, Math.cos(a) * 0.28), V(v, Math.sin(a) * q * v - 0.6, Math.cos(a) * q * v), acaso(0.35, 0.65), -0.8, i % 5 === 0 ? BRASA : i % 3 ? corDaRuna : corDaRuna2); } p.tremer(0.3); }
      if (o.vez(4.52)) o.vivas().forEach((q, i) => { p.golpe(q, 24); o.levar(q, q.casa.x + 1.5 + i * 0.12, q.casa.z * 1.6, 0.7, 0.45, i === 1 ? 1.3 : 0); });
      // quem está atrás se aquece o tempo todo
      if (o.entre(2.4, 8.2, 0.75) >= 0) { o.curar(p.aliado.position, 10); if (p.quem !== 'ninguem') o.curar(p.art.position, 6); }
      if (o.vez(7.35)) { const q = o.vivas()[0]; p.estouro(B, 40, 4); p.clarear(B, 1); p.tremer(0.6); if (q) { p.tiro(B, alvo(q), { d: 0.2, r: 0.14, cor: BRASA, fim: () => { p.golpe(q, 30); p.anel(alvo(q), 0.8, 0.3, false); } }); } }
      if (c > 2 && viva && Math.random() < 0.5) p.soltar(m.noCorpo(Math.random() < 0.5 ? 0.22 : -0.22, 0.95, -0.6), V(acaso(-0.3, 0.1), acaso(0.6, 1.4), 0), 0.8, 0, BRASA);
    };
  }),

  // ---------- Cerco Dentado: uma aranha de seis pernas que rolam sobre serras ----------
  ob_canhao_serra: maquina({ gestos: [3.2, 5.45], x0: -1.4, largo: 7.8, olhar: [1.35, 0.95], base: 0.84, mola: 0.24, lugar: [0, 0.2, -0.02], coracao: [0, 0.34, 0.46], reto: true, anda: [[2.1, [0]], [2.95, [1.1], 'solta']], saltos: [{ t: 6.35, d: 0.55, dx: 1.55, h: 0.95 }] }, (o, m) => {
    const { p } = o, C = V(2.05, 0, 0);
    p.lugares([[1.75, -0.5], [2.5, 0], [1.85, 0.6]]);
    m.chapa(1.15, 'alto', em(cil(0.4, 0.46, 0.22, M.bruto, 28), 0, 0, 0), em(engrenagem(0.54, 26, 0.08, M.latao, 0.7), 0, 0.06, 0, Q), em(cil(0.36, 0.36, 0.06, M.madeira, 28), 0, 0.15, 0), em(aro(0.42, 0.016, luz), 0, -0.09, 0, Q), em(cil(0.2, 0.1, 0.2, M.escuro, 20), 0, -0.18, 0), curvo([[-0.32, 0.1, 0.1], [-0.3, 0.62, 0.26], [0, 0.74, 0.34], [0.3, 0.62, 0.26], [0.32, 0.1, 0.1]], 0.03, M.latao));
    // as seis bocas do morteiro, na barriga, entre as pernas
    m.chapa(1.4, 'fora', ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU, q = em(tubo([[0.05, 0], [0.09, 0.02], [0.09, 0.26], [0.12, 0.3], [0.12, 0.34], [0.07, 0.34]], M.escuro), Math.sin(a) * 0.3, 0.02, Math.cos(a) * 0.3); q.rotation.set(-0.35, a, 0, 'YXZ'); return q; }));
    const RS = 0.32, patas = new Patas(m, Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * TAU; return { q: [Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38] as const, pe: [Math.sin(a) * 1.02, Math.cos(a) * 1.02] as const }; }), { l1: 0.46, l2: 0.52, e: 1.05, nasce: 1.25, roda: RS });
    const rodas = patas.l.map((l, i) => { const eixo = o.grupo(0, 0, 0, l.pe); eixo.rotation.y = Q; const d = disco(RS, 18); segunda(d); return o.peca(d, 0, 0, 0, 1.55 + i * 0.05, 'fora', eixo); });
    const serras = rodas.map((_, i) => { const d = disco(0.52, 24); segunda(d); const g = o.add(junto(d)); g.visible = false; return { g, d, a: (i / 6) * TAU + 0.3, de: V(), pousou: false }; });
    const volta = (c: number) => { const t = Math.max(0, c - 4.05); return 0.9 * t + 1.7 * t * t; };
    let anda = 0;
    return (c, dt) => {
      const viva = c < o.caiu, gira = suave((c - 6.98) / 1.05);
      if (viva) {
        m.baixa = 0.26 * (o.k(3.3, 3.6) - o.k(5.8, 6.1)); m.gira = gira * TAU * 3;
        patas.passo(dt);
        anda += (m.vel / RS + (c > 6.95 && c < 8.05 ? 22 : 0)) * dt;
        rodas.forEach((d, i) => { d.rotation.z = -anda - c * 1.5; if (c > 3.2 + i * 0.09 && c < 6.12) d.visible = false; });
        if (m.vel > 0.6) for (let i = 0; i < 3; i++) { const l = patas.l[Math.floor(Math.random() * 6)]!; p.soltar(l.pe.getWorldPosition(V()).setY(0.05), V(acaso(-3, -1), acaso(0.4, 1.6), acaso(-0.5, 0.5)), 0.3, 6, i % 2 ? BRASA : corDaRuna2); }
      }
      serras.forEach((s, i) => {
        const t0 = 3.2 + i * 0.09, k = (c - t0) / 0.6, casaDela = patas.l[i]!.pe.getWorldPosition(V());
        if (o.vez(t0)) { s.de.copy(casaDela); p.estouro(casaDela, 14, 2.4); p.tremer(0.35); }
        s.g.visible = k > 0 && c < 6.12;
        if (k <= 0) return;
        const a = s.a + volta(c), fecha = o.k(5.2, 5.6), R = 1.55 * (1 - fecha) + 0.12, fim = V(C.x + Math.cos(a) * R, 0.46, C.z + Math.sin(a) * R), casaK = suave((c - 5.68) / 0.42);
        if (k < 1) { s.g.position.copy(s.de).lerp(fim, k); s.g.position.y += Math.sin(k * Math.PI) * 1.5; } else s.g.position.copy(fim).lerp(casaDela, casaK);
        s.g.position.y += Math.sin(casaK * Math.PI) * 1.1;
        s.g.scale.setScalar((0.62 + 0.38 * Math.min(1, k)) * (1 - 0.38 * casaK));
        s.g.rotation.y = Q - a;
        s.d.rotation.z += dt * (k < 1 ? 14 : 3 + 9 * o.k(4.05, 5));
        if (k >= 1 && !s.pousou) { s.pousou = true; p.estouro(fim.clone().setY(0.05), 20, 2.6); p.tremer(0.4); }
        if (c > 4.05 && c < 5.6) for (let j = 0; j < 2; j++) p.soltar(fim.clone().setY(0.05), V(Math.sin(a) * acaso(1, 3), acaso(0.5, 2), -Math.cos(a) * acaso(1, 3)), 0.3, 6, j ? BRASA : corDaRuna2);
      });
      const f = p.feras[1]!;
      if (o.vez(4.2)) o.levar(f, C.x + 1.3, 0.25, 0.3);
      if (o.vez(4.5)) { p.golpe(f, 24); o.levar(f, C.x + 0.3, 0, 0.3, 0.35); p.anel(V(C.x + 1.45, 0.4, 0.25), 0.5, 0.3, false, corDaRuna2); }
      const n = o.entre(4.1, 5.2, 0.22); if (n >= 0) { const v = o.vivas()[n % 3]; if (v) p.golpe(v, 8); }
      if (o.vez(5.22)) o.vivas().forEach((v, i) => o.levar(v, C.x + (i - 1) * 0.2, (i - 1) * 0.2, 0.35));
      if (o.vez(5.6)) { const b = V(C.x, 0.5, C.z); p.clarear(b, 1.8); p.tremer(1.5); p.estouro(b, 150, 6); for (let i = 0; i < 3; i++) p.anel(V(C.x, 0.05 + i * 0.2, C.z), 1.8 + i * 0.5, 0.5, true, i % 2 ? corDaRuna2 : corDaRuna); o.vivas().forEach((v, i) => o.levar(v, C.x + [-0.2, 0.75, 0.3][i]!, [-1, -0.25, 1.05][i]!, 0.45, 0.9, 0)); o.vivas().forEach((v) => p.golpe(v, 14)); }
      // cai no meio deles e gira
      if (c > 6.98 && c < 8.05) {
        for (let i = 0; i < 12; i++) { const a = acaso(0, TAU), q = m.g.position; p.soltar(V(q.x + Math.cos(a) * 1.15, acaso(0.05, 0.5), Math.sin(a) * 1.15), V(-Math.sin(a) * 4 + Math.cos(a), acaso(0, 1.6), Math.cos(a) * 4 + Math.sin(a)), 0.35, 5, i % 3 ? corDaRuna2 : BRASA); }
        p.tremer(0.25);
      }
      const h = o.entre(7.05, 7.9, 0.14); if (h >= 0) { const v = o.vivas()[h % 3]; if (v) { p.golpe(v, 16); if (h === 5) o.vivas().forEach((q) => o.afastar(q, m.g.position.x, 0, 0.7, 0.7, 1.4)); } }
    };
  }),

  // ---------- Risco do Céu: uma lupa enorme que flutua sobre quem veste ----------
  ob_canhao_lente: maquina({ gestos: [6.05], x0: -1.8, largo: 8.4, olhar: [1.9, 1.2], base: 0.26, flutua: 0.05, mola: 0.05, lugar: [0, 0, 0], coracao: [0, 1.62, 0.02], par: [-0.9, 1.15], anda: [[2.1, [0]], [2.9, [0.4]], [5, [0.7]]], saltos: [{ t: 5.3, d: 0.7, dx: -0.5, h: 0.9 }] }, (o, m) => {
    const { p } = o, T = m.T;
    p.lugares([[1.1, -0.8], [2.7, -0.9], [1.9, 0.45], [0.8, 1.2], [2.9, 1.15]]);
    const lente = o.grupo(0, 2.02, 0.16, T);
    lente.rotation.x = Q;
    const vidroL = o.peca(de2(aroDaLente(0.8)), 0, 0, 0, 1.3, 'fora', lente), dentes = o.peca(engrenagem(1.04, 38, 0.08, M.latao, 0.84, 0.1), 0, 0, 0, 1.4, 'fora', lente);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; o.peca(coracao(0.09).g, Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0, 1.5 + i * 0.05, 'fora', lente); }
    haste(m);
    // nas costas, o canhão virado para cima; nos pés, o prato em que ele flutua
    const cano = m.parte(0, 0.42, -0.36, 1.15, 'fora', T, tubo([[0.07, -0.12], [0.16, -0.08], [0.17, 0.2], [0.12, 0.25], [0.12, 0.62], [0.17, 0.68], [0.17, 0.8], [0.12, 0.8], [0.09, 0.55]], M.bruto), em(aro(0.17, 0.022, M.latao), 0, 0, 0.76), em(aro(0.175, 0.02, M.cobre), 0, 0, 0.1), em(cil(0.08, 0.08, 0.03, luz, 16), 0, 0, 0.7, Q), em(marca(0.26), 0, -0.175, 0.06, Q));
    cano.rotation.x = -Q + 0.2;
    m.chapa(1.25, 'fora', caixa(0.3, 0.44, 0.07, M.escuro, 0, 0.72, -0.21), ...[1, -1].map((s) => curvo([[s * 0.14, 0.94, -0.2], [s * 0.2, 1.0, 0.02], [s * 0.15, 0.78, 0.15], [s * 0.12, 0.6, 0.12]], 0.024, M.latao)));
    m.parte(0, -0.06, 0, 1.2, 'baixo', T, em(engrenagem(0.36, 20, 0.06, M.latao, 0.72), 0, 0, 0, Q), em(cil(0.27, 0.2, 0.07, M.bruto, 24), 0, 0, 0), em(aro(0.24, 0.018, luz2), 0, -0.05, 0, Q));
    const hastes = [1, -1].map((s) => o.peca(fundir(junto(curvo([[s * 0.16, 0.86, -0.28], [s * 0.6, 1.1, -0.42], [s * 0.95, 1.6, -0.2], [s * 0.96, 2.0, 0.12]], 0.035, M.bruto), malha(new THREE.SphereGeometry(0.07, 14, 10), M.latao, s * 0.96, 2.0, 0.12))), 0, 0, 0, 1.45, 'fora', T));
    const rota = new THREE.CatmullRomCurve3([[0.2, -1.1], [1.1, -0.85], [2, -1.25], [2.9, -0.8], [2.5, 0.1], [1.5, 0.4], [0.7, 0.9], [1.2, 1.45], [2.2, 1.15], [3.3, 1.2]].map(([x, z]) => V(x, 0.035, z)));
    const N = 200, riscos = [0.035, 0.1].map((r, i) => { const q = (i ? fio : fio2).clone(); q.opacity = i ? 0.35 : 0.95; if (!i) q.color.lerp(new THREE.Color(0xffffff), 0.55); const t = new THREE.Mesh(new THREE.TubeGeometry(rota, N, r, 8), q); t.scale.y = 0.35; t.geometry.setDrawRange(0, 0); o.add(t); return t; });
    const sobe = o.fio(), desce = o.fio(true), mira = o.add(junto(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.225, 40), fio2), new THREE.Mesh(new THREE.RingGeometry(0.02, 0.05, 20), fio2)));
    mira.rotation.x = -Q;
    return (c) => {
      const q = Math.min(1, Math.max(0, (c - 2.75) / 2.35)), em1 = rota.getPointAt(q), liga = c > 2.6 && c < 5.2, frente = o.k(5.45, 6) - o.k(7.6, 8);
      if (c < o.caiu) {
        lente.position.set(0, 2.02 - 1.02 * frente, 0.16 + 0.85 * frente); lente.rotation.x = Q * (1 - frente) + (liga ? -0.12 : 0);
        for (const h of hastes) h.visible = h.visible && frente < 0.05;
        dentes.rotation.z = c * 0.9 + frente * 4; vidroL.scale.setScalar(1 + 0.02 * Math.sin(c * 9));
        soproDeChao(o, m.g.position, 0.5);
      }
      const L = lente.getWorldPosition(V()), b = cano.localToWorld(V(0, 0, 0.82)), f = liga ? saida((c - 2.6) / 0.15) * (1 - suave((c - 5.1) / 0.1)) : 0;
      p.mira = liga && p.quem !== 'ninguem' ? em1.clone().setY(0.5) : null;
      sobe(b, L, 0.045 * (1 + 0.15 * Math.sin(c * 50)), f * 0.9);
      desce(L, em1, 0.07 * (1 + 0.15 * Math.sin(c * 43)), f);
      mira.visible = c > 2.4 && c < 5.2;
      mira.position.copy(em1).setY(0.05);
      for (const t of riscos) t.geometry.setDrawRange(0, Math.floor(q * N) * 8 * 6);
      if (o.vez(2.6)) { p.clarear(L, 1.2); p.tremer(0.4); }
      if (liga && q > 0) {
        for (let i = 0; i < 7; i++) p.soltar(em1.clone(), V(acaso(-1.8, 1.8), acaso(0.8, 3), acaso(-1.8, 1.8)), 0.4, 6, i % 3 ? corDaRuna2 : BRASA);
        for (const v of o.vivas()) if (v.casa.distanceTo(em1) < 0.42 && v.susto < 0.5) p.golpe(v, 14);
        p.tremer(0.12);
      }
      // a lente desce para a frente e acende o risco inteiro
      if (o.vez(6.15)) { p.clarear(L, 2); p.tremer(0.8); p.anel(L.clone().add(V(0.1, 0, 0)), 1.6, 0.4, false, corDaRuna2); p.feixe(L, V(0.2, 0.05, -1.1), 0.12, 0.35, corDaRuna2); }
      const n = o.entre(6.25, 6.85, 0.03);
      if (n >= 0) { const e = rota.getPointAt(Math.min(1, n / 20)); p.estouro(e.clone().setY(0.15), 22, 4); p.feixe(e.clone().setY(0), e.clone().setY(1.5), 0.13, 0.35, n % 2 ? corDaRuna2 : corDaRuna); if (n % 4 === 0) { p.anel(e.clone().setY(0.05), 0.9, 0.4); p.tremer(0.8); p.clarear(e, 0.8); } for (const v of o.vivas()) if (!v.tomba && v.casa.distanceTo(e) < 0.6) o.afastar(v, e.x, e.z, 0.4, 0.9, 1.35); }
      for (const [i, t] of riscos.entries()) { t.visible = c < 6.85; (t.material as THREE.MeshBasicMaterial).opacity = (i ? 0.35 : 0.95) * (c > 6 && c < 6.25 ? 0.5 + 0.5 * Math.sin(c * 90) : 1); }
      if (o.entre(7.1, 7.6, 0.16) >= 0) { const v = o.vivas()[Math.floor(acaso(0, 5))]; if (v) { p.feixe(L, alvo(v), 0.05, 0.25, corDaRuna2); p.golpe(v, 14); } }
    };
  }),

  // ---------- Cofre Selado: um cofre de pernas curtas que joga as paredes em cima do alvo ----------
  ob_barreira_bobina: maquina({ gestos: [3.25, 4.95], x0: -1.5, largo: 7.6, olhar: [1.35, 0.9], base: 0.46, mola: 0.14, lugar: [0, 0.07, 0], coracao: [0, 0.62, 0.42], anda: [[2.1, [0]]], saltos: [{ t: 2.4, d: 0.55, dx: 1, h: 0.65 }] }, (o, m) => {
    const { p } = o, T = m.T, L = 1.9, A = 1.6, E = 0.64, cofre = o.grupo(2.05, 0, 0);
    p.lugares([[1.65, -0.4], [2.4, -0.1], [1.95, 0.5], [3.9, 1.1]]);
    m.chapa(1.15, 'baixo', caixa(1.16, 0.13, 1.16, M.bruto), caixa(1.24, 0.06, 1.24, M.latao, 0, -0.05, 0), ...[1, -1].flatMap((x) => [1, -1].map((z) => caixa(0.07, 1.42, 0.07, M.latao, x * 0.54, 0.7, z * 0.54))), ...[1, -1].flatMap((s) => [caixa(1.14, 0.06, 0.06, M.escuro, 0, 1.4, s * 0.54), caixa(0.06, 0.06, 1.14, M.escuro, s * 0.54, 1.4, 0)]), em(aro(0.42, 0.018, luz), 0, 0.07, 0, Q));
    const patas = new Patas(m, ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([x, z]) => ({ q: [x * 0.5, -0.06, z * 0.5] as const, pe: [x * 0.8, z * 0.8] as const })), { l1: 0.33, l2: 0.38, e: 1.25, nasce: 1.25, passo: 0.18 });
    patas.aoPisar = (e) => p.estouro(e, 5, 1);
    // em casa, as paredes da frente e do lado ficam baixadas, para quem está dentro ver e ser visto
    const paredes = [0, 1, 2, 3].map((i) => {
      const a = (i * TAU) / 4, w = o.peca(junto(fundir(parede(L - 0.06, A))), 0, 0, 0, 1.2 + i * 0.07, 'fora');
      const dob = casa(cofre, Math.sin(a) * (L / 2), 0.07, Math.cos(a) * (L / 2), 0, a, 0);
      return { w, dob, voa: new Voa(w, 1.35 + i * 0.09, casa(T, Math.sin(a) * 0.62, 0.02, Math.cos(a) * 0.62, [0.95, 0.1, 0.06, 1.0][i]!, a, 0, E), dob), a };
    });
    const vol = junto(aro(0.27, 0.035, M.cobre), ...[0, 1, 2, 3].map((i) => em(cil(0.022, 0.022, 0.62, M.aco, 8), 0, 0, 0, 0, 0, (i * Math.PI) / 4)), malha(new THREE.IcosahedronGeometry(0.09, 0), luz2));
    em(vol, 0, A * 0.52, 0.17);
    paredes[0]!.w.add(vol);
    const teto = o.peca(junto(fundir(junto(caixa(L + 0.16, 0.13, L + 0.16, M.fosco), caixa(L + 0.26, 0.07, L + 0.26, M.latao, 0, -0.05, 0), em(marca(1.1), 0, 0.071, 0, -Q), em(cil(0.2, 0.26, 0.12, M.escuro), 0, 0.12, 0), ...[0, 1, 2, 3].map((i) => em(aro(0.2 - i * 0.025, 0.028, M.cobre), 0, 0.22 + i * 0.09, 0, Q)), em(cil(0.05, 0.05, 0.5, luz2, 12), 0, 0.38, 0), em(de2(forquilha(1.2)), 0, 0.6, 0)))), 0, 0, 0, 1.6, 'alto');
    const tetoVoa = new Voa(teto, 1.75, casa(T, 0, 1.5, 0, 0, 0, 0, E), casa(cofre, 0, A + 0.13, 0));
    return (c, dt) => {
      if (c >= o.caiu) return;
      patas.passo(dt);
      const treme = c > 5 && c < 6.3 ? 1 : 0;
      cofre.position.set(2.05 + treme * Math.sin(c * 71) * 0.022, treme * Math.abs(Math.sin(c * 33)) * 0.025, treme * Math.cos(c * 63) * 0.022);
      cofre.rotation.z = treme * Math.sin(c * 57) * 0.007;
      const abre = o.s(6.35, 6.6);
      paredes.forEach((q, i) => {
        const f = o.k(3.85 + i * 0.07, 4.15 + i * 0.07);
        q.dob.rotation.set(Q * (1 - f) + Q * abre, q.a, 0, 'YXZ');
        q.voa.por(c, o.k(3.3 + i * 0.07, 3.85 + i * 0.07) - o.k(6.85 + i * 0.05, 7.35 + i * 0.05), 0.9);
        if (o.vez(3.3 + i * 0.07)) p.tremer(0.2);
        if (o.vez(4.15 + i * 0.07)) { p.tremer(0.6); p.estouro(cofre.localToWorld(V(Math.sin(q.a) * 0.95, 0.1, Math.cos(q.a) * 0.95)), 16, 2.4); }
      });
      tetoVoa.por(c, o.k(3.75, 4.4) - o.k(6.4, 7.2), 1.2);
      if (o.vez(3.5)) o.vivas().slice(0, 3).forEach((f, i) => o.levar(f, 2.05 + (i - 1) * 0.42, (i - 1) * 0.3, 0.3));
      if (o.vez(4.4)) { p.tremer(1); p.anel(V(2.05, 0.05, 0), 2, 0.5, true, corDaRuna2); }
      vol.rotation.z = -8 * o.k(4.45, 4.95) + 8 * o.k(6.1, 6.35);
      if (o.vez(4.95)) { p.tremer(0.5); p.clarear(V(2.05, 1, 1.2), 0.6); }
      p.feras.slice(0, 3).forEach((f) => { f.g.visible = c < 4.42 || c > 6.35; });
      const n = o.entre(5, 6.3, 0.07);
      if (n >= 0) { const a = acaso(0, TAU), b = V(2.05 + Math.cos(a) * 1.25, acaso(0.2, 1.4), Math.sin(a) * 1.25); p.arco(V(2.05, A + 0.95, 0), b, 0.16, corDaRuna2); p.estouro(b, 4, 1.6, false); if (n % 4 === 0) { p.anel(V(2.05, acaso(0.2, 1.5), 0), 1.9, 0.4, true, corDaRuna2); p.tremer(0.45); } }
      if (o.vez(6.35)) { p.clarear(V(2.05, 0.8, 0), 1.6); p.tremer(1.3); p.estouro(V(2.05, 0.8, 0), 120, 5); p.anel(V(2.05, 0.05, 0), 3, 0.6); p.feras.slice(0, 3).forEach((f, i) => { f.g.visible = true; f.tomba = 1.4; p.golpe(f, 14); o.levar(f, 2.2 + (i - 1) * 0.6, (i - 1) * 0.5, 0.4, 0.5, 1.45); }); }
      if (o.vez(7.4)) { p.tremer(0.5); p.estouro(m.mundo(0, 0.5, 0), 20, 2.2); }
      // a quarta fera atira, e o cofre fechado em casa segura
      if (o.vez(7.6)) { const f = p.feras[3]!, b = m.noCorpo(0, 0.4, 0.95); p.tiro(alvo(f), b, { d: 0.3, r: 0.06, cor: HOSTIL, fim: () => { p.anel(b, 0.4, 0.3, false); p.estouro(b, 10, 1.6, false); } }); }
    };
  }),

  // ---------- Pulmão de Ferro: costelas que andam com o grupo dentro ----------
  ob_barreira_fole: maquina({ gestos: [6.1], x0: -1.1, largo: 7.4, olhar: [0.75, 0.85], base: 0, mola: 0, lugar: [0, 0, 0.16], coracao: [0, 1.32, 0], aPe: true, raio: 1.95, par: [-0.28, -0.45], sempre: true, anda: [[2.1, [0]], [3.5, [1.2]]], saltos: [{ t: 7.35, d: 0.5, dx: 0, h: 0.6, empurra: true }] }, (o, m) => {
    const { p } = o, S = 0.84, cx = o.grupo(0, 0, 0, m.T), raio = (z: number) => 1.6 * Math.sqrt(Math.max(0.05, 1 - (z / 1.95) ** 2));
    cx.scale.setScalar(S);
    p.lugares([[2, -0.9], [2.5, 0.3], [1.6, 1.7], [-0.4, 2.3]]);
    const costelas = Array.from({ length: 7 }, (_, i) => {
      const z = (i - 3) * 0.5, r = raio(z), os: THREE.Object3D[] = [aro(r, 0.06, M.bruto, Math.PI), aro(r + 0.035, 0.022, M.latao, Math.PI), aro(r - 0.06, 0.012, luz2, Math.PI)];
      if (i % 2) for (const a of [0.55, Math.PI - 0.55]) { const q = placa(0.44, 0.6, 0.05); q.position.set(Math.cos(a) * (r + 0.09), Math.sin(a) * (r + 0.09), 0); q.lookAt(q.position.clone().multiplyScalar(2)); os.push(q); }
      for (const s of [1, -1]) os.push(em(malha(new THREE.ConeGeometry(0.07, 0.24, 6), M.latao), s * r, 0.1, 0, Math.PI));
      return { g: m.parte(0, 0, z, 1.1 + Math.abs(i - 3) * 0.08, 'baixo', cx, ...os), z, i };
    });
    const espinha = o.peca(curvo([-1.75, -1.1, 0, 1.1, 1.75].map((z) => [0, raio(z) + 0.05, z] as const), 0.075, M.latao, 40), 0, 0, 0, 1.45, 'alto', cx);
    const folego = o.peca(junto(sanfona(0.3, 0.5, 5), em(cil(0.33, 0.33, 0.05, M.latao), 0, 0.52, 0), em(engrenagem(0.2, 12, 0.05, M.cobre, 0.5), 0, 0.57, 0, Q)), 0, raio(0) + 0.04, 0, 1.5, 'alto', cx);
    const pele = o.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, TAU, 0, Q), cupula), 0, 0.01, 0, cx), pele2 = o.add(new THREE.Mesh(new THREE.SphereGeometry(1.01, 48, 24, 0, TAU, 0, Q), cupula), 0, 0.01, 0, cx);
    const FOLEGOS = [3.9, 4.65, 5.4];
    return (c) => {
      if (c > o.caiu) { pele.visible = pele2.visible = false; return; }
      let s = 0;
      for (const t of FOLEGOS) { const d = c - t; if (d > -0.42 && d < 0.35) s = d < 0 ? -suave((d + 0.42) / 0.42) : -1 + 2.1 * saida(d / 0.35); else if (d >= 0.35 && d < 0.55) s = 1.1 * (1 - (d - 0.35) / 0.2); }
      const fecha = o.k(6.1, 6.4) - o.s(7.2, 7.4), e = (1 + 0.075 * s) * (1 - 0.17 * fecha);
      for (const q of costelas) { q.g.scale.setScalar(e); q.g.position.z = q.z * (1 - 0.16 * fecha); q.g.position.y = Math.max(0, Math.sin(c * 11 + q.i * 1.7)) * 0.1 * Math.min(1, Math.abs(m.vel)); q.g.rotation.x = Math.sin(c * 11 + q.i * 1.7) * 0.07 * Math.min(1, Math.abs(m.vel)) + (q.i - 3) * 0.05 * fecha; }
      espinha.scale.setScalar(e);
      const h = 1 - 0.35 * s; (folego.children[0] as THREE.Object3D).scale.y = h; (folego.children[1] as THREE.Object3D).position.y = 0.52 * h; (folego.children[2] as THREE.Object3D).position.y = 0.05 + 0.52 * h; folego.position.y = raio(0) * e + 0.04;
      pele.visible = c > 1.5; pele2.visible = fecha > 0.02;
      const n0 = o.s(1.5, 1.95) * e;
      pele.scale.set(1.62 * n0, 1.62 * n0, 1.98 * n0 * (1 - 0.1 * fecha)); pele2.scale.copy(pele.scale);
      const C = m.g.position;
      for (const t of FOLEGOS) {
        if (o.vez(t)) { p.anel(V(C.x, 0.05, 0), 2.9, 0.65, true, corDaRuna2); p.tremer(0.5); p.clarear(V(C.x, 1, 0), 0.6); if (p.quem !== 'ninguem') o.curar(p.art.position, 18); o.curar(p.aliado.position, 18); for (let i = 0; i < 70; i++) { const a = acaso(0, TAU), v = acaso(2, 4.5); p.soltar(V(C.x + Math.cos(a) * 1.6, acaso(0.05, 0.9), Math.sin(a) * 1.4), V(Math.cos(a) * v, acaso(0, 0.8), Math.sin(a) * v), 0.5, 1, i % 3 ? corDaRuna2 : corDaRuna); } o.vivas().forEach((f) => o.afastar(f, C.x, 0, 0.35, 0.25)); }
        if (c > t - 0.42 && c < t) for (let i = 0; i < 3; i++) { const a = acaso(0, TAU); p.soltar(V(C.x + Math.cos(a) * 1.3, acaso(0.1, 1), Math.sin(a) * 1.1), V(-Math.cos(a) * 2, 0.4, -Math.sin(a) * 2), 0.5, 0, corDaRuna2); }
      }
      // os tiros param nas costelas; fechadas, elas seguram a saraivada inteira
      for (const [a, b, passo] of [[2.2, 3.6, 0.26], [6.3, 7.15, 0.09]] as const) { const n = o.entre(a, b, passo); if (n < 0) continue; const f = o.vivas()[n % 4]; if (!f) continue; const d = f.casa.clone().sub(C).setY(0).normalize(), b2 = V(C.x + d.x * 1.6 * e, 0.7, d.z * 1.35 * e); p.tiro(alvo(f, 0.6), b2, { d: 0.26, r: 0.06, cor: HOSTIL, fim: () => { p.anel(b2, 0.4, 0.4, false); p.estouro(b2, 9, 1.4, false); } }); }
      if (o.vez(6.4)) { p.tremer(0.6); p.estouro(m.mundo(0, 0.5, 0), 26, 2.4); }
    };
  }),

  // ---------- Flor de Ferro: uma saia de oito pétalas dentadas ----------
  ob_barreira_serra: maquina({ x0: -1.4, largo: 7.2, olhar: [1.05, 0.8], base: 0.52, mola: 0.1, lugar: [0, -0.4, 0], coracao: [0, 0.62, 0.34], anda: [[2.1, [0]], [3, [0.5]], [3.55, [0.5]], [5.05, [2.5]]], saltos: [{ t: 5.7, d: 0.85, dx: -1.35, h: 1.05 }] }, (o, m) => {
    const { p } = o, flor = o.grupo(0, 0, 0, m.T), R = 0.44;
    p.lugares([[0.1, -0.4], [0.85, 0.45], [1.6, -0.35], [-0.2, 1.45], [2.6, 0.6]]);
    m.chapa(1.1, 'baixo', em(engrenagem(0.42, 22, 0.07, M.latao, 0.7), 0, -0.44, 0, Q), em(cil(0.32, 0.24, 0.07, M.bruto, 24), 0, -0.44, 0), em(aro(0.28, 0.016, luz), 0, -0.4, 0, Q));
    m.parte(0, 0, 0, 1.2, 'fora', flor, em(aro(R, 0.05, M.latao), 0, 0, 0, Q), em(engrenagem(R + 0.08, 24, 0.06, M.bruto, 0.86), 0, -0.03, 0, Q), ...[0, 1, 2, 3].map((i) => em(malha(new THREE.SphereGeometry(0.06, 12, 8), luz2), Math.sin(i * Q + 0.4) * R, 0.02, Math.cos(i * Q + 0.4) * R)));
    const petalas = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, g = o.grupo(Math.sin(a) * R, (i % 2) * 0.03, Math.cos(a) * R, flor); g.rotation.y = a; return { p: m.parte(0, 0, 0, 1.25 + i * 0.05, 'fora', g, petala(0.68, 1.32)), par: i % 2 }; });
    const abre: readonly Quadro[] = [[2, [2]], [3.2, [2]], [3.5, [-0.17]], [5.1, [-0.17]], [5.26, [1.55], 'solta'], [5.6, [2]], [5.8, [1.42]], [6.5, [1.42]], [6.75, [2]], [6.95, [1.6]], [8.05, [1.6]], [8.3, [2]]];
    let voltas = 0, vel = 0;
    const batidas = new Set<Fera>();
    return (c, dt) => {
      if (c > o.caiu) return;
      const a = chave(c, abre)[0] as number, botao = c > 3.45 && c < 5.12;
      vel += ((botao ? 13 : c > 5.7 && c < 6.55 ? 15 : c > 6.95 && c < 8.05 ? 17 : 0.7) - vel) * Math.min(1, dt * 9);
      voltas += vel * dt; flor.rotation.y = voltas;
      petalas.forEach((q) => { q.p.rotation.x = a - (botao ? q.par * 0.05 : 0); });
      if (p.quem !== 'ninguem') p.art.visible = !(c > 3.6 && c < 5.13);
      const X = m.g.position.x;
      if (o.vez(3.5)) { p.tremer(0.7); p.anel(m.mundo(0, 0.05, 0), 1.4, 0.4); p.clarear(m.mundo(0, 1, 0), 0.7); }
      // o botão fechado atravessa o grupo como um pião
      if (botao) {
        for (let i = 0; i < 9; i++) { const b = acaso(0, TAU), h = acaso(0.2, 1.4), r = 0.52; p.soltar(V(X + Math.cos(b) * r, h, Math.sin(b) * r), V(-Math.sin(b) * 4 + Math.cos(b) * 1.4, acaso(-0.3, 1.2), Math.cos(b) * 4 + Math.sin(b) * 1.4), 0.4, 4, i % 3 ? corDaRuna2 : BRASA); }
        p.tremer(0.2);
        for (const f of o.vivas()) if (!batidas.has(f) && f.casa.distanceTo(V(X, 0, 0)) < 0.85) { batidas.add(f); p.golpe(f, 24); p.tremer(0.6); o.levar(f, f.casa.x + 0.5, f.casa.z + Math.sign(f.casa.z || 1) * 0.55, 0.45, 0.6, 0); }
        const n = o.entre(3.6, 5, 0.3); if (n >= 0) { const f = p.feras[3]!, b = V(X, 0.8, 0.5); p.tiro(alvo(f, 0.6), b, { d: 0.2, r: 0.06, cor: HOSTIL, fim: () => { p.anel(b, 0.4, 0.3, false); p.estouro(b, 10, 2, false); } }); }
      }
      if (o.vez(5.14)) { const b = V(X, 0.6, 0); p.clarear(b, 1.6); p.tremer(1.3); p.estouro(b, 120, 5.5); for (let i = 0; i < 3; i++) p.anel(V(X, 0.05 + i * 0.22, 0), 1.9 + i * 0.5, 0.5, true, i % 2 ? corDaRuna2 : corDaRuna); }
      // no salto, as pétalas viram hélice
      if (m.ar) for (let i = 0; i < 4; i++) { const b = acaso(0, TAU); p.soltar(m.mundo(Math.cos(b) * 1.1, 0.5, Math.sin(b) * 1.1), V(Math.cos(b), -2.4, Math.sin(b)), 0.4, 0, corDaRuna); }
      if (o.vez(6.3)) o.vivas().slice(0, 4).forEach((f, i) => o.levar(f, -0.25 + [1.35, 0.9, 1.25, -0.3][i]!, [-0.6, 1.1, 0.4, -1.4][i]!, 0.55, 0.1));
      if (c > 6.98 && c < 8.05) {
        for (let i = 0; i < 11; i++) { const b = acaso(0, TAU); p.soltar(V(X + Math.cos(b) * 1.55, 0.55, Math.sin(b) * 1.55), V(-Math.sin(b) * 5, acaso(-0.2, 1.2), Math.cos(b) * 5), 0.32, 5, i % 3 ? corDaRuna2 : BRASA); }
        p.tremer(0.22);
        const n = o.entre(7, 7.95, 0.11); if (n >= 0) { const f = o.vivas()[n % 4]; if (f) p.golpe(f, 14); if (n === 7) o.vivas().slice(0, 4).forEach((q) => o.afastar(q, X, 0, 0.8, 0.7, 1.4)); }
      }
    };
  }),

  // ---------- Mil Reflexos: asas de espelho ----------
  ob_barreira_lente: maquina({ gestos: [3, 3.95, 6.15, 7.9], x0: -1.75, largo: 7.8, olhar: [1.65, 1.05], base: 0.28, flutua: 0.06, mola: 0.05, lugar: [0, 0, 0], coracao: [0, 0.88, -0.34], anda: [[2.1, [0]], [2.9, [0.5]]], saltos: [{ t: 7.05, d: 0.75, dx: -0.7, h: 1.1 }] }, (o, m) => {
    const { p } = o, T = m.T, C = V(1.6, 0, 0), R = 1.65;
    p.lugares([[1.2, -0.6], [2.2, -0.2], [1.5, 0.65]]);
    const espelho = new THREE.MeshStandardMaterial({ color: 0xbfd2d6, metalness: 1, roughness: 0.06, envMapIntensity: 2.6 });
    haste(m);
    m.chapa(1.15, 'fora', em(engrenagem(0.25, 18, 0.06, M.latao, 0.5), 0, 0.86, -0.25), caixa(0.24, 0.34, 0.07, M.escuro, 0, 0.76, -0.19), ...[1, -1].flatMap((s) => [curvo([[s * 0.1, 0.88, -0.26], [s * 0.5, 1.12, -0.4], [s * 1.2, 1.3, -0.42]], 0.032, M.bruto), curvo([[s * 0.12, 0.94, -0.18], [s * 0.19, 1.0, 0.02], [s * 0.14, 0.76, 0.15], [s * 0.1, 0.6, 0.12]], 0.022, M.latao)]));
    m.parte(0, -0.06, 0, 1.2, 'baixo', T, em(engrenagem(0.34, 20, 0.06, M.latao, 0.72), 0, 0, 0, Q), em(cil(0.26, 0.2, 0.07, M.bruto, 24), 0, 0, 0), em(aro(0.23, 0.018, luz2), 0, -0.05, 0, Q));
    const asas = [1, -1].map((s) => o.grupo(s * 0.14, 0.9, -0.3, T));
    const paineis = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU + 0.2, s = i % 2 ? 1 : -1, n = Math.floor(i / 2), v = marca(0.5, 0, 0.18, -0.05);
      v.rotation.y = Math.PI;
      const g = o.peca(junto(fundir(junto(caixa(0.86, 1.62, 0.07, M.latao), caixa(0.74, 1.5, 0.09, espelho), em(marca(0.5), 0, 0.18, 0.05), v, caixa(0.8, 0.018, 0.1, luz2, 0, 0.76, 0), caixa(0.8, 0.018, 0.1, luz2, 0, -0.76, 0), em(engrenagem(0.16, 12, 0.05, M.cobre, 0.5), 0, 0.9, 0)))), 0, 0, 0, 1.25, 'fora');
      const fora = casa(o.raiz, C.x + Math.sin(a) * R, 0.86, C.z + Math.cos(a) * R, 0, a + Math.PI, 0);
      return { fora, a, toque: 0, voa: new Voa(g, 1.4 + n * 0.1, casa(asas[i % 2]!, s * (0.34 + n * 0.27), 0.12 + n * 0.17, -0.1 - n * 0.1, 0.1, s * 0.25, -s * (0.2 + n * 0.27), 0.58), fora) };
    });
    const inicio = 5, tempos: number[] = [];
    let t = 4.3;
    for (let i = 0; i < 18; i++) { tempos.push(t); t += 0.17 * 0.9 ** i + 0.02; }
    const face = (i: number, y = 0.8) => { const a = ((i % 8) / 8) * TAU + 0.2; return V(C.x + Math.sin(a) * (R - 0.08), y, C.z + Math.cos(a) * (R - 0.08)); };
    const FIM_DELE = 6.25;
    return (c, dt) => {
      if (c > o.caiu) return;
      soproDeChao(o, m.g.position, 0.5);
      const bate = Math.sin(c * (m.ar ? 13 : 3.2)) * (m.ar ? 0.5 : 0.12);
      asas.forEach((g, i) => { g.rotation.y = (i ? 1 : -1) * -bate * 0.7; g.rotation.z = (i ? -1 : 1) * bate; });
      paineis.forEach((q, i) => { q.toque = Math.max(0, q.toque - dt * 5); q.fora.rotation.x = Math.sin(q.toque * Math.PI) * 0.09; q.voa.por(c, o.k(3.05 + i * 0.05, 3.7 + i * 0.05) - o.k(6.45 + i * 0.03, 7 + i * 0.03), 0.8, 5); });
      if (o.vez(3)) { p.tremer(0.4); p.estouro(m.noCorpo(0, 0.9, -0.2), 26, 3, false); }
      if (o.vez(4.05)) p.tiro(m.noCorpo(0, 0.85, 0.35), face(inicio), { d: 0.24, r: 0.1 });
      tempos.forEach((q, i) => {
        if (!o.vez(q)) return;
        const a = inicio + i * 3, de = face(a, 0.7 + (i % 3) * 0.12), para = face(a + 3, 0.7 + ((i + 1) % 3) * 0.12), cor = i % 2 ? corDaRuna2 : corDaRuna;
        p.feixe(de, para, 0.055 + i * 0.002, 0.5, cor); p.anel(para, 0.32, 0.3, false, cor); p.estouro(para, 10, 1.8, false);
        paineis[(a + 3) % 8]!.toque = 1;
        const f = o.vivas()[i % 3]; if (f) p.golpe(f, 9);
        p.clarear(para, 0.35); p.tremer(0.25);
      });
      if (o.vez(FIM_DELE)) { const b = V(C.x, 0.6, C.z); for (let i = 0; i < 8; i++) p.feixe(face(i, 1.05), b, 0.09, 0.6, i % 2 ? corDaRuna2 : corDaRuna); p.feixe(V(C.x, 0, C.z), V(C.x, 4, C.z), 0.26, 0.6); p.clarear(b, 2); p.tremer(1.5); p.estouro(b, 150, 5.5); p.anel(V(C.x, 0.05, C.z), 2.6, 0.6); o.vivas().forEach((f) => o.afastar(f, C.x, C.z, 0.5, 0.9, 1.4)); }
      if (o.vez(8)) { const f = o.vivas()[0]; if (f) p.tiro(m.noCorpo(0, 0.85, 0.35), alvo(f), { d: 0.25, r: 0.08, fim: () => p.golpe(f, 14) }); }
    };
  }),
  ...CENAS_2,
  ...CENAS_EXO,
};
