// O traje do Artífice (marco 63, 23/12/2026, D-236): a oficina que ele veste. Casaco longo de couro grafite com costelas
// de latão no peito, a gola alta, a engrenagem do cinto e as lentes: na testa, no começo; depois, o visor de uma lente só
// sobre o rosto; no alto, o elmo de latão com a lente acesa. A mesma regra dos outros kits: três níveis por peça, o grau
// ímpar ornamenta e o grau 5 troca o latão por ouro velho. `oficina` é o que o corpo leva sem peça nenhuma vestida.

import * as THREE from 'three';
import type { PecaDeArmadura } from '../equipamento-3d';
import { aceso, anel, caixa, comuns, Corpo, esfera, grupoEm, liso, nivelDe, pano, torno, V, type Ossos, type PecaSombria } from './sombrio-base';
import { bandoleira, capa, capuz, cinto, coroa, costelas, golaAlta, mascara, membros, ombreira, pingente, saia } from './pecas-sombrias';

type Mat = THREE.Material;
type Saida = THREE.Object3D[];
const LUZ = 0xe07adf;

/** A engrenagem deitada de frente (+z), com `n` dentes. */
function engrenagem(r: number, n: number, m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(anel(r * 0.78, r * 0.2, m));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = caixa(r * 0.3, r * 0.28, r * 0.36, m, Math.cos(a) * r, Math.sin(a) * r, 0);
    d.rotation.z = a;
    g.add(d);
  }
  return g;
}
/** Uma lente em aro de latão, olhando para a frente. */
function lente(r: number, aro: Mat, vidro: Mat): THREE.Group {
  const g = new THREE.Group(), v = new THREE.Mesh(esfera(r * 0.86, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), vidro);
  v.rotation.x = Math.PI / 2;
  v.scale.y = 0.4;
  const tubo = torno([[r, -0.5], [r * 1.12, 0.5]], aro, 20);
  tubo.rotation.x = Math.PI / 2;
  tubo.scale.set(1, r * 0.9, 1);
  tubo.position.z = -r * 0.3;
  g.add(tubo, anel(r, r * 0.2, aro), v);
  return g;
}
/** As lentes de trabalho: na testa (`alto` 1) ou sobre os olhos (0). */
function oculos(c: Corpo, alto: number, uma: boolean, aro: Mat, vidro: Mat, correia: Mat, saida: Saida): void {
  const g = grupoEm(c, c.p('Head')), y = 0.1 + alto * 0.075;
  const tira = anel(0.124, 0.01, correia);
  tira.rotation.x = Math.PI / 2 - alto * 0.16;
  tira.scale.set(1, 1.14, 1.6);
  tira.position.set(0, y, 0.004);
  g.add(tira);
  for (const sx of uma ? [0.35] : [-1, 1]) {
    const l = lente(uma ? 0.044 : 0.031, aro, vidro);
    l.position.set(sx * 0.044, y, 0.137);
    l.rotation.x = -alto * 0.28;
    g.add(l);
  }
  c.prender('Head', g, saida);
}

/** O corpo sem armadura: o avental, o cinto de ferramentas e as lentes na testa. */
export function oficina(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), k = comuns(), extras: Saida = [];
  extras.push(...saia(c, 0.34, pano('#3a3236', 311, { aspereza: 0.85 }), 0.6), ...cinto(c, k.couro, k.latao, 2, k.couroClaro));
  bandoleira(c, k.couroClaro, k.latao, extras);
  oculos(c, 1, false, k.latao, aceso(LUZ, 0.7), k.couroNegro, extras);
  return { extras };
}

/** A peça do traje no grau (0 a 5). */
export function pecaDoArtifice(ossos: Ossos, peca: PecaDeArmadura, grau: number): PecaSombria {
  const k = comuns(), c = new Corpo(ossos), n = nivelDe(grau), ornato = grau % 2 === 1, ouro = grau >= 5, borda = ouro ? k.ouro : k.latao, extras: Saida = [];
  const vestes = [pano('#4a4046', 313, { aspereza: 0.85 }), pano('#3a3440', 317, { barra: '#7e6236' }), pano('#2b2832', 331, { barra: '#9a7a3e' })] as const, veste = vestes[n] ?? vestes[2];
  const luz = aceso(LUZ, ouro ? 2 : 1 + 0.2 * grau), sombra = liso(0x08060a, 1);
  if (peca === 'corpo') {
    extras.push(...saia(c, [0.46, 0.6, 0.72][n] ?? 0.72, veste, 1));
    extras.push(...cinto(c, k.couroNegro, borda, 1 + n, k.couro));
    if (n === 0) bandoleira(c, k.couroClaro, k.ferro, extras);
    else costelas(c, borda, n + 2, extras);
    golaAlta(c, veste, 0.1 + n * 0.04, extras, n >= 1 ? borda : null);
    if (n >= 1) ombreira(c, 'l', 'placa', k.placa, borda, extras, n + 1);
    if (n === 2) ombreira(c, 'r', 'placa', k.placa, borda, extras, 1);
    // A engrenagem do cinto; nas costas, do nível 2 em diante, a grande, que gira o casaco todo em volta dela.
    const g = grupoEm(c, c.p('pelvis')), e = engrenagem(0.05, 8, borda);
    e.position.set(0, 0.06, 0.155);
    g.add(e);
    c.prender('pelvis', g, extras);
    if (n >= 1) {
      const costas = grupoEm(c, c.p('spine_03')), roda = engrenagem(0.075 + n * 0.015, 10, k.placa), olho = new THREE.Mesh(esfera(0.03, 12, 8), luz);
      roda.position.set(0, 0, -0.165);
      olho.position.set(0, 0, -0.165);
      costas.add(roda, olho);
      c.prender('spine_03', costas, extras);
    }
    if (ornato || ouro) pingente(c, borda, luz, extras, ouro ? 1.5 : 1);
    return { extras, tecido: veste };
  }
  if (peca === 'cabeca') {
    if (grau <= 1) {
      oculos(c, grau === 0 ? 1 : 0, false, grau === 0 ? k.ferro : k.latao, luz, k.couroNegro, extras);
      return { extras };
    }
    capuz(c, veste, 0, true, extras, sombra);
    if (grau >= 4) {
      mascara(c, 'osso', ouro ? k.ouro : k.latao, sombra, extras);
      coroa(c, borda, ouro ? 9 : 6, 0.03, extras, 0.19, 0.13);
    } else mascara(c, 'pano', k.couroNegro, sombra, extras);
    oculos(c, 0, true, borda, luz, k.couroNegro, extras);
    return { extras, esconder: 'Hood|Hair' };
  }
  if (peca === 'capa') {
    return { extras: capa(c, grau, {
      panos: [pano('#463c44', 337, { rasgo: 0.88 }), pano('#363040', 347, { rasgo: 0.86 }), pano('#272430', 349, { rasgo: 0.84 })],
      forro: pano('#6a3a5c', 353, { rasgo: 0.84 }), fecho: borda, gola: { tipo: 'alta', m: vestes[2] }, comprimentos: [0.6, 0.95, 1.25],
    }) };
  }
  return { extras: membros(c, peca, grau, { leve: k.couro, placa: k.placa, junta: k.ferro, luva: [k.couroNegro, k.placa], borda, proposito: 'engrenagem' }) };
}
/** O pistão das luvas, das perneiras e das botas (membros-assinatura.ts): a haste clara que entra no cilindro. */
export function pistao(altura: number, r: number, m: Mat, haste: Mat): THREE.Group {
  const g = new THREE.Group(), cil = torno([[r, -0.5], [r, 0.12], [r * 0.7, 0.16], [r * 0.7, 0.2]], m, 12), fina = torno([[r * 0.42, 0.1], [r * 0.42, 0.5]], haste, 8);
  cil.scale.y = fina.scale.y = altura;
  for (const y of [-0.5, 0.5]) {
    const p = new THREE.Mesh(esfera(r * 0.95, 10, 6), haste);
    p.position.copy(V(0, y * altura, 0));
    g.add(p);
  }
  g.add(cil, fina);
  return g;
}
