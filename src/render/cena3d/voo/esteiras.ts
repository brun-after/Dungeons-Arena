// O que acompanha o corpo (27/12/2026, D-255): a matéria que chega à mão enquanto ele se forma, os fios em volta, a fita que a
// cauda deixa e o que cada elemento solta pelo caminho.

import * as THREE from 'three';
import { sorte } from '../guerreiro/bancada';
import type { MateriaMarcial } from '../guerreiro/materia';
import { faisca, leque, type Obra } from './batidas';
import type { FeitioDoVoo } from './feitios';
import { soma, unidade, type Haste, type P3 } from './fisica';

const TAU = Math.PI * 2;
const ALTO: P3 = { x: 0, y: 1, z: 0 };
const v = new THREE.Vector3();

export interface Estado {
  nasce: number;
  desfaz?: number;
  calor: number;
  giro: number;
  alfa?: number;
  daPonta?: boolean;
}

/** O corpo e os fios dele, na pose da haste. */
export function vestir({ corpos, f }: Obra, x: FeitioDoVoo, nos: readonly P3[], semente: number, e: Estado): void {
  const comum = { materia: x.materia, alfa: e.alfa ?? 1, desfaz: e.desfaz ?? 0, giro: e.giro, daPonta: e.daPonta ?? false };
  corpos.por({ ...comum, nos, forma: x.forma, liga: x.liga, semente, raio: x.raio, comprimento: x.comprimento, nasce: e.nasce, calor: e.calor, aura: x.aura });
  if (f.reduzido || e.nasce < 0.25) return;
  for (let i = 0; i < x.fios; i++) {
    corpos.por({ ...comum, nos, forma: 'fio', materia: x.liga && i % 2 ? x.liga : x.materia, semente: (semente + i / x.fios) % 1, raio: 0.011 + 0.045 * x.raio, comprimento: x.comprimento,
      trama: x.trama * (0.75 + 0.35 * i), giro: x.trama < 0 ? f.agora * 0.009 + (i / x.fios) * TAU : 0, nasce: e.nasce, calor: 0.5, alfa: (e.alfa ?? 1) * 0.85, aura: 0.7 });
  }
}

/** A matéria que corre para onde o corpo nasce: `k` é quanto já se formou. */
export function reunir({ f, corpos }: Obra, chave: string, em: P3, chao: number, x: FeitioDoVoo, k: number): void {
  const m = x.materia, tam = Math.max(0.6, x.raio / 0.11);
  if (k < 0.86 && f.vez(`${chave}/reune`, m === 'raio' ? 70 : 34)) {
    const s = sorte(`${chave}/${f.agora}`), z = sorte(`${f.agora}/${chave}`);
    if (m === 'raio') {
      // O raio vem do chão e do ar, em saltos.
      const a = s * TAU, longe = 0.45 + 0.5 * z, de = { x: em.x + Math.cos(a) * longe, y: z > 0.45 ? chao + 0.03 : em.y + (s - 0.4) * 0.9, z: em.z + Math.sin(a) * longe };
      f.eco(75, (t) => { faisca({ f, corpos }, de, em, s + t * 0.01, 0.022, 1 - 0.4 * t); });
    }
    // Pedra e gelo sobem do chão; o resto vem de toda volta.
    const doChao = m === 'terra' || m === 'gelo' || m === 'veneno' || m === 'ira', a = z * TAU, r = (0.45 + 0.45 * s) * tam, ms = 230 + 150 * z;
    const de = { x: em.x + Math.cos(a) * r, y: doChao ? chao + 0.05 : em.y + (s - 0.45) * r * 1.6, z: em.z + Math.sin(a) * r }, vai = 1000 / ms;
    f.sopros.soltar({ ...de, vx: (em.x - de.x) * vai - Math.sin(a) * 0.7, vy: (em.y - de.y) * vai, vz: (em.z - de.z) * vai + Math.cos(a) * 0.7, materia: x.liga && s > 0.6 ? x.liga : m, vidaMs: ms,
      de: 0.14 * tam, ate: 0.05, lasca: m === 'gelo' || m === 'terra' || m === 'fisico' || m === 'raio' ? 1.8 : 0, freio: 0.05, alfa: 0.9 });
  }
}

/** O que cada matéria perde pelo caminho. */
const SOLTA: Readonly<Record<MateriaMarcial, { ms: number; de: number; ate: number; vidaMs: number; lasca: number; cai: number }>> = {
  fisico: { ms: 0, de: 0, ate: 0, vidaMs: 0, lasca: 0, cai: 0 },
  fogo: { ms: 26, de: 0.2, ate: 0.05, vidaMs: 420, lasca: 0, cai: -0.5 },
  gelo: { ms: 34, de: 0.09, ate: 0.03, vidaMs: 460, lasca: 1.5, cai: 0.9 },
  raio: { ms: 40, de: 0.08, ate: 0.03, vidaMs: 220, lasca: 2.6, cai: 0.4 },
  veneno: { ms: 42, de: 0.12, ate: 0.07, vidaMs: 520, lasca: 0, cai: 1.3 },
  psiquico: { ms: 60, de: 0.1, ate: 0.24, vidaMs: 460, lasca: 0, cai: 0 },
  terra: { ms: 44, de: 0.1, ate: 0.24, vidaMs: 460, lasca: 0, cai: 0.6 },
  trevas: { ms: 36, de: 0.18, ate: 0.4, vidaMs: 620, lasca: 0, cai: -0.1 },
  sagrado: { ms: 40, de: 0.08, ate: 0.03, vidaMs: 520, lasca: 1.4, cai: -0.4 },
  vento: { ms: 70, de: 0.14, ate: 0.36, vidaMs: 340, lasca: 0, cai: 0 },
  ira: { ms: 40, de: 0.09, ate: 0.05, vidaMs: 460, lasca: 0, cai: 1.5 },
};

/** A fita da cauda e o que se solta do corpo em voo; `rapidez` em células por segundo. */
export function deixarRastro(o: Obra, chave: string, x: FeitioDoVoo, haste: Haste, rumo: P3, rapidez: number, chao: number, semente: number): void {
  const { f } = o, cauda = haste.nos[haste.nos.length - 1], meio = haste.nos[2];
  if (!cauda || !meio) return;
  if (x.esteira > 0) f.fitas.puxar(chave, v.set(cauda.x, cauda.y, cauda.z), x.materia, x.esteira, x.esteiraMs, semente);
  if (x.liga && !f.reduzido) f.fitas.puxar(`${chave}/liga`, v.set(meio.x, meio.y, meio.z), x.liga, x.esteira * 0.7, x.esteiraMs * 0.8, semente + 0.4);
  const s = SOLTA[x.materia];
  if (!s.ms || !f.vez(`${chave}/solta`, s.ms)) return;
  const a = sorte(`${chave}/${f.agora}`), d = leque(soma({ x: 0, y: 0, z: 0 }, rumo, -1), a * TAU, 0.9), tam = Math.max(0.5, x.raio / 0.11), no = haste.nos[1 + Math.floor(a * 2.99)] ?? cauda;
  f.sopros.soltar({ x: no.x + d.x * x.raio, y: no.y + d.y * x.raio, z: no.z + d.z * x.raio, vx: rumo.x * rapidez * 0.22 + d.x * 0.5, vy: d.y * 0.4 - s.cai, vz: rumo.z * rapidez * 0.22 + d.z * 0.5,
    materia: x.liga && a > 0.6 ? x.liga : x.materia, vidaMs: s.vidaMs, de: s.de * tam, ate: s.ate * tam, lasca: s.lasca, freio: 2.2, alfa: 0.8 });
  // O raio risca o chão por onde passa.
  if (x.materia === 'raio' && !f.reduzido && f.vez(`${chave}/chao`, 85)) {
    const pe = { x: cauda.x + (a - 0.5) * 0.7, y: chao + 0.03, z: cauda.z + (sorte(`${f.agora}/${chave}`) - 0.5) * 0.7 }, de = { ...cauda };
    f.eco(90, (t) => { faisca(o, pe, de, a, 0.02, 1 - t); });
  }
}

/** Quem para no ar, ou bate na parede: o que é sólido cai e quebra; o que é luz se apaga andando. */
export function perder(o: Obra, x: FeitioDoVoo, nos: readonly P3[], vel: P3, chao: number, giro: number, semente: number, parede: boolean): void {
  const { f } = o, ponta = nos[0];
  if (!ponta) return;
  const solido = x.materia === 'gelo' || x.materia === 'terra' || x.materia === 'fisico', vai = parede ? soma({ x: 0, y: 0, z: 0 }, vel, -0.12) : soma({ x: 0, y: 0, z: 0 }, vel, 0.3);
  if (parede) f.sopros.estilhacos(ponta.x, ponta.y, ponta.z, x.materia, f.reduzido ? 3 : 9, 2.4, { x: -vel.x, y: -vel.z });
  f.sopros.rajada(ponta.x, ponta.y, ponta.z, x.materia, f.reduzido ? 2 : 4, 0.7, 0.3, 420, 0.7);
  const baixo = Math.max(0, Math.min(...nos.map((n) => n.y)) - chao);
  f.eco(solido ? 760 : 260, (t, ms) => {
    const s = ms / 1000, cai = solido ? Math.min(baixo, 4.9 * s * s) : -0.25 * s, para = solido && cai >= baixo;
    const anda = para ? Math.sqrt(baixo / 4.9) : s;
    const agora = nos.map((n, i) => ({ x: n.x + vai.x * anda, y: Math.max(chao + x.raio * 0.6, n.y - cai * (solido ? 1 + 0.12 * i : 1)), z: n.z + vai.z * anda }));
    vestir(o, x, agora, semente, { nasce: 1, calor: 0, giro: giro + (para ? 0 : s * 4), desfaz: solido ? Math.max(0, (t - 0.55) / 0.45) : t });
  });
}

export const acima = (p: P3, y: number): P3 => soma(p, ALTO, y);
export const rumoEntre = (a: P3, b: P3, reserva?: P3): P3 => unidade({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, reserva);
