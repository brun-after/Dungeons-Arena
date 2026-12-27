// O acerto do que voa (27/12/2026, D-255): cada elemento bate do jeito dele, em volta do ponto onde a ponta entrou. O raio
// procura o chão pelo corpo de quem apanhou, o gelo floresce em cristais, a treva engole e solta as almas, a pedra arranca o
// piso. Nada de estampa que cresce e some: são os mesmos corpos de matéria (corpos.ts), soltos, que caem, sobem e se desfazem.

import * as THREE from 'three';
import { entre, solta, sorte, type Bancada } from '../guerreiro/bancada';
import type { MateriaMarcial } from '../guerreiro/materia';
import type { Corpos } from './corpos';
import { eixos, ligar, queda, reta, soma, unidade, type P3 } from './fisica';

export interface Obra { f: Bancada; corpos: Corpos }

export interface Batida {
  /** Onde a ponta entrou, no mundo. */
  em: P3;
  /** Para onde ela ia. */
  rumo: P3;
  materia: MateriaMarcial;
  /** 1: um tiro comum; o estouro em área leva o raio dela. */
  forca: number;
  semente: string;
}

const TAU = Math.PI * 2;
const ALTO: P3 = { x: 0, y: 1, z: 0 };

/** Uma direção num leque em volta de `d`: `a` é a volta (radianos) e `abre`, quanto se afasta do eixo. */
export function leque(d: P3, a: number, abre: number): P3 {
  const { lado, cima } = eixos(d), s = Math.sin(abre);
  return unidade(soma(soma({ x: d.x * Math.cos(abre), y: d.y * Math.cos(abre), z: d.z * Math.cos(abre) }, lado, Math.cos(a) * s), cima, Math.sin(a) * s));
}

const v3 = (p: P3) => new THREE.Vector3(p.x, p.y, p.z);

/** O clarão do choque: uma bola que incha e morre, no rumo do golpe. */
function clarao({ f, corpos }: Obra, b: Batida, raio: number, ms = 180): void {
  const s = sorte(b.semente);
  f.eco(ms, (t) => {
    const r = raio * (0.35 + 0.65 * solta(t * 1.6));
    corpos.por({ nos: reta(soma(b.em, b.rumo, -r * 2), b.rumo, r * 3.1), forma: 'esfera', materia: b.materia, semente: s, raio: r, comprimento: r * 3, calor: 1.3 * (1 - t), desfaz: entre(0.25, 1, t), aura: 1.5 });
  });
}

/** Gotas ou cacos que saltam, caem no chão e ficam um instante. */
function respingo({ f, corpos }: Obra, b: Batida, n: number, forca: number): void {
  const chao = f.chao(b.em.x - 0.5, b.em.z - 0.5), alto = Math.max(0, b.em.y - chao);
  const gotas = Array.from({ length: f.reduzido ? Math.ceil(n / 3) : n }, (_, i) => {
    const s = sorte(`${b.semente}/g${i}`), k = sorte(`${b.semente}/h${i}`), d = leque(unidade(soma(b.rumo, ALTO, 0.75)), s * TAU, 0.35 + 0.8 * k);
    return { s, d, v: forca * (0.6 + 0.8 * k), r: 0.04 + 0.045 * s };
  });
  f.eco(980, (_, ms) => {
    const seg = ms / 1000;
    for (const g of gotas) {
      const q = queda(alto, g.d.y * g.v + 0.9, seg, 8.5, 0.12), some = entre(520, 980, ms);
      const p = { x: b.em.x + g.d.x * g.v * Math.min(seg, 0.55), y: chao + q.alto + g.r * 0.5, z: b.em.z + g.d.z * g.v * Math.min(seg, 0.55) };
      const rumo = q.parou ? unidade({ x: g.d.x, y: 0, z: g.d.z }) : unidade({ x: g.d.x * g.v, y: g.d.y * g.v + 0.9 - 8.5 * seg, z: g.d.z * g.v });
      corpos.por({ nos: reta(soma(p, rumo, -g.r * 1.8), rumo, g.r * (q.parou ? 2.6 : 4.2)), forma: 'esfera', materia: b.materia, semente: g.s, raio: g.r * (q.parou ? 1.25 : 1), comprimento: 0.3, calor: 0.3, desfaz: some, aura: 0.6 });
    }
  });
}

function crista({ f }: Obra, b: Batida, raio: number, altura: number, ms: number, alfa = 0.9): void {
  const chao = f.chao(b.em.x - 0.5, b.em.z - 0.5), s = sorte(`${b.semente}/c`);
  f.eco(ms, (t) => { f.arcos.crista(b.em.x, chao + 0.03, b.em.z, 0.12 + raio * solta(t), altura * (1 - 0.5 * t), b.materia, alfa, t, s); });
}

/** Um arco elétrico de `de` a `ate`, novo a cada salto. */
export function faisca({ corpos }: Obra, de: P3, ate: P3, semente: number, raio: number, alfa: number, materia: MateriaMarcial = 'raio'): void {
  const d = Math.hypot(ate.x - de.x, ate.y - de.y, ate.z - de.z);
  corpos.por({ nos: ligar(de, ate, { x: 0, y: 0.08 * d, z: 0 }), forma: 'fio', materia, semente, raio, comprimento: d, trama: Math.min(0.16, 0.05 + d * 0.13), calor: 1.2, alfa, aura: 0.9 });
}

const BATIDAS: Readonly<Record<MateriaMarcial, (o: Obra, b: Batida) => void>> = {
  // O raio procura a terra: salta do ponto da ferida pelo corpo e pelo chão, e ainda estala depois.
  raio(o, b) {
    const { f } = o, chao = f.chao(b.em.x - 0.5, b.em.z - 0.5);
    clarao(o, b, 0.2 * b.forca);
    f.sopros.estilhacos(b.em.x, b.em.y, b.em.z, 'raio', f.reduzido ? 4 : 12, 3.4);
    crista(o, b, 0.65 * b.forca, 0.13, 300, 0.7);
    const arcos = (n: number, ms: number, saltos: number, grosso: number, espera = 0) => {
      f.eco(ms, (t) => {
        const vez = Math.floor(t * saltos);
        for (let i = 0; i < (f.reduzido ? 2 : n); i++) {
          const a = sorte(`${b.semente}/${i}/${vez}`), k = sorte(`${b.semente}/${vez}/${i}`), d = (0.3 + 0.55 * k) * b.forca;
          const pe = { x: b.em.x + Math.cos(a * TAU) * d, y: i % 3 ? chao + 0.03 : b.em.y + (k - 0.3) * 0.8, z: b.em.z + Math.sin(a * TAU) * d };
          faisca(o, pe, b.em, a, grosso * (1 - 0.6 * t), 1 - t * t);
        }
      }, espera);
    };
    arcos(7, 380, 6, 0.032);
    arcos(2, 700, 9, 0.02, 330);
  },
  // O gelo floresce: os cristais brotam de onde a ponta entrou, ficam e racham.
  gelo(o, b) {
    const { f, corpos } = o, n = f.reduzido ? 3 : 8, meio = unidade(soma(b.rumo, ALTO, 0.55));
    const pontas = Array.from({ length: n }, (_, i) => ({ s: sorte(`${b.semente}/${i}`), d: leque(meio, i * 2.4, 0.25 + 0.85 * sorte(`${i}/${b.semente}`)) }));
    f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'gelo', 6, 1.1, 0.42 * b.forca, 760, 0.6);
    f.sopros.estilhacos(b.em.x, b.em.y, b.em.z, 'gelo', f.reduzido ? 3 : 9, 2.6, { x: b.rumo.x, y: b.rumo.z });
    crista(o, b, 0.6 * b.forca, 0.2, 420, 0.75);
    f.eco(860, (t, ms) => {
      for (const [i, p] of pontas.entries()) {
        const comp = (0.3 + 0.42 * p.s) * b.forca;
        corpos.por({ nos: reta(soma(b.em, p.d, -0.06), p.d, comp), forma: 'cristal', materia: 'gelo', semente: p.s, raio: (0.05 + 0.03 * p.s) * b.forca, comprimento: comp, giro: p.s * TAU,
          nasce: entre(i * 9, 120 + i * 14, ms), desfaz: entre(0.52 + 0.2 * p.s, 1, t), calor: 0.5 * (1 - t), aura: 0.6 });
      }
    });
    f.eco(1, () => { f.pedras(b.em.x - 0.5, b.em.z - 0.5, 'gelo', f.reduzido ? 2 : 6, 0.75); }, 470);
  },
  // O fogo toma: a bola abre, as línguas sobem do corpo e as brasas chovem.
  fogo(o, b) {
    const { f, corpos } = o, chao = f.chao(b.em.x - 0.5, b.em.z - 0.5), n = f.reduzido ? 2 : 6;
    clarao(o, b, 0.34 * b.forca, 260);
    f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'fogo', f.reduzido ? 3 : 9, 1.5 * b.forca, 0.55 * b.forca, 640);
    f.sopros.estilhacos(b.em.x, b.em.y, b.em.z, 'fogo', f.reduzido ? 4 : 13, 3);
    crista(o, b, 0.95 * b.forca, 0.4, 420);
    f.eco(620, (t) => {
      for (let i = 0; i < n; i++) {
        const s = sorte(`${b.semente}/${i}`), a = (i / n) * TAU + s, d = (0.12 + 0.3 * s) * b.forca, alto = (0.35 + 0.55 * s) * b.forca * solta(t * 1.5), lambe = Math.sin(t * 9 + i * 2) * 0.14;
        const pe = { x: b.em.x + Math.cos(a) * d, y: chao + 0.12 + 0.5 * t, z: b.em.z + Math.sin(a) * d };
        // A cabeça redonda embaixo e a cauda para o alto: a chama, não uma gota.
        corpos.por({ nos: ligar({ x: pe.x + lambe, y: pe.y + alto, z: pe.z }, pe, { x: lambe, y: 0, z: lambe * 0.6 }), forma: 'alma', materia: 'fogo', semente: s, raio: 0.13 * b.forca * (1 - 0.5 * t), comprimento: alto, desfaz: entre(0.3, 1, t), calor: 0.6 * (1 - t), aura: 1.6 });
      }
    });
  },
  // O veneno espirra e escorre: gotas grossas que caem e ficam no chão.
  veneno(o, b) {
    clarao(o, b, 0.17 * b.forca, 200);
    respingo(o, b, 10, 1.9 * b.forca);
    o.f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'veneno', o.f.reduzido ? 2 : 6, 0.7, 0.5 * b.forca, 900, 0.7);
  },
  ira(o, b) {
    respingo(o, b, 9, 2.3 * b.forca);
    o.f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'ira', o.f.reduzido ? 2 : 4, 1, 0.34 * b.forca, 460, 0.8);
  },
  // A mente ecoa: ondas que atravessam a cabeça de quem foi tocado, uma dentro da outra.
  psiquico(o, b) {
    const { f, corpos } = o, { lado, cima } = eixos(b.rumo), s = sorte(b.semente);
    for (let i = 0; i < 3; i++) {
      f.eco(480, (t) => {
        const c = soma(b.em, b.rumo, 0.16 + 0.55 * solta(t)), r = (0.1 + 0.52 * solta(t)) * b.forca;
        f.arcos.por({ x: c.x, y: c.y, z: c.z, materia: 'psiquico', semente: s + i * 0.3, de: t * 2, abre: TAU, raioCauda: r, raioPonta: r, largura: 0.1, ergue: 0.16 * (1 - t), alfa: 0.9, fase: t, anel: true, eixoA: v3(lado), eixoB: v3(cima), calor: 1.1 });
      }, i * 105);
    }
    f.eco(560, (t) => {
      for (let i = 0; i < (f.reduzido ? 1 : 3); i++) {
        const alto = 0.55 + 0.3 * t;
        corpos.por({ nos: reta(soma(b.em, ALTO, -alto * 0.45), ALTO, alto), forma: 'fio', materia: 'psiquico', semente: s + i / 3, raio: 0.026, comprimento: alto, trama: -(0.16 + 0.24 * solta(t)), giro: t * 9, nasce: entre(0, 0.25, t), desfaz: entre(0.45, 1, t), calor: 0.9, aura: 1 });
      }
    });
  },
  // A pedra arranca o piso: as estacas sobem em volta e o pó cobre.
  terra(o, b) {
    const { f, corpos } = o, chao = f.chao(b.em.x - 0.5, b.em.z - 0.5), n = f.reduzido ? 2 : 5;
    f.pedras(b.em.x - 0.5, b.em.z - 0.5, 'terra', f.reduzido ? 3 : 10, 1.1 * b.forca, 1000);
    f.sopros.rajada(b.em.x, chao + 0.25, b.em.z, 'terra', f.reduzido ? 3 : 8, 1.1 * b.forca, 0.6 * b.forca, 900, 0.75);
    crista(o, b, 0.8 * b.forca, 0.28, 480, 0.8);
    f.eco(1100, (t, ms) => {
      for (let i = 0; i < n; i++) {
        const s = sorte(`${b.semente}/${i}`), a = (i / n) * TAU + s * 0.9, d = (0.28 + 0.2 * s) * b.forca, comp = (0.32 + 0.36 * s) * b.forca;
        const rumo = unidade({ x: Math.cos(a) * 0.5, y: 1, z: Math.sin(a) * 0.5 }), sobe = solta((ms - i * 22) / 150) - entre(0.7, 1, t);
        corpos.por({ nos: reta({ x: b.em.x + Math.cos(a) * d, y: chao - comp * (1 - Math.max(0, sobe)), z: b.em.z + Math.sin(a) * d }, rumo, comp), forma: 'estaca', materia: 'terra', semente: s, raio: 0.1 * b.forca * (0.7 + 0.5 * s), comprimento: comp, giro: s * TAU, aura: 0.2 });
      }
    });
  },
  // A treva engole primeiro; depois as almas escapam torcidas.
  trevas(o, b) {
    const { f, corpos } = o, n = f.reduzido ? 2 : 6;
    for (let i = 0; i < (f.reduzido ? 4 : 14); i++) {
      const s = sorte(`${b.semente}/i${i}`), d = leque(b.rumo, s * TAU, 0.4 + 2.2 * sorte(`${i}i/${b.semente}`)), r = (0.6 + 0.4 * s) * b.forca;
      f.sopros.soltar({ x: b.em.x + d.x * r, y: b.em.y + d.y * r * 0.7, z: b.em.z + d.z * r, vx: -d.x * r * 4, vy: -d.y * r * 3, vz: -d.z * r * 4, materia: 'trevas', vidaMs: 250, de: 0.34, ate: 0.1, freio: 0.1, alfa: 0.9 });
    }
    f.eco(820, (t) => {
      for (let i = 0; i < n; i++) {
        const s = sorte(`${b.semente}/${i}`), a = (i / n) * TAU + s, foge = solta(t) * (0.5 + 0.5 * s) * b.forca, gira = a + t * 2.6;
        const cabeca = { x: b.em.x + Math.cos(gira) * foge, y: b.em.y + 0.75 * t * (0.6 + s), z: b.em.z + Math.sin(gira) * foge }, cauda = soma(b.em, ALTO, 0.25 * t);
        corpos.por({ nos: ligar(cauda, cabeca, { x: -Math.sin(gira) * 0.2 * foge, y: 0.12, z: Math.cos(gira) * 0.2 * foge }), forma: 'alma', materia: 'trevas', semente: s, raio: 0.085 * (1 - 0.4 * t), comprimento: 0.6, nasce: entre(0, 0.2, t), desfaz: entre(0.4, 1, t), calor: 0.5, aura: 1.5 });
      }
    }, 170);
    f.eco(1, () => { f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'trevas', f.reduzido ? 2 : 6, 0.9, 0.55 * b.forca, 820, 0.85); }, 190);
  },
  // A luz desce por onde a ponta passou e se abre em cruz.
  sagrado(o, b) {
    const { f, corpos } = o, chao = f.chao(b.em.x - 0.5, b.em.z - 0.5), s = sorte(b.semente), n = f.reduzido ? 3 : 7;
    clarao(o, b, 0.2 * b.forca);
    crista(o, b, 0.8 * b.forca, 0.24, 480);
    f.eco(620, (t) => {
      const alto = 2.1 * b.forca;
      corpos.por({ nos: reta({ x: b.em.x, y: chao, z: b.em.z }, ALTO, alto), forma: 'fio', materia: 'sagrado', semente: s, raio: 0.15 * b.forca * (1 - t) ** 0.7, comprimento: alto, nasce: entre(0, 0.16, t), desfaz: entre(0.35, 1, t), calor: 0.9 * (1 - t), alfa: 0.85, aura: 1.6 });
      for (let i = 0; i < n; i++) {
        const d = leque(b.rumo, (i / n) * TAU + s, 1.35), k = solta(t * 1.4);
        corpos.por({ nos: reta(soma(b.em, d, 0.1 + 0.3 * k), d, (0.2 + 0.36 * k) * b.forca), forma: 'agulha', materia: 'sagrado', semente: s + i, raio: 0.05 * (1 - t), comprimento: 0.4, calor: 1, desfaz: entre(0.4, 1, t), aura: 1.2 });
      }
    });
    for (let i = 0; i < (f.reduzido ? 3 : 9); i++) {
      const a = sorte(`${b.semente}/m${i}`) * TAU, d = 0.5 * sorte(`${i}m/${b.semente}`) * b.forca;
      f.sopros.soltar({ x: b.em.x + Math.cos(a) * d, y: chao + 0.1, z: b.em.z + Math.sin(a) * d, vy: 1.6 + d, materia: 'sagrado', vidaMs: 760, de: 0.12, ate: 0.04, lasca: 1.4, freio: 1.5, esperaMs: i * 30 });
    }
  },
  // O vento dá a volta em quem acertou e sobe.
  vento(o, b) {
    const { f } = o, chao = f.chao(b.em.x - 0.5, b.em.z - 0.5), s = sorte(b.semente);
    for (let i = 0; i < 3; i++) {
      f.eco(560, (t) => {
        const r = (0.3 + 0.38 * solta(t)) * b.forca;
        f.arcos.por({ x: b.em.x, y: chao + 0.12 + i * 0.22 + 0.4 * t, z: b.em.z, materia: 'vento', semente: s + i * 0.21, de: s * TAU + i * 2.1 + t * 5, abre: 3.6, raioCauda: r * 0.6, raioPonta: r, largura: 0.16, ergue: 0.14, altoPonta: 0.32, alfa: 0.85, fase: t });
      }, i * 60);
    }
    f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'vento', f.reduzido ? 2 : 6, 1.6, 0.4 * b.forca, 520, 0.6);
    f.sopros.estilhacos(b.em.x, b.em.y, b.em.z, 'vento', f.reduzido ? 2 : 6, 2.4, { x: b.rumo.x, y: b.rumo.z });
  },
  // O aço bate e solta faísca para trás.
  fisico(o, b) {
    const { f } = o, s = sorte(b.semente), { lado, cima } = eixos(b.rumo);
    f.sopros.estilhacos(b.em.x, b.em.y, b.em.z, 'fisico', f.reduzido ? 4 : 11, 2.9, { x: -b.rumo.x, y: -b.rumo.z });
    f.sopros.rajada(b.em.x, b.em.y, b.em.z, 'fisico', f.reduzido ? 2 : 4, 0.9, 0.3 * b.forca, 420, 0.6);
    f.eco(230, (t) => {
      const r = (0.12 + 0.4 * solta(t)) * b.forca;
      f.arcos.por({ x: b.em.x, y: b.em.y, z: b.em.z, materia: 'fisico', semente: s, de: s * TAU, abre: 2.6, raioCauda: r, raioPonta: r * 1.2, largura: 0.12, ergue: 0.02, alfa: 0.9, fase: t, eixoA: v3(lado), eixoB: v3(cima) });
    });
  },
};

export function bater(o: Obra, b: Batida): void {
  BATIDAS[b.materia](o, b);
}

/** A boca por onde o corpo sai, atravessada no rumo dele: dois aros que giram ao contrário. */
export function boca({ f }: Obra, em: P3, rumo: P3, materia: MateriaMarcial, raio: number, alfa: number, semente: number): void {
  const { lado, cima } = eixos(rumo), s = f.agora / 1000;
  for (const [i, k] of [1, 0.66].entries()) {
    f.arcos.por({ x: em.x, y: em.y, z: em.z, materia, semente: (semente + i * 0.4) % 1, de: (i ? -2.4 : 1.7) * s, abre: TAU, raioCauda: raio * k, raioPonta: raio * k, largura: 0.07, ergue: 0.05, alfa: alfa * (1 - 0.3 * i), fase: 0.1, anel: true, eixoA: v3(lado), eixoB: v3(cima) });
  }
}

/** A onda que a mão solta quando o tiro sai: um anel atravessado no rumo e o sopro para trás. */
export function soltura({ f }: Obra, em: P3, rumo: P3, materia: MateriaMarcial, tamanho: number, semente: string): void {
  const { lado, cima } = eixos(rumo), s = sorte(semente);
  f.eco(240, (t) => {
    const c = soma(em, rumo, 0.12 * t), r = tamanho * (0.12 + 0.3 * solta(t));
    f.arcos.por({ x: c.x, y: c.y, z: c.z, materia, semente: s, de: s * TAU, abre: TAU, raioCauda: r, raioPonta: r, largura: 0.07, ergue: 0.1 * (1 - t), alfa: 0.75, fase: t, anel: true, eixoA: v3(lado), eixoB: v3(cima) });
  });
  for (let i = 0; i < (f.reduzido ? 1 : 4); i++) {
    const d = leque({ x: -rumo.x, y: -rumo.y, z: -rumo.z }, (i / 4) * TAU + s, 0.7);
    f.sopros.soltar({ x: em.x, y: em.y, z: em.z, vx: d.x * 1.3, vy: d.y * 1.3, vz: d.z * 1.3, materia, vidaMs: 380, de: 0.12 * tamanho, ate: 0.32 * tamanho, freio: 3, alfa: 0.7 });
  }
}
