// As peças de arte das escadarias (marco 57, 28/11/2026, D-210): `npx tsx tools/objetos/render.ts --descidas` grava
// src/assets/descidas/<peça>__<parte>.webp e o catalogo.json. Cada peça é um modelo 3D feito aqui (descidas-pecas.ts),
// no quadro da escadaria do jogo (src/world/pecas-de-descida.ts dá o nome e a pegada): os degraus de pedra gasta, as
// paredes da vala em alvenaria (ou a rocha bruta da caverna), o arco escuro do fim com as tochas, a balaustrada de pedra
// das escadarias entre terraços e, na entrada do exterior, a fachada da estrutura com a porta afundada no fim da vala.
// As partes: `chao` (debaixo de quem anda), `frente` (a parede do lado de quem olha, que tapa quem desce) e `fachada`.

import * as THREE from 'three';
import { escadariaDaEntrada } from '../../mundo/entradas';
import type { Reino } from '../../mundo/reino';
import { BALANCE_PADRAO } from '../../core/contexto';
import type { Escadaria } from '../../world/escadaria';
import { ladoDaFrente, nomeDaPeca, pegadaDaPeca, tipoDePeca } from '../../world/pecas-de-descida';
import { alvenaria, arco, balaustre, caixaMundo, Montagem, NIVEL, PAREDE, Quadro, rng, rochedo, viga, type Parte } from './descidas-pecas';

const PEDRA = { degrau: 0x8a8174, corpo: 0x5e574e, parede: 0x7b7366, arco: 0x968c7c, balaustre: 0xa39886 } as const;
const ROCHA = { chao: 0x564c42, parede: 0x4d4741, entulho: 0x625a50 } as const;
const FACHADA: Record<string, { pedra: number; telhado: number }> = {
  cripta: { pedra: 0x6c7079, telhado: 0x3a3d44 },
  templo: { pedra: 0x9a8b70, telhado: 0x5b4a3a },
  castelo: { pedra: 0x77716a, telhado: 0x3d3833 },
  torre: { pedra: 0x7a7468, telhado: 0x463c58 },
  caverna: { pedra: 0x5a5249, telhado: 0x48523a },
  mina: { pedra: 0x5f564b, telhado: 0x4c5238 },
};

/** O modelo da peça da escadaria `e` (em qualquer lugar: a peça é relativa à pegada). */
export function montarPeca(e: Escadaria): Montagem {
  const m = new Montagem();
  const { x0, y0 } = pegadaDaPeca(e);
  const q = new Quadro(e, x0, y0);
  const nome = nomeDaPeca(e);
  let semente = 7;
  for (let i = 0; i < nome.length; i++) semente = (semente * 31 + nome.charCodeAt(i)) | 0;
  const r = rng(semente);
  const tipo = tipoDePeca(e);
  if (tipo === 'interna') interna(m, q, r);
  else if (tipo === 'portal') {
    if (e.forma === 'degraus') portalDeDegraus(m, q, r);
    else portalDeRampa(m, q, r);
  } else entrada(m, q, r);
  return m;
}

/** O lado de cada parede: a da frente tapa quem desce. */
function parteDoLado(q: Quadro, s: number): Parte {
  return s === ladoDaFrente(q.e) ? 'frente' : 'chao';
}

/** Os degraus: o corpo de pedra até `base` e o piso de lajes de larguras sorteadas, com o bocel saindo para baixo. */
function degraus(m: Montagem, q: Quadro, r: () => number, base: number, ate = q.e.comprimento): void {
  const n = q.e.comprimento;
  for (let i = 0; i < ate; i++) {
    const topo = q.h(Math.min(i, n - 1));
    const proximo = q.h(Math.min(i + 1, n - 1));
    const anterior = i === 0 ? 0 : q.h(i - 1);
    m.pintar(q.caixa(i, i + 1, -q.meia, q.meia, base, topo - 0.07), PEDRA.corpo, 'chao', r, 0.1);
    // O bocel: a laje avança um pouco sobre o degrau de baixo.
    const u0 = anterior < topo ? i - 0.04 : i;
    const u1 = proximo < topo ? i + 1.04 : i + 1;
    // As lajes de larguras sorteadas, umas gastas (mais baixas no meio, por onde se pisa), umas lascadas na quina.
    for (let v = -q.meia; v < q.meia - 0.05; ) {
      const v1 = Math.min(q.meia, v + 0.32 + r() * 0.5);
      const meio = Math.abs((v + v1) / 2) < q.meia * 0.45;
      const gasto = (meio ? -0.02 : 0) + (r() - 0.6) * 0.03;
      const lasca = r() < 0.22 ? 0.06 + r() * 0.05 : 0;
      const tom = r() < 0.15 ? escurecerCor(PEDRA.degrau, 0.25) : r() < 0.15 ? 0x7d8072 : PEDRA.degrau;
      m.pintar(q.caixa(u0 + (anterior < topo ? lasca : 0), u1 - (proximo < topo ? lasca : 0), v + 0.016, v1 - 0.016, topo - 0.09, topo + gasto), tom, 'chao', r, 0.34);
      if (r() < 0.2) {
        // O entulho e a poeira nos cantos.
        const c = q.pt(i + 0.2 + r() * 0.6, Math.sign(v + 0.01) * (q.meia - 0.15), topo + 0.03);
        const pedrinha = new THREE.DodecahedronGeometry(0.05 + r() * 0.04, 0);
        pedrinha.translate(c.x, c.y, c.z);
        m.pintar(pedrinha, 0x6a6258, 'chao', r, 0.2);
      }
      v = v1;
    }
  }
}

/** O corrimão de pedra de um lado: o plinto em cada degrau, os balaústres, os pilares das pontas e a viga inclinada. */
function balaustrada(m: Montagem, q: Quadro, r: () => number, s: number, parte: Parte): void {
  const n = q.e.comprimento;
  const v = s * (q.meia - 0.13);
  const alturaDoCorrimao = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - 0.5) / Math.max(1, n - 1)));
    return q.h(0) + (q.h(n - 1) - q.h(0)) * t + 0.62;
  };
  for (let i = 0; i < n; i++) m.pintar(q.caixa(i, i + 1, v - 0.13, v + 0.13, q.h(i) - 0.02, q.h(i) + 0.1), PEDRA.balaustre, parte, r, 0.08);
  for (let u = 0.42; u < n - 0.3; u += 0.3) {
    const pe = q.h(Math.floor(u)) + 0.1;
    balaustre(m, q.pt(u, v, pe), alturaDoCorrimao(u) - pe - 0.04, PEDRA.balaustre, parte, r);
  }
  for (const u of [0.18, n - 0.18]) {
    const pe = q.h(Math.min(n - 1, Math.floor(u)));
    const topo = alturaDoCorrimao(u) + 0.14;
    m.pintar(q.caixa(u - 0.13, u + 0.13, v - 0.13, v + 0.13, pe, topo), PEDRA.balaustre, parte, r, 0.06);
    m.pintar(q.caixa(u - 0.16, u + 0.16, v - 0.16, v + 0.16, topo, topo + 0.06), PEDRA.arco, parte, r, 0.05);
    const bola = new THREE.SphereGeometry(0.085, 8, 6);
    const c = q.pt(u, v, topo + 0.13);
    bola.translate(c.x, c.y, c.z);
    m.pintar(bola, PEDRA.arco, parte, r, 0.05);
  }
  viga(m, q.pt(0.18, v, alturaDoCorrimao(0.18)), q.pt(n - 0.18, v, alturaDoCorrimao(n - 0.18)), 0.17, 0.09, PEDRA.balaustre, parte, r);
}

/** A escadaria larga entre dois terraços do andar construído. */
function interna(m: Montagem, q: Quadro, r: () => number): void {
  degraus(m, q, r, q.h(q.e.comprimento - 1) - 0.25);
  for (const s of [-1, 1]) balaustrada(m, q, r, s, 'chao');
}

/** O chão em volta da vala (a borda de rocha ou de terra, até longe) tapa o que fica debaixo dele. */
function tamparEmVolta(m: Montagem, q: Quadro, ate: number): void {
  for (const s of [-1, 1]) m.oclusor(q.caixa(-6, ate + 1.5, s * q.meia, s * (q.meia + 6), -0.04, 0));
  m.oclusor(q.caixa(-6, -0.02, -q.meia - 0.01, q.meia + 0.01, -0.04, 0));
}

/** O portal de degraus de um andar: a vala com as paredes de alvenaria, as tochas e o arco escuro no fim. */
function portalDeDegraus(m: Montagem, q: Quadro, r: () => number): void {
  const e = q.e;
  const n = e.comprimento;
  const sobe = e.fim > e.chao;
  const pe = q.h(n - 1);
  const fundo = Math.min(0, pe) - 0.4;
  degraus(m, q, r, fundo);
  // Dois degraus a mais dentro do arco, já no escuro (a escada continua).
  for (let k = 0; k < 2; k++) {
    const h = pe + (sobe ? 1 : -1) * NIVEL * (k + 1);
    m.pintar(q.caixa(n + k * 0.5, n + (k + 1) * 0.5, -1.1, 1.1, fundo - 0.5, h), PEDRA.corpo, 'chao', r, 0.1);
  }
  // A parede do fundo é alta como as do andar; a da frente fica baixa (o parapeito), para se ver a descida.
  const topoFundo = (u: number) => (sobe ? Math.max(PAREDE, q.h(Math.min(n - 1, Math.floor(u))) + PAREDE) : PAREDE);
  const topoFrente = (u: number) => Math.max(0.12, q.h(Math.min(n - 1, Math.floor(u))) + 0.28);
  for (const s of [-1, 1]) {
    const parte = parteDoLado(q, s);
    const topo = parte === 'frente' ? topoFrente : topoFundo;
    alvenaria(m, { a: q.pt(-0.02, s * q.meia, 0), b: q.pt(n, s * q.meia, 0), normal: q.dv.multiplyScalar(-s), y0: fundo, y1: (t) => topo(t * n), espessura: 0.32, cor: PEDRA.parede, parte, r });
    // A cimalha por cima, degrau a degrau, e as pilastras.
    for (let i = 0; i < n; i++) m.pintar(q.caixa(i - 0.02, i + 1.02, s * (q.meia - 0.04), s * (q.meia + 0.4), topo(i + 0.5), topo(i + 0.5) + 0.09), PEDRA.arco, parte, r, 0.06);
    for (let u = 0.1; u < n; u += 2.6) m.pintar(q.caixa(u, u + 0.34, s * (q.meia - 0.07), s * q.meia, fundo, topo(u)), PEDRA.arco, parte, r, 0.08);
    if (parte === 'chao') for (const u of [n * 0.28, n * 0.72]) m.tocha(q.pt(u, s * (q.meia - 0.02), q.h(Math.floor(u)) + 0.85), q.dv.multiplyScalar(-s), 'chao', 1.8);
  }
  // A parede do fim, com o arco.
  const largura = 2 * (q.meia + 1);
  const alto = Math.max(PAREDE, pe + PAREDE + 0.7);
  const normal = q.du.multiplyScalar(-1);
  const vao = arco(m, { centro: q.pt(n, 0, 0), normal, pe, largura: 2.3, ombro: 0.95, flecha: 0.42, fundo: 1.05, cor: PEDRA.arco, parte: 'chao', r });
  alvenaria(m, { a: q.pt(n, -q.meia - 1, 0), b: q.pt(n, q.meia + 1, 0), normal, y0: fundo, y1: () => alto, espessura: 0.5, cor: PEDRA.parede, parte: 'chao', r, buraco: (t, y) => vao(t, y, largura) });
  m.pintar(q.caixa(n - 0.05, n + 0.5, -q.meia - 1, q.meia + 1, alto, alto + 0.1), PEDRA.arco, 'chao', r, 0.05);
  for (const s of [-1, 1]) m.tocha(q.pt(n - 0.02, s * 1.62, pe + 1.05), normal, 'chao', 2.4);
  tamparEmVolta(m, q, n);
  // O fundo no escuro.
  m.escurecer((p) => (sobe ? 0 : Math.max(0, Math.min(1, -p.y / (Math.abs(pe) + 0.5))) * 0.55));
}

/** A altura suave da rampa ao longo de u (pelos centros dos passos). */
function alturaDaRampa(q: Quadro, u: number): number {
  const n = q.e.comprimento;
  if (u <= 0.5) return q.h(0) * (u / 0.5);
  const i = Math.min(n - 2, Math.floor(u - 0.5));
  const t = Math.min(1.4, u - 0.5 - i);
  return q.h(i) + (q.h(i + 1) - q.h(i)) * t;
}

/** O piso da rampa: a malha acidentada de terra e pedra, com o entulho. */
function pisoDeRampa(m: Montagem, q: Quadro, r: () => number, alem: number): void {
  const n = q.e.comprimento;
  const nu = Math.ceil((n + alem) * 4);
  const nv = Math.ceil(q.meia * 2 * 3);
  const geo = new THREE.PlaneGeometry(1, 1, nu, nv);
  const pos = geo.getAttribute('position');
  const ruido = (u: number, v: number) => Math.sin(u * 3.1 + v * 1.7) * 0.03 + Math.sin(u * 7.3 - v * 5.1) * 0.02 + (r() - 0.5) * 0.04;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + 0.5) * (n + alem);
    const v = (pos.getY(i)) * (q.meia * 2 + 0.2);
    const p = q.pt(u, v, alturaDaRampa(q, u) + ruido(u, v) - Math.abs(v) * 0.04);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  // A face para cima (o quadro pode espelhar a malha): vira os triângulos se a normal sair para baixo.
  geo.computeVertexNormals();
  if (geo.getAttribute('normal').getY(0) < 0) geo.index?.array.reverse();
  m.pintar(geo, ROCHA.chao, 'chao', r, 0.1);
  for (let k = 0; k < n * 3; k++) {
    const u = 0.3 + r() * (n - 0.6);
    const v = (r() < 0.7 ? Math.sign(r() - 0.5) * (q.meia - 0.2 - r() * 0.3) : (r() - 0.5) * q.meia);
    const t = 0.06 + r() * 0.12;
    rochedo(m, q.pt(u, v, alturaDaRampa(q, u) + t * 0.3), new THREE.Vector3(t * 1.3, t, t), ROCHA.entulho, 'chao', r, 0);
  }
}

/** A parede de rocha bruta de um lado da rampa: os rochedos empilhados da base ao topo. */
function paredeDeRocha(m: Montagem, q: Quadro, r: () => number, s: number, ate: number, base: (u: number) => number, topo: (u: number) => number): void {
  const parte = parteDoLado(q, s);
  for (let u = 0.1; u < ate; u += 0.45 + r() * 0.2) {
    const b = base(u);
    const t = topo(u);
    for (let y = b; y < t; y += 0.55) {
      const alto = Math.min(0.5, t - y) / 2 + 0.12;
      rochedo(m, q.pt(u, s * (q.meia + 0.32 + r() * 0.12), y + alto), new THREE.Vector3(0.36 + r() * 0.12, alto, 0.38), ROCHA.parede, parte, r, 1);
    }
  }
}

/** A boca de rocha no fim da rampa: os dois rochedos dos lados, a laje por cima e o escuro atrás. */
function bocaDeRocha(m: Montagem, q: Quadro, r: () => number, u: number, pe: number, alto: number, parte: Parte, cor: number): void {
  const vao = q.caixa(u, u + 1.1, -1.05, 1.05, pe - 0.3, pe + 1.35);
  m.vazio(vao, parte);
  for (const s of [-1, 1]) {
    for (let y = pe - 0.2; y < alto; y += 0.6) rochedo(m, q.pt(u + 0.25, s * (1.45 + r() * 0.15), y + 0.3), new THREE.Vector3(0.5, 0.42, 0.45), cor, parte, r, 1);
  }
  rochedo(m, q.pt(u + 0.3, 0, pe + 1.6), new THREE.Vector3(1.6, 0.36, 0.5), cor, parte, r, 1);
  for (let y = pe + 1.9; y < alto; y += 0.55) for (let v = -1.2; v <= 1.2; v += 0.8) rochedo(m, q.pt(u + 0.35, v, y + 0.25), new THREE.Vector3(0.5, 0.35, 0.45), cor, parte, r, 1);
}

/** O portal de rampa (a caverna): o piso acidentado, as paredes de rocha e a boca escura. */
function portalDeRampa(m: Montagem, q: Quadro, r: () => number): void {
  const e = q.e;
  const n = e.comprimento;
  const sobe = e.fim > e.chao;
  const pe = q.h(n - 1);
  pisoDeRampa(m, q, r, 0.6);
  const topo = (u: number) => (sobe ? Math.max(PAREDE, alturaDaRampa(q, u) + PAREDE) : PAREDE + 0.15);
  const topoFrente = (u: number) => Math.max(0.2, alturaDaRampa(q, u) + 0.35);
  // A base desce até o chão em volta (senão a parede flutua sobre o vazio quando a rampa sobe).
  for (const s of [-1, 1]) paredeDeRocha(m, q, r, s, n, (u) => Math.min(0, alturaDaRampa(q, u)) - 0.3, parteDoLado(q, s) === 'frente' ? topoFrente : topo);
  bocaDeRocha(m, q, r, n, pe, Math.max(PAREDE + 0.2, pe + PAREDE + 0.6), 'chao', ROCHA.parede);
  m.tocha(q.pt(n * 0.5, -ladoDaFrente(e) * (q.meia + 0.05), alturaDaRampa(q, n * 0.5) + 0.8), q.dv.multiplyScalar(ladoDaFrente(e)), 'chao', 1.6);
  tamparEmVolta(m, q, n);
  m.escurecer((p) => (sobe ? 0 : Math.max(0, Math.min(1, -p.y / (Math.abs(pe) + 0.5))) * 0.55));
}

/** A entrada no exterior: a vala (degraus ou rampa) e a fachada da estrutura, com a porta no fundo da vala. */
function entrada(m: Montagem, q: Quadro, r: () => number): void {
  const e = q.e;
  const n = e.comprimento;
  const f = e.estrutura;
  const tipo = f?.tipo ?? 'cripta';
  const cores = FACHADA[tipo] ?? { pedra: PEDRA.parede, telhado: 0x3a3d44 };
  const sobe = e.fim > e.chao;
  const pe = q.h(n - 1);
  const fundo = Math.min(0, pe) - 0.4;
  if (e.forma === 'degraus') {
    degraus(m, q, r, sobe ? -0.3 : fundo);
    for (const s of [-1, 1]) {
      const parte = parteDoLado(q, s);
      if (sobe) {
        // A torre: o maciço debaixo dos degraus (a alvenaria do lado que se vê) e a balaustrada.
        if (parte === 'frente') alvenaria(m, { a: q.pt(0, s * q.meia, 0), b: q.pt(n, s * q.meia, 0), normal: q.dv.multiplyScalar(s), y0: -0.3, y1: (t) => q.h(Math.min(n - 1, Math.floor(t * n))) - 0.06, espessura: 0.3, cor: cores.pedra, parte, r });
        balaustrada(m, q, r, s, parte);
        continue;
      }
      alvenaria(m, { a: q.pt(-0.02, s * q.meia, 0), b: q.pt(n, s * q.meia, 0), normal: q.dv.multiplyScalar(-s), y0: fundo, y1: () => 0, espessura: 0.32, cor: cores.pedra, parte, r });
      // O parapeito em volta da vala, com a cimalha.
      alvenaria(m, { a: q.pt(0.15, s * (q.meia + 0.42), 0), b: q.pt(n, s * (q.meia + 0.42), 0), normal: q.dv.multiplyScalar(s), y0: -0.05, y1: () => 0.36, espessura: 0.42, cor: cores.pedra, parte, r });
      m.pintar(q.caixa(0.1, n, s * (q.meia - 0.04), s * (q.meia + 0.48), 0.36, 0.45), PEDRA.arco, parte, r, 0.05);
      m.pintar(q.caixa(0.02, 0.4, s * (q.meia - 0.04), s * (q.meia + 0.48), -0.05, 0.62), PEDRA.arco, parte, r, 0.05);
    }
  } else {
    pisoDeRampa(m, q, r, 0);
    for (const s of [-1, 1]) {
      paredeDeRocha(m, q, r, s, n, (u) => Math.min(0, alturaDaRampa(q, u)) - 0.3, () => 0.15);
      for (let u = 0.3; u < n; u += 0.9 + r() * 0.5) rochedo(m, q.pt(u, s * (q.meia + 0.6), 0.12), new THREE.Vector3(0.32, 0.22 + r() * 0.15, 0.3), ROCHA.parede, parteDoLado(q, s), r, 1);
    }
  }
  if (!sobe) tamparEmVolta(m, q, n);
  fachada(m, q, r, tipo, cores, pe);
  m.escurecer((p) => (sobe ? 0 : Math.max(0, Math.min(1, -p.y / (Math.abs(pe) + 0.4))) * 0.45));
}

/** A fachada pelo tipo, no retângulo da estrutura, com a porta no fim da escadaria. */
function fachada(m: Montagem, q: Quadro, r: () => number, tipo: string, cores: { pedra: number; telhado: number }, pe: number): void {
  const e = q.e;
  const f = e.estrutura;
  if (!f) return;
  // O retângulo no mundo da peça (x à direita-baixo, z à esquerda-baixo).
  const x0 = e.x + f.ox - q.x0;
  const z0 = e.y + f.oy - q.y0;
  const x1 = x0 + f.largura;
  const z1 = z0 + f.altura;
  const porta = q.pt(e.comprimento, 0, 0);
  const sul = new THREE.Vector3(0, 0, 1);
  const leste = new THREE.Vector3(1, 0, 0);
  const meiaVala = q.meia;
  if (tipo === 'caverna' || tipo === 'mina') {
    morro(m, r, x0, x1, z0, z1, cores);
    bocaDeRocha(m, q, r, e.comprimento - 0.1, pe, 1.4, 'fachada', cores.pedra);
    if (tipo === 'mina') {
      const madeira = 0x5a3f28;
      for (const s of [-1, 1]) m.pintar(q.caixa(e.comprimento - 0.25, e.comprimento - 0.05, s * 1.05 - 0.1, s * 1.05 + 0.1, pe - 0.1, pe + 1.3), madeira, 'fachada', r, 0.1);
      m.pintar(q.caixa(e.comprimento - 0.28, e.comprimento - 0.02, -1.3, 1.3, pe + 1.3, pe + 1.48), madeira, 'fachada', r, 0.1);
      // Os trilhos descendo a rampa.
      for (const s of [-1, 1]) for (let i = 0; i < e.comprimento; i++) m.pintar(q.caixa(i, i + 1, s * 0.42 - 0.03, s * 0.42 + 0.03, alturaDaRampa(q, i + 0.5) + 0.02, alturaDaRampa(q, i + 0.5) + 0.07), 0x3a3633, 'chao', r, 0.05);
      for (let u = 0.3; u < e.comprimento; u += 0.45) m.pintar(q.caixa(u, u + 0.12, -0.6, 0.6, alturaDaRampa(q, u) - 0.01, alturaDaRampa(q, u) + 0.03), madeira, 'chao', r, 0.15);
      m.tocha(q.pt(e.comprimento - 0.3, 1.25, pe + 1.1), q.du.multiplyScalar(-1), 'fachada', 2.2);
    }
    return;
  }
  if (tipo === 'torre') {
    torre(m, r, x0, x1, z0, z1, cores, porta, pe);
    return;
  }
  const alto = tipo === 'castelo' ? 2.5 : tipo === 'templo' ? 2.35 : 2.05;
  // A porta afundada: a parede de baixo da terra só na largura da vala, e a de cima inteira.
  const largura = 2.3;
  const vao = arco(m, { centro: porta, normal: sul, pe, largura, ombro: 1.15, flecha: 0.42, fundo: 1.2, cor: PEDRA.arco, parte: 'fachada', r });
  const cx = porta.x;
  alvenaria(m, { a: new THREE.Vector3(cx - meiaVala, 0, z1), b: new THREE.Vector3(cx + meiaVala, 0, z1), normal: sul, y0: pe - 0.4, y1: () => 0, espessura: 0.45, cor: cores.pedra, parte: 'fachada', r, buraco: (t, y) => vao(t, y, meiaVala * 2) });
  const larg = x1 - x0;
  const centrado = (t: number) => x0 + t * larg - cx;
  alvenaria(m, { a: new THREE.Vector3(x0, 0, z1), b: new THREE.Vector3(x1, 0, z1), normal: sul, y0: -0.02, y1: () => alto, espessura: 0.45, cor: cores.pedra, parte: 'fachada', r, buraco: (t, y) => vao(0.5 + centrado(t) / larg, y, larg) });
  alvenaria(m, { a: new THREE.Vector3(x1, 0, z0), b: new THREE.Vector3(x1, 0, z1), normal: leste, y0: -0.02, y1: () => alto, espessura: 0.45, cor: cores.pedra, parte: 'fachada', r });
  // O corpo de trás (as faces que não se veem ficam lisas) e o topo.
  m.pintar(caixaMundo(x0, x1 - 0.4, -0.02, alto, z0, z1 - 0.4), escurecerCor(cores.pedra, 0.2), 'fachada', r, 0.05);
  m.pintar(caixaMundo(x0 - 0.06, x1 + 0.06, alto, alto + 0.14, z0 - 0.06, z1 + 0.06), PEDRA.arco, 'fachada', r, 0.05);
  // O plinto e as pilastras dos cantos.
  m.pintar(caixaMundo(x0 - 0.08, x1 + 0.08, -0.05, 0.22, z1 - 0.3, z1 + 0.08), PEDRA.corpo, 'fachada', r, 0.05);
  for (const x of [x0 + 0.05, x1 - 0.35]) m.pintar(caixaMundo(x, x + 0.3, -0.02, alto, z1 - 0.05, z1 + 0.1), PEDRA.arco, 'fachada', r, 0.08);
  for (const s of [-1, 1]) m.tocha(new THREE.Vector3(cx + s * (largura / 2 + 0.45), Math.max(0.4, pe + 1.4), z1 + 0.02), sul, 'fachada', 2.4);
  if (tipo === 'castelo') {
    // O pátio: o adarve escuro por cima, as ameias em volta.
    m.pintar(caixaMundo(x0 + 0.4, x1 - 0.4, alto + 0.14, alto + 0.16, z0 + 0.4, z1 - 0.45), cores.telhado, 'fachada', r, 0.05);
    castelo(m, r, x0, x1, z1, cores, alto);
  }
  else frontao(m, r, x0, x1, z0, z1, cores, alto, tipo === 'templo');
}

function escurecerCor(c: number, k: number): number {
  return new THREE.Color(c).multiplyScalar(1 - k).getHex();
}

/** O telhado de duas águas com o frontão virado para o sul (a cripta, o templo); o templo ganha o pórtico de colunas. */
function frontao(m: Montagem, r: () => number, x0: number, x1: number, z0: number, z1: number, cores: { pedra: number; telhado: number }, alto: number, templo: boolean): void {
  const meio = (x0 + x1) / 2;
  const meia = (x1 - x0) / 2 + 0.12;
  const flecha = templo ? 0.75 : 1.05;
  const forma = new THREE.Shape();
  forma.moveTo(-meia, 0);
  forma.lineTo(meia, 0);
  forma.lineTo(0, flecha);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: z1 - z0 + 0.2, bevelEnabled: false });
  geo.translate(meio, alto + 0.14, z0 - 0.1);
  m.pintar(geo, cores.telhado, 'fachada', r, 0.06);
  // As lajes do telhado (as fiadas) e a moldura do frontão.
  for (const s of [-1, 1]) for (let k = 1; k < 5; k++) {
    const t = k / 5;
    const a = new THREE.Vector3(meio + s * meia * (1 - t), alto + 0.15 + flecha * t, z1 + 0.1);
    viga(m, a, a.clone().setZ(z0 - 0.1), 0.05, 0.03, escurecerCor(cores.telhado, 0.25), 'fachada', r);
  }
  for (const s of [-1, 1]) viga(m, new THREE.Vector3(meio + s * meia, alto + 0.16, z1 + 0.12), new THREE.Vector3(meio, alto + 0.16 + flecha, z1 + 0.12), 0.14, 0.1, PEDRA.arco, 'fachada', r);
  // A rosácea escura no frontão.
  const rosa = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12);
  rosa.rotateX(Math.PI / 2);
  rosa.translate(meio, alto + 0.14 + flecha * 0.38, z1 + 0.11);
  m.vazio(rosa, 'fachada');
  if (!templo) {
    for (const s of [-1, 1]) {
      const urna = new THREE.LatheGeometry([[0.0, 0], [0.12, 0.02], [0.08, 0.1], [0.15, 0.25], [0.06, 0.38], [0.09, 0.42], [0, 0.44]].map(([x = 0, y = 0]) => new THREE.Vector2(x, y)), 8);
      urna.translate(meio + s * (meia - 0.25), alto + 0.14, z1 - 0.15);
      m.pintar(urna, PEDRA.balaustre, 'fachada', r, 0.05);
    }
    return;
  }
  for (let k = 0; k < 4; k++) {
    const x = x0 + 0.45 + (k * (x1 - x0 - 0.9)) / 3;
    const fuste = new THREE.CylinderGeometry(0.15, 0.18, alto - 0.5, 12);
    fuste.translate(x, 0.25 + (alto - 0.5) / 2, z1 + 0.32);
    m.pintar(fuste, PEDRA.balaustre, 'fachada', r, 0.05);
    m.pintar(caixaMundo(x - 0.24, x + 0.24, alto - 0.25, alto, z1 + 0.08, z1 + 0.56), PEDRA.arco, 'fachada', r, 0.05);
    m.pintar(caixaMundo(x - 0.22, x + 0.22, 0.2, 0.3, z1 + 0.1, z1 + 0.54), PEDRA.arco, 'fachada', r, 0.05);
  }
  m.pintar(caixaMundo(x0 - 0.1, x1 + 0.1, alto - 0.05, alto + 0.14, z1 + 0.02, z1 + 0.62), PEDRA.arco, 'fachada', r, 0.05);
}

/** As ameias e as duas torres redondas da frente do castelo. */
function castelo(m: Montagem, r: () => number, x0: number, x1: number, z1: number, cores: { pedra: number; telhado: number }, alto: number): void {
  for (let x = x0 + 0.1; x < x1 - 0.2; x += 0.5) m.pintar(caixaMundo(x, x + 0.28, alto + 0.14, alto + 0.42, z1 - 0.3, z1 + 0.04), cores.pedra, 'fachada', r, 0.1);
  for (const [cx, cz] of [[x0 + 0.9, z1 - 0.55], [x1 - 0.9, z1 - 0.55]] as const) {
    const altoTorre = alto + 1.1;
    for (let y = -0.02; y < altoTorre; y += 0.25) {
      const anel = new THREE.CylinderGeometry(1.12, 1.12, 0.23, 18, 1);
      anel.rotateY(r());
      anel.translate(cx, y + 0.115, cz);
      m.pintar(anel, cores.pedra, 'fachada', r, 0.12);
    }
    const topo = new THREE.CylinderGeometry(1.22, 1.2, 0.16, 18);
    topo.translate(cx, altoTorre + 0.08, cz);
    m.pintar(topo, PEDRA.arco, 'fachada', r, 0.05);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      m.pintar(caixaMundo(cx + Math.cos(a) * 1.05 - 0.13, cx + Math.cos(a) * 1.05 + 0.13, altoTorre + 0.16, altoTorre + 0.46, cz + Math.sin(a) * 1.05 - 0.13, cz + Math.sin(a) * 1.05 + 0.13), cores.pedra, 'fachada', r, 0.1);
    }
    for (const y of [1.0, 2.0]) m.vazio(caixaMundo(cx - 0.05, cx + 0.05, y, y + 0.35, cz + 1.08, cz + 1.16), 'fachada');
  }
}

/** A torre: o cilindro alto de fiadas, o telhado cônico de ardósia e a porta no alto da escadaria, num pórtico. */
function torre(m: Montagem, r: () => number, x0: number, x1: number, z0: number, z1: number, cores: { pedra: number; telhado: number }, porta: THREE.Vector3, pe: number): void {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const raio = Math.min(x1 - x0, z1 - z0) / 2 - 0.15;
  const alto = 4.4;
  const largura = 1.8, meia = largura / 2, ombro = 1.25, flecha = 0.42;
  const topo = pe + ombro + flecha;
  // Nas fiadas da porta, deixe o setor voltado para a escada aberto, inclusive nas tampas.
  const abertura = Math.asin(meia / raio);
  for (let y = -0.02; y < alto; y += 0.25) {
    const corta = y < topo && y + 0.23 > pe;
    const anel = corta
      ? new THREE.CylinderGeometry(raio, raio, 0.23, 20, 1, true, abertura, 2 * Math.PI - 2 * abertura)
      : new THREE.CylinderGeometry(raio, raio, 0.23, 20, 1);
    if (!corta) anel.rotateY(r());
    anel.translate(cx, y + 0.115, cz);
    m.pintar(anel, cores.pedra, 'fachada', r, 0.12);
  }
  const telhado = new THREE.ConeGeometry(raio + 0.3, 2.1, 20);
  telhado.translate(cx, alto + 1.05, cz);
  m.pintar(telhado, cores.telhado, 'fachada', r, 0.05);
  for (const y of [2.6, 3.5]) for (const a of [0, Math.PI / 6]) m.vazio(caixaMundo(cx + Math.cos(a) * raio - 0.05, cx + Math.cos(a) * raio + 0.05, y, y + 0.4, cz + Math.sin(a) * raio - 0.05, cz + Math.sin(a) * raio + 0.05), 'fachada');
  // O pórtico na frente, com a porta na altura do alto da escadaria.
  const sul = new THREE.Vector3(0, 0, 1);
  const x = porta.x;
  // O contorno recorta a passagem de uma vez na face e no fundo do pórtico.
  const frente = z1 + 0.12;
  const portal = new THREE.Shape();
  portal.moveTo(-1.5, -0.02);
  portal.lineTo(1.5, -0.02);
  portal.lineTo(1.5, topo + 0.32);
  portal.lineTo(-1.5, topo + 0.32);
  const vao = new THREE.Path();
  vao.moveTo(-meia, pe);
  vao.lineTo(-meia, pe + ombro);
  vao.quadraticCurveTo(0, topo + flecha, meia, pe + ombro);
  vao.lineTo(meia, pe);
  portal.holes.push(vao);
  const parede = new THREE.ExtrudeGeometry(portal, { depth: 0.9, bevelEnabled: false });
  parede.translate(x, 0, z1 - 0.9);
  m.pintar(parede, cores.pedra, 'fachada', r, 0.08);
  for (const s of [-1, 1]) m.tocha(new THREE.Vector3(x + s * 1.26, pe + 0.92, z1 + 0.02), sul, 'fachada', 2.2);
  arco(m, { centro: new THREE.Vector3(x, 0, z1 + 0.01), normal: sul, pe, largura, ombro, flecha, fundo: 0.9, cor: PEDRA.arco, parte: 'fachada', r });
  m.pintar(caixaMundo(x - 1.6, x + 1.6, topo + 0.32, topo + 0.48, z1 - 1, frente), PEDRA.arco, 'fachada', r, 0.05);
}

/** O morro de rocha da caverna e da mina: os rochedos grandes por cima do retângulo, com musgo no alto. */
function morro(m: Montagem, r: () => number, x0: number, x1: number, z0: number, z1: number, cores: { pedra: number; telhado: number }): void {
  for (let z = z0 + 0.5; z < z1; z += 1.1) {
    for (let x = x0 + 0.5; x < x1; x += 1.1) {
      const alto = 0.45 + r() * 0.5 + (1 - Math.abs((x - (x0 + x1) / 2) / (x1 - x0))) * 0.6;
      rochedo(m, new THREE.Vector3(x + (r() - 0.5) * 0.4, alto * 0.7, z + (r() - 0.5) * 0.4), new THREE.Vector3(0.7 + r() * 0.5, alto, 0.6 + r() * 0.4), escurecerCor(cores.pedra, r() * 0.2), 'fachada', r, 1);
      // As lascas por cima (a rocha em camadas).
      if (r() < 0.6) rochedo(m, new THREE.Vector3(x + (r() - 0.5) * 0.5, alto * 1.35, z + (r() - 0.5) * 0.5), new THREE.Vector3(0.5 + r() * 0.3, 0.18 + r() * 0.12, 0.45), cores.pedra, 'fachada', r, 0);
    }
  }
  for (let k = 0; k < 5; k++) rochedo(m, new THREE.Vector3(x0 + 0.5 + r() * (x1 - x0 - 1), 1.7 + r() * 0.3, z0 + 0.4 + r() * (z1 - z0 - 1.4)), new THREE.Vector3(0.45, 0.22, 0.4), cores.telhado, 'fachada', r, 1);
}

/** As peças que o jogo usa: as entradas das estruturas à vista, os portais dos andares e as internas dos terraços. */
export function pecasNecessarias(reino: Reino): Escadaria[] {
  const r = BALANCE_PADRAO.mundo.andares;
  const vistas = new Map<string, Escadaria>();
  const por = (e: Escadaria) => vistas.set(nomeDaPeca(e), e);
  for (const regiao of reino.regioes) for (const est of regiao.estruturas) {
    const e = escadariaDaEntrada(est, 20);
    if (e) por(e);
  }
  const base = { x: 20, y: 20, chao: 20, papel: 'descida' as const };
  for (const forma of ['degraus', 'rampa'] as const) for (const sinal of [1, -1]) for (const [dx, dy] of [[0, -1], [-1, 0]] as const) {
    por({ ...base, forma, dx, dy, comprimento: r.descida.comprimento, largura: r.subsolo.larguraDaEscadaria, fim: 20 + sinal * r.descida.desnivel });
  }
  const passos = new Set<number>();
  for (const a of r.subsolo.niveis) for (const b of r.subsolo.niveis) if (a !== b) passos.add(Math.abs(a - b));
  for (const p of passos) for (const largura of [3, 5, 7]) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    por({ ...base, papel: 'interna', forma: 'degraus', dx, dy, comprimento: p, largura, fim: 20 - p });
  }
  return [...vistas.values()];
}
